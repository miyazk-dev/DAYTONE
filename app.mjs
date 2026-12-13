import {ownerSetup,siteConfig} from "./config.mjs";
import {DAY,day,clock,midnight,mins,estimate,nextEvent,dueTasks,suggestion,groups,scheduleAllocation,weekly} from "./model.mjs";
import * as G from "./google.mjs";import {memoPanel,recording,release} from "./memos.mjs";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeLink=(url,label)=>{try{let u=new URL(url);if(u.protocol!=="https:")return "";return '<a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>'}catch{return ""}};
const paths={calendar:"M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5",check:"M4 12l5 5L20 6",plus:"M12 4v16 M4 12h16",mic:"M9 6a3 3 0 016 0v6a3 3 0 01-6 0z M5 11v1a7 7 0 0014 0v-1 M12 19v3 M8 22h8",folder:"M3 7V5h7l2 3h9v12H3z"};document.querySelectorAll("[data-icon]").forEach(i=>i.innerHTML='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[i.dataset.icon]+'"/></svg>');
const empty=()=>({events:[],tasks:[],lists:[]});let mode=(localStorage.getItem("desk-mode") || (localStorage.getItem("desk-client")?"google":"local"));
function localData(){try{return {events:[],tasks:JSON.parse(localStorage.getItem("desk-tasks")||"[]"),lists:[{id:"local",title:"この端末"}]}}catch{return empty()}}
let personalMode=mode;
const initialData=m=>m==="local"?localData():empty();
let data=initialData(mode),version=0,busy=false,writing=false,refreshed={},errors={},modal="",clientId=localStorage.getItem("desk-client")||"",googleReady=false,weatherAt=0,displayDay=day();
function changeMode(m){version++;mode=m;busy=false;
  personalMode=m;localStorage.setItem("desk-mode",m);if(m==="local")G.forget()
  data=initialData(m);errors={};refreshed={};render()}
const stateMsg=s=>{$("feedback").textContent=s};const modalMsg=s=>{$("modalStatus").textContent=s};
function openModal(name,html){modal=name;$("dialogTitle").textContent=name;$("body").innerHTML=html;modalMsg("");if(!$("dialog").open)$("dialog").showModal()}
function closeModal(){if(recording()){modalMsg("録音を停止して保存してください。");return}if(writing){return}$("dialog").close()}
$("close").onclick=closeModal;$("dialog").oncancel=e=>{if(recording()||writing){e.preventDefault();if(recording())modalMsg("録音を停止して保存してください。")}};$("dialog").onclose=()=>{modal="";release()};
function travelKey(e){return "desk-travel-"+mode+"-"+e.id}
function travel(e){const v=localStorage.getItem(travelKey(e));return v==="off"?null:v!==null?Number(v):null}
function eventRow(e,now){const different=day(e.start)!==day(now);return (different?day(e.start).slice(5).replace("-","/")+" ":"")+(e.allDay?"終日":clock(e.start))}
function taskRows(list,all=false){if(!list.length)return '<p class="empty">'+(mode==="google"&&!refreshed.tasks?"接続後にタスクを表示します。":"対象のタスクはありません。")+"</p>";return list.map(t=>{const i=data.tasks.indexOf(t),n=estimate(t);return '<div class="item"><button class="tick" data-task="'+i+'" aria-label="'+esc(t.title+"を完了")+'" '+(writing||busy||Boolean(t.completed)||mode==="google"&&!G.signedIn()?"disabled":"")+'><span>'+(t.completed?"✓":"")+'</span></button><span class="taskname">'+esc(t.title)+'</span><small>'+esc([all?t.due:"",n?n+"分":""].filter(Boolean).join(" · "))+'</small>'+(t.completed?'':'<button class="task-focus smallbtn" data-task-focus="'+i+'" aria-label="'+esc(t.title+"に25分集中")+'">集中</button>')+'</div>'}).join("")}
function graph(now){const values=weekly(data.tasks,now),max=3*Math.ceil(Math.max(3,...values.map(x=>x.n))/3),points=values.map((x,i)=>[32+i*68,108-85*x.n/max]);const total=values.reduce((sum,item)=>sum+item.n,0);$("trendMetric").textContent=total+" 件";const path=points.map(p=>p.join(",")).join(" ");$("trend").innerHTML='<svg class="graphsvg" viewBox="0 0 466 139" role="img" aria-label="'+esc(values.map(x=>x.date+" "+x.n+"件").join("、"))+'"><defs><linearGradient id="wash" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#737674" stop-opacity=".55"/><stop offset="1" stop-color="#d7d9d6" stop-opacity=".1"/></linearGradient></defs>'+[0,1,2,3].map(i=>{const y=108-i*85/3;return '<line x1="32" x2="440" y1="'+y+'" y2="'+y+'" stroke="#555854" stroke-dasharray="3 4"/><text x="3" y="'+(y+4)+'">'+Math.round(max*i/3)+'</text>'}).join("")+'<polygon class="fill" points="32,108 '+path+' 440,108"/><polyline pathLength="1" points="'+path+'" stroke="#eeeFEB" stroke-width="2.3" fill="none"/>'+points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="3.4" fill="#303230" stroke="#eeeFEB" stroke-width="2"/><text text-anchor="middle" x="'+x+'" y="132">'+values[i].date.slice(5).replace("-","/")+'</text>').join("")+"</svg>"}
const colors=["#eeeFEB","#a1a39e","#666a65"];
function allocation(now){const sums=scheduleAllocation(data.events,now),total=sums.reduce((a,b)=>a+b,0);let acc=0;const parts=sums.map((n,i)=>{const p=acc;acc+=total?n/total*100:0;return colors[i]+" "+p+"% "+acc+"%"});$("allocation").innerHTML='<div class="alloc"><div class="donut" style="background:'+(total?"conic-gradient("+parts.join(",")+")":colors[2])+'"><span>'+mins(total)+'</span></div><div class="legend">'+sums.map((n,i)=>'<div class="legendrow"><span class="dot" style="background:'+colors[i]+'"></span><b>'+groups[i]+"</b><span>"+mins(n)+"</span></div>").join("")+"</div></div>"}
function updateDial(event, departure, now) {
  const started = event && event.start <= now;
  const target = started ? event.end : departure ?? event?.start;
  const remaining = event ? Math.max(0, Math.ceil((target - now) / 60000)) : 0;
  $("dialLabel").textContent = !event ? "集中タイマー" : started ? "終了まで" : departure !== null ? "出発まで" : "開始まで";
  $("dialValue").textContent = event ? String(remaining) : "25:00";
  $("dialUnit").textContent = event ? "分" : "";
  $("orbit").dataset.minutes = String(event ? remaining : 25);
  document.querySelector(".day-ruler").style.setProperty("--now",((now-midnight(now))/DAY*100)+"%");
  $("orbit").dispatchEvent(new Event("countdownchange"));
}
function renderWeek(now) {
  const container=$("weekDates"), today=day(now);
  if(container.dataset.today===today)return;
  const weekDay=new Date(today+"T00:00:00Z").getUTCDay();
  const monday=midnight(now)-((weekDay+6)%7)*DAY;
  container.replaceChildren(...["月","火","水","木","金","土","日"].map((name,i)=>{
    const date=day(monday+i*DAY), tile=document.createElement("time"), number=document.createElement("b");
    tile.dateTime=date;tile.textContent=name;tile.setAttribute("aria-label",date+" "+name+"曜日");
    if(date===today)tile.setAttribute("aria-current","date");
    number.textContent=String(Number(date.slice(-2)));tile.append(number);return tile;
  }));
  container.dataset.today=today;
}
$("addFirstTask").onclick=()=>addTask();
function render(){const now=deskNow();paintClock(now);$("date").textContent=new Date(now).toLocaleDateString("ja-JP",{month:"long",day:"numeric",weekday:"short",timeZone:"Asia/Tokyo"});$("source").textContent=mode==="local"?"この端末のタスク":"Google · "+(busy?"更新中":!G.signedIn()?(clientId?"要接続":"未接続"):Object.keys(errors).length?"一部未更新":refreshed.tasks?"最終更新 "+clock(refreshed.tasks):"接続中");$("connect").textContent=G.signedIn()?"連携設定":"Google連携";$("sync").hidden=mode!=="google"||G.signedIn();$("sync").disabled=busy||writing;$("add").disabled=writing||busy;
 const e=nextEvent(data.events,now),trip=e?travel(e):null,depart=e&&trip!==null?e.start-(trip+15)*60000:null,minutes=e?Math.max(0,Math.floor(((depart??e.start)-now)/60000)):null,tip=e&&day(e.start)===day(now)?suggestion(data.tasks,minutes??0,now):null;
 const upcoming=nextEvent(data.events.filter(x=>x.start>now),now);
 const departure=upcoming && travel(upcoming)!==null ? upcoming.start-(travel(upcoming)+15)*60000 : null;
 const target=departure>now?departure:upcoming?.start;
 $("orbit").dataset.nextTarget=target||"";
 $("orbit").dataset.nextLabel=departure>now?"次の出発まで":"次の予定まで";
 $("orbit").dataset.completed=mode!=="google"||refreshed.tasks?String(weekly(data.tasks,now).at(-1).n):"";
 document.dispatchEvent(new Event("deskschedule"));
 renderWeek(now);
 $("weekDates").hidden=Boolean(e);
 $("addFirstTask").hidden=dueTasks(data.tasks,now).length>0 || (mode==="google"&&!refreshed.tasks);
 updateDial(e,depart,now);
 $("event").innerHTML=e?'<div class="event-name"><time>'+eventRow(e,now)+'</time><span class="event-title">'+esc(e.title)+'</span></div><div class="meta">'+esc(e.location||"場所の指定なし")+'</div><div class="event-foot"><span class="accent">'+(e.start<=now?"進行中":depart!==null?clock(depart)+" 出発"+(depart<=now?" · 出発時刻を過ぎました":""):"開始 "+clock(e.start))+'</span>'+safeLink(e.meet,"会議に参加")+(e.start>now?'<button class="smallbtn" data-travel="'+data.events.indexOf(e)+'">移動設定</button>':"")+'</div>'+(tip?'<div class="tip">今できること · '+esc(tip.title)+"（"+estimate(tip)+"分）</div>":""):'<p class="empty">'+(mode==="google"&&!refreshed.calendar?"Google連携後に予定を表示します。":mode==="local"?"Google連携で次の予定を表示できます。":"今日・明日の時間指定の予定はありません。")+"</p>";
 $("tasks").innerHTML=taskRows(dueTasks(data.tasks,now).slice(0,3));graph(now);allocation(now);
 const current=data.events.filter(x=>x.start<midnight(now)+DAY&&x.end>midnight(now));$("timeline").innerHTML=current.length?current.map(x=>'<button class="moment" data-event="'+data.events.indexOf(x)+'" aria-current="'+(x===e)+'"><time>'+eventRow(x,now)+'</time><span class="moment-title">'+esc(x.title)+"</span></button>").join(""):'<span class="meta">予定がありません</span>';
 if(mode==="google"){if(!refreshed.tasks){$("trendMetric").textContent="";$("trend").innerHTML='<p class="empty">タスクの取得後に表示します。</p>'}if(!refreshed.calendar){$("allocation").innerHTML='<p class="empty">予定の取得後に表示します。</p>';$("timeline").innerHTML='<span class="meta">予定を未取得</span>'}}
 if(modal==="タスク一覧")showTasks()
}
function showTasks(){const now=deskNow(),due=dueTasks(data.tasks,now),later=data.tasks.filter(t=>!t.completed&&t.due>day(now)),done=data.tasks.filter(t=>t.completed&&day(t.completed)===day(now));openModal("タスク一覧",[["今日・期限超過・期限なし",due],["今後",later],["本日完了",done]].map(([s,l])=>'<p class="task-group">'+s+" · "+l.length+'</p>'+taskRows(l,true)).join(""))}
// Retry reads only. Expired credentials require an explicit Google action.
let retryTimer, retryCount=0;
function resumeGoogle(force=false){
  if(document.hidden||mode!=="google"||busy||writing)return;
  if(!G.signedIn()&&!G.restore(clientId)){
    render();stateMsg("Googleの認証期限が切れました。「再接続」を押してください。");return;
  }
  if(!navigator.onLine){stateMsg("オフライン · 通信復帰時に同期します");return}
  if(force||Object.keys(errors).length||Date.now()-(refreshed.tasks||0)>60000)sync();
}
function scheduleRetry(){
  clearTimeout(retryTimer);
  if(!Object.keys(errors).length){retryCount=0;return}
  if(!G.signedIn()){resumeGoogle();return}
  if(navigator.onLine&&retryCount<3){
    retryTimer=setTimeout(()=>resumeGoogle(true),[5000,15000,60000][retryCount++]);
  }
}
window.addEventListener("online",()=>{retryCount=0;resumeGoogle(true)});
window.addEventListener("pageshow",e=>{if(e.persisted)resumeGoogle()});
async function sync(){if(mode!=="google")return;if(!G.signedIn()){settings();return}if(busy||writing)return;busy=true;const v=version;render();const start=midnight(deskNow());await Promise.all([["calendar",()=>G.readCalendar(start,start+2*DAY)],["tasks",G.readTasks]].map(async([key,fn])=>{try{const result=await fn();if(v!==version)return;if(key==="calendar")data.events=result;else Object.assign(data,result);refreshed[key]=Date.now();delete errors[key]}catch(err){if(v===version)errors[key]=(key==="calendar"?"予定":"タスク")+"："+err.message}}));if(v!==version)return;busy=false;stateMsg(Object.keys(errors).length?Object.values(errors).join(" / "):"同期済み · 今日と明日の予定 "+data.events.length+"件 ／ 未完了タスク "+data.tasks.filter(t=>!t.completed).length+"件");render();scheduleRetry()}
async function settings(incoming=""){
  if(writing || $("dialog").open && modal==="Google連携")return;
  const configuredId=await siteConfig;
  if(document.documentElement.dataset.privacy==="on")return;
  if(!ownerSetup&&!configuredId&&!clientId){
    openModal("Google連携",'<p>Google連携は提供準備中です。この端末ではタスクの追加・完了と集中タイマーを使えます。</p><button id="useLocal" class="primaryaction">この端末で使う</button>');
    $("useLocal").onclick=()=>{changeMode("local");stateMsg("");closeModal()};return;
  }
  const params=new URLSearchParams(location.search);
  const validProject=id=>/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id)||/^\d{6,20}$/.test(id);
  const suggested=params.get("project")||"";
  const project=validProject(suggested)?suggested:localStorage.getItem("desk-project")||"";
  const needsSetup=!clientId;
  const link=(path,label)=>'<a data-cloud="'+path+'" href="https://console.cloud.google.com/'+path+'" rel="noopener" target="_blank">'+label+' ↗</a>';
  openModal("Google連携",`
    <p class="setup-intro">普段使っているGoogleアカウントの予定を表示し、同じアカウントのタスクを追加・完了できます。</p>
    <details id="setup" ${needsSetup?"open":""}><summary>初回のGoogle Cloud設定</summary>
    <ol class="setup-steps">
    <li><b>プロジェクトを作成</b><p>仕事用アカウントで「DAYTONE」を作成するか、使用するプロジェクトを選びます。</p>${link("projectcreate","プロジェクトを作成")}<label class="field">プロジェクトID（任意）<input id="projectId" spellcheck="false" autocapitalize="none" placeholder="例：work-desk-123456"></label><small>入力すると、下の設定リンクに反映します。</small></li>
    <li><b>2つのAPIを有効にする</b><p>それぞれの画面で同じプロジェクトを選び、「有効にする」を押します。</p><div class="inline-links">${link("apis/library/calendar-json.googleapis.com","Calendar API")}${link("apis/library/tasks.googleapis.com","Tasks API")}</div></li>
    <li><b>Googleの同意画面を設定</b><p>アプリ名を「DAYTONE」にし、連絡先を登録。個人Gmailなら「外部」を選び、テストユーザーに使用するメールアドレスを追加します。組織内だけで使うWorkspaceなら「内部」も選べます。</p>
    <div class="inline-links">${link("auth/branding","アプリ情報")}${link("auth/audience","対象・テストユーザー")}${link("auth/scopes","データアクセス")}</div>
    <small>使用するスコープ</small><code>https://www.googleapis.com/auth/calendar.readonly</code><code>https://www.googleapis.com/auth/tasks</code></li>
    <li><b>ウェブ用のクライアントIDを作成</b><p>種類は「ウェブ アプリケーション」。下のURLを「承認済みのJavaScript生成元」に登録します。</p><code id="origin"></code><button id="copyOrigin" class="smallbtn">URLをコピー</button> ${link("auth/clients","クライアント作成")}</li>
    </ol></details>
    <label class="field">ウェブ用 OAuth クライアントID<input id="cid" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="…apps.googleusercontent.com"></label>
    <button class="primaryaction" id="startGoogle">Googleアカウントを接続</button>
    <details><summary>端末に保存したタスク</summary><button class="secondary" id="local">この端末のタスクを開く</button></details>`);
  const dialogBody=$("body"), status=$("modalStatus"), projectInput=$("projectId"), button=$("startGoogle");
  const isCurrent=()=>modal==="Google連携"&&dialogBody.contains(button);
  $("origin").textContent=location.origin;
  $("copyOrigin").onclick=async()=>{
    try{await navigator.clipboard.writeText(location.origin);if(isCurrent())status.textContent="生成元URLをコピーしました。"}
    catch{if(isCurrent())status.textContent="表示されたURLを長押ししてコピーしてください。"}
  };
  projectInput.value=project;
  const updateLinks=()=>{
    const id=projectInput.value.trim(),valid=validProject(id);
    projectInput.setCustomValidity(id&&!valid?"Google CloudのプロジェクトIDを確認してください。":"");
    if(valid||!id)localStorage.setItem("desk-project",id);
    dialogBody.querySelectorAll("[data-cloud]").forEach(a=>{
      const url=new URL(a.dataset.cloud,"https://console.cloud.google.com/");
      if(valid&&a.dataset.cloud!=="projectcreate")url.searchParams.set("project",id);
      a.href=url.href;
    });
  };
  updateLinks();projectInput.oninput=updateLinks;
  const imported=typeof incoming==="string"&&validQRId(incoming);
  $("cid").value=imported?incoming:configuredId||clientId;
  if(imported){
    $("setup").open=false;
    dialogBody.querySelector(".setup-intro").textContent="QRからIDを入力しました。自分のPCで表示したQRであることを確認し、Googleアカウントを接続してください。"+(clientId&&clientId!==incoming?" 接続に成功すると保存済みのIDが変わります。":"");
    const copy=document.createElement("button");
    copy.className="secondary";copy.textContent="ホーム画面版用にIDをコピー";
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText($("cid").value);status.textContent="ホーム画面版で未設定の場合はGoogle連携のID欄に貼り付けてください。"}
      catch{$("cid").select();status.textContent="選択したIDをコピーしてください。"}
    };
    button.after(copy);
  }
  if(mode==="google"&&clientId&&!G.signedIn()){
    $("setup").open=false;
    button.textContent="Googleに再接続";
  }
  if(!ownerSetup){$("setup").hidden=true;$("cid").closest("label").hidden=true}

  G.loadGoogle().then(()=>{googleReady=true}).catch(e=>{if(isCurrent())status.textContent=e.message});
  button.onclick=async()=>{
    const id=$("cid").value.trim();
    if(!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id)){status.textContent="作成したクライアントIDを入力してください。";return}
    const reconnect=!imported&&mode==="google"&&id===clientId&&!G.signedIn();
    if(!googleReady){
      try{await G.loadGoogle();googleReady=true;if(isCurrent())status.textContent="もう一度「Googleアカウントを接続」を押してください。"}
      catch(e){if(isCurrent())status.textContent=e.message}return;
    }
    button.disabled=true;status.textContent="Googleの許可画面で、カレンダーの参照とタスクの管理を許可してください。";
    $("local").disabled=true;$("close").disabled=true;
    const blockCancel=e=>e.preventDefault();$("dialog").addEventListener("cancel",blockCancel);
    try{
      await G.authorize(id,reconnect);
      if(ownerSetup)localStorage.setItem("desk-client",id);clientId=id;
      localStorage.setItem("desk-mode","google");personalMode=mode="google";version++;data=empty();errors={};refreshed={};busy=false;
      closeModal();await sync();
    }catch(e){if(isCurrent())status.textContent=e.message}
    finally{button.disabled=false;if(isCurrent())$("local").disabled=false;$("close").disabled=false;$("dialog").removeEventListener("cancel",blockCancel)}
  };
  $("local").onclick=()=>{changeMode("local");stateMsg("");closeModal()};
}
function addTask(){if(mode==="google"&&(!G.signedIn()||!data.lists.length)){settings();return}openModal("タスク追加",'<form id="form"><label class="field">タスク名<input required maxlength="300" id="title" placeholder="例：パンフの修正確認"></label><label class="field">リスト<select id="list">'+data.lists.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.title)+'</option>').join("")+'</select></label><label class="field">期限<input type="date" id="due"></label><label class="field">見込み時間（分）<input id="duration" type="number" min="1" max="999" step="1" placeholder="15"></label><button class="primaryaction" type="submit">追加する</button></form>');$("due").value=day();$("form").onsubmit=async ev=>{ev.preventDefault();if(writing)return;const title=$("title").value.trim(),due=$("due").value,minutes=$("duration").value,list=$("list").value;if(!title){modalMsg("タスク名を入力してください。");return}const notes=minutes?"目安："+minutes+"分":"";writing=true;const submit=ev.target.querySelector("button");submit.disabled=true;try{if(mode==="google")await G.insertTask(list,{title,notes,...(due?{due:due+"T00:00:00.000Z"}:{})});else{const updated=[...data.tasks,{id:crypto.randomUUID(),title,notes,due,list}];localStorage.setItem("desk-tasks",JSON.stringify(updated));data.tasks=updated}writing=false;closeModal();if(mode==="google")await sync();else render();if(!Object.keys(errors).length)stateMsg("タスクを追加しました。")}catch(e){modalMsg(e.message+" 反映状態を確認してから再度操作してください。")}finally{writing=false;submit.disabled=false}}}
async function complete(t){if(!t||writing||busy||t.completed)return;writing=true;render();try{if(mode==="google")await G.finishTask(t);else{const updated=data.tasks.map(x=>x===t?{...x,completed:new Date().toISOString()}:x);localStorage.setItem("desk-tasks",JSON.stringify(updated));data.tasks=updated}writing=false;if(mode==="google")await sync();else render();if(!Object.keys(errors).length)stateMsg("完了しました。")}catch(e){stateMsg(e.message);modalMsg(e.message)}finally{writing=false;render()}}
function docs(e=nextEvent(data.events,deskNow())){openModal("会議資料",e?'<h3>'+esc(e.title)+'</h3><p class="note">'+eventRow(e,Date.now())+"　"+esc(e.location)+'</p><div class="data-list">'+(e.attachments?.map(a=>'<p>'+safeLink(a.url,a.title)+'</p>').join("")||"この予定に添付資料はありません。")+'</div><div class="inline-links">'+safeLink(e.meet,"会議に参加")+safeLink(e.url,"Googleカレンダーで開く")+'</div>':'<p>資料を表示する予定がありません。</p>')}
function travelForm(e){if(!e)return;openModal("移動時間",'<p>'+esc(e.title)+'</p><p class="note">到着は予定の15分前として、出発時刻を計算します。地図の経路検索は行いません。</p><form id="tripForm"><label class="field">見込み移動時間（分）<input required id="trip" type="number" min="0" max="720" step="1"></label><button class="primaryaction">保存</button><button type="button" id="noTrip" class="secondary">移動なし</button></form>');$("trip").value=travel(e)??"";$("tripForm").onsubmit=ev=>{ev.preventDefault();localStorage.setItem(travelKey(e),String(Number($("trip").value)));closeModal();render()};$("noTrip").onclick=()=>{localStorage.setItem(travelKey(e),"off");closeModal();render()}}
document.addEventListener("click",ev=>{const focusButton=ev.target.closest("[data-task-focus]");if(focusButton){const task=data.tasks[Number(focusButton.dataset.taskFocus)];if(task){if($("dialog").open)closeModal();document.dispatchEvent(new CustomEvent("desktaskfocus",{detail:task.title}))}return}const tr=ev.target.closest("[data-travel]");if(tr)travelForm(data.events[Number(tr.dataset.travel)]);const t=ev.target.closest("[data-task]"),e=ev.target.closest("[data-event]");if(t)complete(data.tasks[Number(t.dataset.task)]);if(e)docs(data.events[Number(e.dataset.event)])});
$("connect").onclick=settings;$("sync").onclick=async()=>{
  if(G.signedIn())return sync();
  await settings();
  if(clientId&&googleReady&&$("dialog").open&&$("startGoogle"))$("startGoogle").click();
};$("allTasks").onclick=showTasks;$("add").onclick=addTask;$("docs").onclick=()=>docs();$("voice").onclick=()=>{openModal("ボイスメモ","");memoPanel($("body"),$("modalStatus")).catch(()=>modalMsg("この端末の録音データを読み込めませんでした。"))};
const nagano={office:"200000",code:"200010",name:"篠ノ井",region:"長野市篠ノ井・長野県北部"};
const jma="https://www.jma.go.jp/bosai/";
async function weatherJSON(path){
  const res=await fetch(jma+path,{signal:AbortSignal.timeout(12000),credentials:"omit",referrerPolicy:"no-referrer"});
  if(!res.ok)throw Error();
  return res.json();
}
function containsPoint(ring,x,y){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
let boundaries;
function locate(){
  return new Promise((ok,fail)=>navigator.geolocation.getCurrentPosition(ok,fail,{timeout:8000,maximumAge:300000})).catch(()=>null);
}
async function currentRegion(position){
  const {coords}=await position;
  // Coordinates stay on the device. Match the point against public forecast boundaries.
  boundaries??=(await weatherJSON("common/const/geojson/class10s.json")).features;
  const match=ring=>containsPoint(ring,coords.longitude,coords.latitude);
  const feature=boundaries.find(({geometry:g})=>{
    if(!g||!["Polygon","MultiPolygon"].includes(g.type))return false;
    const polygons=g.type==="Polygon"?[g.coordinates]:g.coordinates;
    return polygons.some(([outer,...holes])=>match(outer)&&!holes.some(match));
  });
  if(!feature)throw Error();
  const code=String(feature.properties?.code??feature.id).padStart(6,"0");
  if(code===nagano.code)return {...nagano,name:Math.hypot((coords.longitude-138.14)*0.8,coords.latitude-36.58)<0.045?"篠ノ井付近":"長野県北部",region:"現在地・長野県北部"};
  const areas=await weatherJSON("common/const/area.json");
  const area=areas.class10s[code],office=area.parent;
  return {code,office,name:"現在地・"+area.name,region:areas.offices[office].name+" "+area.name};
}
async function weather(position=locate()){
  const el=$("weather");
  let target=nagano;
  try{target=await currentRegion(position)}catch{}
  el.href=jma+"forecast/#area_type=offices&area_code="+target.office;
  el.textContent=target.name+"の天気 ↗";
  el.title=target.region+"の気象庁予報";
  try{
    const [report]=await weatherJSON("forecast/data/forecast/"+target.office+".json");
    const series=report.timeSeries[0],idx=series.timeDefines.findIndex(v=>day(v)===day());
    const desc=series.areas.find(a=>a.area.code===target.code)?.weathers?.[idx]?.replace(/\s+/g,"");
    if(!desc)return;
    el.textContent=target.name+"　"+(desc.startsWith("晴")?"晴れ":desc.startsWith("くも")?"くもり":desc.startsWith("雨")?"雨":desc.slice(0,5));
    el.title+=" · "+desc;
    weatherAt=Date.now();
  }catch{}
}
function tick(){if(day(deskNow())!==displayDay){displayDay=day(deskNow());if(G.signedIn())sync()}render()}
// The Pages CDN returns a UTC Date header with whole-second resolution.
let offset=0,lastCheck=0,checking=false,clockTimer;
const deskNow=()=>Date.now()+offset;
const seconds=n=>String(new Date(n).getUTCSeconds()).padStart(2,"0");
const timeSource=document.createElement("button");
timeSource.type="button";
timeSource.style.cssText="font-size:12px;color:inherit;padding:0 4px;white-space:nowrap";
$("clock").parentElement.querySelector(".clock-caption small").replaceWith(timeSource);
$("clock").style.whiteSpace="nowrap";
function paintClock(n=deskNow()){
  const digits=document.createElement("span");
  digits.style.cssText="font-size:.6em;opacity:.84;letter-spacing:0";
  digits.textContent=":"+seconds(n);
  $("clock").replaceChildren(clock(n),digits);
  $("clock").dateTime=new Date(n).toISOString();
}
function runClock(){
  clearTimeout(clockTimer);
  if(document.hidden)return;
  paintClock();
  clockTimer=setTimeout(runClock,1010-deskNow()%1000);
}
function timeStatus(label){
  timeSource.textContent="JST · "+label;
  timeSource.title="時刻の詳細と再同期";
  if(modal==="時刻の同期"&&$("timeDetails")){
    $("timeDetails").textContent=label+(lastCheck?"　前回の同期 "+clock(lastCheck)+"　端末との差 "+(offset/1000).toFixed(1)+"秒":"");

  }
}
async function syncClock(){
  if(checking||document.hidden)return;
  checking=true;timeStatus("同期中");
  try{
    const start=Date.now(),begin=performance.now();
    const res=await fetch("./icon-180.png?clock="+start,{method:"HEAD",cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(5000)});
    const elapsed=performance.now()-begin,stamp=Date.parse(res.headers.get("Date"));
    if(!res.ok||!Number.isFinite(stamp)||elapsed>2500||Number(res.headers.get("Age"))>0)throw Error();
    offset=Math.round(stamp+500-start-elapsed/2);
    lastCheck=deskNow();
    runClock();tick();
    timeStatus("同期済み");
  }catch{timeStatus(lastCheck?"前回の補正":"端末時刻")}
  finally{checking=false;}
}
timeSource.onclick=()=>{
  const status=timeSource.textContent.slice(6);
  openModal("時刻の同期",'<p id="timeDetails"></p><p>GitHub Pagesの応答時刻で日本時間を補正します。通信状況などにより秒単位の誤差があります。</p>');
  timeStatus(status);
};
document.addEventListener("visibilitychange",()=>{runClock();if(!document.hidden)syncClock()});
window.addEventListener("online",syncClock);
setInterval(syncClock,900000);
if(personalMode==="google")G.restore(clientId);
render();
if(new URLSearchParams(location.search).get("setup")==="google")settings();
if(mode==="google")resumeGoogle(true);
if(mode==="google"&&clientId)G.loadGoogle().then(()=>{googleReady=true}).catch(()=>{});
let firstLocation=locate();
runClock();syncClock();weather(firstLocation);setInterval(()=>{if(!document.hidden)tick()},30000);setInterval(()=>{if(!document.hidden&&G.signedIn())sync();if(!document.hidden&&Date.now()-weatherAt>3600000)weather()},300000);document.addEventListener("visibilitychange",()=>{if(!document.hidden){tick();resumeGoogle()}})

// QR Model 2, version 8-L, byte mode, mask 0. Two 97-byte blocks, 24 parity bytes each.
function qrMatrix(text){
  const bytes=new TextEncoder().encode(text);
  if(bytes.length>192)throw RangeError("QR容量超過");
  const data=[64|(bytes.length>>4)];
  let tail=bytes.length<<4;
  for(const b of bytes){data.push((tail&255)|(b>>4));tail=b<<4}
  data.push(tail&255);
  for(let i=0;data.length<194;i++)data.push(i%2?17:236);
  function mul(x,y){
    let n=0;
    for(;y;y>>=1){if(y&1)n^=x;x=(x<<1)^((x&128)?285:0)}
    return n;
  }
  let gen=[1],root=1;
  for(let i=0;i<24;i++){
    gen.push(0);
    for(let j=gen.length-1;j>0;j--)gen[j]^=mul(gen[j-1],root);
    root=mul(root,2);
  }
  const blocks=[data.slice(0,97),data.slice(97)].map(part=>{
    const ecc=Array(24).fill(0);
    for(const b of part){
      const f=b^ecc.shift();ecc.push(0);
      for(let i=0;i<24;i++)ecc[i]^=mul(f,gen[i+1]);
    }
    return part.concat(ecc);
  });
  const words=blocks[0].flatMap((b,i)=>[b,blocks[1][i]]);
  const m=Array.from({length:49},()=>Array(49).fill(null));
  for(let i=0;i<49;i++)m[i][6]=m[6][i]=1-i%2;
  for(const [x,y] of [[3,3],[45,3],[3,45]]){
    for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
      const d=Math.max(Math.abs(a),Math.abs(b));
      if(m[y+b]&&x+a>=0&&x+a<49)m[y+b][x+a]=+(d!==2&&d!==4);
    }
  }
  for(const [x,y] of [[6,24],[24,6],[24,24],[24,42],[42,24],[42,42]])
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)m[y+b][x+a]=+(Math.max(Math.abs(a),Math.abs(b))!==1);
  for(let i=0;i<18;i++){
    const x=38+i%3,y=Math.floor(i/3);
    m[x][y]=m[y][x]=(0x85bc>>i)&1;
  }
  for(let i=0;i<15;i++){
    const bit=(0x77c4>>i)&1;
    m[i<6?i:i<8?i+1:34+i][8]=bit;
    m[8][i<8?48-i:i===8?7:14-i]=bit;
  }
  m[41][8]=1;
  let k=0,up=true;
  for(let x=48;x>0;x-=2){
    if(x===6)x--;
    for(let j=0;j<49;j++){
      const y=up?48-j:j;
      for(let col=x;col>=x-1;col--)if(m[y][col]===null){
        m[y][col]=((words[k>>3]>>(7-k%8))&1)^+((col+y)%2===0);k++;
      }
    }
    up=!up;
  }
  return m;
}

const setupURL=new URL(location.href);
const fromQR=setupURL.searchParams.get("setup")==="ipad";
const validQRId=id=>/^[0-9]+(?:-[a-zA-Z0-9_-]+)?\.apps\.googleusercontent\.com$/.test(id)&&id.length<=130;
const candidate=fromQR?new URLSearchParams(setupURL.hash.slice(1)).get("client"):"";
const scannedId=validQRId(candidate)?candidate:"";
if(fromQR){
  setupURL.hash="";setupURL.searchParams.delete("setup");
  history.replaceState(null,"",setupURL);
}
function setupCode(){
  const url=new URL("https://miyazk-dev.github.io/DAYTONE/?setup=ipad");
  if(validQRId(clientId))url.hash="client="+clientId;
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  canvas.width=canvas.height=684;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,684,684);
  ctx.fillStyle="#071224";
  qrMatrix(url.href).forEach((row,y)=>row.forEach((bit,x)=>{
    if(bit)ctx.fillRect((x+4)*12,(y+4)*12,12,12);
  }));
  return canvas.toDataURL();
}
const appDisplay=matchMedia("(display-mode: standalone)");
const isPWA=()=>navigator.standalone===true||appDisplay.matches;
const standalone=isPWA();
const versionPanel=document.createElement("section");
versionPanel.innerHTML='<hr><div class="inline-links"><button type="button" class="secondary" id="ipadSetup">iPad用QR</button></div><p id="updateInfo" class="note" role="status"></p>';
$("viewDialog").append(versionPanel);
let registration;
let updatePending=false, switching=false, checkingUpdate=false, lastUpdate=0;
const updateLabel=msg=>{
  $("updateInfo").textContent=msg;
  if($("setupUpdate"))$("setupUpdate").textContent=msg;
};
const qrButton=document.createElement("button");
qrButton.type="button";
qrButton.className="smallbtn";
qrButton.id="showSetupQR";
qrButton.textContent="QRコード";
qrButton.setAttribute("aria-haspopup","dialog");
qrButton.onclick=()=>setupIPad(true);
const refreshButton=document.createElement("button");
refreshButton.id="refreshDesk";refreshButton.type="button";refreshButton.className="smallbtn";
refreshButton.textContent="更新";
refreshButton.title="アプリの更新を確認して予定とタスクを同期";
function updateAppMode(){
  refreshButton.hidden=!isPWA();
  document.documentElement.toggleAttribute("data-pwa",isPWA());
}
updateAppMode();
appDisplay.addEventListener?.("change",updateAppMode);
refreshButton.onclick=async()=>{
  refreshButton.disabled=true;
  try{
    await Promise.all([checkUpdate(true),mode==="google"&&G.signedIn()?sync():null]);
    if(!switching)stateMsg([$("updateInfo").textContent,mode==="google"?(!G.signedIn()?"Googleに再接続してください":Object.keys(errors).length?"Googleの一部を更新できませんでした":busy||writing?"Google更新中":"Google同期済み"):""].filter(Boolean).join(" ／ "));
  }finally{refreshButton.disabled=false}
};
$("openPlan").after(qrButton,refreshButton);
function setupIPad(showCode,position){
  const qr=showCode?'<img width="285" height="285" style="display:block;max-width:100%;height:auto;margin:16px auto" alt="DAYTONE セットアップQR" src="'+setupCode()+'">':"";
  if(showCode){
    const note=validQRId(clientId)?"このPCのGoogleクライアントID入りです。iPadで読み取り、接続先を確認してGoogle連携を許可してください。":"初期設定用です。PCで一度Google連携を完了すると、ID入りのQRに変わります。";
    openModal("iPadセットアップ",qr+"<p>"+note+'</p><p class="note">パスワード、認証トークン、予定は含まれません。</p><button class="primaryaction" id="setupDone">閉じる</button>');
    $("setupDone").onclick=closeModal;
    return;
  }
  const intro=standalone?"ホーム画面から起動しました。学習管理はこのまま使えます。":"Safariの共有メニューから「ホーム画面に追加」を選び、追加したDAYTONEを開いてください。";
  openModal("iPadセットアップ",qr+(showCode?"":position?"<p>現在地に合わせて天気を取得します。</p>":"<p>位置情報を取得できないため、篠ノ井の天気を表示します。</p>")+"<p>"+intro+'</p><p id="setupUpdate" role="status"></p><p class="note">Google連携はホーム画面から初回に設定します。個人データやアカウントはQRで転送されません。</p><button id="setupDone" class="primaryaction">閉じる</button> '+(standalone?'<button id="setupSignIn" class="secondary">Google連携</button>':""));
  $("setupUpdate").textContent=$("updateInfo").textContent;
  $("setupDone").onclick=closeModal;
  if(!showCode){
    const show=document.createElement("button");
    show.type="button";show.className="secondary";show.textContent="QRコード";
    show.onclick=()=>setupIPad(true);
    $("setupDone").after(show);
  }
  if($("setupSignIn"))$("setupSignIn").onclick=()=>{closeModal();setTimeout(()=>settings(),100)};
}
$("ipadSetup").onclick=()=>{$("viewDialog").close();setupIPad(true)};
firstLocation.then(position=>{
firstLocation=null;
if(fromQR){
  if(scannedId){settings(scannedId);return}
  setupIPad(false,position);
}else if(standalone&&!clientId&&!localStorage.getItem("desk-ipad-intro")&&!setupURL.searchParams.has("setup")){
  localStorage.setItem("desk-ipad-intro","1");setupIPad(false,position);
}
});
function applyUpdate(){
  if(!updatePending||switching||document.hidden)return;
  if(writing||busy||recording()||document.querySelector("dialog[open],input:focus,textarea:focus,select:focus,[data-focusing],.is-playing")||$("focusSettings").open){
    updateLabel("新版の準備完了 · 操作が終わると切り替わります");
    return;
  }
  switching=true;location.reload();
}
async function checkUpdate(force=false){
  if(!("serviceWorker" in navigator)){updateLabel("このブラウザはオフライン保存に未対応です");return}
  if(updatePending){applyUpdate();return}
  if(checkingUpdate||document.hidden||(!force&&Date.now()-lastUpdate<60000))return;
  if(!navigator.onLine){updateLabel("オフライン · 通信復帰時に確認します");return}
  checkingUpdate=true;lastUpdate=Date.now();updateLabel("更新を確認中…");
  try{
    const sw=navigator.serviceWorker;
    const existing=registration;
    const reg=registration??=await sw.register("./sw.js",{updateViaCache:"none"});
    if((force||existing||sw.controller)&&!reg.installing&&reg.active)await reg.update();
    if(updatePending)return;
    if(reg.installing){
      const worker=reg.installing;
      updateLabel("オフライン用のデータを保存中…");
      worker.addEventListener("statechange",()=>{
        if(worker.state==="redundant")updateLabel("保存に失敗しました。現在の版を使います");
        if(worker.state==="activated"&&!updatePending)updateLabel("オフライン保存済み");
      });
    }else updateLabel("更新確認済み · "+clock(deskNow()));
  }catch{if(!updatePending)updateLabel("確認できませんでした。通信復帰時に再試行します")}
  finally{checkingUpdate=false}
}
if("serviceWorker" in navigator){
  let controlled=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(!controlled){controlled=true;updateLabel("オフライン保存済み");return}
    updatePending=true;applyUpdate();
  });
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkUpdate()});
  window.addEventListener("online",()=>checkUpdate(true));
  document.addEventListener("close",()=>setTimeout(applyUpdate,300),true);
  window.addEventListener("pageshow",e=>{updateAppMode();if(e.persisted)checkUpdate()});
  setInterval(()=>{if(isPWA()||Date.now()-lastUpdate>=15*60000)checkUpdate()},5*60000);
  setInterval(()=>{if(updatePending)applyUpdate()},5000);
}
checkUpdate();

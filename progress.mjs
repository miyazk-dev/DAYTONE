import {day,DAY} from "./model.mjs";
const $=id=>document.getElementById(id);
const panel=$("planner"), key="daytone-planner-v1", days="日月火水木金土";
const labels=["時間割","課題","定期テスト","学習記録","プロジェクト","バックアップ"];
const todayIndex=()=>new Date(day()).getUTCDay();
const dateOK=s=>typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
const range=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const titleOK=s=>typeof s==="string"&&s.trim()&&s.length<=120;
function validate(data){
  if(!data||!range(data.mode,0,1)||!Array.isArray(data.rows)||
    !data.rows.every(r=>r&&titleOK(r.title)&&range(r.kind,0,4)&&[
      range(r.week,0,6)&&range(r.period,1,12),
      dateOK(r.date)&&typeof r.done==="boolean",
      dateOK(r.date),
      dateOK(r.date)&&range(r.minutes,1,1440),
      range(r.percent,0,100)
    ][r.kind]))throw Error("形式が違います");
  return data;
}
function read(){
  const raw=localStorage.getItem(key);
  return raw===null?{mode:0,rows:[]}:validate(JSON.parse(raw));
}
let state,tab=0;
try{state=read()}catch{alert("学習データを読み込めません。バックアップから復元してください。");state={mode:0,rows:[]}}
function save(next){
  try{
    if(JSON.stringify(read())!==JSON.stringify(state))return alert("別の画面で変更されています。再読み込みしてください。");
    localStorage.setItem(key,JSON.stringify(validate(next)));
  }catch{return alert("保存できません。入力値や空き容量を確認してください。")}
  state=next; digest(); show(tab);
}
function button(text,action,active){
  const b=document.createElement("button");
  b.type="button";b.className="smallbtn";b.textContent=text;b.onclick=action;
  if(active!==undefined)b.setAttribute("aria-pressed",String(active));
  return b;
}
function when(date){
  const n=(Date.parse(date)-Date.parse(day()))/DAY;
  return n===0?"今日":n>0?"あと"+n+"日":-n+"日経過";
}
function info(r){
  switch(r.kind){
    case 0:return days[r.week]+"曜 "+r.period+"限";
    case 1:return r.date+" ・ "+(r.done?"提出済み":r.date<day()?"期限超過":when(r.date));
    case 2:return r.date+" ・ "+when(r.date);
    case 3:return r.date+" ・ "+r.minutes+"分";
    case 4:return r.percent+"%";
  }
}
function sorted(k){
  return state.rows.filter(r=>r.kind===k).sort((a,b)=>{
    if(k===0)return a.week-b.week||a.period-b.period;
    if(k===4)return a.percent-b.percent;
    if(k===1&&a.done!==b.done)return Number(a.done)-Number(b.done);
    return a.date.localeCompare(b.date)*(k===3?-1:1);
  });
}
function digest(){
  $("openPlan").textContent=(state.mode?"自宅":"学校")+" ・ 学習管理";
  const box=$("progressRows");box.replaceChildren();
  const lessons=sorted(0).filter(r=>r.week===todayIndex());
  const task=sorted(1).find(r=>!r.done), exam=sorted(2).find(r=>r.date>=day()),project=sorted(4)[0];
  const minutes=sorted(3).reduce((n,r)=>n+(r.date===day()?r.minutes:0),0);
  const details=[lessons.map(r=>r.period+"限 "+r.title).join("　")||"今日の授業なし",
    task?task.title+" ・ "+info(task):"未提出なし",exam?exam.title+" ・ "+when(exam.date):"予定なし",
    "今日 "+minutes+"分",project?project.title+" ・ "+info(project):"未登録"];
  for(const k of state.mode?[1,3,4,2,0]:[0,1,2,3,4]){
    const b=button(details[k],()=>show(k));b.className="digest";
    const label=document.createElement("b");label.textContent=labels[k];b.prepend(label);box.append(b);
  }
}
function show(k,row=null){
  tab=k;
  panel.innerHTML='<div class="tools"><h2>学習管理</h2><div id="modes"></div><button class="smallbtn" id="planClose">閉じる</button></div><div id="tabs"></div><div id="contentPlan"></div>';
  $("planClose").onclick=()=>panel.close();
  ["学校","自宅"].forEach((name,i)=>$("modes").append(button(name,()=>{tab=i?1:0;save({...state,mode:i})},state.mode===i)));
  labels.forEach((name,i)=>$("tabs").append(button(name,()=>show(i),i===k)));
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  const box=$("contentPlan");
  if(k===5)return backups(box);
  const fields=[
    '<label>曜日<select name="week">'+[1,2,3,4,5,6,0].map(i=>'<option value="'+i+'">'+days[i]+'曜日</option>').join("")+'</select></label><label>時限<input name="period" type="number" min="1" max="12" required></label>',
    '<label>提出期限<input name="date" type="date" required></label>',
    '<label>試験日<input name="date" type="date" required></label>',
    '<label>学習日<input name="date" type="date" required></label><label>時間（分）<input name="minutes" type="number" min="1" max="1440" required></label>',
    '<label>進捗（%）<input name="percent" type="number" min="0" max="100" required></label>'
  ];
  box.innerHTML='<form id="planForm"><label>'+["教科","課題名","テスト名","教科","プロジェクト名"][k]+'<input name="title" maxlength="120" required></label>'+fields[k]+'<button class="primaryaction">'+(row?"更新":"追加")+'</button></form><div id="totals"></div>';
  const form=$("planForm");
  const values=row||{week:todayIndex(),date:day(),percent:0};
  for(const el of form.elements)if(el.name)el.value=values[el.name]??"";
  if(row)form.append(button("取消",()=>show(k)));
  form.onsubmit=e=>{
    e.preventDefault();
    const item={kind:k};
    for(const [name,v] of new FormData(form))item[name]=["title","date"].includes(name)?v.trim():Number(v);
    if(!item.title)return alert("名前を入力してください");
    if(k===1)item.done=row?.done??false;
    if(k===0&&sorted(0).some(r=>r!==row&&r.week===item.week&&r.period===item.period))return alert("登録済みの時限です。編集してください。");
    save({...state,rows:row?state.rows.map(r=>r===row?item:r):[...state.rows,item]});
  };
  const entries=sorted(k);
  if(!entries.length)$("totals").textContent="まだ登録がありません";
  if(k===3){
    const sums=new Map();
    for(const r of entries)sums.set(r.title,(sums.get(r.title)||0)+r.minutes);
    for(const [name,n] of sums){
      const tag=document.createElement("span");tag.textContent=name+" 累計 "+n+"分";$("totals").append(tag);
    }
  }
  for(const r of entries){
    const line=document.createElement("div");line.className="entry tools";
    const detail=document.createElement("div"),title=document.createElement("strong");
    title.textContent=r.title;detail.append(title,document.createElement("br"),info(r));line.append(detail);
    if(k===4){const bar=document.createElement("progress");bar.max=100;bar.value=r.percent;detail.append(bar)}
    if(k===1)line.append(button(r.done?"未提出に戻す":"提出済みにする",()=>save({...state,rows:state.rows.map(x=>x===r?{...x,done:!x.done}:x)})));
    line.append(button("編集",()=>show(k,r)),button("削除",()=>{
      if(confirm(r.title+" を削除しますか？"))save({...state,rows:state.rows.filter(x=>x!==r)});
    }));
    box.append(line);
  }
}

function backups(box){
  box.innerHTML='<p>学習管理の全項目と端末内タスクを保存します。Googleのデータ、音声、集中履歴、外観設定は含みません。ファイルは非公開で保管してください。</p><label class="field">復元するJSON<input type="file" id="restorePlan" accept=".json,application/json"></label>';
  box.prepend(button("JSONを保存",()=>{
    const data={version:1,planner:read(),tasks:JSON.parse(localStorage.getItem("desk-tasks")||"[]")};
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
    a.download="DAYTONE-"+day()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }));
  $("restorePlan").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value="";
    try{
      const data=JSON.parse(await file.text());
      if(data.version!==1||!Array.isArray(data.tasks)||!data.tasks.every(t=>
        t&&typeof t.id==="string"&&typeof t.title==="string"&&typeof t.notes==="string"&&t.list==="local"&&
        (t.due===""||dateOK(t.due))&&(t.completed===undefined||Number.isFinite(Date.parse(t.completed)))))throw Error();
      const plan=validate(data.planner);
      if(!confirm("学習管理 "+plan.rows.length+"件と端末内タスク "+data.tasks.length+"件で現在の内容を置き換えますか？"))return;
      const old=localStorage.getItem(key);
      localStorage.setItem(key,JSON.stringify(plan));
      try{localStorage.setItem("desk-tasks",JSON.stringify(data.tasks))}
      catch(err){if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);throw err}
      location.reload();
    }catch{alert("復元できません。ファイル形式と空き容量を確認してください。")}
  };
}
$("openPlan").onclick=$("progressReload").onclick=()=>show(state.mode?1:0);
document.addEventListener("deskprivacy",()=>panel.close());
let lastDay=day();
function refresh(){
  if(day()!==lastDay){lastDay=day();digest();}
}
setInterval(refresh,30000);
document.addEventListener("visibilitychange",refresh);
digest();
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{$("progressStatus").textContent="オフライン保存に失敗しました。"});


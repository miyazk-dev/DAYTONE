const prefix="daytone:"+self.registration.scope+":", cache=prefix+"6";
const files="./ index.html app.webmanifest icon-180.png icon-192.png icon-512.png graphite.webp concrete.webp style.css studio.css desk.css focus.css planner.css app.mjs config.mjs demo.mjs focus-model.mjs focus.mjs google.mjs memos.mjs model.mjs music-links.mjs music.mjs orbit.mjs progress.mjs".split(" ");
const urls=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener("install",e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files.map(f=>new Request(new URL(f,self.registration.scope),{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cache)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.mode==="navigate")u.search="";
  if(e.request.method==="GET"&&urls.has(u.href))
    e.respondWith(caches.open(cache).then(async c=>(await c.match(u.href))||fetch(e.request)));
});

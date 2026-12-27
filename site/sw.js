// Оболочка читалки работает без сети. Книги лежат в IndexedDB, ими занимается app.js.
const V="kniga-1",BASE=new URL("./",location).pathname,SHELL=["","app.js","parse.js","split.js","style.css","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png"].map(x=>BASE+x),LIST=BASE+"books/index.json"; // списка книг может не быть
addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"})))).then(()=>skipWaiting()))});
addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()))});
addEventListener("fetch",e=>{
  const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  const key=e.request.mode==="navigate"?BASE:u.pathname;if(!SHELL.includes(key)&&key!==LIST)return;
  e.respondWith((async()=>{const c=await caches.open(V),old=await c.match(key);
    const net=fetch(e.request).then(r=>{if(r.ok&&!r.redirected)c.put(key,r.clone());return r});
    if(!old)return net;
    // свежая версия, если сеть ответила за 2,5 с; иначе сохранённая
    return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),2500))])})())});

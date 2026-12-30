/* Funciona sin internet: primero la red (máximo 4 s), si no responde, la copia guardada. */
const CACHE='sf-v1';
const SHELL=['./','index.html','styles.css?v=1','app.js?v=1','qr.js?v=1','manifest.webmanifest','data/viaje.enc.json','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
// Solo borra cachés viejos de ESTA app: Finanzas vive en el mismo dominio.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('sf-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const copia=()=>caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||caches.open(CACHE).then(c=>e.request.mode==='navigate'?c.match('index.html'):Response.error()));
  const red=fetch(e.request).then(r=>{if(r.ok){const k=r.clone();const key=u.pathname.endsWith('viaje.enc.json')?'data/viaje.enc.json':e.request;caches.open(CACHE).then(c=>c.put(key,k));}return r;});
  e.respondWith(Promise.race([red,new Promise((_,x)=>setTimeout(()=>x(new Error('lento')),4000))]).catch(copia));
});

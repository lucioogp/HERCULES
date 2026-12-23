/* HERCULES · funciona sin conexión: guarda la app y la actualiza en segundo plano */
const CACHE='hercules-v1';
const SHELL=['./','index.html','moves.js','rules.js','gen.js','gen-year.js','coach.js','timer.js','store.js','seed.js','config.js','vendor/supabase.js','manifest.webmanifest','icons/icon-192.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  const font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(u.origin!==location.origin&&!font)return; /* Supabase y el resto: siempre a la red */
  /* la página y el código: primero la red (así ves siempre la última versión) y, sin conexión, la copia guardada */
  const fresh=r.mode==='navigate'||/\.(html|js|webmanifest)$/.test(u.pathname)||u.pathname.endsWith('/');
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(fresh&&!font){try{const res=await fetch(r,{cache:'no-cache'});if(res.ok)c.put(r,res.clone());return res}catch(err){return(await c.match(r,{ignoreSearch:true}))||Response.error()}}
    const hit=await c.match(r,{ignoreSearch:true});
    const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>hit);
    return hit||net}))});

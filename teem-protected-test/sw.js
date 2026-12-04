const CACHE_PREFIX="alkrad-pwa-protected-test-v1-teem-",CACHE=CACHE_PREFIX+"add0141806f83545d5f551f7";
const FILES=["vault.js", "protected-backup.js", "session-lock.js", "index.html", "engine.js", "preview.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
const allowed=new Set(FILES.map(x=>new URL(x,self.registration.scope).href));
const HOME=new URL('index.html',self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(CACHE_PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url),scope=new URL(self.registration.scope);
 if(r.method!=='GET'||u.origin!==scope.origin)return;
 let key=u.href;
 if(r.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===new URL(HOME).pathname))key=HOME;
 if(!allowed.has(key))return;
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(key))||new Response('Preview asset unavailable',{status:503})));
});

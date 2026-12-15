// Save only an explicitly selected language and its public reading resources.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const pending=new Map();
const names=async lang=>(await caches.keys()).filter(k=>k.startsWith('putuo-daily-'+lang+'-'));
async function save(lang){
 const {files,key}=bundles[lang];
 const cache=await caches.open(key);
 await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})));
 for(const id of await names(lang)) if(id!==key)await caches.delete(id);
 return true;
}
async function stored(lang){
 const keys=(await names(lang)).reverse();
 for(const key of keys){
  if(await caches.match(bundles[lang].start,{cacheName:key}))return key;
 }
}
self.addEventListener('message',event=>{
 const {lang,action}=event.data||{};
 if(!['th','zh'].includes(lang)||!event.ports[0])return;
 event.waitUntil((async()=>{
  let result=false;
  try{
   if(action==='save'){
    if(!pending.has(lang))pending.set(lang,save(lang).finally(()=>pending.delete(lang)));
    result=await pending.get(lang);
   }else if(action==='status') result=!!(await stored(lang));
  }finally{event.ports[0].postMessage(result)}
 })().catch(()=>{}));
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 const path=url.pathname;
 const nav=req.mode==='navigate';
 if(nav && !['/','/zh','/daily','/zh/daily','/visit','/zh/visit','/calendar','/zh/calendar'].includes(path))return;
 if(!nav&&!Object.values(bundles).some(b=>b.files.includes(path))&&!path.startsWith('/_astro/'))return;
 const lang=path.startsWith('/zh')?'zh':'th';
 event.respondWith((async()=>{
  if(!nav){
   if(!path.startsWith('/_astro/')){try{return await fetch(req)}catch{}}
   for(const k of await caches.keys()){
    if(!k.startsWith('putuo-daily-'))continue;
    const hit=await caches.match(path,{cacheName:k});
    if(hit)return hit;
   }
   return fetch(req);
  }
  try{return await fetch(req)}
  catch(err){
   const key=await stored(lang);
   if(!key)throw err;
   if(path!==bundles[lang].start)return Response.redirect(new URL(bundles[lang].start+(path.endsWith('visit')?'#save':path.endsWith('calendar')?'#lunar':''),url).href);
   return caches.match(path,{cacheName:key});
  }
 })());
});

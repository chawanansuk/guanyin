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

// Cache only published pages and static assets explicitly requested by the visitor.
const prefix='putuo-read-v1-';
const marker='/offline-index.json';
async function present(){
 for(const name of (await caches.keys()).reverse()){
  if(!name.startsWith(prefix))continue;
  const store=await caches.open(name);
  if(await store.match(marker))return store
 }
}
let busy=false;
async function handle(kind,port){
 const reply=(state,extra={})=>port.postMessage({state,...extra});
 if(kind==='status'){reply((await present())?'ready':'empty');return}
 if(busy){reply('busy');return}
 busy=true;
 let temp;
 try{
  if(kind==='remove'){
   for(const name of await caches.keys())if(name.startsWith(prefix))await caches.delete(name);
   reply('removed');return
  }
  if(kind!=='prepare')return;
  const manifest=await fetch(marker,{cache:'no-store',credentials:'omit'});
  if(!manifest.ok)throw Error();
  const {urls,version}=await manifest.clone().json();
  if(!/^[a-f0-9]{16}$/.test(version)||!Array.isArray(urls))throw Error();
  const name=prefix+version;
  const current=await caches.open(name);
  if(await current.match(marker)){reply('ready');return}
  temp=name;
  let done=0;
  for(let i=0;i<urls.length;i+=6){
   const batch=await Promise.allSettled(urls.slice(i,i+6).map(async path=>{
    const url=new URL(path,self.location.origin);
    if(url.origin!==self.location.origin||url.search||url.hash)throw Error();
    const res=await fetch(path,{cache:'reload',credentials:'omit',redirect:'error'});
    if(!res.ok||res.status!==200||(!path.includes('.')&&!res.headers.get('content-type')?.includes('text/html')))throw Error();
    await current.put(path,res)
   }));
   if(batch.some(x=>x.status==='rejected'))throw Error();
   done+=batch.length;reply('progress',{done,total:urls.length})
  }
  await current.put(marker,manifest);temp=null;
  for(const old of await caches.keys())if(old.startsWith(prefix)&&old!==name)await caches.delete(old);
  reply('ready')
 }catch{if(temp)await caches.delete(temp);reply('error')}
 finally{busy=false}
}
self.addEventListener('message',e=>{
 const port=e.ports[0];
 if(port&&['status','prepare','remove'].includes(e.data))e.waitUntil(handle(e.data,port).catch(()=>port.postMessage({state:'error'})))
});
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/_vercel/')||url.pathname.startsWith('/admin')||(!['document','script','style','image','font','audio','manifest'].includes(req.destination)&&url.pathname!==marker))return;
 const path=url.pathname;
 e.respondWith(fetch(req).catch(async()=>{
  const store=await present();
  if(store){
   const actual=path.replace(/^\/images\/pang\/(pang-\d\d|shrine-exterior|shrine-altar)-\d+\.webp$/,'/images/pang/$1-480.webp').replace(/^\/images\/pang\/shrine-altar-row-\d+\.webp$/,'/images/pang/shrine-altar-row-1759.webp');
   const hit=await store.match(actual);
   if(hit){
    const range=req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
    if(range&&req.destination==='audio'){
     const blob=await hit.blob(),from=Number(range[1]),to=range[2]?Math.min(+range[2],blob.size-1):blob.size-1;
     if(from>to)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
     return new Response(blob.slice(from,to+1),{status:206,headers:{'Content-Type':blob.type,'Content-Range':'bytes '+from+'-'+to+'/'+blob.size,'Content-Length':String(to-from+1),'Accept-Ranges':'bytes'}})
    }
    return hit
   }
  }
  if(req.mode!=='navigate'){
   for(const k of await caches.keys()){
    if(!k.startsWith('putuo-daily-'))continue;
    const match=await caches.match(path,{cacheName:k});if(match)return match
   }
  }else if(['/','/zh','/daily','/zh/daily','/visit','/zh/visit','/calendar','/zh/calendar'].includes(path)){
   const lang=path.startsWith('/zh')?'zh':'th',key=await stored(lang);
   if(key){
    if(path===bundles[lang].start)return caches.match(path,{cacheName:key});
    return Response.redirect(new URL(bundles[lang].start+(path.endsWith('visit')?'#save':path.endsWith('calendar')?'#lunar':''),url).href)
   }
  }
  if(req.mode==='navigate')return new Response('<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ผู่โถว</title><body style="padding:24px;color:#641933;background:#fff8e9;font:20px/1.8 sans-serif"><h1>ยังเปิดหน้านี้ไม่ได้</h1>โปรดเชื่อมต่ออินเทอร์เน็ตอีกครั้ง'+(store?'<p><a href="/here">ผังตำหนัก</a> · <a href="/walk">เดินไหว้</a> · <a href="/worship/prayers">บทสวด</a></p>':'')+'</body></html>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}});
  return Response.error()
 }))
});

import {todayBangkok,thaiDate,isoDate} from './format';
const root=document.querySelector<HTMLElement>('[data-daily]')!;
const zh=root.dataset.lang==='zh',prefix=zh?'/zh':'';
const q=<T extends HTMLElement=HTMLElement>(key:string)=>root.querySelector<T>('[data-'+key+']')!;
const entries=Array.from(root.querySelectorAll<HTMLTemplateElement>('template[data-entry]'));
const choice=q<HTMLSelectElement>('choice'),pane=q('text'),start=q('start'),pace=q<HTMLSelectElement>('pace');
const query=new URL(location.href).searchParams.get('pang');
let current='',selected=query||'',running=false,frame=0,last=0,pos=0;
const room=q<HTMLDialogElement>('room'),focus=q('focus'),reader=pane.parentElement!;
const tally=new Map<string,number>();
function count(delta:number){
 const slug=choice.value;
 const n=Math.max(0,(tally.get(slug)||0)+delta);
 tally.set(slug,n);q('rounds').textContent=String(n);
 q<HTMLButtonElement>('minus').disabled=n===0;
}
q('plus').onclick=()=>{count(1);reset()};
q('minus').onclick=()=>count(-1);
function expand(open:boolean){
 halt();const y=pane.scrollTop;
 if(open){room.append(reader);room.showModal()}else room.after(reader);
 focus.setAttribute('aria-pressed',String(open));
 focus.textContent=open?(zh?'關閉':'ออกจากเต็มจอ'):(zh?'全螢幕':'เต็มหน้าจอ');
 pane.scrollTop=y;focus.focus({preventScroll:true})
}
focus.onclick=()=>room.open?room.close():expand(true);
room.onclose=()=>expand(false);
function halt(){
 running=false;
 cancelAnimationFrame(frame);
 start.textContent=zh?'開始':'เริ่มเลื่อน';
}
function animate(t:number){
 if(!running)return;
 if(last)pos+=Math.min(t-last,100)*Number(pace.value)/1000;
 last=t;
 pane.scrollTop=pos;
 if(pane.scrollTop+pane.clientHeight>=pane.scrollHeight-1){
  halt();q('end').hidden=false;start.textContent=zh?'重新開始':'เริ่มใหม่';return;
 }
 frame=requestAnimationFrame(animate);
}
function reset(){halt();pane.scrollTop=0;q('end').hidden=true;}
function render(slug:string){
 const item=entries.find(t=>t.dataset.entry===slug);
 if(!item)return;
 choice.value=slug;count(0);
 pane.replaceChildren(item.content.querySelector('article')!.cloneNode(true));reset();
 const url=new URL(location.href);
 if(selected)url.searchParams.set('pang',slug);else url.searchParams.delete('pang');
 history.replaceState(history.state,'',url);
 document.querySelectorAll<HTMLAnchorElement>('a.lang__item').forEach(a=>{a.search=url.search;a.hash=url.hash});
}
function today(){
 const day=todayBangkok(),index=Math.floor(+day/86400000)%entries.length;
 const template=entries[index]!,slug=template.dataset.entry!;
 if(current===slug)return;
 const initial=!current;
 current=slug;
 const label=template.content.querySelector('h3')!.textContent!;
 q('name').textContent=label;
 q('idea').textContent=template.content.querySelector('p')!.textContent;
 q('day').textContent=zh?isoDate(day):thaiDate(day);
 q('art').hidden=template.dataset.illustrated!=='1';
 const img=q<HTMLImageElement>('image');
 img.alt=label;img.src='/images/pang/'+template.dataset.photo+'-480.webp';
 q<HTMLAnchorElement>('more').href=prefix+'/33-pang/'+slug;
 if(initial){
  if(!entries.some(t=>t.dataset.entry===selected))selected='';
  render(selected||current);
 }else if(!selected&&!running&&pane.scrollTop===0)render(current);
}
today();
setInterval(today,30000);
window.addEventListener('pageshow',today);
choice.onchange=()=>{selected=choice.value;render(selected)};
q('today').onclick=()=>{selected='';render(current)};
start.onclick=()=>{
 if(running){halt();return}
 if(pane.scrollTop+pane.clientHeight>=pane.scrollHeight-1)reset();
 q('end').hidden=true;
 document.dispatchEvent(new Event('putuo:recite'));
 running=true;pos=pane.scrollTop;last=0;start.textContent=zh?'暫停':'หยุดชั่วคราว';
 frame=requestAnimationFrame(animate);
};
q('size').onclick=()=>{halt();q('size').setAttribute('aria-pressed',String(pane.classList.toggle('big')))};
q('back').onclick=reset;
for(const name of ['pointerdown','wheel','keydown'])pane.addEventListener(name,halt,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)halt();else today()});
window.addEventListener('pagehide',halt);

const notice=()=>{q('offline').hidden=navigator.onLine};
notice();window.addEventListener('offline',notice);window.addEventListener('online',notice);
const install=q('install'),save=q<HTMLButtonElement>('save'),result=q('result');
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();install.hidden=false;
 install.onclick=async()=>{
  install.hidden=true;
  await (e as Event & {prompt:()=>Promise<unknown>}).prompt();
 };
});
window.addEventListener('appinstalled',()=>{install.hidden=true});
const unavailable=zh?'目前無法下載，請再試一次。':'ยังบันทึกไม่ได้ โปรดเช็กอินเทอร์เน็ตและพื้นที่ว่างแล้วลองอีกครั้ง';
const saved=zh?'已下載本頁，可在此裝置閱讀。':'บันทึกหน้านี้แล้ว เปิดได้ในเบราว์เซอร์เดิมบนเครื่องนี้';
if('serviceWorker' in navigator && window.isSecureContext){
 const reg=navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
 function send(action:string){
  return new Promise<boolean>((resolve,reject)=>{
   const channel=new MessageChannel();
   const timeout=window.setTimeout(()=>reject(new Error('timeout')),90000);
   channel.port1.onmessage=e=>{clearTimeout(timeout);channel.port1.close();resolve(e.data===true)};
   navigator.serviceWorker.ready.then(r=>r.active?.postMessage({action,lang:zh?'zh':'th'},[channel.port2])).catch(reject);
  });
 }
 reg.then(()=>send('status')).then(ok=>{if(ok&&!save.disabled)result.textContent=saved}).catch(()=>{result.textContent=unavailable});
 save.onclick=async()=>{
  save.disabled=true;result.textContent=zh?'下載中…':'กำลังบันทึกหน้านี้…';
  try{await reg;result.textContent=await send('save')?saved:unavailable}
  catch{result.textContent=unavailable}finally{save.disabled=false}
 };
}else{
 save.hidden=true;
 result.textContent=zh?'此瀏覽器不支援下載本頁。':'เบราว์เซอร์นี้ยังไม่รองรับการบันทึกหน้าเว็บออฟไลน์';
}

import { makePrayerCard } from './prayer-card';
export type Work={slug:string; no:string; th:string; cn:string; py:string; label:string; prayer:string; image:string; art:boolean; path:string};
const hall=document.querySelector<HTMLElement>('[data-museum]')!;
const q=<T extends HTMLElement=HTMLElement>(key:string)=>hall.querySelector<T>('[data-'+key+']')!;
const works:Work[]=JSON.parse(hall.dataset.works!);
const zh=hall.dataset.lang==='zh';
const pane=q('window'), img=q<HTMLImageElement>('portrait'),pick=q<HTMLSelectElement>('pick');
const modal=hall.querySelector('dialog')!;
let idx=0,scale=1,x=0,y=0,objectUrl='',renderId=0;
const clamp=(v:number,n:number)=>Math.max(-n,Math.min(n,v));
function zoom(level:number,px=0,py=0) {
  const s=Math.max(1,Math.min(5,level));
  x=clamp(px-(px-x)*s/scale,(s-1)*pane.clientWidth/2);
  y=clamp(py-(py-y)*s/scale,(s-1)*pane.clientHeight/2);
  scale=s;
  pane.classList.toggle('enlarged',s>1);
  img.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  q('restore').textContent=Math.round(scale*100)+'%';
  q<HTMLButtonElement>('minus').disabled=s===1;
  q<HTMLButtonElement>('plus').disabled=s===5;
}
const focus=q('screen');
focus.hidden=false;
function immersive(on:boolean){
  hall.classList.toggle('immersive',on);
  focus.setAttribute('aria-pressed',String(on));
  focus.setAttribute('aria-label',on?(zh?'返回':'กลับจากเต็มจอ'):(zh?'全螢幕':'เต็มหน้าจอ'));
  zoom(1);
}
focus.onclick=()=>{
  const on=!hall.classList.contains('immersive');
  immersive(on);
  if(on && hall.requestFullscreen && document.fullscreenEnabled) hall.requestFullscreen().catch(()=>{});
  if(!on && document.fullscreenElement===hall) document.exitFullscreen().catch(()=>{});
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement) immersive(false)});
window.addEventListener('resize',()=>zoom(scale));
q('plus').onclick=()=>zoom(scale+.5);
q('minus').onclick=()=>zoom(scale-.5);
q('restore').onclick=()=>zoom(1);
function show(n:number){
  idx=(n+works.length)%works.length;
  const w=works[idx]!;
  pick.value=w.slug;
  const keep=q('bookmark');
  keep.dataset.bookmark=w.slug;
  keep.dataset.name=zh?w.cn:w.th;
  window.dispatchEvent(new Event('putuo:mount'));
  img.onload=()=>{
    if(!document.documentElement.hasAttribute('data-still')&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
      img.animate([{opacity:.5},{opacity:1}],{duration:280,easing:'ease-out'});
  };
  zoom(1);
  img.alt=(w.art?(zh?'示意圖 · ':'ภาพประกอบ · '):'')+(zh?w.cn:w.th);
  q('art').hidden=!w.art;
  q('error').hidden=true;
  img.onerror=()=>{ q('error').hidden=false; };
  img.src=w.image;
  q('main').textContent=zh?w.cn:w.th;
  q('other').textContent=zh?w.th:w.cn;
  q('py').textContent=w.py;
  q('plaque').textContent=w.no+' / '+works.length+(w.label?' · '+w.label:'');
  q('verse').textContent=w.prayer;
  q('card').hidden=!w.prayer;
  q<HTMLAnchorElement>('read').href=w.path;
  q<HTMLAnchorElement>('language').hash=w.slug;
  history.replaceState(history.state,'','#'+w.slug);
}
let timer=0;
const tour=q('tour');
function autoplay(on:boolean){
 window.clearInterval(timer);timer=0;
 tour.setAttribute('aria-pressed',String(on));
 tour.textContent=on?(zh?'暫停':'หยุดชมชั่วคราว'):(zh?'自動播放':'ชมต่อเนื่อง');
 if(on)timer=window.setInterval(()=>{
  if(document.hidden||modal.open||scale>1){autoplay(false);return}
  show(idx+1)
 },10000);
}
tour.onclick=()=>{zoom(1);autoplay(!timer)};
hall.addEventListener('pointerdown',e=>{if(timer&&!tour.contains(e.target as Node))autoplay(false)},true);
document.addEventListener('keydown',e=>{if(timer&&e.target!==tour)autoplay(false)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer)autoplay(false)});
pick.onchange=()=>show(pick.selectedIndex);
q('prev').onclick=()=>show(idx-1);
q('next').onclick=()=>show(idx+1);
document.addEventListener('keydown',e=>{
  if(modal.open||e.target===pick||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='ArrowLeft')show(idx-1);
  if(e.key==='ArrowRight')show(idx+1);
  if(e.key==='+'||e.key==='=')zoom(scale+.5);
  if(e.key==='-')zoom(scale-.5);
  if(e.key==='0')zoom(1);
  if(e.key==='Escape') { if(hall.classList.contains('immersive')) immersive(false);else zoom(1); }
});
type Point={x:number,y:number};
const fingers=new Map<number,Point>();
let start:Point,previous:Point,pinch=0,dragged=false;
const point=(e:PointerEvent)=>({x:e.clientX,y:e.clientY});
function distance(){
 const [a,b]=Array.from(fingers.values());
 return Math.max(1,Math.hypot(a!.x-b!.x,a!.y-b!.y));
}
function zoomAt(s:number,cx:number,cy:number){
 const rect=pane.getBoundingClientRect();
 zoom(s,cx-rect.left-rect.width/2,cy-rect.top-rect.height/2);
}
pane.onpointerdown=e=>{
 if(e.button!==0||fingers.size>=2)return;
 pane.setPointerCapture(e.pointerId);
 fingers.set(e.pointerId,point(e));
 if(fingers.size===1){start=previous=point(e);dragged=false}
 else {pinch=distance();dragged=true}
};
pane.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return;
 fingers.set(e.pointerId,point(e));
 if(fingers.size===2){
  const [a,b]=Array.from(fingers.values());
  const next=distance();
  if(pinch>0)zoomAt(scale*next/pinch,(a!.x+b!.x)/2,(a!.y+b!.y)/2);
  pinch=next;
 }else if(scale>1){
  x+=e.clientX-previous.x;y+=e.clientY-previous.y;
  if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)dragged=true;
  zoom(scale);
 }
 previous=point(e);
};
function finish(e:PointerEvent){
 if(!fingers.delete(e.pointerId))return;
 if(fingers.size){previous=Array.from(fingers.values())[0]!;dragged=true;return}
 if(dragged||e.type!=='pointerup')return;
 const dx=e.clientX-start.x,dy=e.clientY-start.y;
 if(scale===1&&Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.25)show(idx+(dx<0?1:-1));
 else if(Math.hypot(dx,dy)<7)zoomAt(scale===1?2:1,e.clientX,e.clientY);
}
pane.onpointerup=finish;
pane.onpointercancel=finish;
pane.onlostpointercapture=finish;
const preview=q<HTMLImageElement>('preview'),download=q<HTMLAnchorElement>('download'),share=q('share');
const message=q('message');
function cleanup(){
 renderId++;
 if(objectUrl)URL.revokeObjectURL(objectUrl);
 objectUrl='';
 preview.removeAttribute('src');
 download.removeAttribute('href');
 share.onclick=null;
 preview.hidden=download.hidden=share.hidden=true;
}
async function card(){
 cleanup();
 const seq=renderId;
 const w=works[idx]!;
 if(!w.prayer)return;
 if(!modal.open)modal.showModal();
 message.textContent=zh?'準備中…':'กำลังจัดวางการ์ด…';
 const link=new URL(location.pathname+'?card='+encodeURIComponent(w.slug),hall.dataset.site).href;
 history.replaceState(history.state,'','#card/'+w.slug);
 const manual=q<HTMLInputElement>('manual-link');
 manual.hidden=true;
 manual.value=link;
 q('copy-link').onclick=async()=>{
  try{
   await navigator.clipboard.writeText(link);
   if(renderId===seq)message.textContent=zh?'已複製連結':'คัดลอกลิงก์การ์ดแล้ว';
  }catch{
   if(renderId!==seq)return;
   manual.hidden=false;
   manual.select();
   message.textContent=zh?'請手動複製':'เลือกลิงก์แล้ว กดคัดลอกได้เลย';
  }
 };
 q<HTMLAnchorElement>('line').href='https://social-plugins.line.me/lineit/share?url='+encodeURIComponent(link);
 q<HTMLAnchorElement>('fb').href='https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(link);
 try{
  await img.decode();
  const blob=await makePrayerCard(w,img,zh);
  if(seq!==renderId)return;
  const filename='putuo-'+w.no+'-'+w.slug+'-'+(zh?'zh':'th')+'.png';
  objectUrl=URL.createObjectURL(blob);
  preview.src=download.href=objectUrl;
  download.download=filename;
  preview.alt=(zh?w.cn:w.th)+' · '+w.prayer;
  preview.hidden=download.hidden=false;
  document.dispatchEvent(new Event('putuo:card'));
  message.textContent='';
  if(typeof File==='function'&&navigator.canShare){
   const data={files:[new File([blob],filename,{type:blob.type})]};
   if(navigator.canShare(data)){
    share.hidden=false;
    share.onclick=async()=>{try{await navigator.share(data)}catch(e){
     if((e as Error).name!=='AbortError')message.textContent=zh?'請下載圖片':'กรุณาบันทึกภาพแล้วแชร์จากเครื่อง';
    }};
   }
  }
 }catch{if(seq===renderId)message.textContent=zh?'請再試一次':'สร้างภาพไม่ได้ กรุณาปิดแล้วลองใหม่อีกครั้ง'}
}
q('card').onclick=card;
q('close').onclick=()=>modal.close();
modal.onclose=()=>{
 cleanup();
 if(location.hash.startsWith('#card/'))history.replaceState(history.state,'','#'+works[idx]!.slug);
};
function openHash(){
 const requested=new URLSearchParams(location.search).get('card');
 const hash=location.hash.slice(1)||(requested?'card/'+requested:''),want=hash.startsWith('card/');
 if(requested)history.replaceState(history.state,'',location.pathname+location.hash);
 const i=works.findIndex(w=>w.slug===(want?hash.slice(5):hash));
 if(modal.open&&!want)modal.close();
 show(Math.max(i,0));
 if(want&&i>=0)void card();
}
window.addEventListener('hashchange',openHash);
openHash();

import {bookmarks} from './visitor';
import {todayBangkok} from './format';
import {makePrayerCard} from './prayer-card';
import type {Work} from './museum';
const root=document.querySelector<HTMLElement>('[data-reflect]')!;
const q=<T extends HTMLElement=HTMLElement>(k:string)=>root.querySelector<T>('[data-'+k+']')!;
const works:(Work&{name:string;idea:string})[]=JSON.parse(root.dataset.items!);
const en=root.dataset.locale==='en',zh=root.dataset.locale==='zh';
const dialog=root.querySelector('dialog')!,select=q<HTMLSelectElement>('select');
const day=()=>Math.floor(+todayBangkok()/86400000)%works.length;
let index=day(),manual=false;
function show(i:number){
 if(!works[i])return;
 index=i;
 const w=works[i]!;
 select.value=w.slug;
 const img=q<HTMLImageElement>('portrait');
 img.src=w.image;img.alt=w.name;
 root.querySelector('figcaption')!.hidden=!w.art;
 q('idea').textContent=w.idea;
 const detail=q<HTMLAnchorElement>('detail');
 detail.textContent=w.name;detail.href=w.path;
 Object.assign(q('bookmark').dataset,{bookmark:w.slug,name:w.name});
 window.dispatchEvent(new Event('putuo:mount'));
}
const shelf=q('shelf');
function sync(){
 const ids=bookmarks();
 const list=works.filter(w=>ids.has(w.slug));
 q('count').textContent=String(list.length);
 shelf.replaceChildren(...list.map(w=>{
  const button=document.createElement('button');
  button.type='button';button.textContent=w.name;
  button.onclick=()=>{
   manual=true;show(works.indexOf(w));
   q('detail').focus({preventScroll:true});root.scrollIntoView({block:'start'});
  };
  return button;
 }));
}
window.addEventListener('putuo:saved',sync);
select.onchange=()=>{manual=true;show(select.selectedIndex)};
let bag:number[]=[];
q('draw').onclick=()=>{
 manual=true;
 if(!bag.some(i=>i!==index))bag=works.map((_,i)=>i).filter(i=>i!==index);
 const candidates=bag.filter(i=>i!==index);
 const next=candidates[Math.floor(Math.random()*candidates.length)]!;
 bag.splice(bag.indexOf(next),1);show(next);
};
const proof=q<HTMLImageElement>('proof'),greeting=q<HTMLSelectElement>('greeting');
const download=q<HTMLAnchorElement>('download'),share=q<HTMLButtonElement>('share');
let version=0,uri='',file:File|undefined;
function clear(){
 version++;
 if(uri)URL.revokeObjectURL(uri);
 uri='';file=undefined;
 proof.hidden=download.hidden=share.hidden=true;
 proof.removeAttribute('src');download.removeAttribute('href');
}
async function draw(){
 clear();
 const id=version,w=works[index]!,message=greeting.value;
 q('status').textContent=en?'Preparing image…':zh?'製作中…':'กำลังสร้างภาพ…';
 try{
  const photo=new Image();photo.src=w.image;await photo.decode();
  const blob=await makePrayerCard({...w,prayer:message},photo,zh,en);
  if(id!==version||!dialog.open)return;
  uri=URL.createObjectURL(blob);
  proof.src=download.href=uri;proof.alt=w.name+' · '+message;
  download.download='Putuo-'+w.slug+'-'+(greeting.selectedIndex+1)+'.png';
  proof.hidden=download.hidden=false;q('status').textContent='';
  if(typeof File!=='undefined'&&navigator.canShare&&navigator.share){
   file=new File([blob],download.download,{type:'image/png'});
   share.hidden=!navigator.canShare({files:[file]});
  }
 }catch{
  if(id===version)q('status').textContent=en?'Unable to prepare the image. Please try again.':zh?'請稍後再試。':'สร้างภาพไม่สำเร็จ กรุณาลองอีกครั้ง';
 }
}
share.onclick=async()=>{
 if(!file)return;
 try{await navigator.share({files:[file]})}
 catch(e){if((e as Error).name!=='AbortError')q('status').textContent=en?'Please download the image instead.':zh?'請下載圖片。':'โปรดกดบันทึกภาพแล้วแนบในแชต'}
};
q('create').onclick=()=>{dialog.showModal();dialog.scrollTop=0;draw()};
q('close').onclick=()=>dialog.close();
dialog.onclose=()=>{clear();refresh()};
greeting.onchange=draw;
function refresh(){if(!manual&&!dialog.open&&day()!==index)show(day())}
window.addEventListener('pageshow',refresh);
setInterval(refresh,30000);
root.querySelectorAll<HTMLElement>('.bar,.reading .tools').forEach(el=>el.hidden=false);
show(index);

import {bookmarks} from './visitor';
import {todayBangkok} from './format';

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
 const practices=en?['Today, listen to someone without interrupting.','Take three calm breaths before replying.','Offer a small kindness to someone nearby.','Thank someone for one specific thing they did.','Make time to rest without rushing.','Check in on someone who may feel alone.','Let someone else go first today.']:zh?['今日，先用心聽。','安心，慢慢呼吸。','今日，與人為善。','心存感恩。','讓身心安穩。','關心家人。','以慈悲心待人。']:['วันนี้ลองฟังคนใกล้ตัวให้จบ โดยไม่รีบแนะนำ','ก่อนตอบเรื่องที่ทำให้ขุ่นใจ ลองหายใจช้า ๆ 3 ครั้ง','มองหางานเล็ก ๆ สักอย่างที่ช่วยแบ่งเบาผู้อื่นได้','ส่งข้อความขอบคุณใครสักคน บอกเขาว่าสิ่งที่เขาทำมีความหมายอย่างไร','ให้เวลาตัวเองพักสักครู่โดยไม่ต้องรีบร้อน','ลองทักทายคนที่ไม่ได้คุยกันนาน แล้วถามว่าเขาเป็นอย่างไรบ้าง','วันนี้ลองเปิดทางให้คนที่กำลังเร่งรีบไปก่อน'];
 q('practice').textContent=practices[(i+Math.floor(+todayBangkok()/86400000))%practices.length]!;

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
const recipient=q<HTMLInputElement>('recipient');
let timer=0;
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
 window.clearTimeout(timer);
 const id=version,w=works[index]!,message=greeting.value;
 q('status').textContent=en?'Preparing image…':zh?'製作中…':'กำลังสร้างภาพ…';
 try{
  const photo=new Image();photo.src=w.image;await photo.decode();
  const {makePrayerCard}=await import('./prayer-card');
  const blob=await makePrayerCard({...w,prayer:message},photo,zh,en,recipient.value.trim());
  if(id!==version||!dialog.open)return;
  uri=URL.createObjectURL(blob);
  proof.src=download.href=uri;proof.alt=w.name+' · '+message;
  download.download='Putuo-'+w.slug+'-'+(greeting.selectedIndex+1)+'.png';
  proof.hidden=download.hidden=false;if(!counted){document.dispatchEvent(new Event('putuo:card'));counted=true;}q('status').textContent='';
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
let counted=false;
q('create').onclick=()=>{counted=false;dialog.showModal();dialog.scrollTop=0;draw()};
q('close').onclick=()=>dialog.close();
dialog.onclose=()=>{window.clearTimeout(timer);recipient.value="";clear();refresh()};
greeting.onchange=draw;
recipient.oninput=()=>{clear();window.clearTimeout(timer);timer=window.setTimeout(draw,280)};
function refresh(){if(!manual&&!dialog.open&&day()!==index)show(day())}
window.addEventListener('pageshow',refresh);
setInterval(refresh,30000);
root.querySelectorAll<HTMLElement>('.bar,.reading .tools').forEach(el=>el.hidden=false);
show(index);

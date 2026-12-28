import {addLog,readLog,lastDays,bangkokDay} from './chant.mjs';
const box=document.querySelector('[data-week]');
const zh=box?.dataset.zh!==undefined;
const names=zh?['日','一','二','三','四','五','六']:['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'];
const store=()=>{try{return localStorage}catch{return null}};
export function renderWeek(){
 if(!box)return;
 const days=lastDays(readLog(store()),bangkokDay());
 box.hidden=!days.some(d=>d.chant||d.sit);
 box.querySelector('[data-week-days]').replaceChildren(...days.map(d=>{
  const li=document.createElement('li'),name=document.createElement('span'),dot=document.createElement('i'),note=document.createElement('small');
  name.textContent=names[d.weekday];
  if(d.chant||d.sit)li.dataset.active='';
  note.textContent=[d.chant&&d.chant+(zh?' 遍':' จบ'),d.sit&&d.sit+(zh?' 分鐘':' นาที')].filter(Boolean).join('\n')||'–';
  li.append(name,dot,note);return li;
 }));
}
export function record(entry){addLog(store(),bangkokDay(),entry);renderWeek()}
renderWeek();
window.addEventListener('pageshow',e=>{if(e.persisted)renderWeek()});

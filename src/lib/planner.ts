import {dayNameFull, isoDate, parseDay, thaiDate} from './format';
import {hoursOn} from './schedule.mjs';

type Entry = {start:string;end:string;label:string;google:string;file:string;ceremony:boolean};
export function initPlanner(el:HTMLElement, changed:()=>void){
 const get=<T extends HTMLElement=HTMLElement>(s:string)=>el.querySelector<T>(s)!;
 const zh=el.dataset.zh==='yes';
 const events:Entry[]=JSON.parse(el.dataset.events!);
 const schedule=JSON.parse(el.dataset.schedule!);
 const select=get<HTMLSelectElement>('select'),grid=get('[data-month-grid]');
 const months=Array.from(select.options,o=>o.value);
 const before=get<HTMLButtonElement>('[data-prev]'),after=get<HTMLButtonElement>('[data-next]');
 const lunar=new Map(Array.from(el.querySelectorAll<HTMLElement>('[data-lunar]'),e=>[e.dataset.lunar!,e.dataset.name!]));
 const format=(d:Date)=>zh?d.getUTCFullYear()+'年'+(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日':thaiDate(d);
 const weekday=(d:Date)=>zh?'週'+'日一二三四五六'[d.getUTCDay()]:'วัน'+dayNameFull(d.getUTCDay());
 const items=(day:string)=>events.filter(e=>e.start<=day&&e.end>=day);
 const available=(date:string)=>months.includes(date.slice(0,7));
 const fromHash=()=>{
   const v=location.hash.slice(1);
   return /^\d{4}-\d\d-\d\d$/.test(v)&&available(v)&&Number.isFinite(+parseDay(v))&&isoDate(parseDay(v))===v?v:'';
 };
 let today='',picked='',active='';
 function details(){
   const dt=parseDay(picked),list=items(picked),slot=hoursOn(schedule,picked);
   get('[data-full-date]').textContent=format(dt);
   get('[data-weekday]').textContent=weekday(dt)+(picked===today?(zh?' · 今日':' · วันนี้'):'');
   get('[data-festival]').textContent=list.map(e=>e.label+(e.ceremony?(zh?' · 本堂法會':' · งานที่ตำหนักจัด'):'')).join(' · ');
   get('[data-lunar-label]').textContent=lunar.get(picked)||'';
   get('[data-open-hours]').textContent=slot?(zh?'開放 ':'เปิด ')+slot.open+'–'+slot.close:(zh?'休堂':'ตำหนักปิดตามตาราง');
   const links=get('[data-picked-links]');
   links.replaceChildren();
   for(const e of list){
    const g=get<HTMLAnchorElement>('[data-gcal]').cloneNode(true) as HTMLAnchorElement;
    const ics=get<HTMLAnchorElement>('[data-ics]').cloneNode(true) as HTMLAnchorElement;
    g.removeAttribute('data-gcal');ics.removeAttribute('data-ics');
    g.href=e.google;ics.href=e.file;
    if(list.length>1){g.prepend(e.label+' · ');ics.prepend(e.label+' · ')}
    links.append(g,ics);
   }
   for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.day===picked));
 }
 function render(day:string){
   today=day;
   const month=select.value;
   if(!month)return;
   const start=parseDay(month+'-01'),last=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
   if(!picked.startsWith(month))picked=day.startsWith(month)?day:month+'-01';
   before.disabled=select.selectedIndex===0;
   after.disabled=select.selectedIndex===months.length-1;
   get<HTMLButtonElement>('[data-today]').disabled=!available(today);
   grid.replaceChildren();
   for(let i=1;i<=last;i++){
     const date=month+'-'+String(i).padStart(2,'0'),dt=parseDay(date);
     const list=items(date),b=document.createElement('button');
     b.type='button';b.textContent=String(i);b.dataset.day=date;
     if(i===1)b.style.gridColumnStart=String(start.getUTCDay()+1);
     if(day===date)b.setAttribute('aria-current','date');
     if(list.length)b.classList.add('festival');
     if(lunar.has(date))b.classList.add('lunar');
     b.setAttribute('aria-label',[weekday(dt),format(dt),...list.map(e=>e.label),lunar.get(date)].filter(Boolean).join(' · '));
     b.onclick=()=>{picked=date;details();remember()};
     grid.append(b);
   }
   details();
 }
 function remember(){
   if(picked)history.replaceState(history.state,'','#'+picked);
 }
 function jump(v:string,scroll=false){
   if(!v||!available(v))return;
   select.value=v.slice(0,7);picked=v;changed();remember();
   if(scroll)get('[data-month-head]').scrollIntoView({block:'start'});
 }
 function shift(n:number){
   const m=months[select.selectedIndex+n];
   if(m)jump(m===today.slice(0,7)?today:m+'-01');
 }
 before.hidden=after.hidden=get('.planner-body').hidden=false;
 before.onclick=()=>shift(-1);after.onclick=()=>shift(1);
 select.addEventListener('change',()=>{picked='';changed();remember()});
 get('[data-today]').onclick=()=>jump(today);
 get('[data-go-event]').onclick=()=>jump(active,true);
 window.addEventListener('hashchange',()=>jump(fromHash(),true));
 return {
   render,
   start(day:string){
     const hash=fromHash();
     if(!picked||!fromHash())picked=hash||(available(day)?day:months.at(-1)+'-01');
     select.value=picked.slice(0,7);
   },
   next(start:string){
     const e=events.find(v=>v.start===start)!;
     active=e.start<today?today:e.start;
     get<HTMLAnchorElement>('[data-gcal]').href=e.google;
     get<HTMLAnchorElement>('[data-ics]').href=e.file;
   }
 };
}

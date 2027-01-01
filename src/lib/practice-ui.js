import {DURATIONS,secondsLeft,formatTime,JOURNAL_KEY,CATEGORIES,normalizeEntry,readJournal,writeJournal,thaiDate} from './practice.mjs';
import {tossBlocks} from './siamsi.mjs';
import {audio,freeze,ready,load,play,keepAwake,SOUNDS} from './practice-audio.js';
import {record} from './practice-week.js';
import {bangkokDay} from './chant.mjs';
const root=document.querySelector('[data-practice]');
const get=s=>root.querySelector(s);
const all=s=>[...root.querySelectorAll(s)];
const set=(s,v)=>{get(s).textContent=v};
if(root?.dataset.practice==='meditation'){
 const start=get('[data-timer-start]'),reset=get('[data-timer-reset]'),durations=all('input[name=duration]');
 const chosen=()=>Number(get('input[name=duration]:checked').value);
 const sound=()=>get('input[name=sound]:checked').value;
 let total=chosen()*60,remaining=total*1000,deadline=0,interval=0,state='idle';
 const note=get('[data-audio-note]').textContent,tracks=JSON.parse(get('[data-tracks]').textContent);
 const track=tracks[Math.floor(Date.parse(bangkokDay()+'T00:00:00Z')/86400000)%tracks.length];
 const beds={stream:SOUNDS.stream,...(track?.src&&{music:{src:track.src,gain:.7,loop:{}}})};
 // bed = เสียงพื้น, opening/ending = ระฆังเปิดและปิด, turn กันเสียงที่โหลดเสร็จหลังเปลี่ยนใจ
 let bed=null,opening=null,ending=null,turn=0;
 function silence(fade=.8){turn++;for(const v of [bed,opening,ending])v?.stop(fade);bed=opening=ending=null}
 async function sounds(ring){
  silence();
  const kind=sound(),mine=turn;if(kind==='off')return;
  const context=audio();
  try{
   if(!context)throw Error('audio');
   const [bell,back]=await Promise.all([load(SOUNDS.bell.src),beds[kind]&&load(beds[kind].src)]);
   const ok=await ready();
   if(mine!==turn||state!=='running')return;
   if(!ok)throw Error('blocked');
   if(ring)opening=play(bell,{gain:SOUNDS.bell.gain});
   if(back)bed=play(back,beds[kind]);
   const left=(deadline-Date.now())/1000;
   ending=play(bell,{at:context.currentTime+left,gain:SOUNDS.bell.gain});
   bed?.stop(3,context.currentTime+left);
   set('[data-audio-note]',kind==='music'?'เพลงบรรเลงของวันนี้: '+track.name:note);
  }catch{if(mine===turn)set('[data-audio-note]','อุปกรณ์นี้ไม่อนุญาตให้เล่นเสียงในขณะนี้ ตัวจับเวลายังทำงานตามปกติ')}
 }
 function render(){
  const left=Math.ceil(remaining/1000);set('[data-time]',formatTime(left));
  get('[data-clock]').style.setProperty('--progress',((1-remaining/(total*1000))*100).toFixed(2)+'%');
  const ratio=remaining/(total*1000);
  set('[data-reflection]',state==='finished'?'ขอให้ตนเองและสรรพชีวิตมีความสุข':ratio>.67?'ให้ใจกลับมาอยู่กับปัจจุบัน':ratio>.33?'รู้ลมหายใจอย่างอ่อนโยน':'ปล่อยวางสิ่งที่กำลังแบกไว้');
 }
 function update(){
  remaining=Math.max(0,deadline-Date.now());render();
  if(remaining===0){clearInterval(interval);interval=0;state='finished';keepAwake(false);record({sit:total/60});get('[data-after]').hidden=false;durations.forEach(d=>d.disabled=false);start.textContent='ภาวนาอีกครั้ง';set('[data-timer-label]','จบการภาวนา');set('[data-timer-status]','ครบเวลาภาวนาแล้ว');render()}
 }
 function pause(){remaining=Math.max(0,deadline-Date.now());clearInterval(interval);interval=0;freeze();keepAwake(false);state='paused';start.textContent='ภาวนาต่อ';set('[data-timer-label]','พักชั่วคราว');set('[data-timer-status]','พักชั่วคราว');render()}
 function begin(){
  if(state==='finished'){total=chosen()*60;remaining=total*1000}
  const resumed=state==='paused';get('[data-after]').hidden=true;
  deadline=Date.now()+remaining;state='running';keepAwake(true);
  if(resumed&&bed)audio();else sounds(!resumed);
  durations.forEach(d=>d.disabled=true);start.textContent='พักชั่วคราว';set('[data-timer-label]','กำลังภาวนา');set('[data-timer-status]','เริ่มนับเวลาภาวนา');clearInterval(interval);interval=setInterval(update,200);update();
 }
 function restart(){clearInterval(interval);interval=0;if(state==='paused')audio();silence(.3);keepAwake(false);get('[data-after]').hidden=true;state='idle';total=chosen()*60;remaining=total*1000;durations.forEach(d=>d.disabled=false);start.textContent='เริ่มภาวนา';set('[data-timer-label]','พร้อมเริ่มภาวนา');set('[data-timer-status]','ตั้งเวลาใหม่แล้ว');render()}
 start.addEventListener('click',()=>state==='running'?pause():begin());reset.addEventListener('click',restart);
 durations.forEach(d=>d.addEventListener('change',restart));
 all('input[name=sound]').forEach(d=>d.addEventListener('change',()=>{if(state==='running')sounds(false);else{if(state==='paused')silence(.1);set('[data-audio-note]',note)}}));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state==='running')update()});
 window.addEventListener('pagehide',()=>{if(state==='running')pause()});
 const quick=new URLSearchParams(location.search).get('minutes');
 if(['3','5','10'].includes(quick)){
  const choice=durations.find(el=>el.value===quick);
  if(choice){choice.checked=true;restart();begin();history.replaceState(history.state,'',location.pathname);get('[data-clock]').scrollIntoView({block:'center'})}
 }
 render();
}
if(root?.dataset.practice==='jiaobei'){
 const stage=get('[data-blocks]'),toss=get('[data-toss]'),reset=get('[data-toss-reset]');
 const results={yes:['ด้านแบนหนึ่ง ด้านโค้งหนึ่ง','ตามธรรมเนียมเรียกว่าเห็นชอบ'],laugh:['ด้านแบนทั้งคู่','ตามธรรมเนียมอาจหมายถึงยังไม่ได้คำตอบหรือคำถามไม่ชัด'],no:['ด้านโค้งทั้งคู่','ตามธรรมเนียมเรียกว่าไม่เห็นชอบ']};
 let timer=0;
 function finish(){
  const result=tossBlocks();
  result.sides.forEach((side,i)=>{get('[data-piece="'+i+'"]').dataset.side=side;set('[data-side-label="'+i+'"]',side==='flat'?'ด้านแบนหงาย':'ด้านโค้งหงาย')});
  set('[data-result-label]',results[result.result][0]);set('[data-result-text]',results[result.result][1]+' — ผลจากการสุ่มจำลอง');stage.removeAttribute('data-tossing');toss.disabled=false;
 }
 toss.addEventListener('click',()=>{toss.disabled=true;stage.setAttribute('data-tossing','');set('[data-result-label]','กำลังโยนไม้ปวย');set('[data-result-text]','');timer=setTimeout(finish,matchMedia('(prefers-reduced-motion: reduce)').matches?0:750)});
 reset.addEventListener('click',()=>{clearTimeout(timer);stage.removeAttribute('data-tossing');toss.disabled=false;[0,1].forEach(i=>{get('[data-piece="'+i+'"]').dataset.side='round';set('[data-side-label="'+i+'"]','ไม้ปวย '+(i+1))});set('[data-result-label]','พร้อมทดลอง');set('[data-result-text]','การโยนแต่ละครั้งเป็นการสุ่มจำลองบนเว็บไซต์')});
}
if(root?.dataset.practice==='journal'){
 const form=get('[data-journal-form]'),list=get('[data-journal-list]'),clear=get('[data-clear-journal]'),status=get('[data-journal-status]');
 let storage=null;try{storage=localStorage}catch{}
 let entries=readJournal(storage);
 const message=text=>{status.textContent=text};
 const node=(tag,text,cls)=>{const item=document.createElement(tag);if(text)item.textContent=text;if(cls)item.className=cls;return item};
 const button=(text,handler)=>{const b=node('button',text,'practice-btn practice-btn--ghost');b.type='button';b.addEventListener('click',handler);return b};
 function draft(){if(!form.reportValidity())return null;const fd=new FormData(form);return normalizeEntry({id:crypto.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2),date:new Date().toISOString(),category:fd.get('category'),wish:fd.get('wish'),action:fd.get('action')})}
 function persist(items){if(!writeJournal(storage,items)){message('ไม่สามารถบันทึกในเบราว์เซอร์นี้ได้ ลองบันทึกเป็นภาพแทน');return false}entries=items;render();return true}
 function render(){
  list.replaceChildren();get('[data-empty]').hidden=entries.length>0;clear.hidden=entries.length===0;
  for(const entry of entries){
   const card=node('article','','journal-entry'),header=node('div','','journal-entry__meta');header.append(node('span',CATEGORIES[entry.category]),node('time',thaiDate(entry.date)));card.append(header,node('p',entry.wish,'journal-entry__wish'));
   if(entry.action)card.append(node('p','สิ่งที่จะลงมือทำ: '+entry.action,'journal-entry__action'));
   const actions=node('div','','practice-actions');actions.append(button('บันทึกเป็นภาพ',()=>exportCard(entry)),button('ลบบันทึก',()=>{if(confirm('ลบบันทึกนี้จากอุปกรณ์หรือไม่?')&&persist(entries.filter(e=>e.id!==entry.id)))message('ลบบันทึกแล้ว')}));card.append(actions);list.append(card);
  }
 }
 form.addEventListener('submit',e=>{e.preventDefault();const entry=draft();if(!entry){message('กรุณาเขียนความตั้งใจก่อนบันทึก');return}if(entries.length>=100){message('สมุดมี 100 บันทึกแล้ว กรุณาลบรายการที่ไม่ต้องการก่อน');return}if(persist([entry,...entries])){form.reset();message('บันทึกความตั้งใจไว้ในอุปกรณ์นี้แล้ว')}});
 clear.addEventListener('click',()=>{if(confirm('ลบบันทึกทั้งหมดจากอุปกรณ์นี้หรือไม่?')&&persist([]))message('ลบบันทึกทั้งหมดแล้ว')});
 get('[data-draft-card]').addEventListener('click',()=>{const e=draft();if(e)exportCard(e);else message('กรุณาเขียนความตั้งใจก่อนบันทึกภาพ')});
 function wrap(ctx,text,width){
  const lines=[];
  for(const para of text.split('\n')){
   const segments=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('th',{granularity:'word'}).segment(para)].map(x=>x.segment):Array.from(para);
   let line='';
   for(const token of segments){
    if(ctx.measureText(line+token).width<=width){line+=token;continue}
    if(line){lines.push(line.trim());line=''}
    if(ctx.measureText(token).width<=width)line=token.trimStart();
    else for(const ch of Array.from(token)){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line=''}line+=ch}
   }
   lines.push(line.trim());
  }
  return lines;
 }
 async function exportCard(entry){
  try{
   await document.fonts?.ready;
   const canvas=document.createElement('canvas');canvas.width=1080;
   const ctx=canvas.getContext('2d');const font=getComputedStyle(root).getPropertyValue('--sans').trim()||'sans-serif';
   ctx.font='38px '+font;const wish=wrap(ctx,entry.wish,860),action=entry.action?wrap(ctx,entry.action,860):[];
   canvas.height=Math.max(920,530+wish.length*58+(action.length?action.length*58+100:0));
   const h=canvas.height;
   ctx.fillStyle='#fbf2e2';ctx.fillRect(0,0,1080,h);
   ctx.strokeStyle='#b58a45';ctx.lineWidth=5;ctx.strokeRect(30,30,1020,h-60);ctx.lineWidth=1.5;ctx.strokeRect(46,46,988,h-92);
   ctx.fillStyle='#7d2528';ctx.fillRect(65,65,950,225);
   ctx.textAlign='center';ctx.fillStyle='#f4dfb3';ctx.font='30px '+font;ctx.fillText('ตำหนักผู่โถวเจ้าแม่กวนอิม',540,128);
   ctx.fillStyle='#fff8eb';ctx.font='bold 52px '+font;ctx.fillText('บันทึกความตั้งใจ',540,201);
   ctx.font='28px '+font;ctx.fillText(thaiDate(entry.date),540,253);
   ctx.textAlign='left';ctx.fillStyle='#80542b';ctx.font='bold 31px '+font;ctx.fillText(CATEGORIES[entry.category],110,354);
   ctx.strokeStyle='#cead72';ctx.beginPath();ctx.moveTo(110,383);ctx.lineTo(970,383);ctx.stroke();
   ctx.fillStyle='#3a2d23';ctx.font='38px '+font;let y=440;for(const line of wish){ctx.fillText(line,110,y);y+=58}
   if(action.length){y+=35;ctx.fillStyle='#80542b';ctx.font='bold 30px '+font;ctx.fillText('สิ่งที่ฉันจะลงมือทำ',110,y);y+=65;ctx.fillStyle='#3a2d23';ctx.font='38px '+font;for(const line of action){ctx.fillText(line,110,y);y+=58}}
   ctx.textAlign='center';ctx.fillStyle='#80542b';ctx.font='26px '+font;ctx.fillText('putuoguanyin.com',540,h-94);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('image');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='putuo-prayer-'+entry.date.slice(0,10)+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);message('สร้างภาพบันทึกความตั้งใจแล้ว');
  }catch{message('สร้างภาพไม่สำเร็จ กรุณาลองอีกครั้ง')}
 }
 render();
 get('[data-journal-fields]').disabled=false;
}

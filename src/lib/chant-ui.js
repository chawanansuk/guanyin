import {ROUND_BEATS,MUSIC_BEATS,musicSrc,beatSeconds,totalSeconds,aboutMinutes,position,beads} from './chant.mjs';
import {muteChant,audio,freeze,ready,load,play,keepAwake,SOUNDS} from './practice-audio.js';
import {record} from './practice-week.js';
const root=document.querySelector('[data-chanting]');
const get=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
const zh=root.dataset.zh!==undefined,t=(th,cn)=>zh?cn:th;
const value=(name,fallback)=>get('input[name='+name+']:checked')?.value||fallback;
const room=get('[data-room]'),line=get('[data-line]'),pauseButton=get('[data-pause]'),tapButton=get('[data-tap]');
const large=get('[data-font]'),mute=get('[data-mute]'),exportButton=get('[data-keepsake]');
const prefs='putuo:chant-options:1';
const fields=['chant','scene','rounds','mode','pace'];
try{
 const saved=JSON.parse(localStorage.getItem(prefs)||'{}');
 for(const radio of all('input[type=radio]')){
  if(fields.includes(radio.name)&&saved[radio.name]===radio.value)radio.checked=true;
 }
}catch{}
function storeOptions(){
 try{localStorage.setItem(prefs,JSON.stringify(Object.fromEntries(fields.map(k=>[k,value(k,'')]))))}catch{}
}
const options=get('[data-options]'),voice=get('#voice'),resume=get('[data-chant-resume]');
const progressKey='putuo:chant-progress:1';
function selectMode(mode){
 if(!voice)return;
 voice.open=mode==='listen';voice.hidden=!voice.open;
 get('.chant-prep').hidden=voice.open;
 options.open=mode==='custom';
 for(const b of all('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
}
if(voice){
 const currentMode=()=>value('rounds','3')==='3'?'quick':'custom';
 selectMode(location.hash==='#voice'?'listen':currentMode());
 for(const b of all('[data-mode]'))b.onclick=()=>{
  if(b.dataset.mode==='quick'){get('input[name=rounds][value="3"]').checked=true;summary();storeOptions()}
  selectMode(b.dataset.mode)
 };
 voice.addEventListener('toggle',()=>{
  if(voice.open)selectMode('listen');
  else if(!voice.hidden)selectMode(currentMode())
 });
 options.addEventListener('toggle',()=>{
  if(voice.open)return;
  for(const b of all('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===(options.open?'custom':currentMode())))
 });
 const hash=()=>selectMode(location.hash==='#voice'?'listen':currentMode());
 addEventListener('hashchange',hash);
}
function progress(){
 if(zh)return;
 try{
  const item=JSON.parse(localStorage.getItem(progressKey)||'null');
  if(!item||!Number.isInteger(item.n)||item.n<=0||item.n>=item.goal||item.goal!==Number(item.rounds))return;
  const radios=fields.map(k=>all('input[type=radio]').find(r=>r.name===k&&r.value===item[k]));
  if(radios.every(Boolean))return {item,radios}
 }catch{}
}
function showResume(){
 if(!resume)return;
 const data=progress();
 resume.hidden=!data;
 if(data)resume.textContent='สวดต่อ · '+data.item.n+' จาก '+data.item.goal+' จบ'
}
function remember(s){
 if(zh||s.done<=0)return;
 try{
  if(s.done>=s.rounds)localStorage.removeItem(progressKey);
  else localStorage.setItem(progressKey,JSON.stringify({...s.settings,n:s.done,goal:s.rounds}))
 }catch{}
 showResume()
}
if(resume){
 resume.onclick=()=>{
  const data=progress();if(!data)return showResume();
  data.radios.forEach(r=>r.checked=true);
  selectMode(data.item.goal===3?'quick':'custom');summary();begin(data.item.n)
 };
 addEventListener('pageshow',showResume);addEventListener('storage',showResume);showResume()
}
function setMute(muted){
 muteChant(muted);mute.setAttribute('aria-pressed',String(muted));
 mute.textContent=muted?t('เปิดเสียง','開啟聲音'):t('ปิดเสียง','靜音');
}
mute.addEventListener('click',()=>setMute(mute.getAttribute('aria-pressed')!=='true'));
large.addEventListener('click',()=>{large.setAttribute('aria-pressed',String(room.toggleAttribute('data-big')))});
const LEAD=4;                                    // ระฆังเปิด แล้วเว้นให้ตั้งใจก่อนเริ่มพยางค์แรก
let session=null,timer=0,number=0;

function choice(){
 const chant=value('chant','name'),mode=value('mode','music');
 return {chant,mode,rounds:Number(value('rounds','21')),pace:value('pace','normal'),syllables:Number(get('[data-chant="'+chant+'"]').dataset.count)};
}
function summary(){
 const c=choice();
 root.dataset.scene=value('scene','hall');
 get('[data-chant-title]').textContent=get('[data-chant="'+c.chant+'"]').dataset.label;
 all('[data-chant]').forEach(el=>{el.hidden=el.dataset.chant!==c.chant});
 get('[data-pace]').hidden=c.mode==='tap';
 get('[data-summary]').textContent=c.rounds+t(' จบ',' 遍')+(c.mode==='tap'?t(' · ตามจังหวะของคุณ',' · 自訂節奏'):t(' · ประมาณ ',' · 約 ')+aboutMinutes(c.rounds,c.pace)+t(' นาที',' 分鐘'));
}
const hint=text=>{const el=get('[data-hint]');if(el.textContent!==text)el.textContent=text};

// นาฬิกาเดียวของรอบสวด: ใช้นาฬิกาเสียงถ้ามี ไม่มีเสียงก็นับด้วยนาฬิกาเครื่อง
function clock(s){
 if(s.context)return s.context.currentTime;
 return (s.pausedAt??performance.now()/1000)-s.skipped;
}
function draw(done,syllable){
 const s=session;
 if(s.done!==done){
  s.done=done;remember(s);get('[data-done]').textContent=done;
  s.beads.forEach((b,i)=>{b.toggleAttribute('data-on',i<done);b.toggleAttribute('data-now',i===done)});
 }
 if(s.syllable!==syllable){s.syllable=syllable;s.letters.forEach((el,i)=>el.toggleAttribute('data-on',i===syllable))}
}
function fetchPart(s,k){return load(musicSrc(s.pace,k),false).then(b=>{if(session===s)s.parts.set(k,b)}).catch(()=>{})}
function schedule(s){
 // วางเสียงล่วงหน้า 3 วินาที เพราะเบราว์เซอร์หน่วงตัวจับเวลาของแท็บที่ไม่ได้เปิดอยู่
 const ahead=clock(s)+3,beat=beatSeconds(s.pace),end=s.start+totalSeconds(s.rounds-s.offset,s.pace);
 if(s.muyu)while(s.nextBeat<(s.rounds-s.offset)*ROUND_BEATS&&s.start+s.nextBeat*beat<ahead){
  const at=s.start+s.nextBeat*beat;
  if(at>clock(s)-.05){
   s.hits=s.hits.filter(hit=>hit.at>clock(s)-1);
   s.hits.push({at,voice:play(s.muyu,{at,gain:(s.mode==='music'?.34:.62)*(s.nextBeat%ROUND_BEATS?.72:1)})});
  }
  s.nextBeat++;
 }
 if(s.mode==='music'){
  const cycle=MUSIC_BEATS*beat,at=s.start+s.nextMusic*cycle,late=clock(s)-at;
  if(at<Math.min(ahead,end)){
   const buffer=s.parts.get(s.nextMusic);
   // เน็ตช้า: ท่อนที่โหลดเสร็จทีหลังเข้ากลางท่อนให้ตรงจังหวะ ถ้าเลยไปทั้งท่อนก็ข้าม
   if(buffer)s.voices.push(play(buffer,{at,offset:Math.max(0,late)}));
   if(buffer||late>cycle){
    s.parts.delete(s.nextMusic);s.nextMusic++;
    if(s.start+s.nextMusic*cycle<end)fetchPart(s,s.nextMusic);
   }
  }
 }
}
function tick(){
 const s=session;if(!s||s.paused||s.start===null)return;
 if(s.context)schedule(s);
 const p=position(clock(s)-s.start,{rounds:s.rounds-s.offset,pace:s.pace,syllables:s.syllables});
 draw(p.done+s.offset,p.syllable);
 hint(p.syllable<0&&!p.finished?t('หายใจสบาย ๆ แล้วสวดพร้อมกัน','安住呼吸，隨木魚同誦'):'');
 if(p.finished)finish();
}
async function begin(offset=0){
 stop();
 const c=choice(),s=session={...c,offset,settings:Object.fromEntries(fields.map(k=>[k,value(k,'')])),id:++number,context:null,skipped:0,pausedAt:null,start:null,paused:false,done:-1,syllable:-2,voices:[],nextBeat:0,nextMusic:0,parts:new Map(),hits:[],letters:[],beads:[],lastTap:0};
 s.tapStart=performance.now();setMute(false);
 mute.hidden=c.mode==='tap';large.hidden=false;
 get('.chant-export-status').textContent='';
 const source=get('[data-chant="'+c.chant+'"]');
 line.replaceChildren(...[...source.children].map(el=>el.cloneNode(true)));
 s.letters=[...line.children];
 const ring=get('[data-beads]'),ns='http://www.w3.org/2000/svg',size=c.rounds>50?1.12:c.rounds>10?5.25:5.6;
 ring.replaceChildren(...beads(c.rounds).map(p=>{const b=document.createElementNS(ns,'circle');b.setAttribute('cx',p.x);b.setAttribute('cy',p.y);b.setAttribute('r',size);return b}));
 s.beads=[...ring.children];
 get('[data-of]').textContent=t('จาก ','共 ')+c.rounds+t(' จบ',' 遍');
 get('[data-room-name]').textContent=source.dataset.label;
 get('[data-live]').hidden=false;get('[data-finish]').hidden=true;
 pauseButton.hidden=c.mode==='tap';pauseButton.textContent=t('พักชั่วคราว','暫停');
 tapButton.disabled=c.mode!=='tap';
 draw(offset,-1);
 if(!room.open)room.showModal();
 keepAwake(true);
 document.dispatchEvent(new Event('putuo:recite'));
 if(c.mode==='tap'){hint(t('แตะวงลูกประคำหนึ่งครั้งเมื่อสวดครบหนึ่งจบ','每誦完一遍，點一下念珠'));tapButton.focus();return}
 pauseButton.focus();root.querySelector('[data-player]').pause();
 const context=audio();
 if(context){
  hint(t('กำลังเตรียมเสียง…','準備聲音中…'));
  const get=(src)=>load(src).catch(()=>null);
  const [bell,muyu]=await Promise.all([get(SOUNDS.bell.src),get(SOUNDS.muyu.src),c.mode==='music'&&fetchPart(s,0)]);
  const ok=await ready();
  if(session!==s)return;
  if(ok&&muyu)Object.assign(s,{context,bell,muyu});
 }
 if(s.context&&s.bell)s.voices.push(play(s.bell,{gain:SOUNDS.bell.gain}));
 s.start=clock(s)+LEAD;
 if(s.paused){s.paused=false;pause()}
 timer=setInterval(tick,60);tick();
 if(!s.context)hint(t('เครื่องนี้เล่นเสียงไม่ได้ในขณะนี้ สวดตามตัวอักษรที่สว่างได้','此裝置暫時無法播放聲音，請隨亮起的字誦念'));
}
function pause(){
 const s=session;if(!s||s.mode==='tap')return;
 s.paused=!s.paused;
 if(s.paused){if(s.context)freeze();else s.pausedAt=performance.now()/1000}
 else if(s.context)audio();
 else if(s.pausedAt!==null){s.skipped+=performance.now()/1000-s.pausedAt;s.pausedAt=null}
 pauseButton.textContent=s.paused?t('สวดต่อ','繼續'):t('พักชั่วคราว','暫停');
 hint(s.paused?t('พักชั่วคราว','已暫停'):'');keepAwake(!s.paused);
}
function tap(){
 const s=session;if(!s||s.mode!=='tap'||performance.now()-s.lastTap<250)return;
 s.lastTap=performance.now();navigator.vibrate?.(12);hint('');
 draw(s.done+1,-1);
 if(s.done>=s.rounds)finish();
}
function save(s){if(s&&!s.saved&&s.done>s.offset){s.saved=true;record({chant:s.done-s.offset})}}
function finish(){
 const s=session;clearInterval(timer);timer=0;save(s);keepAwake(false);
 if(s.context){s.voices.forEach(v=>v.stop(2.5));s.voices=[];if(s.bell)s.voices.push(play(s.bell,{at:s.context.currentTime+1,gain:SOUNDS.bell.gain}))}
 get('[data-live]').hidden=true;get('[data-finish]').hidden=false;
 large.hidden=true;
 const elapsed=s.mode==='tap'?(performance.now()-s.tapStart)/1000:Math.max(0,clock(s)-s.start);
 const duration=Math.floor(elapsed/60)+':'+String(Math.floor(elapsed%60)).padStart(2,'0');
 const day=new Date().toLocaleDateString(zh?'zh-TW':'th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'long',year:'numeric'});
 get('[data-finish-stats]').textContent=day+' · '+duration+t(' นาที',' 分鐘');
 const heading=get('[data-finish-title]');heading.textContent=t('สวดครบ ','已誦滿 ')+s.rounds+t(' จบแล้ว',' 遍');heading.focus();
}
/** เลิกรอบปัจจุบัน จบที่สวดไปแล้วยังนับให้ */
function stop(){
 const s=session;session=null;clearInterval(timer);timer=0;keepAwake(false);
 if(!s)return;
 save(s);
 if(s.context&&s.paused)audio();
 s.hits.forEach(hit=>hit.voice.stop(0));s.voices.forEach(v=>v.stop(.2));
}
get('[data-open]').addEventListener('click',()=>begin());
get('[data-again]').addEventListener('click',()=>begin());
get('[data-leave]').addEventListener('click',()=>room.close());
room.addEventListener('close',()=>{if(!room.open)stop()});
pauseButton.addEventListener('click',pause);
tapButton.addEventListener('click',tap);
all('input[type=radio]').forEach(i=>i.addEventListener('change',()=>{summary();storeOptions()}));
window.addEventListener('pagehide',()=>{stop();if(room.open)room.close()});
window.addEventListener('pageshow',summary);
summary();get('[data-open]').disabled=false;

exportButton.addEventListener('click',async()=>{
 const label=get('[data-room-name]').textContent,title=get('[data-finish-title]').textContent,stats=get('[data-finish-stats]').textContent;
 const scene=root.dataset.scene,status=get('.chant-export-status');
 exportButton.disabled=true;
 try{
  const art=new Image();
  art.src=scene==='hall'?'/images/pang/shrine-altar-960.webp':'/images/ritual/landscapes.webp';
  await Promise.all([art.decode(),document.fonts.ready]);
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
  const ctx=canvas.getContext('2d'),font=getComputedStyle(get('[data-finish-title]')).fontFamily;
  ctx.fillStyle='#38101b';ctx.fillRect(0,0,1080,1920);
  const i=['mountain','pond','moon'].indexOf(scene);
  const sh=i<0?art.height:art.height/3-6,sw=Math.min(art.width,sh*1.42);
  const sx=(art.width-sw)*(i<0 ? .5 : [.12,.08,.96][i]);
  ctx.drawImage(art,sx,i<0?0:i*art.height/3+3,sw,sh,0,0,1080,760);
  const fade=ctx.createLinearGradient(0,415,0,762);fade.addColorStop(0,'#38101b00');fade.addColorStop(1,'#38101b');ctx.fillStyle=fade;ctx.fillRect(0,415,1080,348);
  ctx.strokeStyle='#d5ae6d';ctx.lineWidth=3;ctx.strokeRect(34,34,1012,1852);ctx.lineWidth=1;ctx.strokeRect(46,46,988,1828);
  ctx.textAlign='center';
  function line(str,y,size,color='#f9e7bc'){
   ctx.fillStyle=color;ctx.font='500 '+size+'px '+font;ctx.fillText(str,540,y,905)
  }
  line(label,835,54);line(title,1010,82,'#ffd387');line(stats,1120,43);
  ctx.beginPath();ctx.moveTo(330,1220);ctx.lineTo(750,1220);ctx.stroke();
  line(t('ขออุทิศกุศลแห่งการสวดนี้','願以此誦念功德'),1350,49);
  line(t('แด่บิดามารดา ผู้มีพระคุณ และสรรพสัตว์ทั้งปวง','迴向父母師長，及一切眾生。'),1445,42);
  line(t('ตำหนักผู่โถวเจ้าแม่กวนอิม','普陀觀音堂'),1700,41,'#e1bd79');
  line('putuoguanyin.com',1775,32,'#e1bd79');
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
  if(!blob)throw Error('Export failed');
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='putuo-chant.jpg';room.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  status.textContent=t('สร้างภาพแล้ว','已儲存圖片');
 }catch{status.textContent=t('สร้างภาพไม่ได้ กรุณาลองอีกครั้ง','請再試一次')}
 finally{exportButton.disabled=false}
});

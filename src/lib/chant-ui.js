import {ROUND_BEATS,MUSIC_BEATS,musicSrc,beatSeconds,totalSeconds,aboutMinutes,position,beads} from './chant.mjs';
import {audio,freeze,ready,load,play,keepAwake,SOUNDS} from './practice-audio.js';
import {record} from './practice-week.js';
const root=document.querySelector('[data-chanting]');
const get=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
const zh=root.dataset.zh!==undefined,t=(th,cn)=>zh?cn:th;
const value=(name,fallback)=>get('input[name='+name+']:checked')?.value||fallback;
const room=get('[data-room]'),line=get('[data-line]'),pauseButton=get('[data-pause]'),tapButton=get('[data-tap]');
const LEAD=4;                                    // ระฆังเปิด แล้วเว้นให้ตั้งใจก่อนเริ่มพยางค์แรก
let session=null,timer=0,number=0;

function choice(){
 const chant=value('chant','name'),mode=value('mode','music');
 return {chant,mode,rounds:Number(value('rounds','21')),pace:value('pace','normal'),syllables:Number(get('[data-chant="'+chant+'"]').dataset.count)};
}
function summary(){
 const c=choice();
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
  s.done=done;get('[data-done]').textContent=done;
  s.beads.forEach((b,i)=>{b.toggleAttribute('data-on',i<done);b.toggleAttribute('data-now',i===done)});
 }
 if(s.syllable!==syllable){s.syllable=syllable;s.letters.forEach((el,i)=>el.toggleAttribute('data-on',i===syllable))}
}
function fetchPart(s,k){return load(musicSrc(s.pace,k),false).then(b=>{if(session===s)s.parts.set(k,b)}).catch(()=>{})}
function schedule(s){
 // วางเสียงล่วงหน้า 3 วินาที เพราะเบราว์เซอร์หน่วงตัวจับเวลาของแท็บที่ไม่ได้เปิดอยู่
 const ahead=clock(s)+3,beat=beatSeconds(s.pace),end=s.start+totalSeconds(s.rounds,s.pace);
 if(s.muyu)while(s.nextBeat<s.rounds*ROUND_BEATS&&s.start+s.nextBeat*beat<ahead){
  const at=s.start+s.nextBeat*beat;
  if(at>clock(s)-.05)play(s.muyu,{at,gain:(s.mode==='music'?.34:.62)*(s.nextBeat%ROUND_BEATS?.72:1)});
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
 const p=position(clock(s)-s.start,s);
 draw(p.done,p.syllable);
 hint(p.syllable<0&&!p.finished?t('หายใจสบาย ๆ แล้วสวดพร้อมกัน','安住呼吸，隨木魚同誦'):'');
 if(p.finished)finish();
}
async function begin(){
 stop();
 const c=choice(),s=session={...c,id:++number,context:null,skipped:0,pausedAt:null,start:null,paused:false,done:-1,syllable:-2,voices:[],nextBeat:0,nextMusic:0,parts:new Map(),letters:[],beads:[],lastTap:0};
 const source=get('[data-chant="'+c.chant+'"]');
 line.replaceChildren(...[...source.children].map(el=>el.cloneNode(true)));
 s.letters=[...line.children];
 const ring=get('[data-beads]'),ns='http://www.w3.org/2000/svg',size=c.rounds>50?1.05:c.rounds>10?2.3:3.2;
 ring.replaceChildren(...beads(c.rounds).map(p=>{const b=document.createElementNS(ns,'circle');b.setAttribute('cx',p.x);b.setAttribute('cy',p.y);b.setAttribute('r',size);return b}));
 s.beads=[...ring.children];
 get('[data-of]').textContent=t('จาก ','共 ')+c.rounds+t(' จบ',' 遍');
 get('[data-room-name]').textContent=t('สวด ','誦念 ')+c.rounds+t(' จบ',' 遍');
 get('[data-live]').hidden=false;get('[data-finish]').hidden=true;
 pauseButton.hidden=c.mode==='tap';pauseButton.textContent=t('พักชั่วคราว','暫停');
 tapButton.disabled=c.mode!=='tap';
 draw(0,-1);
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
function save(s){if(s&&!s.saved&&s.done>0){s.saved=true;record({chant:s.done})}}
function finish(){
 const s=session;clearInterval(timer);timer=0;save(s);keepAwake(false);
 if(s.context){s.voices.forEach(v=>v.stop(2.5));s.voices=[];if(s.bell)s.voices.push(play(s.bell,{at:s.context.currentTime+1,gain:SOUNDS.bell.gain}))}
 get('[data-live]').hidden=true;get('[data-finish]').hidden=false;
 const heading=get('[data-finish-title]');heading.textContent=t('สวดครบ ','已誦滿 ')+s.rounds+t(' จบแล้ว',' 遍');heading.focus();
}
/** เลิกรอบปัจจุบัน จบที่สวดไปแล้วยังนับให้ */
function stop(){
 const s=session;session=null;clearInterval(timer);timer=0;keepAwake(false);
 if(!s)return;
 save(s);
 if(s.context&&s.paused)audio();
 s.voices.forEach(v=>v.stop(.4));
}
get('[data-open]').addEventListener('click',begin);
get('[data-again]').addEventListener('click',begin);
get('[data-leave]').addEventListener('click',()=>room.close());
room.addEventListener('close',stop);
pauseButton.addEventListener('click',pause);
tapButton.addEventListener('click',tap);
all('input').forEach(i=>i.addEventListener('change',summary));
window.addEventListener('pagehide',()=>{if(room.open)room.close()});
window.addEventListener('pageshow',summary);
summary();get('[data-open]').disabled=false;

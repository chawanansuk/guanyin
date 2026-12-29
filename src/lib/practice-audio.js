// เสียงของห้องภาวนาและห้องสวดมนต์: ใช้นาฬิกาเสียงของเบราว์เซอร์ ระฆังและไม้ปลาจึงตรงเวลาแม้หน้าเว็บถูกพักบางช่วง
let context=null,master=null,muted=false;
export function muteChant(value){muted=value;if(master)master.gain.value=value?0:1}
const files=new Map();
/** เรียกจากการแตะปุ่มเท่านั้น (เบราว์เซอร์มือถือไม่ยอมให้เริ่มเสียงเอง) คืน null ถ้าเครื่องไม่รองรับ */
export function audio(){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return null;
 if(!context){
  context=new Context();
  master=context.createGain();master.gain.value=muted?0:1;master.connect(context.destination);
  // iPhone: ให้ดังแม้เปิดสวิตช์ปิดเสียงเรียกเข้า เหมือนแอปเพลง
  try{navigator.audioSession.type='playback'}catch{}
 }
 if(context.state!=='running')context.resume().catch(()=>{});
 return context;
}
export const freeze=()=>{context?.suspend().catch(()=>{})};
/** รอให้นาฬิกาเสียงเดินจริง คืน false ถ้าเบราว์เซอร์ยังไม่ยอมให้เล่น */
export async function ready(){
 if(!context)return false;
 await Promise.race([context.resume().catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);
 return context.state==='running';
}
const decode=src=>fetch(src).then(r=>{if(!r.ok)throw Error(src);return r.arrayBuffer()}).then(b=>context.decodeAudioData(b));
/** keep=false: ไม่เก็บไว้ในหน่วยความจำ ใช้กับเพลงหลายท่อน (ท่อนหนึ่งกินราว 20 MB หลังถอดรหัส) */
export function load(src,keep=true){
 if(!keep)return decode(src);
 if(!files.has(src)){
  const job=decode(src);
  job.catch(()=>files.delete(src));
  files.set(src,job);
 }
 return files.get(src);
}
/** เล่น buffer ที่เวลา at (วินาทีของ context) คืนตัวหยุดที่ค่อย ๆ เบาลง */
export function play(buffer,{at=0,gain=1,loop=null,offset=0}={}){
 const source=context.createBufferSource(),volume=context.createGain();
 source.buffer=buffer;volume.gain.value=gain;
 if(loop){source.loop=true;if(loop.end){source.loopStart=loop.start;source.loopEnd=loop.end}}
 source.connect(volume).connect(master);
 source.start(Math.max(at,context.currentTime),offset);
 let over=false;source.onended=()=>{over=true};
 return {stop(fade=.8,when=0){
  if(over)return;
  const t=Math.max(when,context.currentTime);
  volume.gain.setValueAtTime(gain,t);volume.gain.linearRampToValueAtTime(0,t+fade);
  try{source.stop(t+fade)}catch{}
 }};
}
export const SOUNDS={
 bell:{src:'/audio/practice-bell.mp3',gain:1.9},
 stream:{src:'/audio/practice-stream-loop.mp3',gain:1,loop:{start:.5,end:26.5}},
 muyu:{src:'/audio/chant-muyu.mp3'},
};
let lock=null,wanted=false;
async function hold(){
 if(!wanted||lock||document.hidden)return;
 try{const l=await navigator.wakeLock.request('screen');if(!wanted){l.release();return}lock=l;l.addEventListener('release',()=>{lock=null})}catch{}
}
/** ไม่ให้หน้าจอดับระหว่างภาวนา ถ้าเครื่องไม่รองรับก็ทำงานต่อได้ตามปกติ */
export function keepAwake(on){wanted=on;if(on)hold();else{lock?.release().catch(()=>{});lock=null}}
document.addEventListener('visibilitychange',hold);

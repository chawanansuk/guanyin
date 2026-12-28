// กติกาของห้องสวดมนต์และบันทึกการฝึก (ไม่แตะ DOM ทดสอบได้ใน tests/chant.test.mjs)
export const ROUNDS=[3,7,21,108];
// ต้องตรงกับ TEMPI และ BEATS ใน scripts/render-chant-music.py
export const TEMPI={slow:54,normal:72};
export const ROUND_BEATS=8,MUSIC_BEATS=64,MUSIC_PARTS=5;
/** เพลงคลอท่อนที่ k เล่นครบห้าท่อนแล้ววนกลับท่อนแรก */
export const musicSrc=(pace,k)=>'/audio/chant-'+(TEMPI[pace]?pace:'normal')+'-'+(k%MUSIC_PARTS+1)+'.mp3';
export const beatSeconds=pace=>60/(TEMPI[pace]||TEMPI.normal);
export const totalSeconds=(rounds,pace)=>rounds*ROUND_BEATS*beatSeconds(pace);
export const aboutMinutes=(rounds,pace)=>Math.max(1,Math.round(totalSeconds(rounds,pace)/60));

/** เวลาที่ผ่านไป (วินาที) → จบไปแล้วกี่จบ และกำลังอยู่พยางค์ไหน (พยางค์สุดท้ายลากจนครบ 8 จังหวะ) */
export function position(elapsed,{rounds,pace,syllables}){
 if(elapsed<0)return {done:0,syllable:-1,finished:false};
 const beat=Math.floor(elapsed/beatSeconds(pace)+1e-6);
 const done=Math.min(rounds,Math.floor(beat/ROUND_BEATS));
 if(done>=rounds)return {done:rounds,syllable:-1,finished:true};
 return {done,syllable:Math.min(syllables-1,beat%ROUND_BEATS),finished:false};
}

/** จุดบนวงลูกประคำ เริ่มจากบนสุดเวียนตามเข็มนาฬิกา หน่วยเป็นส่วนร้อยของกรอบ */
export function beads(n,radius=46){
 return Array.from({length:n},(_,i)=>{const a=-Math.PI/2+2*Math.PI*i/n;return {x:+(50+radius*Math.cos(a)).toFixed(3),y:+(50+radius*Math.sin(a)).toFixed(3)}});
}

export const LOG_KEY='putuo:practice-log:1';
const KEEP=60,DAY=/^\d{4}-\d{2}-\d{2}$/,whole=v=>Number.isFinite(v)&&v>0?Math.floor(v):0;
export function readLog(storage){
 try{
  const raw=JSON.parse(storage.getItem(LOG_KEY)||'{}');
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
  return Object.fromEntries(Object.entries(raw).filter(([k,v])=>DAY.test(k)&&v&&typeof v==='object').map(([k,v])=>[k,{chant:whole(v.chant),sit:whole(v.sit)}]));
 }catch{return {}}
}
export function addLog(storage,day,{chant=0,sit=0}){
 const log=readLog(storage),old=log[day]||{chant:0,sit:0};
 log[day]={chant:old.chant+whole(chant),sit:old.sit+whole(sit)};
 const kept=Object.fromEntries(Object.entries(log).sort(([a],[b])=>a<b?-1:1).slice(-KEEP));
 try{storage.setItem(LOG_KEY,JSON.stringify(kept));return true}catch{return false}
}
export const bangkokDay=(now=Date.now())=>new Date(now+7*3600000).toISOString().slice(0,10);
export function lastDays(log,today,n=7){
 const end=Date.parse(today+'T00:00:00Z');
 return Array.from({length:n},(_,i)=>{const day=new Date(end-(n-1-i)*86400000).toISOString().slice(0,10);return {day,weekday:new Date(day+'T00:00:00Z').getUTCDay(),chant:0,sit:0,...log[day]}});
}

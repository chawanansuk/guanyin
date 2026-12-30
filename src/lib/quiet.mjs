import {bangkokDay} from './chant.mjs';
import {readMerit,addMerit} from './merit.mjs';
export const dailyKey='putuo:daily-lot:1', beadKey='putuo:beads:1';
export const missions=[
 'ส่งข้อความขอบคุณคนที่เคยช่วยเรา บอกเขาว่าเรื่องไหนที่เรายังจำได้',
 'ฟังใครสักคนให้จบ โดยยังไม่รีบให้คำแนะนำ',
 'แบ่งน้ำหรืออาหารให้ใครสักคนตามกำลัง',
 'เก็บของที่วางขวางทางให้คนถัดไปเดินสะดวกขึ้น',
 'โทรหรือแวะทักคนที่ไม่ได้คุยกันมานาน',
 'ชื่นชมความพยายามของใครสักคนให้เขาได้ยิน',
 'พักสักครู่ แล้วพูดกับตัวเองด้วยถ้อยคำที่อ่อนโยน',
 'ช่วยแบ่งเบางานบ้านหนึ่งอย่างโดยไม่ต้องรอให้ใครขอ',
 'ใช้ถุงหรือขวดน้ำที่มีอยู่แล้ว ลดของที่ต้องทิ้งสักชิ้น',
 'ส่งต่อหนังสือ ของใช้ หรือความรู้ที่เป็นประโยชน์',
 'เมื่อรู้สึกหงุดหงิด ลองหยุดหายใจช้า ๆ ก่อนตอบ',
 'ขอบคุณคนที่ดูแลพื้นที่ส่วนรวมให้เรา',
 'เผื่อเวลาหรือเปิดทางให้คนที่ต้องการความช่วยเหลือ',
 'ดูแลต้นไม้ หรือเก็บขยะในที่ที่ทำได้อย่างปลอดภัย',
 'งดส่งต่อข่าวที่ยังไม่ได้ตรวจสอบ และชวนกันเช็กแหล่งที่มา',
 'เขียนบอกคนในครอบครัวหรือเพื่อนหนึ่งเรื่องที่เราชื่นใจในตัวเขา',
 'ทำตามคำรับปากเล็ก ๆ ที่ค้างอยู่กับใครสักคน',
 'ให้กำลังใจคนที่กำลังเริ่มทำสิ่งใหม่',
 'ช่วยคนอื่นทำเรื่องที่เราถนัดสักหนึ่งอย่าง',
 'ยินดีกับความสำเร็จของผู้อื่น แล้วบอกให้เขารู้',
 'ทบทวนความดีที่ทำแล้วอิ่มใจ เลือกหนึ่งอย่างที่จะทำต่อในสัปดาห์หน้า'
];
export const missionKind='ภารกิจความดี 21 วัน';
export function progress(rows,today=bangkokDay()){
 const entries=rows.filter(r=>r.kind===missionKind&&r.day<=today);
 const dates=new Set(entries.map(r=>r.day));
 const next=missions.findIndex(m=>!entries.some(r=>r.note===m));
 const current=missions.indexOf(entries.find(r=>r.day===today)?.note);
 return {next,current,count:Math.min(missions.length,dates.size),done:dates.has(today)};
}
export function completeMission(storage=localStorage){
 const today=bangkokDay();
 const {count,done,next}=progress(readMerit(storage),today);
 if(done||count>=missions.length)return false;
 addMerit(missionKind,missions[next],today,storage);return true;
}
// 37 and 100 are coprime. Every published slip appears once per 100 days.
export const dailyIndex=(day,count=100)=>Math.floor(Date.parse(day+'T00:00:00Z')/86400000)*37%count;
export function lotDays(storage){
 const days=JSON.parse(storage.getItem(dailyKey)||'[]');
 if(!Array.isArray(days))throw Error('bad days');
 return [...new Set(days.filter(d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&d<=bangkokDay()))].sort().reverse().slice(0,30);
}
export function rememberDay(storage){
 const days=lotDays(storage),today=bangkokDay();
 if(days[0]!==today)storage.setItem(dailyKey,JSON.stringify([today,...days].slice(0,30)));
}
export const goals=[9,21,54,108];
export function readBeads(storage){
 try{
  const {goal,n}=JSON.parse(storage.getItem(beadKey));
  if(goals.includes(goal)&&Number.isInteger(n)&&n>=0&&n<=goal)return {goal,n};
 }catch{}
 return {goal:108,n:0};
}
export function remaining(end,now){return Math.max(0,Math.ceil((end-now)/1000))}
export function clock(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}

import {normalizeEntry} from './practice.mjs';
import {readMerit} from './merit.mjs';
import {paths} from './daily-life.mjs';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const every=(v,fn,max=10000)=>Array.isArray(v)&&v.length<=max&&v.every(fn);
const slug=v=>typeof v==='string'&&/^[a-z0-9-]{1,60}$/.test(v);
const day=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const num=(v,lo=0,hi=1000000)=>Number.isInteger(v)&&v>=lo&&v<=hi;
const lot=r=>obj(r)&&day(r.day)&&num(r.n,1,100);
const short=v=>typeof v==='string'&&v.length<100;
const activity=v=>obj(v)&&Object.values(v).every(s=>short(s)||num(s,-1)||typeof s==='boolean');
const validCard=c=>activity(c)&&num(c.cat,0,11)&&num(c.pos,0,[30,30,30,30,30,25,30,30,20,30,40,40][c.cat]-1)&&num(c.form,0,32)&&num(c.theme,0,8)&&num(c.word,-1,107)&&num(c.poem,-1,99)&&num(c.role,0,8)&&num(c.tone,0,4)&&num(c.gid??-1,-1,909)&&num(c.lot??0,0,100);
const rules={
 'putuo:practice-log:1':['สวดมนต์และภาวนา',v=>obj(v)&&Object.entries(v).every(([k,r])=>day(k)&&obj(r)&&num(r.chant)&&num(r.sit))],
 'putuo:merit:1':['สมุดสะสมบุญ',v=>Array.isArray(v)&&readMerit({getItem:()=>JSON.stringify(v)}).length===v.length],
 'putuo:prayer-journal:1':['สมุดอธิษฐาน',v=>every(v,r=>!!normalizeEntry(r),100)],
 'putuo:saved:1':['ปางโปรด',v=>every(v,slug,33)],
 'putuo:walk:1':['สมุดตราประทับ',v=>obj(v)&&every(v.done,slug,33)&&slug(v.last)&&(!v.dates||obj(v.dates)&&Object.values(v.dates).every(day))],
 'putuo:bless:saved':['การ์ดโปรด',v=>every(v,validCard)],
 'putuo:daily-lot:1':['ข้อคิดประจำวัน',v=>every(v,day,30)],
 'siamsi:today':['รอบเขย่าติ้ว',lot],
 'siamsi:history':['ประวัติเซียมซี',v=>every(v,lot,10)],
 'putuo:beads:1':['ลูกประคำ',v=>obj(v)&&[9,21,54,108].includes(v.goal)&&num(v.n,0,v.goal)],
 'putuo:room:1':['ห้องพระ',v=>every(v,short,3)&&v.length===3],
 'putuo:shortcuts:1':['ทางลัด',v=>every(v,k=>paths.some(p=>p[0]===k),4)],
 'putuo:chant-options:1':['การตั้งค่าบทสวด',activity],
 'putuo:chant-progress:1':['รอบสวด',activity]
};
function check(data){
 if(!obj(data)||!Object.keys(data).length)throw Error('ไม่มีข้อมูลที่สำรองได้');
 for(const [key,v] of Object.entries(data)){
  if(!Object.hasOwn(rules,key)||!rules[key][1](v))throw Error('ข้อมูลไม่ถูกต้อง');
 }
 return data
}
export function collect(storage){
 const result={};
 for(const key of Object.keys(rules)){
  const raw=storage.getItem(key);
  if(raw!==null)result[key]=JSON.parse(raw)
 }
 return check(result)
}
export const labels=data=>Object.keys(check(data)).map(k=>rules[k][0]);
export function applyBackup(storage,data){
 const before=Object.keys(check(data)).map(k=>[k,storage.getItem(k)]);
 const changed=[];
 try{
  for(const [k,old] of before){storage.setItem(k,JSON.stringify(data[k]));changed.push([k,old])}
 }catch(err){
  for(const [k,v] of changed.reverse())v===null?storage.removeItem(k):storage.setItem(k,v);
  throw err
 }
}
const enc=new TextEncoder();
async function keyFor(pw,salt){
 if(typeof pw!=='string'||pw.length<8)throw Error('ตั้งรหัสอย่างน้อย 8 ตัวอักษร');
 const base=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const prefix=enc.encode('PUTUO01');
export async function seal(data,pw){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const plain=enc.encode(JSON.stringify(check(data)));
 if(plain.byteLength>5000000)throw Error('ไฟล์มีขนาดใหญ่เกินไป');
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(pw,salt),plain);
 return new Blob([prefix,salt,iv,bytes],{type:'application/octet-stream'})
}
export async function unseal(file,pw){
 if(!file||file.size>5000051||file.size<52)throw Error('ไฟล์ไม่ถูกต้อง');
 const arr=new Uint8Array(await file.arrayBuffer());
 if(!prefix.every((b,i)=>b===arr[i]))throw Error('ไฟล์ไม่ถูกต้อง');
 const key=await keyFor(pw,arr.slice(7,23));
 const body=await crypto.subtle.decrypt({name:'AES-GCM',iv:arr.slice(23,35)},key,arr.slice(35));
 return check(JSON.parse(new TextDecoder().decode(body)))
}

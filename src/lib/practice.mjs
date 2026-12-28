export const DURATIONS=[3,5,10,15];
export const JOURNAL_KEY='putuo:prayer-journal:1';
export const CATEGORIES={general:'ความตั้งใจทั่วไป',family:'ครอบครัวและคนที่รัก',work:'งานและการเรียน',gratitude:'ความกตัญญูและขอบคุณ',kindness:'ความเมตตาและการให้'};
export const secondsLeft=(deadline,now)=>Math.max(0,Math.ceil((deadline-now)/1000));
export function formatTime(seconds){const n=Math.max(0,Math.ceil(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
const clean=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
export function normalizeEntry(v){
 if(!v||typeof v!=='object'||typeof v.id!=='string'||!v.id||v.id.length>100||typeof v.date!=='string'||!Number.isFinite(Date.parse(v.date)))return null;
 const wish=clean(v.wish,500);
 if(!wish)return null;
 return {id:v.id,date:v.date,category:Object.hasOwn(CATEGORIES,v.category)?v.category:'general',wish,action:clean(v.action,250)};
}
export function readJournal(storage){try{const a=JSON.parse(storage.getItem(JOURNAL_KEY)||'[]');return Array.isArray(a)?a.map(normalizeEntry).filter(Boolean).slice(0,100):[]}catch{return []}}
export function writeJournal(storage,items){try{if(!storage)return false;if(items.length===0)storage.removeItem(JOURNAL_KEY);else storage.setItem(JOURNAL_KEY,JSON.stringify(items.slice(0,100)));return true}catch{return false}}
export function thaiDate(date){return new Date(date).toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'})}

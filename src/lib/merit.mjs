import {bangkokDay} from './chant.mjs';
export const KEY='putuo:merit:1';
export const kinds=['ทำบุญ','แบ่งปัน','ช่วยเหลือผู้อื่น','รักษาศีล','สวดมนต์','จุดประทีปออนไลน์','แผ่เมตตา','จุดธูปออนไลน์','ถวายดอกบัวออนไลน์','จุดธูปและถวายดอกบัวออนไลน์','อื่น ๆ'];
const valid=row=>row&&typeof row.id==='string'&&(kinds.includes(row.kind)||row.kind==='ภารกิจความดี 21 วัน')&&typeof row.note==='string'&&/^\d{4}-\d\d-\d\d$/.test(row.day)&&Number.isFinite(Date.parse(row.day))&&new Date(row.day).toISOString().slice(0,10)===row.day;
export function readMerit(storage=localStorage){
 const rows=JSON.parse(storage.getItem(KEY)||'[]');
 if(!Array.isArray(rows)||!rows.every(valid))throw Error('invalid journal');
 return rows;
}
export function addMerit(kind,note='',day=bangkokDay(),storage=localStorage){
 const rows=readMerit(storage);
 const row={kind,day,note:note.trim().slice(0,250),id:crypto.randomUUID()};
 if(!valid(row)||day>bangkokDay())throw Error('invalid entry');
 storage.setItem(KEY,JSON.stringify([row,...rows]));
}
export function removeMerit(id,storage=localStorage){
 storage.setItem(KEY,JSON.stringify(readMerit(storage).filter(x=>x.id!==id)));
}

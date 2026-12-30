import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readMerit,addMerit,removeMerit} from '../src/lib/merit.mjs';
import {bangkokDay} from '../src/lib/chant.mjs';
import {eventName,report} from '../src/lib/report.mjs';
import {currentOccasion} from '../src/lib/blessing-days.ts';
test('local entries survive changes, reject invalid dates and can be removed individually',()=>{
 const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 addMerit('ทำบุญ',' one ','2025-01-02',s);
 addMerit('ถวายดอกบัวออนไลน์','','2025-01-02',s);
 assert.equal(readMerit(s).length,2);
 removeMerit(readMerit(s)[0].id,s);
 assert.equal(readMerit(s)[0].note,'one');
 assert.throws(()=>addMerit('ทำบุญ','','2025-02-31',s));
 assert.throws(()=>addMerit('ทำบุญ','','2999-02-01',s));
 assert.equal(readMerit(s).length,1);
});
test('Bangkok midnight, no early or expired festivals, Chinese calendar priority',()=>{
 const events=[{start:'2027-02-06',end:'2027-02-06',key:0},{start:'2027-09-30',end:'2027-10-08',key:2}];
 const occasion=d=>currentOccasion(new Date(d),events);
 assert.equal(occasion(bangkokDay(Date.parse('2026-12-31T16:59:59Z'))),undefined);
 assert.equal(occasion(bangkokDay(Date.parse('2026-12-31T17:00:00Z'))),7);
 assert.equal(occasion('2027-02-06'),0);
 assert.equal(occasion('2027-02-20'),8);
 assert.equal(occasion('2027-04-15'),6);
 assert.equal(occasion('2027-09-15'),3);
 assert.equal(occasion('2027-09-30'),2);
 assert.equal(occasion('2027-10-08'),2);
 assert.equal(occasion('2027-10-09'),undefined);
});
test('GA4 reports rank actual event types and reject unknown keys',()=>{
 const r=report(['\ufeff# events\nEvent name,Event count,Other\ncard_like_pond,8,7\ncard_line_pond,9,8\ncard_native_pond,4,3\ncard_link_rose,11,1\ncard_save_ink,3,2\ncard_like_invalid,32,1','เส้นทางหน้าและระดับหน้าจอ,ยอดดู\n/chanting,45\n/blessings?private,"1,203"']);
 assert.deepEqual(r.pages,[['/blessings',1203],['/chanting',45]]);
 assert.deepEqual(r.share,[['หยกมงคล',13],['ปทุมเมตตา',11]]);
 assert.deepEqual(r.like,[['หยกมงคล',8]]);
 assert.deepEqual(r.save,[['หมึกจีน',3]]);
 assert.equal(eventName('like','unknown'),'');
 assert.equal(eventName('link','moon'),'card_link_moon');
});

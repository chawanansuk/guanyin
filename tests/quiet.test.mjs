import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyIndex,lotDays,rememberDay,dailyKey,missionKind,progress,missions,completeMission,beadKey,readBeads,clock,remaining} from '../src/lib/quiet.mjs';
import {readMerit,addMerit,removeMerit} from '../src/lib/merit.mjs';
import {bangkokDay} from '../src/lib/chant.mjs';
import {isWaiting,makeDraw} from '../src/lib/siamsi.mjs';
function memory(){
 const m=new Map();
 return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
}
const dates=Array.from({length:100},(_,i)=>bangkokDay(Date.UTC(2025,0,1+i)));
test('one shared daily slip covers 100 days, independently of seven-day draw',()=>{
 const s=memory(),start=new Date('2026-12-30T16:59:59Z'),later=new Date(+start+1000);
 assert.notEqual(dailyIndex(bangkokDay(+start)),dailyIndex(bangkokDay(+later)));
 assert.equal(new Set(dates.map(d=>dailyIndex(d))).size,100);
 const draw=makeDraw(87,start);s.setItem('siamsi:today',JSON.stringify(draw));
 s.setItem(dailyKey,JSON.stringify(dates));
 rememberDay(s);rememberDay(s);
 assert.equal(lotDays(s).length,30);
 assert.equal(lotDays(s)[0],bangkokDay());
 assert(isWaiting(JSON.parse(s.getItem('siamsi:today')),later));
});
test('only dated missions count, skipping days and deleting a past record are safe',()=>{
 const s=memory();
 assert.equal(new Set(missions).size,21);
 addMerit('จุดประทีปออนไลน์','',dates[0],s);
 addMerit('แผ่เมตตา','',dates[0],s);
 for(let i=0;i<20;i++)addMerit(missionKind,missions[i],dates[i*2],s);
 assert.equal(progress(readMerit(s)).count,20);
 assert(completeMission(s));assert(!completeMission(s));
 assert.equal(progress(readMerit(s)).count,21);
 removeMerit(readMerit(s).find(e=>e.note===missions[3]).id,s);
 assert.equal(progress(readMerit(s)).next,3);assert(!completeMission(s));
 assert.equal(progress(readMerit(s),'2030-01-01').done,false);
});
test('bead counter restores valid values only',()=>{
 const s=memory();
 for(const pair of [{goal:9,n:9},{goal:108,n:57},{goal:21,n:0}]){
  s.setItem(beadKey,JSON.stringify(pair));assert.deepEqual(readBeads(s),pair);
 }
 for(const invalid of ['broken','{}','{"goal":9,"n":10}','{"goal":30,"n":3}']){
  s.setItem(beadKey,invalid);assert.deepEqual(readBeads(s),{goal:108,n:0});
 }
});
test('bedtime countdown works after a delayed callback',()=>{
 assert.equal(clock(remaining(300000,0)),'05:00');
 assert.equal(clock(remaining(300000,28312)),'04:32');
 assert.equal(clock(remaining(300000,310000)),'00:00');
});

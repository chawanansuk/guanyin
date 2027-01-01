import test from 'node:test';
import assert from 'node:assert/strict';
import {summary,period} from '../src/lib/lotus.mjs';
import {collect,labels,seal,unseal,applyBackup} from '../src/lib/suitcase.mjs';
test('lotus combines multiple activities per day and limits monthly stats',()=>{
 const d='2027-01-01',log={[d]:{chant:21,sit:5},'2026-12-31':{chant:2,sit:0}};
 assert.deepEqual(summary('2027-01',log,[{day:d},{day:d},{day:'2027-01-03'}]),{days:[d,'2027-01-03'],chant:21,sit:5,merit:3});
 assert.deepEqual([5,10,16,19].map(h=>period(Date.UTC(2026,11,31,h-7))),['morning','day','evening','night'])
});
test('personal archive round trip with selected local categories',async()=>{
 const items={'putuo:saved:1':['yang-liu'],'siamsi:today':{day:'2026-12-30',n:2}};
 const data=collect({getItem:k=>items[k]?JSON.stringify(items[k]):null});
 const b=await seal(data,'test example');const restored=await unseal(b,'test example');
 assert.deepEqual(restored,items);assert.equal(labels(restored).length,2);
 const target=new Map([['unrelated','untouched']]);
 applyBackup({getItem:k=>target.get(k)??null,setItem:(k,v)=>target.set(k,v)},restored);
 assert.equal(target.get('unrelated'),'untouched');assert.equal(target.get('siamsi:today'),JSON.stringify(items['siamsi:today']));
 assert.throws(()=>labels({unrelated:'no'}))
});
test('restore rolls back writes if storage is full',()=>{
 const items={'putuo:saved:1':['yang-liu'],'siamsi:today':{day:'2026-12-30',n:2}};
 const old=new Map([['putuo:saved:1','[]']]);
 assert.throws(()=>applyBackup({getItem:k=>old.get(k)??null,setItem:(k,v)=>{if(k==='siamsi:today')throw Error('quota');old.set(k,v)}},items));
 assert.equal(old.get('putuo:saved:1'),'[]')
});

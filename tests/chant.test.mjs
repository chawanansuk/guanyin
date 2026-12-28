import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {position,beads,totalSeconds,beatSeconds,TEMPI,MUSIC_BEATS,MUSIC_PARTS,musicSrc,readLog,addLog,lastDays,bangkokDay,LOG_KEY} from '../src/lib/chant.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('chant position follows the beat and holds the last syllable',()=>{
 const o={rounds:3,pace:'normal',syllables:7},b=beatSeconds('normal');
 assert.deepEqual(position(-1,o),{done:0,syllable:-1,finished:false});
 assert.equal(position(0,o).syllable,0);
 assert.equal(position(6*b,o).syllable,6);assert.equal(position(7.5*b,o).syllable,6);
 assert.deepEqual(position(8*b,o),{done:1,syllable:0,finished:false});
 assert.equal(position(totalSeconds(3,'normal')-.01,o).finished,false);
 assert.deepEqual(position(totalSeconds(3,'normal'),o),{done:3,syllable:-1,finished:true});
 assert.equal(position(7*b,{...o,syllables:6}).syllable,5);
});
test('page tempo matches the rendered music',()=>{
 const py=readFileSync('scripts/render-chant-music.py','utf8');
 const tempi=Object.fromEntries([...py.match(/TEMPI = \{(.*?)\}/)[1].matchAll(/'(\w+)': (\d+)/g)].map(m=>[m[1],+m[2]]));
 assert.deepEqual(tempi,TEMPI);assert.equal(+py.match(/BEATS, TAIL = (\d+)/)[1],MUSIC_BEATS);
});
test('beads start at the top and go clockwise',()=>{
 const b=beads(108);assert.equal(b.length,108);assert.deepEqual(b[0],{x:50,y:4});assert.ok(b[1].x>50);
});
test('practice log adds up per day, keeps 60 days and survives bad data',()=>{
 const s=store();addLog(s,'2026-12-28',{chant:7});addLog(s,'2026-12-28',{chant:21,sit:5});
 assert.deepEqual(readLog(s),{'2026-12-28':{chant:28,sit:5}});
 const week=lastDays(readLog(s),'2026-12-29');assert.equal(week.length,7);assert.equal(week[5].chant,28);assert.equal(week[6].chant,0);assert.equal(week[6].weekday,2);
 for(let i=0;i<80;i++)addLog(s,new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10),{sit:3});
 assert.equal(Object.keys(readLog(s)).length,60);
 s.setItem(LOG_KEY,'broken');assert.deepEqual(readLog(s),{});
 assert.equal(addLog({getItem(){return null},setItem(){throw Error()}},'2026-12-28',{sit:3}),false);
 assert.equal(bangkokDay(Date.parse('2026-12-28T17:30:00Z')),'2026-12-29');
});
test('every accompaniment part and long song exists and parts cycle',()=>{
 for(const pace of Object.keys(TEMPI))for(let k=0;k<MUSIC_PARTS;k++)assert.ok(existsSync('public'+musicSrc(pace,k)),musicSrc(pace,k));
 assert.equal(musicSrc('slow',MUSIC_PARTS),musicSrc('slow',0));
 const page=readFileSync('src/components/Chanting.astro','utf8'),long=[...page.matchAll(/'(\/audio\/long-[a-z-]+\.m4a)'/g)].map(m=>m[1]);
 assert.equal(long.length,3);for(const f of long)assert.ok(existsSync('public'+f),f);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {paths,steps,invitations,pins,monthCells,festival,dayPart} from '../src/lib/daily-life.mjs';
test('Shortcuts discard bad legacy data, deduplicate and retain selection order',()=>{
 assert.deepEqual(pins({}),paths.slice(0,4).map(p=>p[0]));
 assert.deepEqual(pins(['bad','lamp','lamp','merit','my','night','ritual']),['lamp','merit','my','night']);
 assert.equal(new Set(paths.map(p=>p[0])).size,paths.length);
});
test('Bangkok greetings switch at 05, 11 and 18',()=>{
 for(const [time,part] of [['04:59','night'],['05:00','morning'],['10:59','morning'],['11:00','day'],['17:59','day'],['18:00','night']])
 assert.equal(dayPart(Date.parse('2027-01-01T'+time+':00+07:00')),part);
});
test('Lotus calendar month boundaries and inclusive festival dates',()=>{
 assert.equal(monthCells(2028,1).length,29);
 assert.equal(monthCells(2027,1).length,28);
 assert.equal(monthCells(2026,12)[0],'2027-01-01');
 const d=[{kind:'veg',start:'2026-10-10',end:'2026-10-18'}];
 assert.deepEqual([9,10,18,19].map(i=>festival('2026-10-'+String(i).padStart(2,'0'),d)),['','veg','veg','']);
});
test('Every guided stop has a public invitation and no private state in the URL',()=>{
 const slugs=invitations.map(i=>i[0]);
 assert.equal(new Set(slugs).size,invitations.length);
 assert.deepEqual(steps.map(s=>s[0]),['ritual','offerings','lamp','chanting','blessings','metta']);
 for(const [slug] of steps)assert.ok(slugs.includes(slug));
 for(const [slug,title,caption] of invitations)assert.ok(/^[a-z0-9-]+$/.test(slug)&&title&&caption);
});

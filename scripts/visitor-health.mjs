// The existing build job runs on main and at 07:05 Asia/Bangkok.
import {readFileSync,existsSync} from 'node:fs';
import {load} from 'js-yaml';
import assert from 'node:assert/strict';
import {hoursOn,statusAt} from '../src/lib/schedule.mjs';
import {gzipSync} from 'node:zlib';
const read=p=>readFileSync(p,'utf8');
const page=k=>read('dist/'+k+'.html');
const {hours}=JSON.parse(read('src/data/site.json'));
const day=new Date(Date.now()+25200000).toISOString().slice(0,10);
const schedules=load(read('src/content/events/2570.yaml'));
const last=schedules.map(s=>s.end_date||s.date).sort((a,b)=>+b-+a)[0];
if(+last-Date.now()<60*86400000)console.warn('::warning::Review calendar coverage after '+last.toISOString().slice(0,10));
for(const s of hours.special_hours)if(s.date<day)console.warn('::warning::Past special hours '+s.date);
assert.equal(new Set(hours.weekly.map(d=>d.day)).size,hours.weekly.length);
for(const s of [...hours.weekly,...hours.special_hours]){
 for(const k of [s.open,s.close])assert.match(k,/^([01]\d|2[0-3]):[0-5]\d$/);
 assert(s.open<s.close);
}
for(let i=0;i<365;i++){
 const date=new Date(Date.parse(day)+i*86400000).toISOString().slice(0,10);
 const slot=hoursOn(hours,date);
 if(!slot)continue;
 for(const [time,open] of [[slot.open,true],[slot.close,false]]){
  assert.equal(statusAt(hours,new Date(date+'T'+time+':00+07:00')).label==='open',open,date+' '+time)
 }
}
const sitemap=read('dist/sitemap-0.xml');
for(const prefix of ['','en/','zh/'])for(const route of ['plan','driver','bangkok-guide','new-year','privacy']){
 const key=prefix+route,html=page(key);
 assert(sitemap.includes('/'+key+'</loc>'),key+' missing from sitemap');
 assert(html.includes('name="viewport"')&&html.includes('class="dock"'),key+' mobile navigation');
 for(const lang of ['th','zh-Hant','en'])assert(html.includes('hreflang="'+lang+'"'),key+' '+lang);
}
const home=page('index');
for(const key of ['index','siamsi','walk','calendar','plan','new-year','33-pang','museum','daily']){
 const html=page(key),kb=Math.ceil(gzipSync(html).length/1024);
 assert(kb<170,key+' HTML budget exceeded');
 assert.equal(html.includes('data-ga="'),home.includes('data-ga="'),key+' inconsistent measurement');
 if(html.includes('data-ga="'))assert(html.includes('data-decline')&&html.includes('data-accept')&&!html.includes('<script src="https://www.googletagmanager.com'),key+' consent missing');
 console.log(key,kb,'KiB gzipped')
}
for(let n=1;n<=100;n++)assert(existsSync('dist/siamsi/'+n+'.html'));
console.log('Visitor checks OK',day);
if(process.env.GITHUB_ACTIONS==='true')await import('./mobile-smoke.mjs');
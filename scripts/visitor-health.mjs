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
// Check published assets and guard media budgets before promotion.
const {statSync}=await import('node:fs');
const media=new Set(['/audio/tour-th-2.mp3','/video/tour/putuo-tour-2.mp4','/video/tour/putuo-tour-2.webp']);
for(const key of ['tour','keepsake','index','chanting','here','blessings','siamsi']){
 const html=page(key);
 assert(gzipSync(html).length<180*1024,key+' page weight');
 for(const [,asset] of html.matchAll(/(?:src|poster)="(\/(?:audio|images|video)\/[^"?#]+\.(?:m4a|mp3|webp|mp4|jpg|png))"/g))media.add(asset);
 if(key==='chanting')for(const [,url] of html.matchAll(/"(\/audio\/[^"]+?\.(?:mp3|m4a))"/g))media.add(url);
}
for(const [id,data] of Object.entries(JSON.parse(read('src/data/tour-photos.json'))))for(const w of data.widths)media.add('/images/tour/'+id+'-'+w+'.'+data.v+'.webp');
for(const asset of media){
 const bytes=statSync('dist'+asset).size;
 assert(bytes>100,'Empty asset '+asset);
 if(asset.startsWith('/images/tour/')&&bytes>600000)console.warn('::warning::Large photo '+asset);
 if(asset.endsWith('.mp4')&&bytes>16000000)console.warn('::warning::Large video '+asset)
}
const pins=JSON.parse(read('src/data/altar-map.json')).statues;
assert.equal(new Set(pins.map(p=>p.order)).size,pins.length);
assert(pins.every(p=>p.x>0&&p.x<100&&['front','back'].includes(p.row)));
console.log('Checked media files',media.size,'map pins',pins.length);
console.log('Visitor checks OK',day);
if(process.env.GITHUB_ACTIONS==='true')await import('./mobile-smoke.mjs');
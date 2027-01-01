import { readFileSync,writeFileSync } from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';

// Generate the app icons from the same shrine seal used by the website.
const icons=[];
for(const size of [192,512]){
 const src='/putuo-'+size+'.png';
 await sharp('public/favicon.svg',{density:600}).resize(size,size).flatten({background:'#fbf9f3'}).png().toFile('dist'+src);
 icons.push({src,sizes:size+'x'+size,type:'image/png'});
}
const build={};
for(const lang of ['th','zh']){
 const zh=lang==='zh';
 const start=zh?'/zh/daily':'/daily',manifest=zh?'/zh-app.webmanifest':'/app.webmanifest';
 writeFileSync('dist'+manifest,JSON.stringify({
   id:start,start_url:zh?start:'/',shortcuts:zh?[]:[{name:'ถึงตำหนักแล้ว',url:'/here'},{name:'บทสวด',url:'/worship/prayers'},{name:'สวนดอกบัว',url:'/garden'}],scope:'/',display:'standalone',lang:zh?'zh-Hant':'th',
   name:zh?'普陀觀音堂':'ตำหนักผู่โถวเจ้าแม่กวนอิม',short_name:zh?'普陀觀音堂':'ผู่โถว',
   background_color:'#fbf9f3',theme_color:'#58121c',icons
 }));
 const html=readFileSync('dist'+start+'.html','utf8');
 const files=new Set([start,manifest,'/favicon.svg','/apple-touch-icon.png',...icons.map(i=>i.src),
 '/images/pang/visit-map-480.webp','/images/pang/visit-map-1086.webp']);
 for(const [,name] of html.matchAll(/data-photo="(pang-\d+)"/g))files.add('/images/pang/'+name+'-480.webp');
 function collect(text){
  for(const [url] of text.matchAll(/\/(?:_astro|fonts)\/[\w./-]+\.(?:woff2|js|css)\b/g)) files.add(url);
  for(const [,name] of text.matchAll(/["'\x60]\.\/([\w.-]+\.js)["'\x60]/g))files.add('/_astro/'+name);
 }
 collect(html);
 const digest=createHash('sha256').update(html);
 for(const path of files){
   if(path===start)continue;
   const content=readFileSync('dist'+path);
   digest.update(content);
   if(path.endsWith('.js')||path.endsWith('.css'))collect(content.toString());
 }
 build[lang]={start,files:[...files],key:'putuo-daily-'+lang+'-'+digest.digest('hex').slice(0,16)};
}
writeFileSync('dist/sw.js','const bundles='+JSON.stringify(build)+';\n'+readFileSync('scripts/daily-worker.js','utf8'));


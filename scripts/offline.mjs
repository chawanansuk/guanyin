import {readdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const dist='dist';

const pages=['index','daily','device','here','walk','worship/prayers','chanting','meditation','metta','first-visit','33-pang',...readdirSync(dist+'/worship/prayers').filter(f=>f.endsWith('.html')).map(f=>'worship/prayers/'+f.slice(0,-5)),...readdirSync(dist+'/33-pang').filter(f=>f.endsWith('.html')).map(f=>'33-pang/'+f.slice(0,-5))];
const files=new Map();
for(const page of pages)files.set(page==='index'?'/':'/'+page,dist+'/'+page+'.html');
for(const file of readdirSync(dist+'/_astro'))if(/\.(js|css|mjs)$/.test(file))files.set('/_astro/'+file,dist+'/_astro/'+file);
for(const file of readdirSync(dist+'/fonts',{recursive:true}))if(/\.(woff2?)$/.test(file)&&(!file.includes('/')||/walk|prayers|here|33-pang|chanting|meditation/.test(file)))files.set('/fonts/'+file,dist+'/fonts/'+file);
for(const file of readdirSync(dist+'/images/pang'))if(/^(pang-\d\d(?:-b)?|shrine-altar|shrine-exterior)-480\.webp$|^shrine-altar-row-b-1759\.webp$/.test(file))files.set('/images/pang/'+file,dist+'/images/pang/'+file);
for(const file of readdirSync(dist+'/audio'))if(/^guide-\d\d\.mp3$/.test(file))files.set('/audio/'+file,dist+'/audio/'+file);
for(const url of ['/app.webmanifest','/apple-touch-icon.png','/favicon.svg','/putuo-192.png','/putuo-512.png','/images/ritual/landscapes.webp'])files.set(url,dist+url);
const hash=createHash('sha256');let size=0;
for(const [url,file] of files){hash.update(url).update(readFileSync(file));size+=statSync(file).size}
const version=hash.digest('hex').slice(0,16);
const pack={version,urls:[...files.keys()],size};
writeFileSync(dist+'/offline-index.json',JSON.stringify(pack));
console.log('Offline guide',pages.length,'pages',files.size,'assets',(size/1048576).toFixed(1),'MiB');


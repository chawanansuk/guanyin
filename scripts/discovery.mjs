import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import sharp from 'sharp';

const path='dist/sitemap-0.xml';
const xml=readFileSync(path,'utf8');
const images=new Map(),cards=new Set(),alternates=new Map();
const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
for(const url of urls){
  const {pathname,origin}=new URL(url);
  const file=join('dist',(pathname==='/'?'index':decodeURIComponent(pathname))+'.html');
  const html=readFileSync(file,'utf8');
  if(!html.includes('rel="canonical" href="'+url+'"'))throw Error('Canonical mismatch '+url);
  const card=html.match(/property="og:image" content="([^"]+)"/)?.[1];
  if(!card||new URL(card).origin!==origin||!html.includes('property="og:image:alt"'))throw Error('Missing social preview '+url);
  cards.add(new URL(card).pathname);
  if(/name="robots" content="noindex/.test(html))continue;
  const links=[...html.split('</head>')[0].matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
  if(links.length)alternates.set(url,links.map(m=>m[1]+' '+m[2]).sort());
  for(const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)){
    const photo=JSON.parse(match[1]).primaryImageOfPage;
    if(!photo?.contentUrl)continue;
    const image=new URL(photo.contentUrl);
    if(image.origin!==origin||!existsSync(join('dist',image.pathname))||!html.includes(image.pathname))
      throw Error('Missing page image '+url);
    images.set(url,image.href);
  }
}
for(const [url,links] of alternates){
 for(const link of links){
  const target=link.split(' ')[1];
  if(JSON.stringify(alternates.get(target))!==JSON.stringify(links))throw Error('Language links disagree '+url+' '+target);
 }
}
for(const card of cards){
 const m=await sharp(join('dist',card)).metadata();
 if(m.width!==1200||m.height!==630||m.format!=='jpeg')throw Error('Invalid social card '+card);
}
if(images.size&&!xml.includes('xmlns:image='))throw Error('Missing sitemap image namespace');
const updated=xml.replace(/<url>[\s\S]*?<\/url>/g,entry=>{
 const href=images.get(entry.match(/<loc>([^<]+)<\/loc>/)?.[1]);
 if(!href||entry.includes('<image:image>'))return entry;
 return entry.replace('</url>','<image:image><image:loc>'+href.replaceAll('&','&amp;')+'</image:loc></image:image></url>');
});
writeFileSync(path,updated);
console.log('Discovery checks',urls.length,'URLs,',images.size,'primary images,',cards.size,'share cards');

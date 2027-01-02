import {createRequire} from 'node:module';
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
const sharp=createRequire(import.meta.url)('sharp');
const {images}=JSON.parse(readFileSync('src/data/photos.json','utf8'));
// ชื่อภาพของแต่ละปางอยู่ในช่อง photo ของหน้าปาง
const photoOf=Object.fromEntries(readdirSync('src/content/pang').filter(f=>f.endsWith('.md')).map(f=>[parseInt(f),readFileSync('src/content/pang/'+f,'utf8').match(/^photo:\s*"?([\w-]+)/m)[1]]));
mkdirSync('public/wallpapers',{recursive:true});
const W=1080,H=2400;
const palettes=[
 ['#0a2630','#27796b','#03252e','#ffcd7e'],
 ['#391825','#a9433b','#320e21','#ffc586'],
 ['#081938','#38558a','#09162c','#ece2ad'],
 ['#382944','#926392','#301635','#ffde97'],
 ['#362114','#aa6835','#30150f','#ffe09c'],
 ['#182931','#607e8b','#172331','#ffe9be']
];
const svg=body=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`);
async function background(index){
 const [top,mid,base,gold]=palettes[index];
 const art=await sharp('public/images/blessings/'+index+'.webp').resize(W,1170).png().toBuffer();
 const fade=svg(`<defs><linearGradient id="a" x2="0" y2="1">
 <stop stop-color="${top}"/><stop offset=".35" stop-color="${mid}"/><stop offset=".78" stop-color="${base}"/><stop offset="1" stop-color="${base}"/></linearGradient></defs>
 <rect width="100%" height="100%" fill="url(#a)"/>`);
 const overlay=svg(`<defs><linearGradient id="t" x2="0" y2="1">
 <stop stop-color="${top}"/><stop offset=".28" stop-color="${mid}" stop-opacity="1"/><stop offset=".48" stop-color="${mid}" stop-opacity=".48"/><stop offset=".7" stop-color="${base}" stop-opacity=".25"/><stop offset=".77" stop-color="${base}"/><stop offset="1" stop-color="${base}"/></linearGradient>
 <radialGradient id="sun"><stop stop-color="#fffad6"/><stop offset=".45" stop-color="${gold}" stop-opacity=".86"/><stop offset="1" stop-color="${gold}" stop-opacity="0"/></radialGradient></defs>
 <rect width="100%" height="100%" fill="url(#t)"/>
 <circle cx="540" cy="991" r="532" fill="url(#sun)"/>
 <g fill="none" stroke="${gold}" opacity=".8" transform="translate(540 991)">
 ${[333,343,386,396].map(r=>`<circle r="${r}" stroke-width="1.7"/>`).join('')}
 ${Array.from({length:72},(_,i)=>`<path transform="rotate(${5*i})" d="M0 -304V-${i%4?364:427} M-13 -345 Q0 -415 13 -345" />`).join('')}</g>
 <g fill="${gold}">${Array.from({length:134},(_,i)=>`<circle cx="${(i*737)%1080}" cy="${490+(i*i*37)%1457}" r="${1+i%4*.73}" opacity="${.25+(i%5)*.13}"/>`).join('')}</g>
 <g transform="translate(540 1865)" stroke="${gold}" stroke-width="2" fill="none" opacity=".85">
 <path d="M-366 0H-86L-78 -8L-70 0L-78 8L-86 0M366 0H86L78 -8L70 0L78 8L86 0"/>
 ${[-64,-32,0,32,64].map(a=>`<path transform="rotate(${a})" d="M0 0Q-31 -24 0 -59Q31 -24 0 0Z"/>`).join('')}</g>`);
 return sharp(fade).composite([{input:art,top:680,left:0},{input:overlay}]).png().toBuffer();
}
for(let index=0;index<6;index++){
 const bg=await background(index);
 for(let n=index+1;n<=33;n+=6){
  const id='pang-'+String(n).padStart(2,'0'), photo=photoOf[n], width=images[photo].widths.at(-1);
  const {data,info}=await sharp('public/images/pang/'+photo+'-'+width+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  // ภาพครึ่งองค์ (ไม่เห็นฐาน): ให้ชายผ้าจางหายไปในฉาก ไม่เห็นรอยตัด
  const half=['pang-17','pang-28-b'].includes(photo), from=info.height*.80, soft=y=>{const k=Math.min(1,Math.max(0,(info.height-1-y)/(info.height-from)));return k*k*(3-2*k)};
  let l=info.width,t=info.height,r=0,b=0;
  for(let j=0;j<data.length;j+=4){
   const red=data[j],sat=(red-Math.max(data[j+1],data[j+2]))/Math.max(1,red);
   const a=Math.min(1,Math.max(0,(.89-sat)/.66));
   if(a<1){data[j+3]=Math.round(a*data[j+3]);data[j]=Math.min(red,data[j+1]+22)}
   if(a>.7){
    const x=j/4%info.width,y=Math.floor(j/4/info.width);
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   }
   if(half&&a>0)data[j+3]=Math.round(data[j+3]*soft(Math.floor(j/4/info.width)));
  }
  const statue=await sharp(data,{raw:info}).extract({left:l,top:t,width:r-l+1,height:b-t+1})
   .resize(806,1020,{fit:'inside'}).png().toBuffer({resolveWithObject:true});
  const left=Math.round((W-statue.info.width)/2),top=1740-statue.info.height;
  const shade=await sharp(statue.data).linear([0,0,0,0.58],[25,10,8,0]).extend({top:64,left:64,bottom:64,right:64,background:'#0000'}).blur(20).png().toBuffer();
  const path='public/wallpapers/'+id;
  const full=await sharp(bg).composite([{input:shade,left:left-64,top:top-42},{input:statue.data,left,top}]).jpeg({quality:90}).toBuffer();
  await sharp(full).resize(270,600).jpeg({quality:83}).toFile(path+'-sm.jpg');
  writeFileSync(path+'.jpg',full);
 }
}

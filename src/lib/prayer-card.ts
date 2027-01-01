import type {Work} from './museum';

const palettes={
 ivory:{top:'#eddab9',sky:'#ffeaca',base:'#fff3dc',foot:'#f5e5c7',row:3},
 mural:{top:'#521f17',sky:'#9d4825',base:'#692b21',foot:'#2e171b',row:4},
 ink:{top:'#c6c1ad',sky:'#ede9db',base:'#faf5e8',foot:'#dfdfd1',row:5},
 rose:{top:'#711736',sky:'#c66278',base:'#811f41',foot:'#390c26',row:6},
 amber:{top:'#5a2b0c',sky:'#d88622',base:'#743509',foot:'#311602',row:7},
 violet:{top:'#2b133b',sky:'#653974',base:'#402054',foot:'#1e0e2c',row:8},
 dawn:{top:'#490b18',sky:'#b13924',base:'#580d1c',foot:'#310712',row:0},
 pond:{top:'#022d2e',sky:'#488273',base:'#073d3b',foot:'#021f26',row:1},
 moon:{top:'#0b142f',sky:'#354e82',base:'#101f43',foot:'#070e23',row:2}
};
export type CardTheme=keyof typeof palettes;
const scenes=new Map<number, Promise<HTMLImageElement|null>>();
function painting(i:number){
 if(i<3)return landscape();
 if(!scenes.has(i)){
  const img=new Image();img.src='/images/blessings/'+(i-3)+'.webp';
  scenes.set(i,img.decode().then(()=>img).catch(()=>{scenes.delete(i);return null}));
 }
 return scenes.get(i)!;
}
let scene:Promise<HTMLImageElement|null>|undefined;
function landscape(){
 if(!scene){
  const img=new Image();
  img.src='/images/ritual/landscapes.webp';
  scene=img.decode().then(()=>img).catch(()=>{scene=undefined;return null});
 }
 return scene;
}

// The 33 source portraits have a red studio backdrop. Preserve the original
// proportions, including the pedestal, and feather the edge at export size.
export function portrait(img:HTMLImageElement){
 const layer=document.createElement('canvas');
 const scale=Math.min(495/img.naturalWidth,558/img.naturalHeight);
 const width=layer.width=Math.round(img.naturalWidth*scale),height=layer.height=Math.round(img.naturalHeight*scale);
 const ctx=layer.getContext('2d')!;
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(img,0,0,width,height);
 const pixels=ctx.getImageData(0,0,width,height),p=pixels.data;
 let top=height,bottom=0;
 for(let i=0;i<p.length;i+=4){
  const r=p[i]!,g=p[i+1]!,b=p[i+2]!;
  const sat=(r-Math.max(g,b))/Math.max(1,r);
  const a=Math.min(1,Math.max(0,(.89-sat)/.66));
  if(a<1){p[i+3]=Math.round(a*p[i+3]!);p[i]=Math.min(r,g+22)}
  if(a>.7){
   const y=Math.floor(i/(4*width));
   top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
 }
 ctx.putImageData(pixels,0,0);
 return {layer,top,bottom};
}
export async function makePrayerCard(w:Work,photo:HTMLImageElement,zh:boolean,en=false,recipient='',theme:CardTheme='dawn', extra?:{han:string;title:string;from:string;date:string;format:string;tint?:string;rawAddress?:boolean;large?:boolean}){
 const th='"Noto Serif Thai"',tc='"Putuo Han", "Noto Serif TC", "Noto Serif CJK TC"',family=(zh?tc+', '+th:th+', '+tc)+', serif';
 const brand=en?'Putuo Guanyin Shrine':zh?'普陀觀音堂':'ตำหนักผู่โถวเจ้าแม่กวนอิม';
 const [art]=await Promise.all([painting(palettes[theme].row),
   document.fonts.load('400 58px '+th,brand+w.th+w.prayer+recipient+'ถึง ภาพประกอบ').catch(()=>[]),
   document.fonts.load('400 58px '+tc,w.cn+(extra?extra.han+extra.title+extra.from+extra.date:'')+'普陀觀音堂示意圖'+w.prayer+recipient).catch(()=>[])]);
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1350;
 const c=canvas.getContext('2d')!,pal=palettes[theme];
 const light=theme==='ink'||theme==='ivory';
 const gold=light?'#773519':'#ffdc95',cream=light?'#311d1b':'#fff6dc',pi=Math.PI;
 const gradient=(g:CanvasGradient,...stops:string[])=>{
  stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));return g;
 };
 const foil=light?gradient(c.createLinearGradient(0,0,990,1200),'#8e5822','#6a3c18','#9a712e'):gradient(c.createLinearGradient(0,0,990,1200),'#bd792f','#fff2b8','#e9b65e','#fff0ac','#bd813a','#ffe6a0');
 c.fillStyle=gradient(c.createLinearGradient(0,0,0,1240),pal.top,pal.sky,pal.base,pal.base,pal.foot);
 c.fillRect(0,0,1080,1350);
 if(art&&pal.row>=3){
  const end=theme==='ink'?660:726;
  c.drawImage(art,0,0,1080,end);
  c.fillStyle=gradient(c.createLinearGradient(0,0,0,end),pal.top+'48',pal.top+'00',pal.base+'00',pal.base+'0a',pal.base);
  c.fillRect(0,0,1080,end);
 }else if(art){
  const strip=art.naturalHeight/3;
  const scenery=document.createElement('canvas');scenery.width=1080;scenery.height=450;
  const sc=scenery.getContext('2d')!;
  sc.drawImage(art,0,strip*pal.row+3,art.naturalWidth,strip-6,0,0,1080,450);
  sc.globalCompositeOperation='destination-in';
  sc.fillStyle=gradient(sc.createLinearGradient(0,0,0,450),'#0000','#0009','#000','#000','#000');
  sc.fillRect(0,0,1080,450);
  c.drawImage(scenery,0,276);
  c.fillStyle=gradient(c.createLinearGradient(0,276,0,548),pal.sky+'00',pal.sky+'58',pal.base+'00');
  c.fillRect(0,276,1080,272);
  c.fillStyle=gradient(c.createLinearGradient(0,540,0,726),pal.base+'00',pal.base+'30',pal.base);
  c.fillRect(0,540,1080,188);
 }
 c.fillStyle=gradient(c.createRadialGradient(540,355,130,540,355,630),'#ffdf9900',pal.top+'10',pal.foot+'70');
 c.fillRect(0,0,1080,1350);
 function circle(x:number,y:number,r:number){c.beginPath();c.arc(x,y,r,0,pi*2)}
 function star(x:number,y:number,r:number){
  c.save();c.translate(x,y);c.scale(r,r);c.fillStyle=foil;
  c.fill(new Path2D('M0 -1 Q.08 -.08 .72 0 Q.08 .08 0 1 Q-.08 .08 -.72 0 Q-.08 -.08 0 -1'));c.restore();
 }
 // A gilded nimbus with paired filigree petals and light rays.
 c.save();c.translate(540,349);
 if(theme==='ink')c.scale(.86,.86);
 if(theme==='mural')c.rotate(pi/12);
 c.fillStyle=gradient(c.createRadialGradient(0,0,15,0,0,334),'#fff8cc','#ffdf92','#ffca65aa','#ffcb5800');
 circle(0,0,334);c.fill();
 c.strokeStyle=foil;
 for(let j=0;j<96;j++){
  c.globalAlpha=j%4===0?.58:.26;c.lineWidth=j%4===0?2:1;
  c.beginPath();c.moveTo(0,112);c.lineTo(0,j%4===0?291:265);c.stroke();
  c.rotate(pi/48);
 }
 c.globalAlpha=theme==='ink'?.36:.86;
 for(const r of [193,200,245,249]){
  circle(0,0,r);c.lineWidth=r===245?3:1.4;c.stroke();
 }
 const petal=new Path2D('M-26 198 Q-23 220 0 242 Q23 220 26 198 M-14 206 Q-11 219 0 229 Q11 219 14 206');
 for(let i=0;i<24;i++){
  c.lineWidth=1.6;c.stroke(petal);circle(0,215,3);c.fillStyle=gold;c.fill();
  c.rotate(pi/12);
 }
 c.restore();
 for(let i=0;i<96;i++){
  const x=80+(i*137)%920,y=86+(i*79)%526;
  c.globalAlpha=.28+.62*(i%7)/6;star(x,y,i%8===0?10:2+i%4);
 }
 c.globalAlpha=1;
 const {layer,top,bottom}=portrait(photo);
 const k=Math.min(1.4,(extra?563:515)/Math.max(1,bottom-top),(extra?545:500)/layer.width),h=(bottom-top)*k;
 c.save();if(extra){
  c.save();c.globalCompositeOperation='screen';
  c.fillStyle=gradient(c.createRadialGradient(540,265,4,540,265,223),'#fffad5bf','#ffe88f60','#ffcf6a00');
  c.fillRect(312,39,456,452);c.restore();
 }
 c.shadowColor='#240d1380';c.shadowBlur=24;c.shadowOffsetY=12;
 c.drawImage(layer,540-layer.width*k/2,(extra?348:366)-h/2-top*k,layer.width*k,layer.height*k);c.restore();
 // Double frame, stepped meander corners and mirrored lotus tracery.
 if(extra?.tint){c.lineWidth=18;c.strokeStyle=extra.tint;c.strokeRect(9,9,1062,1332)}
 c.strokeStyle=foil;c.lineWidth=4;c.strokeRect(26,26,1028,1298);
 c.lineWidth=1.4;c.strokeRect(41,41,998,1268);
 for(const dx of [-1,1])for(const dy of [-1,1]){
  c.save();c.translate(dx>0?41:1039,dy>0?41:1309);c.scale(dx,dy);
  c.lineWidth=3;
  c.stroke(new Path2D('M0 131H14V84H36V36H84V14H131V0 M0 17H17V58H0 M17 17H58V0 M36 72H58V58H72V36 M14 105H26V93H14 M105 14V26H93V14'));
  star(85,85,18);c.restore();
 }
 function lotus(x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s);c.lineWidth=2.8;c.strokeStyle=foil;
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   c.stroke(new Path2D('M0 0 Q-34 -22 0 -57 M0 0 Q-32 -5 -35 -40 L-15 -31 M0 0 Q-37 9 -58 -19 Q-42 -22 -30 -19 M6 5 Q-18 16 -46 5 Q-63 0 -75 4'));
   c.restore();
  }
  c.restore();
 }
 for(const dx of [-1,1]){
  c.save();c.translate(540,0);c.scale(dx,1);c.lineWidth=1.8;c.strokeStyle=foil;
  c.stroke(new Path2D('M56 684H307 Q381 684 383 655 Q386 632 365 638 Q355 643 363 652 Q373 658 375 647 M300 684 Q349 686 379 676 Q419 662 445 673 M337 683 Q386 698 423 686'));
  star(325,684,11);star(453,675,6);
  c.stroke(new Path2D('M220 1227H405'));star(210,1227,8);c.restore();
 }
 lotus(540,683,.87);
 const font=(size:number,f=family)=>{c.font='400 '+size+'px '+f};
 function line(t:string,y:number,size:number,color:string|CanvasGradient=cream,width=886,f=family){
  font(size,f);c.textAlign='center';c.fillStyle=color;
  const natural=c.measureText(t).width;
  if(natural>width)font(Math.max(size*.62,size*width/natural),f);
  c.fillText(t,540,y,width);
 }
 if(w.art){
  c.fillStyle=pal.foot;c.fillRect(749,564,249,51);
  
  font(28);c.textAlign='center';c.fillStyle=cream;
  c.fillText(en?'Illustration':zh?'示意圖':'ภาพประกอบ',873,600,232);
 }
 if(extra){
  const {han,title,date,from,format}=extra;
  const name=zh?w.cn:w.th;
  const hasTo=!!recipient;
  const subject=extra.rawAddress?recipient:hasTo?(zh?'致 ':en?'To ':'แด่ ')+recipient:'';
  const signature=from?(zh?'來自 ':en?'From ':'จาก ')+from:'';
  line(han.split('').join('  '),757,62,gold,770);
  line(title,824,extra.large?58:52,cream,900);
  if(hasTo)line(subject,886,41,gold,862);
  const segment=(s:string,granularity:'grapheme'|'word')=>typeof Intl.Segmenter==='function'?
   Array.from(new Intl.Segmenter(zh?'zh':en?'en':'th',{granularity}).segment(s),x=>x.segment):Array.from(s);
  const layout=(s:string,maxWidth:number)=>{
   const rows:string[]=[];
   for(const para of s.split(/\n/)){
    let row='';
    for(const token of segment(para,'word')){
     const units=c.measureText(token).width>maxWidth?segment(token,'grapheme'):[token];
     for(const u of units){
      if(row&&c.measureText(row+u).width>maxWidth&&!/^[，。、！？,.!?]/.test(u)){rows.push(row.trim());row=''}
      row+=(row?u:u.trimStart());
     }
    }
    if(row.trim())rows.push(row.trim());
   }
   return rows;
  };
  const start=hasTo?905:844,end=from?1098:1156;
  let size=extra.large?84:zh?65:63,rows:string[]=[];
  for(;size>12;size--){
   font(size);rows=layout(w.prayer,880);
   if(rows.length*size*1.47<=end-start){
    if(rows.length===2&&!w.prayer.includes('\n')){
     const tokens=segment(w.prayer,'word');let score=Infinity;
     for(let n=1;n<tokens.length;n++){
      const a=tokens.slice(0,n).join('').trim(),b=tokens.slice(n).join('').trim();
      if(!a||!b||/^[，。、！？,.!?]/.test(b))continue;
      const x=c.measureText(a).width,y=c.measureText(b).width;
      const joined=/ความ$|การ$|ขอ$|และ$|ให้$|มี$|ของ$|ได้$|ทุก$|เป็น$|ที่$|ใน$|ด้วย$|ดั่ง$|อย่าง$|แข็ง$|สบาย$|เสมอ$/.test(a);
      const cost=Math.abs(x-y)+(joined?1100:0)+(/\s$|[，。]$/.test(tokens[n-1]!)?0:245)+(/^(คือ|และ|ขอให้|ให้|มี)/.test(b)?0:145);
      if(Math.max(x,y)<=882&&cost<score){score=cost;rows=[a,b]}
     }
    }
    break;
   }
  }
  rows.forEach((s,i)=>line(s,(start+end)/2+size*.33+(i-(rows.length-1)/2)*size*1.47,size,cream,900));
  if(signature)line(signature,1138,36,gold,865);
  line([name,date].filter(Boolean).join('  ·  '),1194,30,gold,785);
  line(brand,1240,34,gold,414);line('putuoguanyin.com',1283,26,gold,500,'Georgia,serif');
  const out=document.createElement('canvas');
  out.width=1080;out.height=format==='square'?1080:format==='story'?1920:1350;
  const oc=out.getContext('2d')!;
  if(format==='square'){
   // Keep the statue and all lettering in proportion.
   oc.fillStyle=gradient(oc.createLinearGradient(0,0,0,1080),pal.top,pal.foot);
   oc.fillRect(0,0,1080,1080);oc.drawImage(canvas,108,0,864,1080);
   oc.strokeStyle=foil;oc.lineWidth=2;
   for(const x of [54,1026]){
    oc.beginPath();oc.moveTo(x,130);oc.lineTo(x,950);oc.stroke();
    oc.save();oc.translate(x,540);oc.rotate(pi/4);oc.fillStyle=foil;oc.fillRect(-12,-12,24,24);oc.restore();
   }
  }else{
   oc.fillStyle=gradient(oc.createLinearGradient(0,0,0,out.height),pal.top,pal.foot);
   oc.fillRect(0,0,1080,out.height);
   oc.drawImage(canvas,0,(out.height-1350)/2);
   if(format==='story'){
    oc.strokeStyle=foil;oc.lineWidth=2;
    for(const y of [175,1745]){
     oc.beginPath();oc.moveTo(255,y);oc.lineTo(825,y);oc.stroke();
     oc.save();oc.translate(540,y);oc.rotate(pi/4);oc.fillStyle=foil;oc.fillRect(-13,-13,26,26);oc.restore();
    }
   }
  }
  return new Promise<Blob>((ok,fail)=>out.toBlob(b=>b?ok(b):fail(new Error('PNG')),'image/png'));
 }
 line(zh?w.cn:w.th,763,58,foil);
 line(zh?w.th:w.cn.split('').join('  '),825,38,gold,820);
 if(recipient)line((en?'To ':zh?'致 ':'ถึง ')+recipient,907,47,gold,862);
 const parts=typeof Intl.Segmenter==='function'?
  Array.from(new Intl.Segmenter(zh?'zh-Hant':en?'en':'th',{granularity:'word'}).segment(w.prayer),i=>i.segment):
  Array.from(w.prayer);
 let size=zh?62:55,lines:string[]=[];
 const max=recipient?3:4;
 for(;size>=26;size--){
  font(size);lines=[];let s='';
  for(const word of parts){
   if(s&&c.measureText(s+word).width>880&&!/^[，。、！？,.!?]/.test(word)){lines.push(s.trim());s=''}
   s+=word;
  }
  if(s.trim())lines.push(s.trim());
  if(lines.length<=max)break;
 }
 const phrases=w.prayer.split(/\s+|(?<=，)/u).filter(Boolean);
 if(!en&&phrases.length===2&&phrases.every(t=>t.length>3)){
  font(size);
  const fit=Math.min(size,...phrases.map(t=>Math.floor(size*880/c.measureText(t).width)));
  if(fit>=39){size=fit;lines=phrases}
 }
 else if(lines.length===2){
  let best=Infinity;
  for(let i=1;i<parts.length;i++){
   const a=parts.slice(0,i).join('').trim(),b=parts.slice(i).join('').trim();
   if(!a||!b||/^[，。、！？,.!?]/.test(b))continue;
   const left=c.measureText(a).width,right=c.measureText(b).width;
   const score=Math.abs(left-right)+(/\s$|[，。]$/.test(parts[i-1]!)?0:230);
   if(Math.max(left,right)<=886&&score<best){lines=[a,b];best=score}
  }
 }
 const spacing=Math.min(size*1.52,(recipient?239:306)/Math.max(1,lines.length));
 const center=recipient?1069:1027;
 lines.forEach((t,i)=>line(t,center+(i-(lines.length-1)/2)*spacing,Math.min(size,spacing*.74)));
 line(zh?'普 陀 觀 音 堂':brand,1240,34,gold,416);
 line('putuoguanyin.com',1283,26,gold,540,'Georgia,serif');
 return new Promise<Blob>((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(new Error('PNG')),'image/png'));
}

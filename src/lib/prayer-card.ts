import type { Work } from './museum';

// Render locally from the same portrait and approved reading as the viewer.
export async function makePrayerCard(w:Work,photo:HTMLImageElement,zh:boolean,en=false,recipient=""){
 const th='"Noto Serif Thai"',tc='"Noto Serif TC"',gold='#eaca88',white='#fff2d5';
 const brand=en?'Putuo Guanyin Shrine':zh?'普陀觀音堂':'ตำหนักผู่โถวเจ้าแม่กวนอิม';
 await Promise.all([document.fonts.load('400 60px '+th,w.th+brand+(zh?'':w.prayer+'ภาพประกอบ')),
  document.fonts.load('400 60px '+tc,w.cn+'普陀觀音堂'+(zh?w.prayer+'示意圖':''))]);
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1350;
 const c=canvas.getContext('2d')!;
 const bg=c.createRadialGradient(540,400,80,540,570,930);
 bg.addColorStop(0,'#94201d');bg.addColorStop(.75,'#480e19');bg.addColorStop(1,'#240409');
 c.fillStyle=bg;c.fillRect(0,0,1080,1350);
 const metal=c.createLinearGradient(0,0,850,1300);
 ['#b98c4d','#ffe2a1','#bc8941','#f5d491','#a37839'].forEach((v,i)=>metal.addColorStop(i/4,v));
 c.strokeStyle=metal;c.lineWidth=4;c.strokeRect(32,32,1016,1286);
 c.lineWidth=1.5;c.strokeRect(45,45,990,1260);
 for(const dx of [1,-1])for(const dy of [1,-1]){
  c.save();c.translate(dx===1?45:1035,dy===1?45:1305);c.scale(dx,dy);
  c.lineWidth=3;c.strokeStyle=gold;
  c.stroke(new Path2D('M0 90H17V66H34V34H66V17H90V0M0 17H17V45H0M45 0V17H17M34 55H55V34M61 75L75 61 89 75 75 89Z'));
  c.restore();
 }
 function line(t:string,y:number,size:number,family:string,color=white,width=905){
  c.textAlign='center';c.fillStyle=color;c.font='400 '+size+'px '+family;
  c.fillText(t,540,y,width);
 }
 function arch(r:number){
  c.beginPath();c.moveTo(540-r,418+r*1.58);c.lineTo(540-r,418);
  c.arc(540,418,r,Math.PI,2*Math.PI);c.lineTo(540+r,418+r*1.58);c.closePath();
 }
 if(recipient)line((en?'To ':zh?'':'ถึง ')+recipient,123,46,th+', '+tc+', sans-serif',gold,810);
 else line('P U T U O    ·    '+w.no+'   /   33',118,27,'Georgia, serif',gold);
 arch(237);c.lineWidth=4;c.stroke();
 arch(226);c.lineWidth=2;c.stroke();
 c.save();arch(222);c.clip();
 c.fillStyle='#930406';c.fillRect(310,190,460,590);
 const k=Math.min(413/photo.naturalWidth,548/photo.naturalHeight);
 const dw=photo.naturalWidth*k,dh=photo.naturalHeight*k;
 c.drawImage(photo,540-dw/2,490-dh/2,dw,dh);
 const light=c.createRadialGradient(540,473,135,540,473,320);
 light.addColorStop(0,'#6c030000');light.addColorStop(1,'#31030988');
 c.fillStyle=light;c.fillRect(300,180,480,640);c.restore();
 if(w.art){
  c.fillStyle='#460a14';c.fillRect(415,724,250,44);
  line(en?'Illustration':zh?'示意圖':'ภาพประกอบ',756,27,zh?tc:th,gold);
 }
 line(zh?w.cn:w.th,879,69,zh?tc:th);
 line(zh?w.th:w.cn,946,41,zh?th:tc,gold);
 c.lineWidth=2;c.stroke(new Path2D('M290 987H511M569 987H790M540 977L550 987 540 997 530 987Z'));
 const language=en?'en':zh?'zh-Hant':'th';
 const parts=typeof Intl.Segmenter==='function'?
  Array.from(new Intl.Segmenter(language,{granularity:'word'}).segment(w.prayer),i=>i.segment):Array.from(w.prayer);
 const family=zh?tc:th;
 let size=47,lines:string[]=[];
 for(;size>=28;size--){
  c.font='400 '+size+'px '+family;
  lines=[];let s='';
  for(const word of parts){
   if(s&&c.measureText(s+word).width>892&&!/^[，。、！？]/.test(word)){lines.push(s.trim());s=''}
   s+=word;
  }
  if(s.trim())lines.push(s.trim());
  if(lines.length<=3)break;
 }
 // Choose a balanced break at a word boundary. Keep punctuation with the prior word.
 if(lines.length===2){
  let best=Infinity;
  for(let i=1;i<parts.length;i++){
   const a=parts.slice(0,i).join('').trim(),b=parts.slice(i).join('').trim();
   if(!a||!b||/^[，。、！？]/.test(b))continue;
   const left=c.measureText(a).width,right=c.measureText(b).width;
   const penalty=Math.abs(left-right)+(/\s$|[，。]$/.test(parts[i-1]!)?0:130);
   if(Math.max(left,right)<=900&&penalty<best){lines=[a,b];best=penalty}
  }
 }
 const spacing=Math.min(72,206/lines.length);
 lines.forEach((t,i)=>line(t,1120+(i-(lines.length-1)/2)*spacing,size,family));
 line(brand,1251,33,zh?tc:th,gold);
 line('putuoguanyin.com',1290,25,'Georgia, serif',gold);
 return new Promise<Blob>((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(new Error('PNG')),'image/png'));
}

import {animateCard} from './blessing-effects';
import {greetings} from './greeting-collection.mjs';
import {makePrayerCard,type CardTheme} from './prayer-card';
import type {Work} from './museum';
import {han} from '../data/blessings.json';

type Setup={
 photo:(s:string)=>Promise<HTMLImageElement>;form:()=>Work&{large:string};colors:string[];themes:CardTheme[];
 day:()=>number;image:()=>Blob|null;person:(role:number,cat:number,index:number)=>void;
}
export function startStudio(config:Setup){
 const find=(s:string)=>document.getElementById(s)!;
 const dialog=find('studio-result') as HTMLDialogElement,area=find('studio-files'),note=find('studio-note');
 const week=find('create-week') as HTMLButtonElement,film=find('create-film') as HTMLButtonElement;
 const people=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-for-person]'));
 const pools:[[number,number,number[]],...[number,number,number[]][]]=[
  [1,4,[5,1,21,25]],[4,4,[29,14,20,6,12]],[2,6,[22,17,14,28,4]],[3,0,[0,2,12,21]],[6,3,[29,19,20,22]],[8,2,[0,1,10,19]]
 ];
 const turns=people.map(()=>0);
 people.forEach((el,i)=>el.onclick=()=>{
  const [role,cat,choices]=pools[i]!;
  people.forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
  config.person(role,cat,choices[turns[i]!%choices.length]!);turns[i]++;note.textContent='เลือกคำพรสำหรับ'+el.textContent+'แล้ว'
 });
 const embedded=/Line\/|; wv\)/i.test(navigator.userAgent);
 const urls:string[]=[];
 const clean=()=>{area.replaceChildren();urls.splice(0).forEach(s=>URL.revokeObjectURL(s))};
 dialog.addEventListener('close',clean);
 const videoType=typeof MediaRecorder==='function'&&typeof HTMLCanvasElement.prototype.captureStream==='function'&&typeof MediaRecorder.isTypeSupported==='function'?
 ['video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t)):undefined;
 function add(blob:Blob,title:string,name:string,video=false){
  const url=URL.createObjectURL(blob);urls.push(url);
  const figure=document.createElement('figure'),label=document.createElement('figcaption');
  label.textContent=title;figure.append(label);
  if(video){
   const v=document.createElement('video');v.controls=true;v.playsInline=true;v.src=url;figure.append(v)
  }else{
   const img=new Image();img.alt=title;img.src=url;figure.append(img);
   if(embedded){const reader=new FileReader();reader.onload=()=>img.src=String(reader.result);reader.readAsDataURL(blob)}
  }
  if(!embedded){
   const a=document.createElement('a');a.download=name;a.href=url;a.textContent=video?'บันทึกวิดีโอ':'บันทึกภาพ';figure.append(a)
  }
  const f=new File([blob],name,{type:blob.type.split(';')[0]});
  try{if(navigator.share&&navigator.canShare?.({files:[f]})){
   const share=document.createElement('button');share.textContent='แชร์';share.onclick=async()=>{try{await navigator.share({files:[f]})}catch(e){if((e as Error).name!=='AbortError')find('result-help').textContent='แชร์ไม่ได้ ลองเปิดในเบราว์เซอร์ของเครื่อง'}};figure.append(share)
  }}catch{}
  area.append(figure);return f
 }
 function show(title:string,help:string){
  find('result-heading').textContent=title;find('result-help').textContent=help;
  note.textContent='';dialog.showModal();dialog.scrollTop=0
 }
 async function run(work:()=>Promise<void>){
  clean();week.disabled=film.disabled=true;
  try{await work()}catch{clean();note.textContent='สร้างไม่สำเร็จ ลองเปิดหน้านี้ใน Safari หรือ Chrome และเปิดจอไว้จนเสร็จ'}
  finally{week.disabled=film.disabled=false}
 }
 week.onclick=()=>run(async()=>{
  const w=config.form(),files:File[]=[];
  note.textContent='กำลังเตรียมภาพ…';
  const photo=await config.photo(w.large).catch(()=>config.photo(w.image));
  for(let i=1;i<=7;i++){
   const d=i%7,group=greetings.filter(g=>g.group===0&&g.day===d);
   const g=group[Math.floor(config.day()/7)%group.length]!;
   note.textContent='กำลังทำการ์ด '+i+' / 7';
   const blob=await makePrayerCard({...w,prayer:g.text},photo,false,false,'',config.themes[g.theme],{han:han[g.han]![0]!,title:g.title,date:'',from:'',format:'portrait',tint:config.colors[d]});
   files.push(add(blob,g.title,'Putuo-'+i+'.png'))
  }
  try{if(navigator.share&&navigator.canShare?.({files})){
   const send=document.createElement('button');send.textContent='แชร์ทั้ง 7 ภาพ';send.onclick=async()=>{try{await navigator.share({files})}catch(e){if((e as Error).name!=='AbortError')find('result-help').textContent='ลองส่งทีละรูป'}};area.prepend(send)
  }}catch{}
  show('พรประจำสัปดาห์',embedded?'กดค้างบนภาพที่ต้องการเก็บ':'บันทึกหรือส่งต่อได้ทีละวัน')
 });
 film.onclick=()=>{
  if(!videoType){note.textContent='เบราว์เซอร์นี้บันทึกวิดีโอไม่ได้ ลองเปิดใน Chrome หรือ Safari หรือส่งลิงก์การ์ดเคลื่อนไหว';return}
  const current=config.image();
  if(!current){note.textContent='รอให้การ์ดพร้อมก่อน แล้วแตะอีกครั้ง';return}
  run(async()=>{
   note.textContent='กำลังบันทึก 6 วินาที กรุณาเปิดหน้านี้ไว้';
   const base=new Image(),url=URL.createObjectURL(current);urls.push(url);base.src=url;await base.decode();
   const canvas=document.createElement('canvas'),overlay=document.createElement('canvas');
   const c=canvas.getContext('2d')!,width=canvas.width=720,height=canvas.height=Math.round(720*base.naturalHeight/base.naturalWidth);
   const stream=canvas.captureStream(25);
   let raf=0,stop=()=>{},rec:MediaRecorder|undefined;
   try{
    const recorder=rec=new MediaRecorder(stream,{mimeType:videoType,videoBitsPerSecond:3000000});
    const data:Blob[]=[];
    stop=animateCard(overlay,height===720?'square':height===1280?'story':'portrait');
    const blob=await new Promise<Blob>((resolve,reject)=>{
     const start=performance.now();
     const finish=window.setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},6000);
     const cancel=()=>{clearTimeout(finish);document.removeEventListener('visibilitychange',interrupt)};
     function interrupt(){if(document.hidden){cancel();reject(Error('hidden'))}}
     document.addEventListener('visibilitychange',interrupt);
     recorder.ondataavailable=e=>{if(e.data.size)data.push(e.data)};
     recorder.onstop=()=>{cancel();resolve(new Blob(data,{type:recorder.mimeType.split(';')[0]}))};
     recorder.onerror=()=>{cancel();reject(Error('recorder'))};
     const draw=()=>{
      c.drawImage(base,0,0,width,height);c.drawImage(overlay,0,0,width,height);
      const k=Math.min(1,(performance.now()-start)/3200);
      c.save();c.translate(360,height*.94);c.globalAlpha=.82;
      for(let i=-3;i<=3;i++){
       c.save();c.rotate(i*(.08+.31*k));c.fillStyle=i%2?'#ffebac':'#efa8a1';c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-10,-6,-6,-17,0,-26);c.bezierCurveTo(6,-17,10,-6,0,0);c.fill();c.restore()
      }c.restore();raf=requestAnimationFrame(draw)
     };
     try{draw();recorder.start()}catch(e){cancel();reject(e)}
    });
    if(!blob.size)throw Error('empty video');
    add(blob,'การ์ดเคลื่อนไหว','Putuo.'+(blob.type.includes('mp4')?'mp4':'webm'),true);
    show('วิดีโอคำพร',embedded?'หากไม่มีปุ่มแชร์ ให้เปิดเว็บในเบราว์เซอร์ของเครื่องเพื่อสร้างและบันทึก':'ตรวจข้อความบนการ์ดก่อนส่งต่อ')
   }finally{cancelAnimationFrame(raf);stop();if(rec?.state==='recording')rec.stop();for(const track of stream.getTracks())track.stop()}
  })
 }
}

import {statusAt} from './schedule.mjs';
import {themes,paths} from './daily-life.mjs';
import {intent,normalizeQuery as norm} from './visitor-search.mjs';
 (()=>{
 const box=document.querySelector('.finder'),input=box.querySelector('input'),hits=box.querySelector('#hits'),more=box.querySelector('#nextHits');
 const t=(a,b,c)=>box.dataset.lang==='en'?c:box.dataset.lang==='zh'?b:a;
 const quick=box.querySelector('#quick'),hours=quick.querySelector('[data-calendar]');
 const calendar=JSON.parse(hours.dataset.calendar);
 function refresh(){
  if(hours.hidden)return;
  const {label,slot,date}=statusAt(calendar,new Date());
  const times=slot?slot.open+'–'+slot.close:'';
  const today=label==='open'||label==='soon';
  const msg=label==='open'?t('เปิดอยู่ตอนนี้','開放中','Open now'):label==='soon'?t('วันนี้เปิด','今日開放','Opens today'):t('ขณะนี้ปิด','休堂','Closed now');
  const next=slot&&!today?t('เปิดอีกครั้ง','下次開放','Next opening')+' '+new Date(date+'T00:00Z').toLocaleDateString(t('th-TH-u-nu-latn','zh-Hant','en-GB'),{timeZone:'UTC',day:'numeric',month:'short'})+' ':'';
  hours.querySelector('[data-now]').textContent=msg+(times?' · '+next+times:'');
 }
 setInterval(refresh,30000);
 document.addEventListener('visibilitychange',refresh);
 const docs=JSON.parse(box.querySelector('#indexData').textContent).map(d=>({...d,key:norm(d.title),other:norm(d.alias),body:norm(d.text)}));
 let list=[],offset=0;
 function append(){
  for(const d of list.slice(offset,offset+12)){
   const a=document.createElement('a');a.href=d.url;
   if(d.image){const img=new Image();img.alt='';img.src=d.image;img.loading='lazy';a.append(img)}
   const title=document.createElement('span'),label=document.createElement('small');
   label.textContent=(d.n?t('ปางที่ ','第 ','Form ')+d.n:d.url.includes('/articles/')?t('บทความ','文章','Article'):d.url.includes('/wish/')?t('เรื่องที่ขอพร','祈願','Wish'):t('ข้อมูลตำหนัก','本堂資訊','Visitor guide'))+(d.pending?t(' · รอตรวจสอบ',' · 待查證',' · Under review'):'');
   title.append(label,document.createTextNode(d.title));a.append(title);hits.append(a)
  }
  offset+=12;more.hidden=offset>=list.length
 }
 let missTimer;
 function update(){
  const {q,route,answer,topic}=intent(input.value,box.dataset.lang);
  const related=box.querySelector('#topic-links');
  if(related){
   related.replaceChildren();
   const add=(href,name)=>{const a=document.createElement('a');a.href=href;a.textContent=name;related.append(a)};
   if(topic&&Object.hasOwn(themes,topic)){
    add('/wish/'+topic,'ดูปางที่เกี่ยวข้อง');
    add('/blessings#wish-'+topic,'เลือกการ์ดคำพร');
    add('/chanting','สวดพระนาม');
    add('/worship/prayers','อ่านบทสวด')
   }else if(q){
    for(const [path,name] of paths)if(norm(name).includes(q))add('/'+path,name)
   }
   related.hidden=!related.children.length
  }
  quick.hidden=!answer;
  quick.querySelectorAll('[data-answer]').forEach(el=>el.hidden=el.dataset.answer!==answer);
  refresh();
  const num=q.match(/^(?:ปาง(?:ที่)?|form|第|หมายเลข|เลข|#)?0*(\d{1,2})(?:尊|号)?$/);
  function score(d){
   if(num)return d.n===Number(num[1])?120:0;
   if(route&&route===d.url)return 130;
   if(topic&&d.n)return d.topics?.includes(topic)?95:0;
   if(d.pending)return d.key.includes(q)?5:0;
   if(d.key===q)return 110;
   if(!d.n&&d.other.includes(q))return 100;
   if(d.key.includes(q)||d.other.includes(q))return d.n?90:80;
   return d.body.includes(q)?d.n?60:20:0
  }
  list=q?docs.map(d=>({d,s:score(d)})).filter(x=>x.s).sort((a,b)=>b.s-a.s).map(x=>x.d):[];
  clearTimeout(missTimer);
  if(q && !list.length && !answer && (!related||related.hidden))missTimer=setTimeout(()=>document.dispatchEvent(new Event('putuo:no-results')),1200);
  box.querySelector('[role=status]').textContent=!q?'':related&&!related.hidden&&!list.length?'กิจกรรมที่เกี่ยวข้อง':list.length?t('พบ ','結果 ','Results ')+list.length:t('ไม่พบผลลัพธ์ ลองใช้คำสั้นลงหรือเลือกหัวข้อด้านบน','找不到結果，請試試上方關鍵字','No results. Try a shorter term or a topic above.');
  offset=0;hits.replaceChildren();append()
 }
 input.addEventListener('input',update);
 input.addEventListener('keydown',e=>{if(e.key==='Enter')input.blur()});
 box.querySelectorAll('.topics button').forEach(btn=>btn.onclick=()=>{input.value=btn.textContent;update()});
 more.onclick=()=>{const index=offset;append();hits.children[index]?.focus()};
 function start(){
  if(location.hash.startsWith('#find=')){
   try{input.value=decodeURIComponent(location.hash.slice(6)).slice(0,90)}catch{}
   history.replaceState(history.state,'',location.pathname+location.search)
  }
  update()
 }
 window.addEventListener('hashchange',start);window.addEventListener('pageshow',update);start()
})();

import {startStudio} from './gift-studio';
import {themes as wishMap} from './daily-life.mjs';
import {greetings,groups,occasionsTH} from './greeting-collection.mjs';
import {animateCard,ringBell} from './blessing-effects';
import {todayBangkok,isoDate} from './format';
import {dailyPick,occasions,currentOccasion} from './blessing-days';
import {makePrayerCard,type CardTheme} from './prayer-card';
import type {Work} from './museum';
import {verses,poems,han} from '../data/blessings.json';

const root=document.querySelector<HTMLElement>('[data-blessings]')!;
const q=<T extends HTMLElement=HTMLElement>(k:string)=>root.querySelector<T>('[data-'+k+']')!;
const select=(k:string)=>q<HTMLSelectElement>(k),input=(k:string)=>q<HTMLInputElement>(k);
const locale=root.dataset.lang!,zh=locale==='zh',en=locale==='en',lang=zh?1:en?2:0;
const T=(a:string,b:string,c:string)=>[a,b,c][lang]!;
const forms:(Work&{large:string;wishes:string[]})[]=JSON.parse(root.dataset.forms!);
const keys:CardTheme[]=['dawn','pond','moon','ivory','mural','ink','rose','amber','violet'];
const themes=T('ราชมงคล|หยกมงคล|จันทรา|บริสุทธิ์|ศิลป์โบราณ|หมึกจีน|ปทุมเมตตา|แสงบุญ|บารมี','朝霞|碧蓮|月夜|白鶴|敦煌|水墨|粉蓮|金雲|紫藤','Dawn|Jade|Moon|Ivory|Mural|Ink|Lotus|Gold|Violet').split('|');
const cats=T('สุขภาพ|โชคลาภ|การงาน|ค้าขาย|ครอบครัว|เดินทาง|กำลังใจ|ใจสงบ|การเรียน|วันเกิด|เช้า–ก่อนนอน|วันสำคัญ','健康|財運|事業|生意|家庭|旅途|鼓勵|心安|學業|生日|早晚|節日','Health|Fortune|Work|Business|Family|Travel|Courage|Peace|Learning|Birthday|Day & night|Occasions').split('|');
const moments=T('ตรุษจีน|วันกวนอิม|กินเจ|ไหว้พระจันทร์|วันแม่|วันพ่อ|สงกรานต์|ปีใหม่|วันพระจีน|โอกาสพิเศษ','春節|觀音紀念日|持齋|中秋|母親節|父親節|潑水節|新年|初一十五|喜事','Lunar New Year|Guanyin|Vegetarian|Mid-Autumn|Mother’s Day|Father’s Day|Songkran|New Year|Lunar observance|Milestones').split('|');
const moods=T('เหนื่อย|กังวล|เริ่มต้นใหม่|พักฟื้น|กังวลเรื่องเงิน|ขอบคุณ|ให้กำลังใจ|ปล่อยวาง|อยู่กับปัจจุบัน','疲憊|擔心|新開始|休養|經濟壓力|感恩|鼓勵|放下|當下','Tired|Worried|Starting out|Healing|Money worries|Grateful|Encouraging|Letting go|Being present').split('|');
const roles=T('ทุกคน|พ่อแม่|ลูกหลาน|ผู้ใหญ่|คนรัก|เพื่อน|ลูกค้า|ตัวเอง|เพื่อนร่วมงาน','大家|父母|孩子|長輩|伴侶|朋友|顧客|自己|同事','Anyone|Parents|Children|Elders|Partner|Friend|Customers|Myself|Colleagues').split('|');
const intros=T('|แด่คุณพ่อคุณแม่ที่เคารพรัก|ถึงลูกหลานที่รัก|ด้วยความเคารพอย่างสูง|แด่คนสำคัญของฉัน|ถึงเพื่อนที่รัก|ขอบพระคุณที่ไว้วางใจกัน|ถึงตัวฉันในวันนี้|ขอบคุณที่ร่วมงานกัน','|敬愛的爸媽|親愛的孩子|敬愛的長輩|親愛的你|親愛的朋友|感謝您的信任|給今天的自己|親愛的同事','|To my dear parents|To my dear ones|With deepest respect|To my love|To a dear friend|With gratitude for your trust|A note to myself|To my dear colleague').split('|');
const tones=T('อบอุ่น|สั้นกระชับ|สุภาพ|จีนมงคล|ธรรมะ','溫暖|簡短|敬語|吉祥話|禪心','Warm|Short|Formal|Chinese|Reflective').split('|');
const tabs=[T('พร','祝福','Wishes')+' 365',T('คำจีน','吉語','Chinese')+' 108',T('กลอนไทย','泰文詩','Thai verse')+' 100',T('โปรด','收藏','Saved')];
const byDay=T('อาทิตย์|จันทร์|อังคาร|พุธ|พฤหัสบดี|ศุกร์|เสาร์','日|一|二|三|四|五|六','Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday').split('|');
const tags=['health','trade','career','trade','love','travel','protection','peace','career','health','peace','peace'];
const backdrops=[1,7,4,0,6,5,8,3,5,7,0,0];
const specialThemes=[0,7,3,2,6,7,1,0,5,8];
const chinese=[0,9,18,27,36,45,54,63,72,81,90,99];
const specialHan=[101,68,67,104,5,0,52,105,69,107];
const tint=['#b12b34','#ebbd38','#e384a6','#31815a','#d87925','#5289be','#7c529a'];
const preview=q<HTMLImageElement>('preview'),save=q<HTMLAnchorElement>('save'),share=q<HTMLButtonElement>('share');
const lotus=q<HTMLDialogElement>('lotus'),shelf=q<HTMLDetailsElement>('shelf');
let today=todayBangkok(),day=()=>Math.floor(+today/86400000);
const isNight=()=>{const hour=(new Date().getUTCHours()+7)%24;return hour>=18||hour<5};
const niceDate=(date:Date)=>new Intl.DateTimeFormat(zh?'zh-Hant':en?'en-GB':'th-TH-u-nu-latn',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(date);
const fresh=()=>({cat:7,pos:0,word:-1,poem:-1,theme:0,form:0,tone:0,role:0,daily:false,thanks:false,gid:-1,birth:-1,lot:0,chant:false});
type Design=ReturnType<typeof fresh>;
let manualCategory=false;
let state=fresh(),tab=0,limit=8,revision=0,timer=0,uri='',file:File|undefined,plain='',flowerTimer=0;
const read=(key:string)=>{try{return JSON.parse(localStorage.getItem('putuo:bless:'+key)||'null')}catch{return null}};
function write(key:string,value:unknown){try{localStorage.setItem('putuo:bless:'+key,JSON.stringify(value));return true}catch{return false}}
const prefs=read('style');
const saved=read('saved');
const guidance:string[]=JSON.parse(root.dataset.guidance||'[]');
let favourites:Design[]=Array.isArray(saved)?saved.map(s=>({...fresh(),...s})).filter(s=>s&&validDesign(s)&&verses[s.cat]?.[s.pos]&&keys[s.theme]&&forms[s.form]&&(s.word===-1||han[s.word])&&(s.poem===-1||poems[s.poem])&&tones[s.tone]&&roles[s.role]):[];
const tip=(s:string)=>q('tip').textContent=s;
function optionList(k:string,items:string[]){
 select(k).replaceChildren(...items.map((s,i)=>new Option(s,String(i))));
}
function button(s:string,fn:()=>void,active?:boolean){
 const b=document.createElement('button');b.type='button';b.textContent=s;b.onclick=fn;
 if(active!==undefined)b.setAttribute('aria-pressed',String(active));return b;
}
function chips(k:string,items:string[],fn:(i:number)=>void,active=-1){
 q(k).replaceChildren(...items.map((s,i)=>button(s,()=>fn(i),i===active)));
}
function chooseForm(topic=tags[state.cat]!){
 const matches=forms.flatMap((w,i)=>w.wishes.includes(topic)?[i]:[]);
 return (matches.length?matches:forms.map((_,i)=>i))[(day()+state.pos)%(matches.length||forms.length)]!;
}
function choose(cat:number,pos=0,auto=true){
 Object.assign(state,{cat,pos,word:-1,poem:-1,daily:false,thanks:false,gid:-1,birth:-1,lot:0,chant:false});
 if(auto&&!input('lock').checked){
  state.theme=cat===11?specialThemes[Math.floor(pos/4)]!:cat===10&&pos>=20?2:backdrops[cat]!;
  state.form=chooseForm();
 }
 input('use').checked=false;
}
function resetDaily(greeting=false){
 const [cat,pos]=dailyPick(today);
 const active=greeting?undefined:currentOccasion(today,JSON.parse(root.dataset.events!));
 state={...fresh(),form:state.form,theme:state.theme};
 manualCategory=false;
 if(active!==undefined){
  choose(11,active*4+day()%4);render();return;
 }
 choose(greeting?10:cat!,greeting?(isNight()?20:0)+day()%20:pos!);
 if(!input('lock').checked)state.theme=greeting&&isNight()?2:[0,7,6,1,4,2,8][today.getUTCDay()]!;
 state.daily=greeting;render();
}
function occasion(){
 return state.cat===11?Math.floor(state.pos/4):state.cat===10?Math.floor(state.pos/20):-1;
}
function hanFor(s:Design){
 if(s.word>=0)return s.word;
 if(s.cat===11)return s.pos===38?106:s.pos===36?39:s.pos===37?75:s.pos===39?107:specialHan[Math.floor(s.pos/4)]!;
 if(s.thanks)return 68;
 if(s.cat===10)return s.pos>=20?96:90;
 return chinese[s.cat]!;
}
const wordTitle=(i:number)=>han[i]![en?3:2] as string;
function greeting(s:Design){
 const special=canned(s);
 if(special){
  if(s.tone===1&&s.gid>=0)return special.split('\n')[0]!;
  if(s.tone===2)return T('ด้วยความปรารถนาดี','謹致祝福','With best wishes')+'\n'+special;
  if(s.tone===3)return han[hanFor(s)]![0]+'\n'+special;
  if(s.tone===4)return T('ขอให้มีสติในทุกก้าว','願步步正念','Walk with awareness')+'\n'+special;
  return special;
 }
 const row=verses[s.cat]![s.pos]!;
 const h=hanFor(s);
 let msg=row[lang]!;
 if(s.poem>=0)return String(poems[s.poem]![1]);
 if(s.thanks)return T('ขอบคุณที่อยู่เคียงข้างกัน ขอให้ความดีที่มอบให้ย้อนกลับไปเป็นความสุข','謝謝你的陪伴，願你給的善意化為幸福。','Thank you for being there. May the kindness you give return as joy.');
 if(s.tone===1){
  const brief=T('สุขกาย สบายใจ|มีใช้ มีเก็บ มีแบ่งปัน|สำเร็จทุกงาน|ขายดี มีกำไร|รักกันทุกวัน|ราบรื่นตลอดทาง|เชื่อในตัวเองนะ|ใจเบาในทุกก้าว|เรียนรู้ด้วยความสุข|สุขสันต์วันเกิด|สุขใจทุกยาม|สมหวังดังใจ','日日康健|財富豐盈|工作順心|買賣皆歡|相伴有愛|平安到家|相信自己|心中安穩|學習愉快|歲歲歡喜|日日有福|美夢成真','Be well|Live abundantly|Wishing you success|Happy trading|Love always|Travel safely|Believe in yourself|Stay at ease|Enjoy learning|Many happy returns|Be happy|Wishes fulfilled').split('|');
  const part=row[lang]!.split(zh?'，':en?' and ':' ')[0]!;
  return part.length>=8&&part.length<=28&&part!==row[lang]&&!en?part:brief[s.cat]!;
 }
 if(s.tone===2)return T('ด้วยความปรารถนาดี\n'+msg.replace(/^ขอให้คุณ(?!พ่อ|แม่)/,'ขอให้ท่าน'), '謹致誠摯祝福\n'+msg.replace(/你/g,'您'),'With warmest regards\n'+msg);
 if(s.tone===3)return zh?han[h]![0]+'，'+msg:row[1]+'\n'+msg;
 if(s.tone===4)return [T('ขอให้มีสติในทุกก้าว','願步步正念','Walk with awareness'),T('ขอให้เมตตานำใจ','願慈悲引路','Let compassion guide you'),T('ขอให้เห็นสุขในความพอดี','願知足常樂','Find joy in enough')][s.pos%3]+'\n'+msg;
 if(s.role===7)return T(msg.replace(/^ขอให้คุณ/,'ขอให้ฉัน'),msg.replaceAll('你','我'),msg);
 if(s.role===3||s.role===6)return T(msg.replace(/^ขอให้คุณ(?!พ่อ|แม่)/,'ขอให้ท่าน'),msg.replaceAll('你','您'),msg);
 return msg;
}
function body(){
 const h=hanFor(state),phrase=han[h]![0]!;
 const title=specialTitle(state)||(state.daily?(state.pos>=20?T('ราตรีสวัสดิ์','晚安','Good night'):T('สวัสดีวัน','星期','Happy '))+ (state.pos>=20?'':byDay[today.getUTCDay()]):
 state.thanks?T('ขอบคุณจากใจ','感恩','With gratitude'):state.cat===11&&state.pos>=36&&state.word===-1?T('แต่งงาน|เรียนจบ|ขึ้นบ้านใหม่|ต้อนรับสมาชิกใหม่','新婚|畢業|新居|新生','Wedding|Graduation|New home|New arrival').split('|')[state.pos-36]:state.word!==-1?(zh?han[h]![1]!:wordTitle(h)):state.cat===11?moments[occasion()]!:state.cat===10?(state.pos>=20?T('ฝันดี','晚安','Sweet dreams'):T('อรุณสวัสดิ์','早安','Good morning')):zh?cats[state.cat]!:wordTitle(h));
 const personal=input('recipient').value.trim();
 const address=personal||intros[state.role]!;
 const message=(input('use').checked?input('custom').value:'').trim().replace(/\s*\n\s*/g,'\n').split('\n').reduce((a,b,i)=>a+(i===0?'':i<4?'\n':' ')+b,'')||greeting(state);
 return {title:title!,phrase,address,message,personal};
}
function cardMetric(action:'like'|'line'|'native'|'link'|'save'){
 document.dispatchEvent(new CustomEvent('putuo:card-action',{detail:{action,theme:keys[state.theme],category:state.cat}}));
}
function actions(){
 const fav=favourites.some(x=>JSON.stringify(x)===JSON.stringify(state));
 q('star').setAttribute('aria-pressed',String(fav));q('star').textContent=fav?T('♥ เก็บแล้ว','♥ 已收藏','♥ Saved'):T('♡ เก็บไว้','♡ 收藏','♡ Save');
 q('saved').textContent=T('ที่เก็บไว้','已收藏','Saved')+' ('+favourites.length+')';
}
function prefsSave(){write('style',{theme:state.theme,form:state.form,lock:input('lock').checked,size:select('size').value,date:input('date').checked})}
function sync(){
 const {cat,pos,theme,form,tone,role}=state;
 const group=occasion();
 [...q('cats').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===cat)));
 [...q('themes').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===theme)));
 const variants=state.gid>=0?[]:cat===11?moments:cat===10?T('เช้า|ก่อนนอน','早上|晚上','Morning|Night').split('|'):[];
 chips('occasion',variants,i=>{choose(cat,i*(cat===10?20:4));render()},group);
 select('to').selectedIndex=role;select('tone').selectedIndex=tone;select('form').selectedIndex=form;
 q('position').textContent=state.poem>=0?T('กลอนไทย','泰文詩','Thai verse'):state.thanks?T('คำขอบคุณ','感謝','Thanks'):((group<0?pos:pos%(cat===10?20:4))+1)+' / '+(group<0?verses[cat]!.length:cat===10?20:4);
 if(state.gid>=0){
  const ids=groupIds(state.gid);q('position').textContent=(ids.indexOf(state.gid)+1)+' / '+ids.length;
 }
 if(state.lot||state.chant)q('position').textContent='';
 groupMenu();
 [...q('birthdays').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===state.birth)));
 actions();
}
// Embedded browsers can reject blob: downloads without firing a page error.
const ua=navigator.userAgent;
const inLine=/\bLine\b/i.test(ua);
const embedded=inLine||/;\s*wv\)|FBAN|FBAV|Instagram/i.test(ua);
const viewer=q<HTMLDialogElement>('export'),full=q<HTMLImageElement>('full-card');
const lineSave=q<HTMLButtonElement>('line-save'),help=q<HTMLButtonElement>('save-help');
const external=q<HTMLAnchorElement>('external'),copyImage=q<HTMLButtonElement>('copy-image');
const formats=['portrait','square','story'];
let png:Blob|undefined;
const editor=q<HTMLDialogElement>('editor');
const panel=root.querySelector<HTMLElement>('.bl-panel')!;
const compact=matchMedia('(max-width:800px)');
function layout(){
 const sheet=compact.matches&&typeof editor.showModal==='function';
 if(!sheet&&editor.open)editor.close();
 (sheet?editor:q('panel-home')).append(panel);
 q('edit').hidden=!sheet;
}
function edit(){
 if(!q('edit').hidden&&!editor.open){editor.showModal();editor.scrollTop=0}
}
function openSaved(){
 if(location.hash==='#saved'){edit();q('saved').click()}
}
const screenCard=q<HTMLDialogElement>('screen'),send=q<HTMLDialogElement>('send');
const largeButton=q('type'),motionButton=q('motion'),lineButton=q<HTMLButtonElement>('line'),zoom=q<HTMLButtonElement>('zoom');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const weekdayArt=[0,7,6,1,4,2,8];
const isThai=!zh&&!en;
let large=read('large')===true,motion=false,ring=read('bell')===true;
let stopFx=()=>{},gesture:{x:number;y:number}|undefined,blockUntil=0;
function updateEffects(){
 stopFx();
 const canvas=q<HTMLCanvasElement>('fx'),big=q<HTMLCanvasElement>('screen-fx');
 canvas.hidden=big.hidden=true;
 motionButton.setAttribute('aria-pressed',String(motion));
 largeButton.setAttribute('aria-pressed',String(large));
 root.classList.toggle('bl-large',large);
 if(!motion||!png||document.hidden)return;
 const target=screenCard.open?big:canvas;
 target.hidden=false;
 stopFx=animateCard(target,select('size').value);
}
function chosen(s:Design){return s.gid>=0?greetings[s.gid]:undefined}
function canned(s:Design){
 if(s.lot)return guidance[s.lot-1]!;
 if(s.chant)return T('ขอแบ่งปันกุศลจากการสวดมนต์ครั้งนี้\nขอให้ทุกชีวิตพ้นทุกข์และมีความสุข','願以此誦念功德，迴向一切眾生。\n願眾生離苦得樂。','May the merit of this recitation bring peace and relief to all beings.');
 return chosen(s)?.text;
}
function specialTitle(s:Design){
 if(s.lot)return T('ข้อแนะนำจากเซียมซีใบที่ ','觀音靈籤 第 ','Guidance from lot ')+s.lot;
 if(s.chant)return T('แผ่เมตตาหลังสวดมนต์','誦念迴向','After chanting');
 if(s.birth>=0)return T('พรสำหรับผู้เกิดวัน','星期','Born on ')+byDay[s.birth]+(zh?'出生的祝福':'');
 return chosen(s)?.title;
}
function groupIds(id:number){
 const entry=greetings[id]!;
 return greetings.flatMap((it,i)=>it.group===entry.group&&(entry.group===4||it.title===entry.title)?[i]:[]);
}
function pick(id:number,changeImage=true){
 const v=greetings[id]!;
 choose(v.cat,0,changeImage);
 state.gid=id;state.tone=0;state.word=v.han;
 if(changeImage&&!input('lock').checked){state.theme=v.theme;state.form=chooseForm()}
 manualCategory=true;
}
function firstIn(group:number,variant=0){
 const list=greetings.flatMap((v,i)=>v.group===group&&(group===0?v.day===variant:group===6?v.title===occasionsTH[variant]:true)?[i]:[]);
 pick(list[group===0?Math.floor(day()/7)%list.length:0]!);render();focusCard();
}
function groupMenu(){
 if(!isThai)return;
 const v=chosen(state);
 [...q('bundles').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===v?.group)));
 const special=v?.group===6;
 const variants=v?.group===0?byDay:special?occasionsTH:[];
 chips('variants',variants,i=>firstIn(v!.group,i),special?occasionsTH.indexOf(v!.title):v?.day);
}
function linkedDetails(){
 if(state.birth>=0)return state.birth;
 const weekday=chosen(state)?.day;
 return weekday!==undefined&&weekday>=0?weekday:state.daily?today.getUTCDay():-1;
}
function incoming(){
 const key=location.hash.slice(1);
 const n=/^lot-([1-9]\d?|100)$/.exec(key);
 if(isThai&&key.startsWith('wish-')&&Object.hasOwn(wishMap,key.slice(5))){
  const topic=key.slice(5) as keyof typeof wishMap,cat=wishMap[topic];
  const choices=topic==='children'?[4,23]:topic==='love'?[6,10,12,14,20,24]:topic==='protection'?[10,23]:null;
  choose(cat,choices?choices[day()%choices.length]!:day()%verses[cat]!.length);
  if(topic==='love')state.word=42;
  if(topic==='protection')state.word=52;
  if(!input('lock').checked)state.form=chooseForm(topic);
  manualCategory=true;
 }else if(n&&guidance[Number(n[1])-1]){
  choose(7);state.lot=Number(n[1]);state.theme=4;state.word=76;
 }else if(key==='chant'){
  choose(7);state.chant=true;state.theme=6;state.word=68;
 }else if(isThai&&(key==='morning'||key==='night')){
  const dark=key==='night';choose(10,(dark?20:0)+day()%20);state.daily=true;
  if(!input('lock').checked)state.theme=dark?2:0;
 }else if(isThai&&['newyear-2570','cny'].includes(key)){
  const title=key==='newyear-2570'?occasionsTH[1]:occasionsTH[2];
  pick(greetings.findIndex(v=>v.title===title));
 }else if(!restoreDesign())return false;
 else if(key.startsWith('gift')){
  q('arrival').hidden=false;q('arrival-title').textContent=T('มีคนส่งพรมาให้คุณ','收到一份祝福','Someone sent you a blessing');
 }
 try{history.replaceState(history.state,'',location.pathname)}catch{}
 manualCategory=true;return true;
}
type Snapshot={s:Design;size:string;date:boolean;large:boolean;motion:boolean};
const snapshot=():Snapshot=>({s:{...state},size:select('size').value,date:input('date').checked,large,motion});
function validDesign(s:Design){
 return s&&verses[s.cat]?.[s.pos]&&forms[s.form]&&keys[s.theme]&&roles[s.role]&&tones[s.tone]&&
  (s.word===-1||han[s.word])&&(s.poem===-1||poems[s.poem])&&
  (s.gid===-1||greetings[s.gid])&&(s.birth===-1||byDay[s.birth])&&(!s.lot||guidance[s.lot-1]);
}
const historyKey='recent-'+locale;
let stored=read(historyKey);
let recents:Snapshot[]=Array.isArray(stored)?stored.filter(x=>x&&validDesign(x.s)&&formats.includes(x.size)).slice(0,10):[];
let lastShown:Snapshot|undefined,undo:Snapshot[]=[];
let replay=false;
function applySnapshot(x:Snapshot){
 state={...x.s};select('size').value=x.size;input('date').checked=x.date;
 large=x.large;motion=x.motion&&!reduce.matches;
 input('use').checked=false;manualCategory=true;render();focusCard();
}
function showRecents(){
 const buttons=recents.map((x,i)=>{
  const s=x.s,heading=specialTitle(s)||themes[s.theme];
  const b=button((i+1)+' · '+heading+' · '+themes[s.theme]+'\n'+greeting(s),()=>{
   q<HTMLDetailsElement>('history').open=false;applySnapshot(x);
  });
  b.style.borderInlineStart='6px solid '+['#962132','#076255','#374a84','#d7af7a','#a7572b','#53787b','#cb778a','#dc8c25','#7e588f'][s.theme];
  return b;
 });
 q('recents').replaceChildren(...buttons);
 if(!buttons.length)q('recents').textContent=T('ยังไม่มีการ์ด','尚無卡片','No recent cards');
 q('forget').hidden=!buttons.length;
}
function remember(){
 const current=snapshot(),id=JSON.stringify(current);
 if(lastShown&&JSON.stringify(lastShown)!==id&&!replay)undo=[lastShown,...undo].slice(0,10);
 lastShown=current;replay=false;
 q<HTMLButtonElement>('undo').disabled=!undo.length;
 recents=[current,...recents.filter(x=>JSON.stringify(x)!==id)].slice(0,10);
 write(historyKey,recents);showRecents();
}
function openShare(){
 if(!png)return;
 const url=designLink(true);
 q('warning').hidden=!(input('recipient').value.trim()||input('sender').value.trim()||input('use').checked);
 q('send-tip').textContent=motion?T('ส่งลิงก์เพื่อดูภาพเคลื่อนไหว ภาพที่บันทึกเป็นภาพนิ่ง','動態卡請分享連結。儲存的是靜態圖片。','Share the link for motion. Saved images are still.'):
  share.hidden?T('ส่งลิงก์ได้ทันที หรือบันทึกรูปแล้วแนบในแชต','可分享連結或先儲存圖片。','Send a link or save the picture for chat.'):T('เลือก LINE ในเมนูแชร์รูปภาพ','請在分享選單選 LINE','Choose LINE in the share sheet.');
 q<HTMLAnchorElement>('send-link').href='https://line.me/R/share?text='+encodeURIComponent(T('แตะเปิดซองรับพร แล้วส่งความปรารถนาดีกลับได้','開啟祝福卡','Open your blessing card')+'\n'+url);
 q('send-status').textContent='';input('link-box').hidden=true;
 q('copy-link').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);cardMetric('link');q('send-status').textContent=T('คัดลอกลิงก์แล้ว','已複製','Link copied')}
  catch{const field=input('link-box');field.value=url;field.hidden=false;field.select()}
 };
 send.showModal();
}
function wireStudio(){
 if(isThai){
  tabs.push('ชุดใหม่ 910');
  chips('bundles',groups.map((s,i)=>s+' · '+(i?100:210)),i=>firstIn(i,i===0?today.getUTCDay():0));
  q('year').onclick=()=>firstIn(6,1);q('cny').onclick=()=>firstIn(6,2);
 }
 chips('birthdays',byDay,i=>{
  choose(9,(day()+i)%verses[9]!.length);state.tone=0;state.birth=i;state.theme=weekdayArt[i]!;
  render();focusCard();
 });
 [...q('birthdays').children].forEach((b,i)=>(b as HTMLElement).style.borderBottom='5px solid '+tint[i]);
 q('undo').onclick=()=>{const x=undo.shift();if(x){replay=true;applySnapshot(x)}};
 q('forget').onclick=()=>{undo=[];recents=[];write(historyKey,[]);showRecents();q<HTMLButtonElement>('undo').disabled=true};
 q('reply').onclick=()=>{
  q('arrival').hidden=true;motion=false;choose(7,16);state.tone=0;state.role=0;state.thanks=true;
  render();focusCard();tip(T('แตะ “ส่งผ่าน LINE” แล้วเลือกผู้ส่งเดิม','請選擇要回送的朋友','Choose the original sender in LINE.'));
 };
 q('bell').setAttribute('aria-pressed',String(ring));
 q('bell').onclick=()=>{ring=!ring;write('bell',ring);q('bell').setAttribute('aria-pressed',String(ring));if(ring)ringBell()};
 largeButton.onclick=()=>{large=!large;write('large',large);render()};
 motionButton.onclick=()=>{if(!png)return;motion=!motion;updateEffects();remember();
  tip(motion?T('ส่งลิงก์เพื่อดูภาพเคลื่อนไหว','請分享動態連結','Share the link to see motion.'):T('ภาพนิ่ง','靜態','Still image'))};
 zoom.onclick=()=>{
  if(!png||performance.now()<blockUntil)return;
  const img=q<HTMLImageElement>('screen-image');img.src=preview.src;img.alt=preview.alt;
  screenCard.showModal();updateEffects();
 };
 screenCard.onclick=e=>{if(e.target===screenCard)screenCard.close()};
 q('shrink').onclick=()=>screenCard.close();
 screenCard.onclose=()=>{q('screen-image').removeAttribute('src');updateEffects()};
 document.addEventListener('visibilitychange',updateEffects);
 reduce.addEventListener?.('change',()=>{if(reduce.matches){motion=false;updateEffects()}});
 const area=q('swipe');
 area.addEventListener('touchstart',e=>{
  const t=e.touches[0];gesture=e.touches.length===1&&t?{x:t.clientX,y:t.clientY}:undefined;
 },{passive:true});
 area.addEventListener('touchcancel',()=>{gesture=undefined});
 area.addEventListener('touchend',e=>{
  const t=e.changedTouches[0],start=gesture;gesture=undefined;
  if(!start||!t)return;
  const dx=t.clientX-start.x,dy=t.clientY-start.y;
  if(Math.abs(dx)>48&&Math.abs(dx)>1.6*Math.abs(dy)){
   blockUntil=performance.now()+500;move(dx<0?1:-1);
  }
 },{passive:true});
 lineButton.onclick=openShare;
 q('send-link').onclick=()=>cardMetric('line');
 save.onclick=()=>{if(save.hasAttribute('href'))cardMetric('save')};
 lineSave.addEventListener('click',()=>cardMetric('save'));
 q('send-close').onclick=()=>send.close();
 q('send-image').onclick=()=>{send.close();if(embedded)showImage();else save.click()};
}


// Transfer only public catalogue indices. Never put typed text or names in a URL.
function designLink(gift=false){
 const {cat,pos,word,poem,theme,form,tone,role,daily,thanks}=state;
 const url=new URL(location.pathname,location.origin);
 if(!gift)url.searchParams.set('openExternalBrowser','1');
 url.hash='card1='+[cat,pos,word,poem,theme,form,tone,role,+daily,+thanks,formats.indexOf(select('size').value),+input('date').checked].join('.');
 if(gift||state.gid>=0||state.birth>=0||state.chant||state.lot||large||motion){
  url.hash=(gift?'gift2=':'card2=')+url.hash.slice(7)+'.'+[state.gid,state.birth,state.lot,+state.chant,+large,+motion].join('.');
 }
 return url.href;
}
function restoreDesign(){
 const raw=location.hash.slice(1);
 const second=/^(card2|gift2)=/.test(raw);
 if(!/^(card1|card2|gift2)=[.\d-]{23,85}$/.test(raw))return false;
 const parts=raw.slice(6).split('.');
 if(parts.length!==(second?18:12)||!parts.every(v=>/^(?:-1|\d{1,3})$/.test(v)))return false;
 const [cat,pos,word,poem,theme,form,tone,role,daily,thanks,size,date]=parts.map(Number) as [number,number,number,number,number,number,number,number,number,number,number,number];
 if(!verses[cat]?.[pos]||!keys[theme]||!forms[form]||!tones[tone]||!roles[role]||!formats[size]||
  (word!==-1&&!han[word])||(poem!==-1&&Number(poems[poem]?.[0])!==cat)||
  ![daily,thanks,date].every(n=>n===0||n===1)||(daily&&cat!==10))return false;
 const [gid,birth,lot,chant,big,animated]=(second?parts.slice(12).map(Number):[-1,-1,0,0,+large,0]) as [number,number,number,number,number,number];
 const restored={...fresh(),cat,pos,word,poem,theme,form,tone,role,daily:!!daily,thanks:!!thanks,gid,birth,lot,chant:!!chant};
 if(!validDesign(restored)||![chant,big,animated].every(n=>n===0||n===1)||gid>=0&&greetings[gid]?.cat!==cat)return false;
 state=restored;large=!!big;motion=!!animated&&!reduce.matches;
 select('size').value=formats[size]!;input('date').checked=!!date;
 manualCategory=true;
 return true;
}
function showImage(){
 if(!png||lineSave.disabled)return;
 const current=png;
 external.href=designLink();
 q('personal-note').hidden=!(input('recipient').value.trim()||input('sender').value.trim()||input('use').checked);
 q('export-tip').textContent=inLine?
  T('ถ้าไม่มีเมนูบันทึก ให้เปิดใน Chrome หรือ Safari แล้วกด “บันทึกภาพ”','若沒有儲存選項，請用 Chrome 或 Safari 開啟後按「儲存圖片」。','No save option? Open in Chrome or Safari, then tap Save image.'):
  T('บนคอมพิวเตอร์ คลิกขวาที่รูปแล้วเลือกบันทึกรูปภาพ','電腦請按右鍵另存圖片。','On desktop, right-click the image and choose Save image as.');
 copyImage.hidden=!(typeof ClipboardItem!=='undefined'&&navigator.clipboard?.write);
 full.alt=preview.alt;full.src=preview.src;
 if(!viewer.open)viewer.showModal();
 viewer.scrollTop=0;
 // Give the system image menu a self-contained PNG instead of a temporary blob link.
 const reader=new FileReader();
 reader.onload=()=>{if(viewer.open&&png===current&&typeof reader.result==='string')full.src=reader.result};
 reader.readAsDataURL(current);
}
function setupExport(){
 save.hidden=embedded;lineSave.hidden=!embedded;help.hidden=embedded;
 lineSave.onclick=help.onclick=showImage;
 q('dismiss').onclick=()=>viewer.close();
 viewer.onclose=()=>{if(!viewer.open){full.removeAttribute('src');full.alt='';external.removeAttribute('href')}};
 copyImage.onclick=async()=>{
  if(!png)return;
  const current=png;
  try{
   await navigator.clipboard.write([new ClipboardItem({'image/png':current})]);
   if(current===png)q('export-tip').textContent=T('คัดลอกภาพแล้ว กดค้างในช่องแชตแล้วเลือก “วาง”','圖片已複製，請在聊天框長按貼上。','Image copied. Paste it in your chat.');
  }catch{
   if(current===png)q('export-tip').textContent=T('คัดลอกไม่ได้ ลองกดค้างบนรูปหรือเปิดในเบราว์เซอร์','複製失敗，請長按圖片或在瀏覽器開啟。','Could not copy. Hold the image or open in a browser.');
  }
 };
}

function invalidate(){
 if(screenCard.open)screenCard.close();
 if(send.open)send.close();
 stopFx();lineButton.disabled=zoom.disabled=true;
 if(viewer.open)viewer.close();
 lineSave.disabled=help.disabled=true;png=undefined;
 revision++;clearTimeout(timer);save.removeAttribute('href');save.setAttribute('aria-disabled','true');
 share.disabled=true;file=undefined;q('copybox').hidden=true;q<HTMLTextAreaElement>('copybox').value='';tip('');
}
let loaded=new Map<string,Promise<HTMLImageElement>>();
function photo(src:string){
 if(!loaded.has(src)){
  const img=new Image();img.src=src;
  loaded.set(src,img.decode().then(()=>img).catch(e=>{loaded.delete(src);throw e}));
  if(loaded.size>4)loaded.delete(loaded.keys().next().value!);
 }
 return loaded.get(src)!;
}
async function render(){
 invalidate();timer=0;sync();
 const id=revision,{title,address,personal,phrase,message}=body(),w=forms[state.form]!;
 const from=input('sender').value.trim(),date=input('date').checked?niceDate(today):'';
 const format=select('size').value,theme=keys[state.theme]!;
 q('draft').hidden=!input('custom').value.trim();
 q('summary').textContent=phrase+' · '+title;q('message').textContent=message;
 plain=[phrase,title,personal?T('แด่ ','致 ','To ')+personal:address,message,from?T('จาก ','來自 ','From ')+from:'',date].filter(Boolean).join('\n');
 q('wait').textContent=T('กำลังสร้างภาพ…','製作中…','Preparing…');
 try{
  const img=await photo(w.large).catch(()=>photo(w.image));if(id!==revision)return;
  const blob=await makePrayerCard({...w,prayer:message},img,zh,en,address,theme,{han:phrase,title,date,from,format,large,tint:tint[linkedDetails()],rawAddress:!personal});
  if(id!==revision)return;
  const next=URL.createObjectURL(blob),old=uri;uri=next;
  q<HTMLImageElement>('mini').src=next;preview.src=next;preview.alt=[zh?w.cn:w.th,plain].join(' · ');preview.hidden=false;
  preview.style.aspectRatio=format==='story'?'9/16':format==='square'?'1':'4/5';
  if(old)URL.revokeObjectURL(old);
  png=blob;lineSave.disabled=help.disabled=lineButton.disabled=zoom.disabled=false;
  updateEffects();remember();
  save.download='Putuo-'+isoDate(today)+'-'+w.no+'-'+theme+'-'+format+'.png';
  if(!embedded){save.href=next;save.removeAttribute('aria-disabled')}
  q('wait').textContent='';
  share.hidden=true;
  try{
   if(typeof File!=='undefined'&&typeof navigator.canShare==='function'&&typeof navigator.share==='function'){
    const f=new File([blob],save.download,{type:'image/png'});
    if(navigator.canShare({files:[f]})){file=f;share.hidden=false;share.disabled=false}
   }
  }catch{ /* Some webviews expose the share API but disallow file checks. */ }
  tip(embedded?T('แตะ “บันทึกภาพ” แล้วกดค้างที่รูป','點「儲存圖片」後長按圖片','Tap Save image, then hold the picture.'):
   T('แตะรูปเพื่อขยาย · ปัดซ้ายขวาเพื่อเปลี่ยนพร','點圖放大，左右換卡','Tap to enlarge · Swipe to change cards'));
 }catch{
  if(id!==revision)return;
  preview.hidden=true;q('wait').replaceChildren(button(T('ลองสร้างภาพอีกครั้ง','重試','Try again'),render));
 }
}

function focusCard(){
 if(editor.open)return;
 if(matchMedia('(max-width: 800px)').matches)q('preview').closest('.bl-preview')?.scrollIntoView({block:'start'});
}
function setRecommendations(){
 const list=occasions(today,JSON.parse(root.dataset.events!));
 q('recommend').replaceChildren(...list.map(e=>button(moments[e.key]+' · '+(e.start<=isoDate(today)?T('วันนี้','今日','Today'):niceDate(new Date(e.start)))+' →',()=>{
  manualCategory=true;choose(11,e.key*4+day()%4);state.tone=0;render();focusCard();
 })));
}
function browse(){
 const clean=(x:string)=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s]/g,'');
 const needle=clean(input('search').value);
 const results:{text:string;index:string;pick:()=>void}[]=[];
 function add(text:string,pick:()=>void,index=''){results.push({text,pick,index})}
 if(tab===0)verses.forEach((arr,i)=>arr.forEach((v,j)=>add(cats[i]+' · '+v[lang],()=>{choose(i,j);state.tone=0},v.join(' '))));
 if(tab===1)han.forEach(([cn,py,th,eng],i)=>add(cn+'   '+py+'\n'+(en?eng:th),()=>{
  let cat=Math.floor(i/9);
  const specific:Record<number,number>={99:1,100:6,101:0,102:1,103:2,104:12,105:28,106:38,107:36};
  if(i===99||i===100||i===103)cat=6;
  const pairing=[
   [0,6,2,21,21,10,4,14,21],[0,10,20,16,23,10,0,22,11],[0,17,22,25,16,13,12,9,27],
   [0,18,1,4,19,7,10,9,29],[0,5,1,14,29,4,6,15,2],[0,4,7,20,10,23,13,0,2],
   [2,5,16,11,23,14,18,20,19],[0,7,14,2,15,3,18,13,1],[14,5,16,17,12,10,9,7,15],
   [0,12,12,5,19,13,12,11,6],[0,11,6,17,24,22,20,25,4]
  ];
  const pos=cat===11?specific[i]!:pairing[cat]![i%9]!;
  choose(cat,pos);state.word=i;state.tone=0;
 },[cn,py,th,eng].join(' ')));
 if(tab===2)poems.forEach(([cat,v],i)=>add(cats[Number(cat)]+' · '+v,()=>{
  const pos=cat===11?[0,4,8,12,16,20,24,28,32,38][i-90]!:cat===10&&i>=87?20:0;
  choose(Number(cat),pos);state.poem=i;state.tone=0;
 }));
 if(tab===4)greetings.forEach((v,i)=>add(v.title+' · '+v.text,()=>pick(i),groups[v.group]+' '+v.title+' '+v.text));
 if(tab===3)favourites.forEach(s=>add(themes[s.theme]+' · '+han[hanFor(s)]![0]+'\n'+greeting(s),()=>{
  state={...fresh(),...s};input('use').checked=false;
 }));
 const found=results.filter(v=>clean(v.text+' '+v.index).includes(needle));
 q('results').replaceChildren(...found.slice(0,limit).map(v=>button(v.text,()=>{
  v.pick();shelf.open=false;render();focusCard();
 })));
 if(!found.length)q('results').textContent=tab===3&&!favourites.length?T('แตะ ♡ เก็บไว้ เพื่อเก็บแบบที่ชอบ','點 ♡ 加入收藏','Tap ♡ to save a design.'):T('ไม่พบคำที่ค้น','找不到','No matches');
 q('more').hidden=limit>=found.length;
}
function showTab(i:number){
 tab=i;limit=8;input('search').value='';
 chips('tabs',tabs,showTab,tab);browse();
}
function move(delta:number,random=false){
 const cat=state.cat;
 const oldTheme=state.theme,oldForm=state.form;
 if(state.gid>=0){
  const ids=groupIds(state.gid),i=ids.indexOf(state.gid),tone=state.tone;
  pick(ids[(i+(random?1+Math.floor(Math.random()*(ids.length-1)):delta)+ids.length)%ids.length]!,false);
  state.tone=tone===1?0:tone;
 }else if(state.poem>=0){
  const ids=poems.flatMap(([k],i)=>k===cat?[i]:[]);
  const idx=ids.indexOf(state.poem);
  const n=ids[(idx+(random?1+Math.floor(Math.random()*(ids.length-1)):delta)+ids.length)%ids.length]!;
  const pos=cat===11?[0,4,8,12,16,20,24,28,32,38][n-90]!:cat===10&&n>=87?20:0;
  choose(cat,pos);state.poem=n;
 }else{
  const count=cat===11?4:cat===10?20:verses[cat]!.length;
  const jump=random?1+Math.floor(Math.random()*(count-1)):delta;
  const pos=state.pos-state.pos%count+(state.pos+jump+count)%count;
  const previous=greeting(state),{daily,word,birth}=state;choose(cat,pos,false);state.daily=daily;state.birth=birth;state.word=cat===11&&pos>=36?-1:word;
  if(state.tone===1&&greeting(state)===previous)state.tone=0;
 }
 if(random&&!input('lock').checked){
  state.theme=(oldTheme+1+Math.floor(Math.random()*(keys.length-1)))%keys.length;
  state.form=(oldForm+1+Math.floor(Math.random()*(forms.length-1)))%forms.length;
 }
 render();
}
function initialise(){
 wireStudio();
 optionList('form',forms.map(w=>w.no+' · '+(zh?w.cn:w.th)+(w.art?T(' (ภาพประกอบ)',' (示意圖)',' (illustration)'):'')));
 optionList('tone',tones);optionList('to',roles);
 chips('cats',cats,i=>{manualCategory=true;choose(i,i===10&&isNight()?20:0);render();focusCard()});
 chips('mood',moods,i=>{
  const [cat,pos]=[[0,11],[7,4],[6,28],[0,5],[1,6],[7,16],[6,11],[7,1],[7,23]][i]!;
  choose(cat!,pos!);state.thanks=i===5;state.tone=0;render();focusCard();
 });
 chips('themes',themes,i=>{state.theme=i;prefsSave();render();focusCard()});
 [...q('themes').children].forEach((el,i)=>{
  const swatch=document.createElement('i');swatch.setAttribute('aria-hidden','true');
  swatch.style.backgroundImage='url(/images/'+(i<3?'ritual/landscapes.webp':'blessings/'+(i-3)+'.webp')+')';
  if(i<3){swatch.style.backgroundSize='100% 306%';swatch.style.backgroundPosition='50% '+(50*i)+'%'}
  el.prepend(swatch);
 });
 select('to').onchange=()=>{
  const role=select('to').selectedIndex;state.role=role;
  if(role&&state.gid===-1&&!manualCategory&&state.cat!==11&&state.cat!==9&&!state.thanks&&state.word<0&&state.poem<0&&!input('custom').value){
   const [cat,pos]=[[7,0],[4,5],[8,5],[0,21],[4,29],[6,11],[3,5],[7,18],[2,0]][role]!;
   choose(cat!,pos!);
  }
  render();focusCard();
 };
 select('tone').onchange=()=>{state.tone=select('tone').selectedIndex;state.poem=-1;state.thanks=false;input('use').checked=false;render();focusCard()};
 select('form').onchange=()=>{state.form=select('form').selectedIndex;prefsSave();render();focusCard()};
 select('size').onchange=input('date').onchange=()=>{prefsSave();render();focusCard()};
 input('lock').onchange=prefsSave;
 for(const key of ['custom','recipient','sender'])input(key).oninput=()=>{if(key==='custom'){input('use').checked=!!input('custom').value.trim();q('draft').hidden=!input('use').checked}invalidate();timer=window.setTimeout(render,200)};
 input('use').onchange=()=>render();
 q('clear').onclick=()=>{q('draft').hidden=true;input('use').checked=false;for(const k of ['custom','recipient','sender'])input(k).value='';render()};
 q('today').onclick=()=>{resetDaily();focusCard()};
 q('pickday').onclick=()=>{if(isThai)firstIn(0,today.getUTCDay());else{resetDaily(true);focusCard()}};
 q('back').onclick=()=>move(-1);q('next').onclick=()=>move(1);q('random').onclick=()=>move(1,true);
 q('more').onclick=()=>{limit+=12;browse()};
 input('search').oninput=()=>{limit=8;browse()};showTab(0);
 q('saved').onclick=()=>{shelf.open=true;showTab(3);shelf.scrollIntoView({block:'start'})};
 q('star').onclick=()=>{
  const key=JSON.stringify(state);
  const next=favourites.some(s=>JSON.stringify(s)===key)?favourites.filter(s=>JSON.stringify(s)!==key):[{...state},...favourites];
  if(next.length>favourites.length)cardMetric('like');
  favourites=next;const ok=write('saved',next);actions();if(tab===3)browse();
  tip(ok?T('เก็บเฉพาะแบบการ์ดในเครื่องนี้ ไม่เก็บชื่อหรือข้อความที่พิมพ์','僅在本機收藏樣式，不含個人內容。','Only designs are saved here, without names or typed text.'):T('เก็บได้เฉพาะครั้งนี้','僅本次有效','Saved for this session only.'));
 };
 q('copy').onclick=async()=>{
  if(timer)render();
  try{await navigator.clipboard.writeText(plain);tip(T('คัดลอกแล้ว','已複製','Copied'))}
  catch{const box=q<HTMLTextAreaElement>('copybox');box.value=plain;box.hidden=false;box.select();tip(T('กดค้างเพื่อคัดลอก','請長按複製','Press and hold to copy'))}
 };
 share.onclick=async()=>{
  if(!file||share.disabled)return;
  send.close();
  const outgoing=file;cardMetric('native');
  try{await navigator.share({files:[file]})}catch(e){if(outgoing===file&&(e as Error)?.name!=='AbortError')showImage()}
 };
 q('bloom').onclick=e=>{e.preventDefault();lotus.classList.remove('blooming');lotus.showModal()};
 const reveal=()=>{
  if(!lotus.open)return;
  const last=JSON.stringify([state.cat,state.pos]);
  let pair=dailyPick(today);
  for(let i=0;i<8&&JSON.stringify(pair)===last;i++)pair=dailyPick(new Date(+today+86400000*(1+Math.floor(Math.random()*47))));
  choose(pair[0]!,pair[1]!);state.tone=0;lotus.close();render();focusCard();
 };
 q('skip').onclick=reveal;
 q('flower').onclick=()=>{
  if(lotus.classList.contains('blooming'))return;
  if(ring)ringBell();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){reveal();return}
  lotus.classList.add('blooming');flowerTimer=window.setTimeout(reveal,1400);
 };
 lotus.onclose=()=>clearTimeout(flowerTimer);
 setRecommendations();
 if(prefs){
  if(keys[prefs.theme])state.theme=prefs.theme;if(forms[prefs.form])state.form=prefs.form;
  if(['portrait','square','story'].includes(prefs.size))select('size').value=prefs.size;
  input('date').checked=!!prefs.date;input('lock').checked=!!prefs.lock;
 }
 layout();
 compact.addEventListener?.('change',layout);
 q('edit').onclick=edit;
 q('done').onclick=()=>{editor.close();focusCard()};
 for(const [btn,area] of [['name','personal'],['look','design']] as const){
  q(btn).onclick=()=>{const d=q<HTMLDetailsElement>(area);d.open=true;d.scrollIntoView({block:'start'})}
 }
 setupExport();
 if(isThai&&document.getElementById?.('gift-studio')){
  startStudio({photo,form:()=>forms[state.form]!,colors:tint,themes:keys,day,image:()=>png,
   person(role,cat,index){choose(cat,index);state.role=role;state.tone=0;manualCategory=true;if(role===4)state.word=42;render();focusCard()}
  })
 }
 if(incoming()){
  render();
  const envelope=isThai&&document.getElementById?.('red-envelope') as HTMLDialogElement|null;
  if(q('arrival').hidden)focusCard();
  else if(envelope&&envelope.showModal){envelope.onclose=()=>focusCard();envelope.showModal()}
 }
 else{
  resetDaily();
  if(state.cat!==11&&prefs&&!prefs.lock&&keys[prefs.theme]){state.theme=prefs.theme;render()}
 }
 const refresh=()=>{
  const date=todayBangkok();
  if(+date!==+today){today=date;setRecommendations();if(!manualCategory&&!state.lot&&!state.chant&&state.birth<0&&!input('custom').value&&!input('recipient').value&&!input('sender').value)resetDaily(state.daily)}
 };
 openSaved();window.addEventListener('hashchange',openSaved);
 window.addEventListener('pageshow',refresh);setInterval(refresh,30000);
}
initialise();

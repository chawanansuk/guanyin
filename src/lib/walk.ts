import {todayBangkok,isoDate} from './format';
import { normalizeQuery } from './visitor-search.mjs';
import { WALK, read, write } from './visitor';
const root = document.querySelector<HTMLElement>('[data-walk]')!;
const en = root.dataset.lang === 'en';
const zh = root.dataset.lang === 'zh';
const find = <T extends HTMLElement = HTMLElement>(q:string) => root.querySelector<T>(q)!;
const list = Array.from(root.querySelectorAll<HTMLTemplateElement>('template[data-stop]'));
const ids = list.map(t => t.dataset.stop!);
const select = find<HTMLSelectElement>('[data-select]');
const labels = Array.from(select.options, opt => opt.text);
const area = find('[data-content]');
const progress = find<HTMLProgressElement>('progress');
const next = find<HTMLButtonElement>('[data-forward]');
const prev = find<HTMLButtonElement>('[data-back]');
const done = find<HTMLButtonElement>('[data-done]');
const dialog = find<HTMLDialogElement>('dialog');
const checked = new Set<string>();
let index = 0;
const browse=find<HTMLButtonElement>('[data-browse]');
const previousChoice=find<HTMLButtonElement>('[data-return]');
const portraits=find('#portraits');
const filter=find<HTMLInputElement>('[data-filter]');
const remaining=find<HTMLInputElement>('[data-remaining]');
const total=find('[data-total]');
const items=Array.from(portraits.querySelectorAll<HTMLButtonElement>('[data-form-id]'));
let previous=-1,started=false;
function refreshChoices(){
  if(portraits.hidden)return;
  const q=normalizeQuery(filter.value).replace(/^(?:ปางที่|ปาง|第|form|#)0*([0-9]+)(?:尊)?$/,'$1');
  let count=0;
  for(const btn of items){
    const slug=btn.dataset.formId!, visited=checked.has(slug);
    const terms=normalizeQuery(btn.dataset.terms!).split('|');
    const match=/^[0-9]+$/.test(q)?Number(terms[0])===Number(q):terms.some(s=>s.includes(q));
    btn.hidden=!match||(remaining.checked&&visited);
    if(btn.hidden)continue;
    btn.setAttribute('aria-current',String(slug===ids[index]));
    btn.querySelector('small')!.hidden=!visited;
    const image=btn.querySelector('img')!;
    if(!image.hasAttribute('src'))image.src=image.dataset.thumb!;
    count++;
  }
  total.textContent=count?count+' / '+items.length:remaining.checked&&checked.size===ids.length?total.dataset.all!:total.dataset.empty!;
}
function togglePicker(open:boolean){
  portraits.hidden=!open;
  browse.setAttribute('aria-expanded',String(open));
  refreshChoices();
}
browse.onclick=()=>togglePicker(portraits.hidden);
filter.oninput=remaining.onchange=refreshChoices;
portraits.onkeydown=e=>{if(e.key==='Escape'){togglePicker(false);browse.focus()}};
for(const btn of items)btn.onclick=()=>{display(ids.indexOf(btn.dataset.formId!));browse.focus({preventScroll:true})};
previousChoice.onclick=()=>{if(previous>=0)display(previous)};
let dates:Record<string,string>={};
const stamps=find('[data-stamps]'),book=find<HTMLDetailsElement>('[data-passport]'),memory=find<HTMLButtonElement>('[data-memory]');
function updateBook(){
 find('[data-stamps-count]').textContent=checked.size+' / '+ids.length;
 memory.hidden=checked.size!==ids.length;
 if(!book.open)return;
 stamps.replaceChildren(...ids.map((id,i)=>{
  const button=document.createElement('button'),mark=document.createElement('b'),date=document.createElement('time');
  button.type='button';button.classList.toggle('visited',checked.has(id));
  mark.textContent=(checked.has(id)?'✓ ':'')+String(i+1).padStart(2,'0');
  date.textContent=checked.has(id)?dates[id]||'':'';
  button.append(mark,labels[i+1]!.replace(/^\d+\s*·\s*/,''),date);
  button.onclick=()=>{book.open=false;display(i);select.focus({preventScroll:true})};
  return button
 }));
}
book.ontoggle=updateBook;
memory.onclick=async()=>{
 if(checked.size!==ids.length)return;
 await document.fonts.ready;
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
 const c=canvas.getContext('2d')!;
 const bg=c.createRadialGradient(540,560,20,540,660,860);
 bg.addColorStop(0,'#831d25');bg.addColorStop(1,'#350912');c.fillStyle=bg;c.fillRect(0,0,1080,1350);
 c.strokeStyle='#eac47f';c.fillStyle='#ffe4a9';c.textAlign='center';c.lineWidth=4;c.strokeRect(36,36,1008,1278);
 c.lineWidth=1.5;c.strokeRect(48,48,984,1254);
 c.font='400 52px "Noto Serif TC"';c.fillText('普陀觀音堂',540,152);
 c.font='400 44px "Noto Serif Thai", "Noto Serif TC",serif';
 c.fillText(en?'Putuo Guanyin Shrine · Bangkok':zh?'參拜完成':'ตำหนักผู่โถวเจ้าแม่กวนอิม สายสอง',540,233,920);
 c.font='400 36px "IBM Plex Sans Thai", "Noto Serif TC",sans-serif';
 c.fillText((en?'Walk complete':zh?'已參拜':'เดินไหว้ครบทุกจุด')+'   ·   '+ids.length+' / '+ids.length,540,315);
 ids.forEach((_,i)=>{
  const row=Math.floor(i/6),columns=Math.min(6,ids.length-row*6),x=540+((i%6)-(columns-1)/2)*144,y=435+row*136;
  for(const r of [52,57]){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.stroke()}
  c.fillText(String(i+1).padStart(2,'0'),x,y+11);
 });
 c.font='32px Georgia';c.fillText(Object.values(dates).sort().at(-1)||'',540,1200);
 c.font='24px Georgia';c.fillText('putuoguanyin.com',540,1264);
 const a=document.createElement('a');a.download='Putuo-Walk.png';a.href=canvas.toDataURL();a.click();
};
function load() {
  const state = read(WALK);
  checked.clear();
  if (Array.isArray(state?.done)) {
    for (const id of state.done) if (ids.includes(id)) checked.add(id);
  }
  dates=Object.fromEntries(ids.filter(id=>checked.has(id)&&/^\d{4}-\d{2}-\d{2}$/.test(state?.dates?.[id])).map(id=>[id,state.dates[id]]));
  return ids.indexOf(state?.last);
}
function stopAudio() {
  const audio = area.querySelector('audio');
  if (audio) audio.pause();
}
function display(i: number, completed = false, scroll = true) {
  if (i < 0 || i >= list.length) return;
  if(started&&index!==i)previous=index;
  started=true;
  previousChoice.hidden=previous<0;
  togglePicker(false);
  index = i;
  const slug = ids[i]!;
  const point = Number(list[i]!.dataset.point);
  stopAudio();
  const persist = write(WALK,{ dates, last:slug, point, complete:checked.size===ids.length, done:[...checked] });
  if (!persist) find('[data-privacy]').textContent = en?'Progress is available on this page only.':zh ? '無法記錄，只在本頁有效。' : 'เบราว์เซอร์ปิดการบันทึก จึงจำได้เฉพาะหน้านี้';
  const hash = completed ? 'complete' : slug;
  history.replaceState(null, '', location.pathname + location.search + '#' + hash);
  document.querySelectorAll<HTMLAnchorElement>('a.lang__item').forEach(a=>a.hash=hash);
  select.value=completed ? '' : slug;
  Array.from(select.options).forEach((option, n) => {
    option.text = (checked.has(option.value) ? '✓ ' : '') + labels[n];
  });
  updateBook();
  progress.value = checked.size;
  find('[data-count]').textContent = String(checked.size);
  find('[data-finished]').hidden = !completed;
  find('[data-bar]').hidden = completed;
  area.replaceChildren();
  prev.disabled = i === 0;
  next.disabled = i === list.length-1;
  if (!completed) {
    area.append(list[i]!.content.cloneNode(true));
    const marked = checked.has(slug);
    const last = i === list.length-1;
    done.textContent = checked.size + Number(!marked) === list.length
      ? (en?'Finish walk':zh ? '完成參拜' : 'เสร็จสิ้นการเดินไหว้')
      : marked ? (en?'Next stop':zh ? '下一尊' : 'ไปจุดถัดไป')
      : last ? (en?'Mark visited':zh ? '已參拜' : 'ไหว้จุดนี้แล้ว') : (en?'Visited · Next':zh ? '已參拜 · 下一尊' : 'ไหว้แล้ว · ไปจุดถัดไป');
    if (marked && last && checked.size < list.length)
      done.textContent = en?'Find unvisited stop':zh ? '未參拜的位置' : 'ไปจุดที่ยังไม่ได้ไหว้';
    find('[data-undo]').hidden = !marked;
    const play = area.querySelector<HTMLButtonElement>('[data-play]');
    const audio = area.querySelector('audio');
    if (play && audio) {
      const show = () => {
        play.setAttribute('aria-pressed', String(!audio.paused));
        play.querySelector('span')!.textContent = audio.paused ? '▷' : 'Ⅱ';
        play.lastChild!.textContent = audio.paused ? (en?'Play music':zh?'聆聽樂曲':'ฟังเพลงบรรเลง') : (en?'Pause':zh?'暫停':'หยุดชั่วคราว');
      };
      audio.onpause = audio.onplay = audio.onended = show;
      play.onclick = async () => {
        if (!audio.paused) { audio.pause(); return; }
        try { await audio.play(); }
        catch {
          play.hidden = true;
          audio.controls = true;
          audio.style.maxWidth = '100%';
          const retry = document.createElement('a');
          retry.href = audio.src;
          retry.textContent = en?'Open music file ↗':zh ? '聆聽樂曲 ↗' : 'เปิดไฟล์เพลง ↗';
          retry.target = '_blank';
          retry.rel = 'noopener';
          play.after(retry);
        }
      };
    }
  }
  find('.live').textContent = (completed ? '' : labels[i+1] + ' · ') + (en?'Visited ':zh?'已參拜 ':'ไหว้แล้ว ') + checked.size + ' / ' + list.length;
  window.dispatchEvent(new Event('putuo:mount'));
  if (scroll && root.getBoundingClientRect().top < 0) root.scrollIntoView({block:'start',behavior:'instant'});
}
function restore() {
  const last=load();
  const target=ids.indexOf(location.hash.slice(1));
  const complete=checked.size===ids.length && (location.hash==='#complete'||!location.hash);
  display(target >= 0 ? target : Math.max(last,0), complete, false);
}
select.onchange = () => display(ids.indexOf(select.value));
prev.onclick = () => display(index-1);
next.onclick = () => display(index+1);
done.onclick = () => {
  load();
  if (!checked.has(ids[index]!)) document.dispatchEvent(new Event('putuo:walk-start'));
  if(!checked.has(ids[index]!))dates[ids[index]!]=isoDate(todayBangkok());
  checked.add(ids[index]!);
  if (checked.size === list.length) { document.dispatchEvent(new Event('putuo:walk-complete')); display(index, true); return; }
  const first = ids.findIndex(id => !checked.has(id));
  display(index+1 < ids.length ? index+1 : first);
};
root.addEventListener('click',e=>{
  if (!(e.target as Element).closest('[data-undo]')) return;
  load(); delete dates[ids[index]!]; checked.delete(ids[index]!); display(index);
});
find('[data-reset-walk]').onclick = () => { dialog.returnValue=''; dialog.showModal(); };
dialog.onclose = () => {
  if (dialog.returnValue==='restart') { dates={};book.open=false;checked.clear(); started=false;previous=-1;filter.value='';remaining.checked=false;display(0); root.scrollIntoView({block:'start'}); }
};
window.addEventListener('storage', e => {
  if (e.key === WALK || e.key === null) {
    load();
    refreshChoices();
    updateBook();progress.value=checked.size;
    find('[data-count]').textContent=String(checked.size);
    if (find('[data-finished]').hidden === false && checked.size < ids.length) restore();
  }
});
window.addEventListener('hashchange',restore);
window.addEventListener('pagehide',stopAudio);
window.addEventListener('pageshow', e => {if(e.persisted) restore();});
if (list.length) {
  restore();
  find('[data-fallback]').hidden=true;
  find('[data-app]').hidden=false;
  if(new URLSearchParams(location.search).get('book')==='1'){book.open=true;book.scrollIntoView({block:'center'})}
}

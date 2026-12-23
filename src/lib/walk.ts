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
function load() {
  const state = read(WALK);
  checked.clear();
  if (Array.isArray(state?.done)) {
    for (const id of state.done) if (ids.includes(id)) checked.add(id);
  }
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
  const persist = write(WALK,{ last:slug, point, complete:checked.size===ids.length, done:[...checked] });
  if (!persist) find('[data-privacy]').textContent = en?'Progress is available on this page only.':zh ? '無法記錄，只在本頁有效。' : 'เบราว์เซอร์ปิดการบันทึก จึงจำได้เฉพาะหน้านี้';
  const hash = completed ? 'complete' : slug;
  history.replaceState(null, '', location.pathname + location.search + '#' + hash);
  document.querySelectorAll<HTMLAnchorElement>('a.lang__item').forEach(a=>a.hash=hash);
  select.value=completed ? '' : slug;
  Array.from(select.options).forEach((option, n) => {
    option.text = (checked.has(option.value) ? '✓ ' : '') + labels[n];
  });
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
  checked.add(ids[index]!);
  if (checked.size === list.length) { display(index, true); return; }
  const first = ids.findIndex(id => !checked.has(id));
  display(index+1 < ids.length ? index+1 : first);
};
root.addEventListener('click',e=>{
  if (!(e.target as Element).closest('[data-undo]')) return;
  load(); checked.delete(ids[index]!); display(index);
});
find('[data-reset-walk]').onclick = () => { dialog.returnValue=''; dialog.showModal(); };
dialog.onclose = () => {
  if (dialog.returnValue==='restart') { checked.clear(); started=false;previous=-1;filter.value='';remaining.checked=false;display(0); root.scrollIntoView({block:'start'}); }
};
window.addEventListener('storage', e => {
  if (e.key === WALK || e.key === null) {
    load();
    refreshChoices();
    progress.value=checked.size;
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
}

// Only slugs and the visitor's own checkmarks are stored, never an identity.
export const SAVED = 'putuo:saved:1';
export const WALK = 'putuo:walk:1';
const fallback = new Map<string, string>();
export function read(key: string) {
  try { return JSON.parse(fallback.get(key) ?? localStorage.getItem(key) ?? 'null'); }
  catch { return null; }
}
export function write(key: string, value: unknown): boolean {
  const json = JSON.stringify(value);
  try { localStorage.setItem(key, json); fallback.delete(key); return true; }
  catch { fallback.set(key, json); return false; }
}
export function bookmarks(): Set<string> {
  const raw = read(SAVED);
  return new Set(Array.isArray(raw) ? raw.filter(s => typeof s === 'string') : []);
}
const en = document.documentElement.lang==='en';
const zh = document.documentElement.lang.startsWith('zh');
function update() {
  const ids = bookmarks();
  document.querySelectorAll<HTMLButtonElement>('[data-bookmark]').forEach(btn => {
    const on = ids.has(btn.dataset.bookmark!);
    const label = en ? (on?'Saved':'Save this form') : zh ? (on ? '已收藏' : '收藏') : (on ? 'บันทึกแล้ว' : 'บันทึกปางนี้');
    btn.hidden = false;
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', label + ' · ' + btn.dataset.name);
    btn.title = on ? (en?'Remove from saved forms':zh ? '取消收藏' : 'เอาออกจากที่บันทึก') : label;
    btn.querySelector('span')!.textContent = label;
  });
  document.querySelectorAll<HTMLElement>('[data-saved-link]').forEach(a => {
    a.hidden = false;
    a.querySelector('span')!.textContent = String(ids.size);
  });
  document.querySelectorAll<HTMLElement>('[data-directory] [data-slug]').forEach(el => {
    el.toggleAttribute('data-kept', ids.has(el.dataset.slug!));
  });
  const walk = read(WALK);
  document.querySelectorAll<HTMLElement>('[data-resume]').forEach(a => {
    const point = Number(walk?.point);
    a.dataset.initial ??= a.textContent ?? '';
    a.textContent = a.dataset.initial;
    if (walk?.complete) {
      a.textContent=zh?'參拜完成':'ไหว้ครบแล้ว';
    } else if (Number.isInteger(point) && point > 0 && point <= 33) {
      a.textContent = a.dataset.resume==='short' ? (zh ? '繼續參拜' : 'เดินไหว้ต่อ') : zh ? '繼續參拜 · ' + point : 'เดินไหว้ต่อ · ปางที่ ' + point;
    }
  });
  window.dispatchEvent(new Event('putuo:saved'));
}
document.addEventListener('click', e => {
  const button = (e.target as Element).closest<HTMLButtonElement>('button[data-bookmark]');
  if (!button) return;
  const ids = bookmarks(), id = button.dataset.bookmark!;
  const remove = ids.has(id);
  if (remove) ids.delete(id); else ids.add(id);
  const persistent = write(SAVED, [...ids]);
  if(!remove && persistent) document.dispatchEvent(new Event('putuo:bookmark'));
  update();
  const note = document.querySelector<HTMLElement>('[data-save-note]');
  if (note) {
    note.textContent = !persistent
      ? en?'Saved for this page only':zh ? '無法記錄，只在本頁有效' : 'เบราว์เซอร์ปิดการบันทึก จึงจำได้เฉพาะหน้านี้'
      : en?(remove?'Removed from saved forms':'Saved in this browser'):zh ? (remove ? '已取消收藏' : '已收藏於此裝置') : (remove ? 'เอาออกจากที่บันทึกแล้ว' : 'บันทึกไว้ในเบราว์เซอร์นี้แล้ว');
    note.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => { note.hidden = true; }, 2600);
  }
});
let noticeTimer: number;
window.addEventListener('pageshow', update);
window.addEventListener('storage', update);
window.addEventListener('putuo:mount', update);
update();

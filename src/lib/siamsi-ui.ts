// ส่วนที่ทำงานในเบราว์เซอร์ของหน้าเซียมซี: สถานะหน้า เซนเซอร์ ปุ่มกดค้าง เสียง
// ตรรกะที่ทดสอบได้อยู่ใน siamsi.mjs
import {drawLot, loadDraw, saveDraw, makeDraw, isWaiting, ShakeMeter, tossBlocks, addHistory, loadHistory, clearHistory} from './siamsi.mjs';
import {siamsiArtSmall, hanNumber, SIAMSI, fill, siamsiCard, type SiamsiLang} from './siamsi-text';

type State = 'ready' | 'shaking' | 'out' | 'slip';
const root = document.querySelector<HTMLElement>('[data-siamsi]');
if (root) setup(root);

function setup(root: HTMLElement) {
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const base = root.dataset.base!;
  const lang = (root.dataset.lang === 'zh' ? 'zh' : 'th') as SiamsiLang, t = SIAMSI[lang];
  const numbers = Array.from({length: Number(root.dataset.count)}, (_, i) => i + 1);
  const stage = q('.stage'), meterBar = q('[data-meter]'), live = q('[data-live]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const storage = (() => { try { return window.localStorage; } catch { return undefined; } })();
  let meter = new ShakeMeter(), state: State = 'ready', lot = 0, holding = false, frame = 0, lastInput = 0, starting = false;

  // ---------- เสี่ยงได้หนึ่งครั้งใน 7 วัน (จำในเครื่องผู้ใช้ ถ้าเก็บไม่ได้ให้จำเท่าที่หน้ายังเปิดอยู่) ----------
  type Draw = {n: number; day: string; next: string};
  let unsaved: Draw | null = null, redrawing = false;   // redrawing: ไม้ปวยคว่ำคู่ ให้เขย่าใหม่ในรอบเดิมได้
  const held = (): Draw | null => loadDraw(storage, new Date(), numbers) ?? (isWaiting(unsaved, new Date()) ? unsaved : null);
  const dateText = (day: string) => fill(t.date, {d: Number(day.slice(8)), m: t.months[Number(day.slice(5, 7)) - 1]});
  function showWait() {
    const draw = held(), next = q('[data-next]');
    q('[data-again]').hidden = !!draw; next.hidden = !draw;
    next.textContent = draw ? fill(t.next, {date: dateText(draw.next)}) : '';
  }

  function set(next: State) { state = next; root.dataset.state = next; if (next !== 'shaking') { root.removeAttribute('data-active'); cancelAnimationFrame(frame); } }
  function paint(p: number) { stage.style.setProperty('--p', p.toFixed(3)); meterBar.setAttribute('aria-valuenow', String(Math.round(p * 100))); }

  // ---------- เสียงไม้กระทบ (สังเคราะห์ ปิดเป็นค่าเริ่มต้น) ----------
  const soundBtn = q<HTMLButtonElement>('[data-sound]');
  let soundOn = false, audio: AudioContext | undefined, lastClack = 0;
  try { soundOn = storage?.getItem('siamsi:sound') === 'on'; } catch {}
  function showSound() { soundBtn.setAttribute('aria-pressed', String(soundOn)); soundBtn.textContent = soundOn ? t.soundOn : t.soundOff; }
  function clack(now: number) {
    if (!soundOn || now - lastClack < 95) return;
    lastClack = now;
    try {
      audio ??= new AudioContext();
      const t = audio.currentTime, len = Math.floor(audio.sampleRate * 0.045);
      const buf = audio.createBuffer(1, len, audio.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      const src = audio.createBufferSource(), band = audio.createBiquadFilter(), gain = audio.createGain();
      src.buffer = buf; band.type = 'bandpass'; band.frequency.value = 1700 + Math.random() * 1500; band.Q.value = 3.5; gain.gain.value = 0.32;
      src.connect(band).connect(gain).connect(audio.destination); src.start(t);
    } catch {}
  }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; showSound();
    try { storage?.setItem('siamsi:sound', soundOn ? 'on' : 'off'); } catch {}
    if (soundOn) clack(performance.now());
  });
  showSound();

  // ---------- เขย่า ----------
  function finish() {
    if (state !== 'shaking') return;           // เขย่าต่อหรือกดซ้ำหลังติ้วออก: ไม่สุ่มซ้ำ
    const now = new Date(), before = held();
    if (before && !redrawing) return void showSlip(before.n, t.current);   // เสี่ยงไปแล้วจากอีกแท็บ
    redrawing = false;
    lot = drawLot(numbers);
    unsaved = saveDraw(storage, lot, now) ? null : makeDraw(lot, now);
    holding = false;
    void loadSlip(lot);                        // โหลดใบรอไว้ระหว่างที่ติ้วเลื่อนขึ้น
    q('[data-chosen-no]').textContent = String(lot);
    q('[data-out-han]').textContent = `第${hanNumber(lot)}籤`;
    q('[data-out-no]').textContent = fill(t.lot, {n: lot});
    live.textContent = fill(t.out, {n: lot});
    paint(1); resetToss(); set('out'); document.dispatchEvent(new Event('putuo:draw'));
    window.removeEventListener('devicemotion',onMotion);
    if(soundOn)window.setTimeout(()=>{if(state==='out')clack(performance.now())},calm.matches?0:710);
    try { navigator.vibrate?.(30); } catch {}
    tossBtn.focus({preventScroll: true});
  }
  function tick(now: number) {
    if (state !== 'shaking') return;
    const p = holding ? meter.hold(now) : meter.push(0, now);   // ไม่มีสัญญาณ = ปล่อยให้ความคืบหน้าค่อย ๆ ลด
    const active = holding || now - lastInput < 260;
    root.toggleAttribute('data-active', active);
    if (active) clack(now);
    paint(p);
    if (meter.done) return finish();
    frame = requestAnimationFrame(tick);
  }
  function onMotion(e: DeviceMotionEvent) {
    if (state !== 'shaking') return;
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    const now = performance.now(), strength = Math.hypot(a.x, a.y, a.z);
    if (strength > ShakeMeter.THRESHOLD) lastInput = now;
    meter.push(strength, now);
  }
  async function begin() {
    if (starting) return;                       // แตะซ้ำระหว่างรอคำตอบเรื่องสิทธิ์เซนเซอร์: ไม่เริ่มสองรอบ
    starting = true;
    try { await start(); } finally { starting = false; }
  }
  async function start() {
    const before = held();
    if (before && !redrawing) return void showSlip(before.n, t.current);
    // iPhone: ต้องขอสิทธิ์เซนเซอร์จากการแตะของผู้ใช้ ปฏิเสธก็ยังกดปุ่มค้างได้
    const ask = (window.DeviceMotionEvent as any)?.requestPermission;
    let sensor = 'DeviceMotionEvent' in window;
    if (typeof ask === 'function') { try { sensor = (await ask.call(window.DeviceMotionEvent)) === 'granted'; } catch { sensor = false; } }
    if (sensor) window.addEventListener('devicemotion', onMotion);
    q('[data-hint]').textContent = sensor ? t.hintSensor : t.hintHold;
    meter = new ShakeMeter(); lot = 0; holding = false; paint(0); live.textContent = '';
    cancelAnimationFrame(frame);
    set('shaking');
    root.scrollIntoView({block: 'start', behavior: calm.matches ? 'auto' : 'smooth'});   // ใบยาวหุบลง: พากลับมาที่กระบอกติ้ว
    if (calm.matches) return finish();          // ผู้ใช้ตั้งค่าลดภาพเคลื่อนไหว: ไม่ต้องเขย่า
    frame = requestAnimationFrame(tick);
    q<HTMLButtonElement>('[data-shake]').focus({preventScroll: true});
  }

  const shakeBtn = q<HTMLButtonElement>('[data-shake]');
  const press = () => { if (state === 'shaking') { holding = true; meter.hold(performance.now()); } };
  const lift = () => { if (holding) { holding = false; meter.release(performance.now()); } };
  shakeBtn.addEventListener('pointerdown', e => { e.preventDefault(); try { shakeBtn.setPointerCapture(e.pointerId); } catch {} press(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) shakeBtn.addEventListener(type, lift);
  shakeBtn.addEventListener('contextmenu', e => e.preventDefault());
  shakeBtn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } });
  shakeBtn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') lift(); });

  // ---------- ไม้ปวย: ถามยืนยันใบตามธรรมเนียม (ข้ามได้) ----------
  const blocks = q('[data-blocks]'), tossText = q('[data-toss-text]');
  const tossBtn = q<HTMLButtonElement>('[data-toss-btn]'), openBtn = q<HTMLButtonElement>('[data-open]'), redrawBtn = q<HTMLButtonElement>('[data-redraw]');
  const TOSS = {idle: t.tossIdle, yes: t.tossYes, laugh: t.tossLaugh, no: t.tossNo};
  let tossTimer = 0;
  function resetToss() {
    clearTimeout(tossTimer); blocks.dataset.toss = 'idle'; tossText.textContent = TOSS.idle;
    tossBtn.hidden = false; tossBtn.disabled = false; tossBtn.textContent = t.toss; openBtn.hidden = true; redrawBtn.hidden = true;
  }
  function toss() {
    if (state !== 'out' || blocks.dataset.toss === 'tossing') return;
    const {sides, result} = tossBlocks();
    blocks.dataset.toss = 'tossing'; tossBtn.disabled = true; live.textContent = '';
    tossTimer = window.setTimeout(() => {
      if (state !== 'out') return;
      const [a, b] = Array.from(blocks.querySelectorAll<HTMLElement>('i'));
      a.dataset.side = sides[0]; b.dataset.side = sides[1];
      blocks.dataset.toss = result; tossText.textContent = TOSS[result]; live.textContent = TOSS[result];
      tossBtn.disabled = false; tossBtn.textContent = t.tossAgain;
      tossBtn.hidden = result !== 'laugh'; openBtn.hidden = result !== 'yes'; redrawBtn.hidden = result !== 'no';
      (result === 'yes' ? openBtn : result === 'no' ? redrawBtn : tossBtn).focus({preventScroll: true});
      try { navigator.vibrate?.(20); } catch {}
    }, calm.matches ? 0 : 950);
  }

  // ---------- ใบที่เคยได้ (เก็บในเครื่องผู้ใช้เท่านั้น) ----------
  function renderHistory() {
    const rows = loadHistory(storage, numbers), list = q('[data-history-list]');
    q('[data-history]').hidden = rows.length === 0;
    list.replaceChildren(...rows.map(({n, day}) => {
      const li = document.createElement('li'), a = document.createElement('a'), when = document.createElement('span');
      a.href = `${base}/${n}`; a.textContent = fill(t.lot, {n});
      const thumb=document.createElement('img');
      thumb.alt=''; thumb.loading='lazy'; thumb.width=42; thumb.height=63;
      thumb.src=siamsiArtSmall(n); a.prepend(thumb);
      when.textContent = dateText(day);
      li.append(a, when); return li;
    }));
  }

  // ---------- เรื่องที่ถาม: ยกบรรทัดของเรื่องนั้นขึ้นมาไว้ใต้ภาพ ----------
  const TOPIC_KEY = 'siamsi:topic';
  const pickedTopic = () => root.querySelector<HTMLInputElement>('[data-topics] input:checked')?.value ?? '';
  function markTopic(box: HTMLElement) {
    const list = box.querySelector('[data-topic-list]'), answer = box.querySelector<HTMLElement>('[data-answer]'), id = pickedTopic();
    const row = id && list ? list.querySelector<HTMLElement>(`[data-topic="${id}"]`) : null;
    if (!answer || !row) return;
    answer.querySelector('[data-answer-list]')!.append(row); answer.hidden = false;
    const rest = box.querySelector<HTMLElement>('[data-topics-title]')!;
    rest.textContent = rest.dataset.other!;
  }
  root.querySelector('[data-topics]')?.addEventListener('change', () => { try { storage?.setItem(TOPIC_KEY, pickedTopic()); } catch {} });
  try {   // กลับมาเปิดหน้า: จำเรื่องที่เลือกไว้ล่าสุด
    const saved = storage?.getItem(TOPIC_KEY);
    const input = saved ? root.querySelector<HTMLInputElement>(`[data-topics] input[value="${saved.replace(/[^a-z]/g, '')}"]`) : null;
    if (input) input.checked = true;
  } catch {}

  // ---------- ใบเซียมซี ----------
  // ใบแต่ละใบอยู่ในหน้าของตัวเอง ({base}/{n}) หน้านี้ดึงมาแสดงเมื่อเสี่ยงได้ จึงไม่ต้องแบกทั้ง 100 ใบและฟอนต์จีนของทุกใบ
  const slips = new Map<number, Promise<HTMLElement | null>>();
  function loadSlip(n: number) {
    let job = slips.get(n);
    if (!job) {
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);   // เน็ตค้าง: ไม่รอไม่มีกำหนด
      job = fetch(`${base}/${n}`, {signal: stop.signal}).then(r => r.ok ? r.text() : Promise.reject(new Error(String(r.status)))).then(html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const slip = doc.querySelector<HTMLElement>('.slip');
        if (!slip) return null;
        const h1 = slip.querySelector('h1');     // หน้านี้มี h1 ของตัวเองแล้ว
        if (h1) { const h2 = document.createElement('h2'); h2.className = h1.className; h2.id = h1.id; h2.textContent = h1.textContent; h1.replaceWith(h2); }
        for (const style of doc.head.querySelectorAll('style'))    // ฟอนต์จีนเฉพาะของใบนั้น
          if (style.textContent?.includes("'Noto Serif TC'")) document.head.append(document.importNode(style, true));
        return document.importNode(slip, true);
      }).catch(() => { slips.delete(n); return null; }).finally(() => clearTimeout(timer));
      slips.set(n, job);
    }
    return job;
  }
  let showing = 0;
  async function showSlip(n: number, label: string, quiet = false) {
    if (!numbers.includes(n)) return set('ready');
    const turn = ++showing, box = q('[data-slip]'), wait = q('[data-wait]'), fail = q('[data-fail]');
    box.replaceChildren(); wait.hidden = false; fail.hidden = true;
    q('[data-result-label]').textContent = label;
    q<HTMLAnchorElement>('[data-lot-card]').href = (lang==='zh'?'/zh':'')+'/blessings#lot-'+n;
    q<HTMLAnchorElement>('[data-permalink]').href = `${base}/${n}`;
    const save = q<HTMLAnchorElement>('[data-save]'), savedCard = siamsiCard(n, lang);
    save.href = savedCard.href; save.download = savedCard.filename;
    q('[data-result-number]').textContent=fill(t.lot,{n})+' ↓';
    showWait(); set('slip');
    if (!quiet) box.focus({preventScroll: true});   // ปุ่มที่เพิ่งกดถูกซ่อนไปแล้ว: ย้ายโฟกัสมาที่ช่องใบระหว่างรอ
    const slip = await loadSlip(n);
    if (turn !== showing) return;               // ผู้ใช้กดเสี่ยงใหม่ระหว่างรอ
    wait.hidden = true;
    if (!slip) {                                // ดึงไม่ได้ (เน็ตหลุดหรือช้า): บอกผู้ใช้และให้ลองใหม่ เลขใบยังอยู่
      if (quiet) return set('ready');
      fail.hidden = false; q<HTMLButtonElement>('[data-retry]').focus({preventScroll: true});
      return;
    }
    box.replaceChildren(slip.cloneNode(true));
    markTopic(box);
    if (quiet) return;                          // ใบของรอบนี้ตอนเปิดหน้า: ไม่ย้ายโฟกัสและไม่เลื่อนจอ
    box.focus({preventScroll: true});
    box.scrollIntoView({block: 'start', behavior: calm.matches ? 'auto' : 'smooth'});
  }

  q('[data-retry]').addEventListener('click', () => void showSlip(lot || Number(q<HTMLAnchorElement>('[data-permalink]').href.split('/').pop()), q('[data-result-label]').textContent ?? ''));
  root.querySelector<HTMLFormElement>('[data-lookup]')?.addEventListener('submit', e => {
    e.preventDefault();
    const n = Number(new FormData(e.currentTarget as HTMLFormElement).get('n'));
    if (numbers.includes(n)) location.assign(`${base}/${n}`);
  });

  q('[data-start]').addEventListener('click', begin);
  q('[data-skip]').addEventListener('click', finish);
  const open = () => { if (state !== 'out') return; addHistory(storage, lot, new Date()); renderHistory(); void showSlip(lot, t.yours); };
  openBtn.addEventListener('click', open);
  q('[data-open-skip]').addEventListener('click', open);
  redrawBtn.addEventListener('click', () => { redrawing = true; void begin(); });
  tossBtn.addEventListener('click', toss);
  q('[data-history-clear]').addEventListener('click', () => { clearHistory(storage); renderHistory(); });
  q('[data-again]').addEventListener('click', () => { showing++; set('ready'); q<HTMLButtonElement>('[data-start]').focus({preventScroll: true}); stage.scrollIntoView({block: 'center', behavior: calm.matches ? 'auto' : 'smooth'}); });

  renderHistory();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) showWait(); });   // เปิดหน้าค้างไว้จนครบรอบ
  const current = held();
  if (current) void showSlip(current.n, t.current, true);
}

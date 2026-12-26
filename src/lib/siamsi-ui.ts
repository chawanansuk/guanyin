// ส่วนที่ทำงานในเบราว์เซอร์ของหน้าเซียมซี: สถานะหน้า เซนเซอร์ ปุ่มกดค้าง เสียง
// ตรรกะที่ทดสอบได้อยู่ใน siamsi.mjs
import {drawLot, loadToday, saveToday, ShakeMeter} from './siamsi.mjs';
import {hanNumber} from './siamsi-text';

type State = 'ready' | 'shaking' | 'out' | 'slip';
const root = document.querySelector<HTMLElement>('[data-siamsi]');
if (root) setup(root);

function setup(root: HTMLElement) {
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const templates = new Map(Array.from(root.querySelectorAll<HTMLTemplateElement>('template[data-lot]')).map(t => [Number(t.dataset.lot), t]));
  const numbers = [...templates.keys()];
  const stage = q('.stage'), meterBar = q('[data-meter]'), live = q('[data-live]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const storage = (() => { try { return window.localStorage; } catch { return undefined; } })();
  let meter = new ShakeMeter(), state: State = 'ready', lot = 0, holding = false, frame = 0, lastInput = 0, starting = false;

  function set(next: State) { state = next; root.dataset.state = next; if (next !== 'shaking') { root.removeAttribute('data-active'); cancelAnimationFrame(frame); } }
  function paint(p: number) { stage.style.setProperty('--p', p.toFixed(3)); meterBar.setAttribute('aria-valuenow', String(Math.round(p * 100))); }

  // ---------- เสียงไม้กระทบ (สังเคราะห์ ปิดเป็นค่าเริ่มต้น) ----------
  const soundBtn = q<HTMLButtonElement>('[data-sound]');
  let soundOn = false, audio: AudioContext | undefined, lastClack = 0;
  try { soundOn = storage?.getItem('siamsi:sound') === 'on'; } catch {}
  function showSound() { soundBtn.setAttribute('aria-pressed', String(soundOn)); soundBtn.textContent = soundOn ? 'เสียง: เปิด' : 'เสียง: ปิด'; }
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
    lot = drawLot(numbers);
    saveToday(storage, lot, new Date());
    holding = false;
    q('[data-chosen-no]').textContent = String(lot);
    q('[data-out-han]').textContent = `第${hanNumber(lot)}籤`;
    q('[data-out-no]').textContent = `ใบที่ ${lot}`;
    live.textContent = `ติ้วออกแล้ว ได้ใบที่ ${lot}`;
    paint(1); set('out');
    try { navigator.vibrate?.(30); } catch {}
    q<HTMLButtonElement>('[data-open]').focus({preventScroll: true});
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
    // iPhone: ต้องขอสิทธิ์เซนเซอร์จากการแตะของผู้ใช้ ปฏิเสธก็ยังกดปุ่มค้างได้
    const ask = (window.DeviceMotionEvent as any)?.requestPermission;
    let sensor = 'DeviceMotionEvent' in window;
    if (typeof ask === 'function') { try { sensor = (await ask.call(window.DeviceMotionEvent)) === 'granted'; } catch { sensor = false; } }
    if (sensor) window.addEventListener('devicemotion', onMotion);
    q('[data-hint]').textContent = sensor ? 'เขย่ามือถือ หรือกดปุ่มค้างไว้จนติ้วหล่น' : 'กดปุ่มค้างไว้จนติ้วหล่น';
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

  // ---------- ใบเซียมซี ----------
  function showSlip(n: number, label: string) {
    const tpl = templates.get(n);
    if (!tpl) return set('ready');
    const box = q('[data-slip]');
    box.replaceChildren(tpl.content.cloneNode(true));
    q('[data-result-label]').textContent = label;
    q<HTMLAnchorElement>('[data-permalink]').href = `${root.dataset.base}/${n}`;
    set('slip');
    box.focus({preventScroll: true});
    root.scrollIntoView({block: 'start', behavior: calm.matches ? 'auto' : 'smooth'});
  }

  q('[data-start]').addEventListener('click', begin);
  q('[data-skip]').addEventListener('click', finish);
  q('[data-open]').addEventListener('click', () => showSlip(lot, 'ใบที่คุณเสี่ยงได้'));
  q('[data-again]').addEventListener('click', begin);

  const today = loadToday(storage, new Date(), numbers);
  if (today) showSlip(today, 'ใบของคุณวันนี้');
}

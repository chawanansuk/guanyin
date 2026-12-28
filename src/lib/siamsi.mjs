// ตรรกะของหน้าเซียมซี: สุ่มใบ จำใบของรอบ 7 วัน วัดแรงเขย่า
// ไม่แตะ DOM เพื่อให้ทดสอบด้วย node --test ได้ (tests/siamsi.test.mjs)

const KEY = 'siamsi:today';
const BANGKOK_OFFSET_MS = 7 * 3600 * 1000;

/** ตัวสุ่มค่าเริ่มต้น: ใช้ crypto ของเบราว์เซอร์ คืนค่าในช่วง [0, 1) */
function cryptoRandom() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] / 4294967296;
}

/** สุ่มหนึ่งเลขจาก numbers โอกาสเท่ากันทุกตัว เหมือนติ้วจริง */
export function drawLot(numbers, random = cryptoRandom) {
  const i = Math.min(numbers.length - 1, Math.floor(random() * numbers.length));
  return numbers[i];
}

/** วันที่ตามเวลากรุงเทพฯ รูป YYYY-MM-DD */
export function dayKey(now) {
  return new Date(now.getTime() + BANGKOK_OFFSET_MS).toISOString().slice(0, 10);
}

/** เสี่ยงได้หนึ่งครั้งในกี่วัน นับตามวันที่ของกรุงเทพฯ: เสี่ยงวันที่ 1 เสี่ยงใหม่ได้วันที่ 8 */
export const WAIT_DAYS = 7;
const addDays = (day, count) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 864e5).toISOString().slice(0, 10);

/** รอบของใบที่เสี่ยงในวันนั้น: next คือวันแรกที่เสี่ยงใหม่ได้ */
export function makeDraw(n, now) {
  const day = dayKey(now);
  return {n, day, next: addDays(day, WAIT_DAYS)};
}
export const isWaiting = (draw, now) => !!draw && dayKey(now) >= draw.day && dayKey(now) < draw.next;

/** ใบที่ยังอยู่ในรอบ 7 วัน ถ้าไม่มี ครบรอบแล้ว อ่านไม่ได้ หรือใบนั้นไม่อยู่ในชุดที่เผยแพร่ คืน null */
export function loadDraw(storage, now, numbers) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved.day) && Number.isInteger(saved.n) && numbers.includes(saved.n)) {
      const draw = {n: saved.n, day: saved.day, next: addDays(saved.day, WAIT_DAYS)};
      if (isWaiting(draw, now)) return draw;
    }
  } catch {}
  return null;
}

/** จำใบที่เสี่ยงได้ไว้ในเครื่อง คืน false ถ้าเก็บไม่ได้ (เช่นโหมดส่วนตัว) */
export function saveDraw(storage, n, now) {
  try { storage.setItem(KEY, JSON.stringify({day: dayKey(now), n})); return true; } catch { return false; }
}

/**
 * วัดว่าเขย่า (หรือกดค้าง) ต่อเนื่องนานพอให้ติ้วออกหรือยัง
 * push() รับขนาดความเร่งจากเซนเซอร์ hold() รับจังหวะที่ปุ่มยังถูกกดอยู่ ทั้งคู่คืนความคืบหน้า 0–1
 */
export class ShakeMeter {
  static THRESHOLD = 14; // m/s² รวมแรงโน้มถ่วง ~9.8 แล้ว ถือมือถือนิ่ง ๆ จึงไม่นับ
  static GAP = 400;      // ช่วงห่างระหว่างสองสัญญาณที่ยังนับว่าต่อเนื่อง (ms)

  #need; #idle; #active = 0; #lastStrong = null; #decayFrom = null; #done = false;

  constructor({need = 2200, idle = 600} = {}) { this.#need = need; this.#idle = idle; }

  get done() { return this.#done; }
  get progress() { return this.#done ? 1 : Math.min(1, this.#active / this.#need); }

  // นับเวลาจาก "สัญญาณแรงถึงสัญญาณแรง" เท่านั้น สัญญาณอ่อนที่แทรกกลาง (เซนเซอร์ส่งราว 60 ครั้ง/วินาทีแม้ถือนิ่ง
  // และจังหวะวาดภาพของหน้า) จึงไม่กินเวลาของการเขย่าหรือการกดค้าง
  #advance(strong, t) {
    if (this.#done) return 1;
    if (strong) {
      if (this.#lastStrong !== null && t - this.#lastStrong <= ShakeMeter.GAP) this.#active += Math.max(0, t - this.#lastStrong);
      this.#lastStrong = t; this.#decayFrom = null;
    } else {
      const idleSince = this.#lastStrong === null ? (this.#decayFrom ?? t) : this.#lastStrong + this.#idle;
      const from = Math.max(idleSince, this.#decayFrom ?? idleSince);
      if (t > from) { this.#active = Math.max(0, this.#active - (t - from) * 0.5); this.#decayFrom = t; }
    }
    if (this.#active >= this.#need) this.#done = true;
    return this.progress;
  }

  push(magnitude, t) { return this.#advance(magnitude > ShakeMeter.THRESHOLD, t); }
  hold(t) { return this.#advance(true, t); }
  release(t) { this.#lastStrong = null; this.#decayFrom = t; }
}

/**
 * โยนไม้ปวยหนึ่งคู่ แต่ละอันออกด้านแบน (flat) หรือด้านโค้ง (round) โอกาสเท่ากัน
 * คว่ำหนึ่งหงายหนึ่ง (聖杯) = yes · ด้านแบนขึ้นทั้งคู่ (笑杯) = laugh · ด้านโค้งขึ้นทั้งคู่ (陰杯) = no
 */
export function tossBlocks(random = cryptoRandom) {
  const sides = [random() < 0.5 ? 'flat' : 'round', random() < 0.5 ? 'flat' : 'round'];
  const result = sides[0] !== sides[1] ? 'yes' : sides[0] === 'flat' ? 'laugh' : 'no';
  return {sides, result};
}

const HISTORY_KEY = 'siamsi:history', HISTORY_MAX = 10;
/** ใบที่เคยได้ในเครื่องนี้ ใหม่สุดอยู่บน คืนเฉพาะแถวที่รูปถูกต้องและใบยังอยู่ในชุด */
export function loadHistory(storage, numbers) {
  try {
    const saved = JSON.parse(storage.getItem(HISTORY_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.filter(x => x && Number.isInteger(x.n) && numbers.includes(x.n) && /^\d{4}-\d{2}-\d{2}$/.test(x.day))
      .slice(0, HISTORY_MAX).map(x => ({n: x.n, day: x.day}));
  } catch { return []; }
}
/** บันทึกใบที่เพิ่งเปิด เก็บไว้ในเครื่องผู้ใช้เท่านั้น ไม่เกิน 10 ใบ */
export function addHistory(storage, n, now) {
  try {
    const day = dayKey(now);
    let saved = []; try { saved = JSON.parse(storage.getItem(HISTORY_KEY)) ?? []; } catch {}
    if (!Array.isArray(saved)) saved = [];
    saved = saved.filter(x => x && !(x.n === n && x.day === day));
    saved.unshift({n, day});
    storage.setItem(HISTORY_KEY, JSON.stringify(saved.slice(0, HISTORY_MAX)));
  } catch {}
}
export function clearHistory(storage) { try { storage.setItem(HISTORY_KEY, '[]'); } catch {} }

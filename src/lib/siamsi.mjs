// ตรรกะของหน้าเซียมซี: สุ่มใบ จำใบของวัน วัดแรงเขย่า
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

/** ใบที่เสี่ยงได้วันนี้ ถ้าไม่มี ข้ามวันแล้ว อ่านไม่ได้ หรือใบนั้นไม่อยู่ในชุดที่เผยแพร่ คืน null */
export function loadToday(storage, now, numbers) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (saved && saved.day === dayKey(now) && Number.isInteger(saved.n) && numbers.includes(saved.n)) return saved.n;
  } catch {}
  return null;
}

/** จำใบของวันนี้ไว้ในเครื่อง เก็บไม่ได้ก็ไม่เป็นไร (เช่นโหมดส่วนตัว) */
export function saveToday(storage, n, now) {
  try { storage.setItem(KEY, JSON.stringify({day: dayKey(now), n})); } catch {}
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

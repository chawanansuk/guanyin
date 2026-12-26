import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawLot, dayKey, loadToday, saveToday, ShakeMeter} from '../src/lib/siamsi.mjs';

const all = Array.from({length: 100}, (_, i) => i + 1);
function seeded(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function memory() { const m = new Map(); return {getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, m}; }
const broken = {getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }};

test('drawLot picks the ends and the middle', () => {
  assert.equal(drawLot(all, () => 0), 1);
  assert.equal(drawLot(all, () => 0.999999), 100);
  assert.equal(drawLot([3, 7, 9], () => 0.5), 7);
});
test('drawLot is uniform over 1–100', () => {
  const rnd = seeded(20261226), count = new Map();
  for (let i = 0; i < 100000; i++) { const n = drawLot(all, rnd); count.set(n, (count.get(n) || 0) + 1); }
  assert.equal(count.size, 100);
  for (const n of all) assert.ok(count.get(n) >= 800 && count.get(n) <= 1200, `lot ${n}: ${count.get(n)}`);
});
test('drawLot with the default random source returns a member', () => {
  for (let i = 0; i < 200; i++) assert.ok([3, 7, 9].includes(drawLot([3, 7, 9])));
});
test('dayKey follows Bangkok time', () => {
  assert.equal(dayKey(new Date('2026-12-26T16:59:00Z')), '2026-12-26');
  assert.equal(dayKey(new Date('2026-12-26T17:00:00Z')), '2026-12-27');
});
test('today’s lot is remembered for the day only', () => {
  const s = memory(), now = new Date('2026-12-26T03:00:00Z');
  saveToday(s, 27, now);
  assert.equal(s.m.get('siamsi:today'), '{"day":"2026-12-26","n":27}');
  assert.equal(loadToday(s, new Date('2026-12-26T15:00:00Z'), all), 27);
  assert.equal(loadToday(s, new Date('2026-12-26T17:00:00Z'), all), null);
  assert.equal(loadToday(s, now, [1, 2, 3]), null);
});
test('garbage or missing storage gives no lot and no error', () => {
  const s = memory(), now = new Date('2026-12-26T03:00:00Z');
  assert.equal(loadToday(s, now, all), null);
  for (const junk of ['x', '{"day":"2026-12-26"}', '{"day":"2026-12-26","n":"27"}', 'null', '[]']) {
    s.setItem('siamsi:today', junk);
    assert.equal(loadToday(s, now, all), null, junk);
  }
  assert.equal(loadToday(broken, now, all), null);
  assert.doesNotThrow(() => saveToday(broken, 5, now));
  assert.equal(loadToday(undefined, now, all), null);
  assert.doesNotThrow(() => saveToday(undefined, 5, now));
});
test('ShakeMeter completes after 2200 ms of strong shaking', () => {
  const m = new ShakeMeter(); let p = 0;
  for (let t = 0; t <= 2100; t += 100) { p = m.push(20, t); }
  assert.ok(p < 1 && !m.done);
  p = m.push(20, 2300);
  assert.equal(p, 1); assert.ok(m.done);
  assert.equal(m.push(0, 9000), 1);
});
test('ShakeMeter ignores weak movement and decays when idle', () => {
  const weak = new ShakeMeter();
  for (let t = 0; t <= 5000; t += 100) weak.push(5, t);
  assert.equal(weak.push(5, 5100), 0);
  const m = new ShakeMeter(); let p = 0;
  for (let t = 0; t <= 1000; t += 100) p = m.push(20, t);
  const before = p;
  assert.ok(before > 0.3);
  const after = m.push(0, 3000);
  assert.ok(after < before, `${after} < ${before}`);
});
test('ShakeMeter completes after holding the button for 2200 ms', () => {
  const m = new ShakeMeter(); let p = 0;
  for (let t = 0; t <= 2100; t += 50) p = m.hold(t);
  assert.ok(!m.done);
  p = m.hold(2250);
  assert.equal(p, 1); assert.ok(m.done);
});
test('releasing the button stops progress', () => {
  const m = new ShakeMeter();
  for (let t = 0; t <= 1000; t += 50) m.hold(t);
  m.release(1000);
  const p = m.hold(5000); // กดใหม่หลังปล่อยนาน: ไม่นับช่วงที่ปล่อย
  assert.ok(p < 1 && !m.done);
});

// เซนเซอร์ของมือถือส่งค่าราว 60 ครั้ง/วินาที แม้ถือนิ่ง ค่าอ่อน ๆ เหล่านี้ต้องไม่กินเวลาของการกดค้างหรือการเขย่า
test('weak sensor samples between holds do not slow the hold', () => {
  const m = new ShakeMeter();
  for (let t = 0; t <= 2300 && !m.done; t += 16) { m.hold(t); m.push(9.8, t + 8); }
  assert.ok(m.done, `progress ${m.progress}`);
});
test('weak samples and idle ticks between shakes do not slow the shake', () => {
  const m = new ShakeMeter();
  for (let t = 0; t <= 2500 && !m.done; t += 16) {
    m.push(t % 192 === 0 ? 22 : 9.8, t);   // แรงกระชากทุก ~190 ms ที่เหลือเป็นค่าตอนมือเปลี่ยนทิศ
    m.push(0, t + 8);                       // จังหวะวาดภาพของหน้า
  }
  assert.ok(m.done, `progress ${m.progress}`);
});

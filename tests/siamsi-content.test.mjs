import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import yaml from 'js-yaml';

const lots = yaml.load(readFileSync('src/content/siamsi/lots.yaml', 'utf8'));
const source = new Map(JSON.parse(readFileSync('content-src/siamsi-zh.json', 'utf8')).map(x => [x.n, x]));
// ข้อห้ามของส่วนที่เว็บเขียนเอง (คำทำนายโดยรวมและข้อแนะนำ) — spec ข้อ 2 และข้อ 7
const BANNED = ['ป่วย', 'โรค', 'หายจาก', 'ครรภ์', 'บุตร', 'คดี', 'ฟ้อง', 'ศาล', 'ตาย', 'เลขเด็ด', 'หวย', 'แน่นอน', 'รับรอง', 'จะได้', 'จะมี', 'จะสำเร็จ', 'จะสมหวัง', 'ชัดว่า', 'คืนดี', 'บริจาค', 'ทำบุญแก้'];

test('รอบนำร่องมี 10 ใบ เลขไม่ซ้ำ และ id ตรงกับเลขใบ', () => {
  assert.equal(lots.length, 10);
  assert.equal(new Set(lots.map(l => l.n)).size, 10);
  for (const l of lots) assert.equal(l.id, String(l.n));
});
test('ข้อความจีนตรงกับไฟล์นำเข้าทุกตัวอักษร', () => {
  for (const l of lots) {
    const s = source.get(l.n);
    assert.ok(s, `ไม่มีใบ ${l.n} ในไฟล์นำเข้า`);
    assert.equal(l.grade, s.grade, `ระดับใบ ${l.n}`);
    assert.equal(l.title_zh, s.title_zh, `ชื่อเรื่องใบ ${l.n}`);
    assert.deepEqual(l.poem_zh, s.poem_zh, `กลอนใบ ${l.n}`);
  }
});
test('ช่องภาษาไทยครบและอยู่ในขนาดที่กำหนด', () => {
  for (const l of lots) {
    assert.equal(l.poem_th.length, 4, `คำแปลใบ ${l.n}`);
    for (const line of l.poem_th) assert.ok(line.length >= 12 && line.length <= 90, `บรรทัดคำแปลใบ ${l.n}: ${line.length}`);
    assert.ok(l.title_th.length >= 4 && l.title_note_th.length >= 12, `ชื่อเรื่องไทยใบ ${l.n}`);
    assert.ok(l.reading_th.startsWith('เซียมซีใบนี้ว่า'), `คำทำนายใบ ${l.n} ต้องขึ้นต้นด้วย "เซียมซีใบนี้ว่า"`);
    assert.ok(l.reading_th.length >= 60 && l.reading_th.length <= 320, `คำทำนายใบ ${l.n}: ${l.reading_th.length}`);
    assert.ok(l.advice_th.length >= 20 && l.advice_th.length <= 140, `ข้อแนะนำใบ ${l.n}: ${l.advice_th.length}`);
    assert.equal(l.reviewed, false, `ใบ ${l.n} ยังไม่มีผู้ตรวจ`);
  }
});
test('คำทำนายและข้อแนะนำไม่มีคำต้องห้าม', () => {
  for (const l of lots) for (const word of BANNED)
    assert.ok(!(l.reading_th + ' ' + l.advice_th).includes(word), `ใบ ${l.n} มีคำว่า "${word}"`);
});
test('ไม่มีเลขไทยในทุกช่อง', () => {
  for (const l of lots) assert.ok(!/[๐-๙]/.test(JSON.stringify(l)), `ใบ ${l.n}`);
});

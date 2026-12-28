import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hanNumber, siamsiArt, siamsiArtSmall, siamsiCard} from '../src/lib/siamsi-text.ts';

test('hanNumber writes 1–100 the way lot slips do', () => {
  const want = {1: '一', 9: '九', 10: '十', 11: '十一', 19: '十九', 20: '二十', 27: '二十七', 50: '五十', 99: '九十九', 100: '一百'};
  for (const [n, han] of Object.entries(want)) assert.equal(hanNumber(Number(n)), han);
  assert.equal(new Set(Array.from({length: 100}, (_, i) => hanNumber(i + 1))).size, 100);
});

test('every lot has its art and its save and share pictures in both languages', () => {
  const read = path => readFileSync(new URL(`../public${path}`, import.meta.url));
  for (let n = 1; n <= 100; n++) {
    for (const path of [siamsiArt(n), siamsiArtSmall(n)]) {
      const art = read(path);
      assert.equal(art.subarray(0, 4).toString() + art.subarray(8, 12).toString(), 'RIFFWEBP');
    }
    assert.ok(read(siamsiArtSmall(n)).length < 260_000, `sm-${n}.webp ใหญ่เกินไปสำหรับเน็ตมือถือ`);
    assert.deepEqual(siamsiCard(n, 'th'), {href: `/siamsi-card/${n}.jpg`, filename: `siamsi-${n}.jpg`});
    assert.deepEqual(siamsiCard(n, 'zh'), {href: `/siamsi-card/zh-${n}.jpg`, filename: `siamsi-${n}.jpg`});
    for (const pre of ['', 'og-', 'zh-', 'zh-og-']) assert.equal(read(`/siamsi-card/${pre}${n}.jpg`).readUInt16BE(0), 0xffd8);
  }
});

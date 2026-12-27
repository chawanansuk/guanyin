import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hanNumber, siamsiCard} from '../src/lib/siamsi-text.ts';

test('hanNumber writes 1–100 the way lot slips do', () => {
  const want = {1: '一', 9: '九', 10: '十', 11: '十一', 19: '十九', 20: '二十', 27: '二十七', 50: '五十', 99: '九十九', 100: '一百'};
  for (const [n, han] of Object.entries(want)) assert.equal(hanNumber(Number(n)), han);
  assert.equal(new Set(Array.from({length: 100}, (_, i) => hanNumber(i + 1))).size, 100);
});

test('ancient Thai card paths map to the correct 100 WebP assets; Chinese cards stay unchanged', () => {
  for (let n = 1; n <= 100; n++) {
    const th = siamsiCard(n, 'th');
    assert.deepEqual(th, {href: `/siamsi-ancient/${n}.webp`, filename: `siamsi-${n}.webp`});
    const file = readFileSync(new URL(`../public${th.href}`, import.meta.url));
    assert.equal(file.subarray(0, 4).toString(), 'RIFF');
    assert.equal(file.subarray(8, 12).toString(), 'WEBP');
    assert.deepEqual(siamsiCard(n, 'zh'), {href: `/siamsi-card/zh-${n}.jpg`, filename: `siamsi-${n}.jpg`});
  }
});

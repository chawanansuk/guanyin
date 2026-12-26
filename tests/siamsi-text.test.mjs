import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hanNumber} from '../src/lib/siamsi-text.ts';

test('hanNumber writes 1–100 the way lot slips do', () => {
  const want = {1: '一', 9: '九', 10: '十', 11: '十一', 19: '十九', 20: '二十', 27: '二十七', 50: '五十', 99: '九十九', 100: '一百'};
  for (const [n, han] of Object.entries(want)) assert.equal(hanNumber(Number(n)), han);
  assert.equal(new Set(Array.from({length: 100}, (_, i) => hanNumber(i + 1))).size, 100);
});

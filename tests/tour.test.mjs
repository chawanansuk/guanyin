import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { album, chapters, film } from '../src/data/tour.ts';
const root = new URL('../', import.meta.url);
const meta = JSON.parse(readFileSync(new URL('src/data/tour-photos.json', root)));
const all = album.flatMap((g) => g.photos);

test('ภาพในหน้าเดินชมมีไฟล์ครบทุกขนาด และทุกภาพที่แต่งไว้ถูกใช้', () => {
  for (const p of all) for (const w of meta[p.name].widths) assert.ok(existsSync(new URL(`public/images/tour/${p.name}-${w}.webp`, root)), `${p.name}-${w}`);
  assert.deepEqual(all.map((p) => p.name).sort(), Object.keys(meta).sort());
});
test('ลิงก์ภาพเดิม #photo-6517 ถึง #photo-6540 ยังเปิดได้ทุกเลข', () => {
  const ids = all.flatMap((p) => p.old).sort((a, b) => a - b);
  assert.deepEqual(ids, [6517, 6518, 6519, 6520, 6521, 6522, 6523, 6524, 6525, 6530, 6531, 6533, 6534, 6535, 6536, 6537, 6538, 6539, 6540]);
});
test('ช่วงของคลิปเรียงตามเวลาและอยู่ในความยาวคลิป', () => {
  chapters.forEach((c, i) => { assert.ok(meta[c.photo]); if (i) assert.ok(c.at > chapters[i - 1].at); });
  assert.ok(chapters.at(-1).at < film.seconds);
  for (const f of [film.src, film.poster]) assert.ok(existsSync(new URL('public' + f, root)), f);
});

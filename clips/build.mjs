#!/usr/bin/env node
/**
 * สร้างคลิปซีรีส์ ๓๓ ปาง จากหน้า HTML ที่วาดทุกเฟรมด้วยเวลา t
 *
 *   node clips/build.mjs pang-06-bai-yi                 สร้างคลิปเต็ม → public/video/pang/
 *   node clips/build.mjs pang-06-bai-yi --stills 0,8,15 ภาพนิ่งตรวจลุค → clips/<ตอน>/.out/stills.jpg
 *
 * ต้องมี: ffmpeg, Chromium ของ Playwright, ฟอนต์ใน .fonts-src/ (รัน npm run fonts หนึ่งครั้งจะโหลดมาให้)
 * หน้าในแต่ละตอนต้องประกาศ window.DUR, window.FPS, window.READY และ window.render(t)
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [ep, flag, arg] = process.argv.slice(2);
if (!ep) { console.error('ใช้: node clips/build.mjs <โฟลเดอร์ตอน> [--stills 0,8,15]'); process.exit(1); }
const dir = join(root, 'clips', ep);
const cfg = JSON.parse(readFileSync(join(dir, 'clip.json'), 'utf8'));
const tmp = join(dir, '.out'); mkdirSync(tmp, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });

const { chromium } = require('playwright');
const sharp = require('sharp');
const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const open = async () => {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.error('pageerror:', e.message));
  await p.goto('file://' + join(dir, 'index.html')); await p.evaluate(() => window.READY); return p;
};
const shot = (p, t) => p.evaluate(async (t) => { await render(t); return document.querySelector('canvas').toDataURL('image/jpeg', .93); }, t)
  .then((d) => Buffer.from(d.split(',')[1], 'base64'));

if (flag === '--stills') {
  const p = await open(); const times = (arg || '0').split(',').map(Number); const w = 360, h = 640;
  const tiles = []; for (const t of times) tiles.push(await sharp(await shot(p, t)).resize(w, h).toBuffer());
  const cols = Math.min(6, times.length), rows = Math.ceil(times.length / cols);
  await sharp({ create: { width: cols * (w + 6), height: rows * (h + 6), channels: 3, background: '#fff' } })
    .composite(tiles.map((b, i) => ({ input: b, left: (i % cols) * (w + 6), top: Math.floor(i / cols) * (h + 6) })))
    .jpeg({ quality: 88 }).toFile(join(tmp, 'stills.jpg'));
  console.log('ภาพนิ่ง:', join(tmp, 'stills.jpg')); await browser.close(); process.exit(0);
}

// ๑ เฟรม (4 หน้าเว็บขนานกัน)
const frames = join(tmp, 'frames'); rmSync(frames, { recursive: true, force: true }); mkdirSync(frames);
const pages = await Promise.all([0, 1, 2, 3].map(open));
const { DUR, FPS } = await pages[0].evaluate(() => ({ DUR: window.DUR, FPS: window.FPS }));
const total = Math.round(DUR * FPS);
await Promise.all(pages.map(async (p, w) => {
  for (let f = w; f < total; f += pages.length) writeFileSync(join(frames, String(f).padStart(5, '0') + '.jpg'), await shot(p, f / FPS));
}));
await browser.close();
console.log(`เฟรม ${total} (${DUR} วิ ${FPS} fps)`);

// ๒ เสียง: ตัดเพลงประจำปาง เฟดท้าย ปรับความดัง −14 LUFS แล้วจำกัดยอด
const music = join(dir, cfg.music), cut = join(tmp, 'music-cut.wav'), mix = join(tmp, 'music.wav');
const [fs, fd] = cfg.fade_out;
ff('-ss', String(cfg.music_start || 0), '-i', music, '-t', String(DUR), '-af', `afade=t=out:st=${fs}:d=${fd}`, '-ar', '48000', cut);
// ffmpeg พิมพ์ผลวัดลง stderr
const meas = spawnSync('ffmpeg', ['-hide_banner', '-i', cut, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const m = JSON.parse(meas.slice(meas.lastIndexOf('{'), meas.lastIndexOf('}') + 1));
ff('-i', cut, '-af', `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000,alimiter=limit=0.63:level=false:attack=1:release=80`, '-c:a', 'pcm_s16le', mix);

// ๓ ไฟล์ต้นฉบับ 1080×1920 (ไว้ลงโซเชียล) และไฟล์เว็บ 720×1280
const master = join(tmp, `${cfg.out}-1080x1920.mp4`);
ff('-framerate', String(FPS), '-i', join(frames, '%05d.jpg'), '-i', mix, '-vf', 'format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '18', '-r', String(FPS), '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', master);
// CLIP_WEB=<โฟลเดอร์> = พักไฟล์เว็บไว้ตรวจก่อน  clip.json มี "draft": true = ตัวอย่างให้ตรวจ ไฟล์เว็บอยู่ใน .out ไม่ขึ้นเว็บ
const outDir = process.env.CLIP_WEB ? process.env.CLIP_WEB : cfg.draft ? join(tmp, 'web') : join(root, 'public', 'video', 'pang'); mkdirSync(outDir, { recursive: true });
const web = join(outDir, `${cfg.out}.mp4`);
ff('-i', master, '-vf', 'scale=720:1280:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '26', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', web);
ff('-ss', String(cfg.poster_at ?? 8), '-i', master, '-frames:v', '1', '-vf', 'scale=720:1280:flags=lanczos', '-q:v', '4', join(outDir, `${cfg.out}.jpg`));

const loud = spawnSync('ffmpeg', ['-hide_banner', '-i', web, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const I = loud.match(/I:\s+(-?[\d.]+) LUFS/g)?.pop(), P = loud.match(/Peak:\s+(-?[\d.]+) dBFS/g)?.pop();
console.log(`เว็บ: ${web} (${(statSync(web).size / 1048576).toFixed(1)} MB) · ${I} · ${P}`);
console.log(`ต้นฉบับลงโซเชียล: ${master}`);

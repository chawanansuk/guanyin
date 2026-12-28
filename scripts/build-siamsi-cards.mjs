#!/usr/bin/env node
// รูปใบเซียมซีสำหรับบันทึกและแชร์: ภาพไพ่จาก public/siamsi-ancient คู่กับเลขใบ ชื่อเรื่อง และข้อแนะนำ
// ได้ public/siamsi-card/{n}.jpg (900×1600) และ og-{n}.jpg (1200×630) ฉบับจีนขึ้นต้นด้วย zh-
// รันเองเมื่อข้อความของใบเปลี่ยน: node scripts/build-siamsi-cards.mjs [เลขใบ ...]   (ไม่อยู่ในขั้น build ของ Vercel)
// ใช้ Chromium ของ Playwright เพื่อให้ตัดคำไทยและเรียงกลอนจีนแนวตั้งได้ถูก ฟอนต์อ่านจาก .fonts-src/
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {join} from 'node:path';
import yaml from 'js-yaml';
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import sharp from 'sharp';

// Playwright ไม่ได้อยู่ใน dependencies ของโปรเจกต์ ใช้ตัวที่ติดตั้งในเครื่อง (npm i -g playwright)
const require = createRequire(import.meta.url);
const {chromium} = require(require.resolve('playwright', {paths: [process.cwd(), execSync('npm root -g').toString().trim()]}));
const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'public', 'siamsi-card');
mkdirSync(out, {recursive: true});
const font = f => pathToFileURL(join(root, '.fonts-src', f)).href;
const lots = yaml.load(readFileSync(join(root, 'src/content/siamsi/lots.yaml'), 'utf8'));
const only = process.argv.slice(2).map(Number).filter(Boolean);
const langs = process.argv.includes('--zh') ? ['zh'] : process.argv.includes('--th') ? ['th'] : ['th', 'zh'];
const GRADE = {th: {'上': 'ใบดี', '中': 'ใบกลาง', '下': 'ใบให้เพิ่มความรอบคอบ'}, zh: {'上': '上籤', '中': '中籤', '下': '宜多謹慎'}};
const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const han = n => n === 100 ? '一百' : (n >= 20 ? DIGITS[Math.floor(n / 10)] : '') + (n >= 10 ? '十' : '') + DIGITS[n % 10];
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;');

const css = `
@font-face{font-family:TC;src:url("${font('NotoSerifTC[wght].ttf')}");font-weight:200 900}
@font-face{font-family:TH;src:url("${font('NotoSerifThai[wdth,wght].ttf')}");font-weight:100 900}
@font-face{font-family:SANS;src:url("${font('IBMPlexSansThai-Regular.ttf')}");font-weight:400}
@font-face{font-family:SANS;src:url("${font('IBMPlexSansThai-SemiBold.ttf')}");font-weight:600}
*{box-sizing:border-box;margin:0}
body{color:#3a1a17;font-family:SANS}
.card{position:absolute;inset:0;display:flex;background:radial-gradient(circle at 50% 30%,#8a2533,#5c1420 60%,#430d17);color:#f8ecd0}
.art{flex:none;display:block;border-radius:14px;box-shadow:0 0 0 2px #d9b670,0 18px 50px #1c040a99}
.no{font:600 62px/1.25 TH;color:#fbe7b4}
.no small{font:500 .56em TC;letter-spacing:.12em;color:#d9b670;margin-left:.5em}
.zh .no{font-family:TC;letter-spacing:.1em}
.grade{display:inline-block;font:600 25px/1.5 SANS;padding:5px 22px;border-radius:40px;border:1.5px solid #d9b670;color:#fbe7b4}
.zh .grade{font-family:TC}
.story{font:500 34px/1.5 TH;color:#f0d9a4}
.advice{font:500 37px/1.6 TH;color:#fff8e6;text-wrap:balance}
.advice b{display:block;font:600 23px/1.6 SANS;color:#d9b670}
.zh .story,.zh .advice,.zh .advice b{font-family:TC}
.foot{font:400 23px/1.5 SANS;color:#e3c98f}.foot b{font-weight:600;color:#fbe7b4}
.zh .foot,.zh .foot b{font-family:TC}
.text{display:flex;flex-direction:column;min-width:0;min-height:0}
/* แนวตั้ง 900×1600 */
.tall .card{flex-direction:column;align-items:center;padding:44px 60px 38px;gap:28px}
.tall .art{width:700px;height:1050px}
.tall .text{flex:1;width:100%;align-items:center;text-align:center;justify-content:space-between}
.tall .head{display:flex;align-items:center;justify-content:center;gap:22px;flex-wrap:wrap}
/* แนวนอน 1200×630 */
.wide .card{padding:34px 54px 34px 44px;gap:50px;align-items:stretch}
.wide .art{width:374px;height:561px}
.wide .text{flex:1;justify-content:space-between}
.wide .head{display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.wide .no{font-size:70px}.wide .story{font-size:40px}.wide .advice{font-size:42px}.wide .advice b{font-size:26px}
`;
const art = n => pathToFileURL(join(root, 'public', 'siamsi-ancient', `${n}.webp`)).href;
const html = (l, zh, shape) => `<body class="${shape}${zh ? ' zh' : ''}"><div class="card"><img class="art" src="${art(l.n)}"><div class="text">
<div class="head"><p class="no">${zh ? `第${han(l.n)}籤` : `ใบที่ ${l.n}<small>第${han(l.n)}籤</small>`}</p><p class="grade">${GRADE[zh ? 'zh' : 'th'][l.grade]}</p></div>
<p class="story">${esc(zh ? l.title_zh : l.title_th)}</p>
<p class="advice"><b>${zh ? '建議' : 'ข้อแนะนำ'}</b>${esc(zh ? l.advice_zh : l.advice_th)}</p>
<p class="foot">${zh ? '<b>曼谷普陀觀音堂</b> · putuoguanyin.com/zh/siamsi' : '<b>ตำหนักผู่โถวเจ้าแม่กวนอิม</b> · putuoguanyin.com/siamsi'}</p>
</div></div></body>`;

// หน้าต้องเปิดจากไฟล์จริง ไม่ใช่ about:blank ไม่งั้น Chromium ไม่ยอมโหลดภาพและฟอนต์จากเครื่อง
const work = join(mkdtempSync(join(tmpdir(), 'siamsi-')), 'card.html');
const browser = await chromium.launch();
const pages = await Promise.all([0, 1, 2].map(() => browser.newPage({deviceScaleFactor: 1})));
const overflow = [], jobs = [];
for (const l of lots) {
  if (only.length && !only.includes(l.n)) continue;
  for (const lang of langs) {
    const pre = lang === 'zh' ? 'zh-' : '';
    jobs.push([l, lang === 'zh', 'tall', 900, 1600, `${pre}${l.n}.jpg`], [l, lang === 'zh', 'wide', 1200, 630, `${pre}og-${l.n}.jpg`]);
  }
}
const made = jobs.length;
await Promise.all(pages.map(async (page, i) => {
  const file = work.replace('card.html', `card${i}.html`);
  for (let job; (job = jobs.shift());) {
    const [l, zh, shape, w, h, name] = job;
    await page.setViewportSize({width: w, height: h});
    writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${css}</style>${html(l, zh, shape)}`);
    await page.goto(pathToFileURL(file).href);
    // ภาพไม่ขึ้นหรือข้อความล้นกรอบ = รูปเสีย ต้องรู้ทันที
    const ok = await page.evaluate(async () => {
      await document.fonts.ready;
      const img = document.querySelector('.art'); await img.decode();
      const t = document.querySelector('.text'), kids = [...t.children].map(k => k.getBoundingClientRect());
      return img.naturalWidth > 0 && kids.at(-1).bottom <= t.getBoundingClientRect().bottom + 1 && kids.every(k => k.right <= innerWidth - 30) && kids.every((k, i) => !i || k.top >= kids[i - 1].bottom + 4);
    });
    if (!ok) overflow.push(name);
    await sharp(await page.screenshot({type: 'png'})).jpeg({quality: 74, mozjpeg: true}).toFile(join(out, name));
  }
}));
await browser.close();
console.log(`รูปใบเซียมซี: สร้าง ${made} ไฟล์ที่ public/siamsi-card/`);
if (overflow.length) { console.error('ภาพหรือข้อความไม่ลงกรอบ: ' + overflow.join(' ')); process.exit(1); }

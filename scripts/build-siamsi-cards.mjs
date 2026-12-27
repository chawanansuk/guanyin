#!/usr/bin/env node
// รูปใบเซียมซีสำหรับบันทึกและแชร์: public/siamsi-card/{n}.jpg (1080×1350) และ og-{n}.jpg (1200×630)
// รันเองเมื่อข้อความของใบเปลี่ยน: node scripts/build-siamsi-cards.mjs [เลขใบ ...]   (ไม่อยู่ในขั้น build ของ Vercel)
// ใช้ Chromium ของ Playwright เพื่อให้ตัดคำไทยและเรียงกลอนจีนแนวตั้งได้ถูก ฟอนต์อ่านจาก .fonts-src/
import {readFileSync, mkdirSync} from 'node:fs';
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
.card{position:absolute;inset:0;padding:44px;background:linear-gradient(150deg,#49101a,#7d1f2c 55%,#4f1119)}
.paper{height:100%;background:#fbf5e6;border:3px solid #b58a45;outline:1.5px solid #d9b670;outline-offset:-14px;border-radius:10px;display:flex;flex-direction:column;align-items:center;text-align:center}
.crown{font:500 30px TC;letter-spacing:.5em;margin-right:-.5em;color:#966c32}
.no{font:600 62px TC;color:#691c25;letter-spacing:.12em;margin-right:-.12em}
.th{font:600 40px TH;color:#691c25}
.grade{display:inline-flex;gap:12px;align-items:center;font:600 28px SANS;padding:8px 26px;border-radius:40px;background:#efe3c6;color:#5a3a14}
.grade b{font:600 28px TC}
.g上{background:#f6e2b5}.g下{background:#e3ece0;color:#2f4a35}
.story{font:500 40px TC;letter-spacing:.14em;color:#3a1a17}
.poem{flex:none;display:flex;flex-direction:row-reverse;justify-content:center;gap:34px;border-inline:1.5px solid #d9b670;padding-inline:44px}
.poem p{flex:none;display:flex;flex-direction:column;gap:.14em;font:500 58px/1 TC;color:#271c19}
.poem p span{display:block;width:1em;height:1em;text-align:center}
.advice{background:#f4e6c3;border-left:6px solid #b58a45;text-align:left;border-radius:4px}
.advice h3{font:600 24px SANS;color:#966c32;letter-spacing:.06em}
.advice p{font:500 38px/1.55 TH;color:#3a1a17}
.zh,.zh b,.zh h3,.advice.zh p{font-family:TC}
.foot{font:500 26px SANS;color:#694e37}.foot b{font-weight:600;color:#691c25}
/* แนวตั้ง 1080×1350 */
.tall .paper{padding:58px 70px 46px;justify-content:space-between}
.tall .advice{width:100%;padding:26px 34px}
/* แนวนอน 1200×630 */
.wide .card{padding:30px}
.wide .paper{flex-direction:row;align-items:stretch;text-align:left;padding:40px 54px;gap:46px}
.wide .left{flex:1;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;min-width:0}
.wide .poem{gap:22px;padding-inline:30px;align-self:center}
.wide .poem p{font-size:50px}
.wide .no{font-size:50px}.wide .th{font-size:34px}.wide .crown{font-size:24px}
.wide .advice{padding:18px 24px;width:100%}.wide .advice p{font-size:29px}.wide .advice h3{font-size:20px}
.wide .foot{font-size:21px}.wide .grade{font-size:23px;padding:6px 20px}
`;
const parts = (l, zh) => ({
  crown: `<p class="crown">觀音靈籤</p>`,
  no: `<p class="no">第${han(l.n)}籤</p>`,
  th: zh ? '' : `<p class="th">ใบที่ ${l.n}</p>`,
  grade: zh ? `<p class="grade zh g${l.grade}">${GRADE.zh[l.grade]}</p>` : `<p class="grade g${l.grade}"><b>${l.grade}</b>${GRADE.th[l.grade]}</p>`,
  story: `<p class="story">${esc(l.title_zh)}</p>`,
  poem: `<div class="poem">${l.poem_zh.map(x => `<p>${[...x].map(c => `<span>${esc(c)}</span>`).join('')}</p>`).join('')}</div>`,
  advice: zh ? `<div class="advice zh"><h3>建議</h3><p>${esc(l.advice_zh)}</p></div>` : `<div class="advice"><h3>ข้อแนะนำ</h3><p>${esc(l.advice_th)}</p></div>`,
  foot: zh ? `<p class="foot zh"><b>曼谷普陀觀音堂</b> · putuoguanyin.com/zh/siamsi</p>` : `<p class="foot"><b>ตำหนักผู่โถวเจ้าแม่กวนอิม</b> · putuoguanyin.com/siamsi</p>`,
});
const tall = (l, zh) => { const p = parts(l, zh); return `<body class="tall"><div class="card"><div class="paper"><div>${p.crown}${p.no}</div><div>${p.th}<div style="height:14px"></div>${p.grade}</div>${p.story}${p.poem}${p.advice}${p.foot}</div></div></body>`; };
const wide = (l, zh) => { const p = parts(l, zh); return `<body class="wide"><div class="card"><div class="paper"><div class="left"><div>${p.crown}${p.no}</div><div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">${p.th}${p.grade}</div>${p.advice}${p.foot}</div>${p.poem}</div></div></body>`; };

const browser = await chromium.launch();
const page = await browser.newPage({deviceScaleFactor: 1});
let made = 0, overflow = [];
for (const l of lots) {
  if (only.length && !only.includes(l.n)) continue;
  for (const lang of langs) for (const [make, w, h, name] of [[tall, 1080, 1350, `${lang === 'zh' ? 'zh-' : ''}${l.n}.jpg`], [wide, 1200, 630, `${lang === 'zh' ? 'zh-' : ''}og-${l.n}.jpg`]]) {
    await page.setViewportSize({width: w, height: h});
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>${make(l, lang === 'zh')}`);
    await page.evaluate(() => document.fonts.ready);
    // ข้อความยาวเกินกรอบ = รูปเสีย ต้องรู้ทันที
    const fits = await page.evaluate(() => { const p = document.querySelector('.paper'); return p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1 && [...document.querySelectorAll('.advice,.poem')].every(e => { const r = e.getBoundingClientRect(), b = p.getBoundingClientRect(); return r.bottom <= b.bottom - 20 && r.top >= b.top + 20; }); });
    if (!fits) overflow.push(name);
    const png = await page.screenshot({type: 'png'});
    await sharp(png).jpeg({quality: 78, mozjpeg: true}).toFile(join(out, name));
    made++;
  }
}
await browser.close();
console.log(`รูปใบเซียมซี: สร้าง ${made} ไฟล์ที่ public/siamsi-card/`);
if (overflow.length) { console.error('ข้อความล้นกรอบ: ' + overflow.join(' ')); process.exit(1); }

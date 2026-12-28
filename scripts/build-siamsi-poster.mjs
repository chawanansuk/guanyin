#!/usr/bin/env node
// ป้าย QR เซียมซีสำหรับพิมพ์ติดในตำหนัก: dist-qr/siamsi-poster-a4.pdf และ -a5.pdf
//   node scripts/build-siamsi-poster.mjs
// ใช้ Chromium ของ Playwright ที่ติดตั้งในเครื่อง ฟอนต์จาก .fonts-src และภาพไพ่จาก public/siamsi-ancient
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import QRCode from 'qrcode';

const require = createRequire(import.meta.url);
const {chromium} = require(require.resolve('playwright', {paths: [process.cwd(), execSync('npm root -g').toString().trim()]}));
const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'dist-qr');
mkdirSync(out, {recursive: true});
const site = JSON.parse(readFileSync(join(root, 'src/data/site.json'), 'utf8'));
const file = (...p) => pathToFileURL(join(root, ...p)).href;
const card = n => file('public', 'siamsi-ancient', `${n}.webp`);
// ?src=qr แบบเดียวกับป้ายอื่นในตำหนัก · ดำบนขาวเสมอ มีขอบขาวรอบ QR
const qr = await QRCode.toString(`${site.url}/siamsi?src=qr`, {type: 'svg', margin: 0, errorCorrectionLevel: 'Q'});

const html = `<!doctype html><html lang="th"><meta charset="utf-8"><title>ป้ายเซียมซี ${site.name_th}</title><style>
@font-face{font-family:TC;src:url("${file('.fonts-src', 'NotoSerifTC[wght].ttf')}");font-weight:200 900}
@font-face{font-family:TH;src:url("${file('.fonts-src', 'NotoSerifThai[wdth,wght].ttf')}");font-weight:100 900}
@font-face{font-family:SANS;src:url("${file('.fonts-src', 'IBMPlexSansThai-Medium.ttf')}");font-weight:500}
@font-face{font-family:SANS;src:url("${file('.fonts-src', 'IBMPlexSansThai-SemiBold.ttf')}");font-weight:600}
@page{margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{width:210mm;height:297mm;position:relative;overflow:hidden;background:#5c1420;color:#fbe7b4;text-align:center;font-family:SANS;-webkit-print-color-adjust:exact;print-color-adjust:exact}
/* กรอบอยู่ห่างขอบ 9 มม. เผื่อเครื่องพิมพ์ที่พิมพ์ไม่ถึงขอบกระดาษ */
.frame{position:absolute;inset:9mm;border:.7mm solid #d9b670;border-radius:4mm}
.frame::after{content:"";position:absolute;inset:1.6mm;border:.25mm solid #d9b67099;border-radius:3mm}
.zh{position:absolute;top:19mm;left:0;right:0;font:500 15mm/1 TC;letter-spacing:.2em;text-indent:.2em}
h1{position:absolute;top:38mm;left:0;right:0;font:600 13mm/1.35 TH}
.sub{position:absolute;top:57mm;left:0;right:0;font:500 5.6mm/1.4 SANS;color:#f0d9a4}
.cards{position:absolute;top:72mm;left:0;right:0;height:96mm}
.cards img{position:absolute;left:50%;top:0;width:60mm;height:90mm;margin-left:-30mm;border-radius:1.4mm;outline:.4mm solid #d9b670}
.cards img:nth-child(1){transform:translate(-47mm,5mm) rotate(-9deg)}
.cards img:nth-child(2){transform:translate(47mm,5mm) rotate(9deg)}
.panel{position:absolute;left:19mm;right:19mm;bottom:33mm;height:86mm;background:#fff;color:#3a1a17;border-radius:3mm;outline:.6mm solid #d9b670;display:flex;align-items:center;gap:9mm;padding:8mm 9mm;text-align:left}
.qr{flex:none;width:70mm}.qr svg{display:block;width:70mm;height:70mm}
.how{flex:1;display:flex;flex-direction:column;gap:3.4mm}
.how h2{font:600 8.4mm/1.35 TH;color:#691c25}
.how li{list-style:none;display:grid;grid-template-columns:8.5mm 1fr;align-items:baseline;font:500 5.3mm/1.45 SANS}
.how li b{font:600 6.4mm/1 TH;color:#966c32}
.how li span{display:block;font:500 4.1mm/1.4 TC;color:#694e37}
.foot{position:absolute;left:0;right:0;bottom:15.5mm;font:600 5.4mm/1.5 SANS}
.foot span{display:block;font:500 4.5mm/1.4 SANS;color:#f0d9a4}.foot i{font:500 1em TC}
</style><body><div class="frame"></div>
<p class="zh" lang="zh-Hant">觀音靈籤</p><h1>เซียมซีเจ้าแม่กวนอิม</h1>
<p class="sub">เสี่ยงเซียมซีออนไลน์บนมือถือของคุณ</p>
<div class="cards"><img src="${card(1)}"><img src="${card(100)}"><img src="${card(90)}"></div>
<div class="panel"><div class="qr">${qr}</div><div class="how"><h2>สแกนเพื่อเริ่ม</h2><ol style="display:grid;gap:3.4mm">
<li><b>1</b><p>เปิดกล้องมือถือ ส่องที่ QR<span lang="zh-Hant">用手機掃描 QR 碼</span></p></li>
<li><b>2</b><p>ตั้งจิต ถามเพียงเรื่องเดียว<span lang="zh-Hant">靜心，一次只問一件事</span></p></li>
<li><b>3</b><p>เขย่ามือถือ แล้วเปิดใบ<span lang="zh-Hant">搖動手機，開啟籤詩</span></p></li></ol></div></div>
<p class="foot">${site.name_th} · <i lang="zh-Hant">${site.name_zh}</i><span>${site.url.replace('https://', '')}/siamsi</span></p>
</body></html>`;
const page$ = join(out, 'siamsi-poster.html');
writeFileSync(page$, html);
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto(pathToFileURL(page$).href);
await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); });
await page.pdf({path: join(out, 'siamsi-poster-a4.pdf'), width: '210mm', height: '297mm', printBackground: true, pageRanges: '1'});
await page.pdf({path: join(out, 'siamsi-poster-a5.pdf'), width: '148mm', height: '210mm', scale: 148 / 210, printBackground: true, pageRanges: '1'});
await browser.close();
console.log('ป้ายเซียมซี: dist-qr/siamsi-poster-a4.pdf และ siamsi-poster-a5.pdf');

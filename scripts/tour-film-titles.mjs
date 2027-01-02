// ป้ายข้อความและฉากปิดของคลิปเดินชมตำหนัก → PNG โปร่งใส 1080×1920
//   node scripts/tour-film-titles.mjs <โฟลเดอร์ออก>
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const font = (f) => `url(data:font/ttf;base64,${readFileSync(new URL('../.fonts-src/' + f, import.meta.url)).toString('base64')})`;
const css = `@font-face{font-family:T;src:${font('_inst-Noto-Serif-Thai-600.ttf')};font-weight:600}@font-face{font-family:B;src:${font('IBMPlexSansThai-Medium.ttf')}}@font-face{font-family:H;src:${font('NotoSerifTC[wght].ttf')};font-weight:200 900}
*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;color:#fff5e2;font-family:B}
.low{position:absolute;inset:auto 0 0;padding:420px 84px 300px;background:linear-gradient(#24080a00,#24080a8c 46%,#24080ad9)}
.low h1{font:600 76px/1.36 T}.low p{font-size:38px;line-height:1.55;color:#f2dca6;margin-top:10px}.low i{display:block;width:92px;height:3px;background:#d8a93f;margin-bottom:26px}
.open{padding-bottom:250px;text-align:center}.open i{margin:0 auto 30px}.open h1{font-size:88px;line-height:1.32}.open .h{font:500 46px/1.4 H;letter-spacing:.34em;margin:0 -.34em 20px 0;color:#f2dca6}
.art{position:absolute;left:0;right:0;top:1664px;text-align:center}.art h1{font:600 62px/1.4 T}
.end{position:absolute;left:0;right:0;top:1010px;text-align:center}.end .h{font:500 50px/1.4 H;letter-spacing:.34em;margin-right:-.34em;color:#f2dca6}.end h1{font:600 84px/1.34 T;margin:18px 0 30px}.end i{display:block;width:92px;height:3px;background:#d8a93f;margin:0 auto 34px}.end p{font-size:40px;line-height:1.7;color:#f2dca6}`;
const low = (h, p) => `<div class="low"><i></i><h1>${h}</h1><p>${p}</p></div>`;
const T = {
  open: `<div class="low open"><p class="h">普陀觀音堂</p><h1>ตำหนักผู่โถว<br>เจ้าแม่กวนอิม</h1></div>`,
  walk: low('ลานบัวหน้าแท่น', 'ปลา นกกระเรียน และเป็ดคู่บนพื้นหิน'),
  main: low('องค์ประธาน', 'เจ้าแม่กวนอิมพันมือ'),
  left: low('องค์พระฝั่งซ้าย', 'ประทับนั่งแถวหน้า ประทับยืนแถวหลัง'),
  mid: low('กลางแท่น', 'กราบองค์ประธานก่อนเดินไหว้'),
  right: low('องค์พระฝั่งขวา', 'ดูชื่อปางได้ที่ป้ายบนฐาน'),
  art: `<div class="art"><h1>บัว นกคู่ และบัวทอง</h1></div>`,
  end: `<div class="end"><p class="h">慈航普照</p><h1>ตำหนักผู่โถว<br>เจ้าแม่กวนอิม</h1><i></i><p>ถนนพุทธมณฑลสาย 2 กรุงเทพฯ<br>putuoguanyin.com</p></div>`,
};
const b = await pw.chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [k, v] of Object.entries(T)) { await p.setContent(`<style>${css}</style>${v}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${out}/${k}.png`, omitBackground: true }); }
await b.close();

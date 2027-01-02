// ป้ายข้อความและฉากปิดของคลิปเดินชมตำหนัก → PNG โปร่งใส 1080×1920
//   node scripts/tour-film-titles.mjs <โฟลเดอร์ออก>
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const font = (f) => `url(data:font/ttf;base64,${readFileSync(new URL('../.fonts-src/' + f, import.meta.url)).toString('base64')})`;
const css = `@font-face{font-family:T;src:${font('_inst-Noto-Serif-Thai-600.ttf')};font-weight:600}@font-face{font-family:B;src:${font('IBMPlexSansThai-Medium.ttf')}}@font-face{font-family:H;src:${font('NotoSerifTC[wght].ttf')};font-weight:200 900}
*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;color:#fff6e6;font-family:B}
i{display:block;width:96px;height:3px;background:#dcb04a}
.low{position:absolute;inset:auto 0 0;padding:460px 84px 330px;background:linear-gradient(#1f070900,#1f070999 44%,#1f0709e0)}
.low h1{font:600 84px/1.34 T}.low p{font-size:48px;line-height:1.5;color:#f4e0ae;margin-top:8px}.low i{margin-bottom:28px}
.open{padding:520px 60px 330px;text-align:center;background:linear-gradient(#1f070900,#1f0709b3 38%,#1f0709f2)}.open i{margin:0 auto 32px}.open h1{font-size:104px;line-height:1.3}.open .h{font:500 54px/1.4 H;letter-spacing:.34em;margin:0 -.34em 20px 0;color:#f4e0ae}
.name{position:absolute;left:84px;right:84px;top:1404px}.name b{display:block;font:400 44px/1.4 B;color:#f0cf8a}.name h1{font:600 84px/1.34 T;margin:2px 0 4px}.name p{font:500 52px/1.4 H;letter-spacing:.12em;color:#f4e0ae}
.pin{position:absolute;left:500px;top:900px;width:80px;height:80px;border:3px solid #dcb04a;border-radius:50%;background:#3a0c12e6;color:#ffe9b8;font:400 42px/74px B;text-align:center}.pin:before{content:'';position:absolute;left:25px;top:-24px;border:12px solid transparent;border-top-width:0;border-bottom:17px solid #dcb04a}
.art{position:absolute;left:0;right:0;top:1700px;text-align:center}.art h1{font:600 62px/1.4 T}
.end{position:absolute;inset:0;background:linear-gradient(#1f070900 30%,#1f0709cc 58%,#1f0709f5);padding-top:1120px;text-align:center}.end .h{font:500 54px/1.4 H;letter-spacing:.34em;margin-right:-.34em;color:#f4e0ae}.end h1{font:600 96px/1.32 T;margin:16px 0 28px}.end i{margin:0 auto 30px}.end p{font-size:48px;line-height:1.6;color:#f4e0ae}`;
const low = (h, p) => `<div class="low"><i></i><h1>${h}</h1><p>${p}</p></div>`;
const T = {
  open: `<div class="low open"><p class="h">普陀觀音堂</p><h1>ตำหนักผู่โถว<br>เจ้าแม่กวนอิม</h1></div>`,
  door: low('ผ่านประตูตำหนัก', 'ถอดรองเท้าก่อนก้าวเข้าด้านใน'),
  walk: low('ลานบัวหน้าแท่น', 'ปลา นกกระเรียน และเป็ดคู่บนพื้นหิน'),
  main: low('องค์ประธาน', 'เจ้าแม่กวนอิมพันมือ'),
  mid: low('กลางแท่น', 'กราบองค์ประธานก่อนเดินไหว้'),
  canopy: low('ซุ้มทองเหนือแท่น', 'แหงนดูลายทอง แล้วก้มดูสระบัว'),
  dragon: low('เสามังกร', 'ขนาบแท่นทั้งสองข้าง'),
  art: `<div class="art"><h1>นกคู่ บัวทอง และสระบัว</h1></div>`,
  end: `<div class="end"><p class="h">慈航普照</p><h1>ตำหนักผู่โถว<br>เจ้าแม่กวนอิม</h1><i></i><p>ถนนพุทธมณฑลสาย 2 กรุงเทพฯ<br>putuoguanyin.com</p></div>`,
};
// ชื่อปางใต้องค์ที่กล้องผ่าน ใช้ชื่อเดียวกับหน้าปางบนเว็บ
for (const f of readdirSync(new URL('../src/content/pang/', import.meta.url))) {
  const t = readFileSync(new URL('../src/content/pang/' + f, import.meta.url), 'utf8'), g = (k) => t.match(new RegExp(`^${k}:\\s*"?([^"\\n]+)"?`, 'm'))[1];
  T['p' + parseInt(f)] = `<div class="name"><b>ปางที่ ${parseInt(f)}</b><h1>${g('name_th')}</h1><p>${g('name_zh')}</p></div>`;
  T['n' + parseInt(f)] = `<div class="pin">${parseInt(f)}</div>`;      // หมุดเลขปางใต้องค์ ชี้ว่าชื่อบนจอเป็นขององค์ไหน
}
const b = await pw.chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [k, v] of Object.entries(T)) { await p.setContent(`<style>${css}</style>${v}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${out}/${k}.png`, omitBackground: true }); }
await b.close();

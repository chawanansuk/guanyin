// คลิปแบบภาพยนตร์: ภาพสามมิติจาก scene/cine.py (เฟรมใน .out/cg/) + แสงฟุ้ง ฝุ่นในลำแสง เกรนฟิล์ม และตัวหนังสือ
// ช็อตและเวลาอ่านจาก shots.json ไฟล์เดียวกับที่ Blender ใช้ · ทุกเฟรมวาดจากเวลา t เท่านั้น
const E = window.EP, F24 = 24, DK = '10,2,1';
let SH, DUR = 40, GRAIN, EXT, HOLD, SHAFT;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const sm = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const cache = new Map();
async function frame(f) {
  if (!cache.has(f)) { cache.set(f, await img(`.out/cg/${String(f).padStart(5, '0')}.jpg`)); if (cache.size > 6) cache.delete(cache.keys().next().value); }
  return cache.get(f);
}
const shotAt = (t) => SH.shots.find((s) => t >= s.t0 && t < s.t1) || SH.shots[SH.shots.length - 1];
const T = (id) => SH.shots.find((s) => s.id === id);

function scrim(y0, y1, a) { // แถบมืดไล่เฉดใต้ข้อความ (y0 = ด้านจาง, y1 = ด้านเข้ม)
  if (a <= 0) return; const s = cx.createLinearGradient(0, y0, 0, y1);
  s.addColorStop(0, `rgba(${DK},0)`); s.addColorStop(.5, `rgba(${DK},${a * .78})`); s.addColorStop(1, `rgba(${DK},${a})`);
  cx.fillStyle = s; cx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
}
function cg(im) { // ภาพสามมิติ + แสงฟุ้งรอบส่วนสว่าง (halation)
  cx.imageSmoothingQuality = 'high'; cx.filter = 'contrast(1.06) saturate(1.04)'; cx.drawImage(im, 0, 0, W, H); cx.filter = 'none';
  cx.save(); cx.globalCompositeOperation = 'screen'; cx.globalAlpha = .26; cx.filter = 'blur(30px) brightness(.82) contrast(1.9)'; cx.drawImage(im, 0, 0, W, H); cx.restore();
}
function shaft(t, a) { // ลำแสงอุ่นจากซ้ายบน และฝุ่นที่ลอยผ่านลำแสง
  if (a <= 0) return;
  cx.save(); cx.globalCompositeOperation = 'screen'; cx.globalAlpha = a * (.80 + .08 * Math.sin(t * .9) + .05 * Math.sin(t * 2.3 + 1)); cx.drawImage(SHAFT, 0, 0, W, H); cx.globalAlpha = 1;
  for (let i = 0; i < 90; i++) {
    const r1 = Math.sin(i * 127.1) * 43758.5453, r2 = Math.sin(i * 311.7) * 24634.6345, r3 = Math.sin(i * 74.7) * 19642.349, u = r1 - Math.floor(r1), v = r2 - Math.floor(r2), q = r3 - Math.floor(r3);
    const x = (u + t * (.003 + .005 * q) + .010 * Math.sin(t * .6 + i)) % 1, y = (v + 1 - t * .004 * (q + .2) + .008 * Math.sin(t * .45 + i * 2)) % 1;
    const beam = clamp(1 - Math.abs((y - (.02 + .62 * x)) / .24)) * clamp(1.15 - x); if (beam <= 0) continue;
    const r = 2 + q * q * q * 16, al = beam * a * 11 * (.5 - q * .36) * (.6 + .4 * Math.sin(t * 1.1 + i * 3));
    const d = cx.createRadialGradient(x * W, y * H, 0, x * W, y * H, r); d.addColorStop(0, `rgba(255,220,170,${clamp(al)})`); d.addColorStop(r > 8 ? .7 : .3, `rgba(255,205,150,${clamp(al * (r > 8 ? .8 : .3))})`); d.addColorStop(1, 'rgba(255,190,120,0)');
    cx.fillStyle = d; cx.fillRect(x * W - r, y * H - r, r * 2, r * 2);
  }
  cx.restore();
}
function finish(t) { // ขอบมืดแบบเลนส์ เงาเย็นจาง ๆ และเกรนฟิล์ม
  const g = cx.createRadialGradient(540, 900, 520, 540, 960, 1240); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,1,2,.60)');
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  cx.save(); cx.globalCompositeOperation = 'soft-light'; cx.fillStyle = 'rgba(30,60,110,.10)'; cx.fillRect(0, 0, W, H); cx.restore();
  const f = Math.round(t * F24); cx.save(); cx.globalCompositeOperation = 'overlay'; cx.globalAlpha = .085;
  cx.drawImage(GRAIN, -((f * 97) % 256), -((f * 61) % 256)); cx.restore();
}
function exterior(t, s) { // ภาพหน้าตำหนักจริง บนฉากห้องที่หลุดโฟกัส
  const k = seg(t, s.t0, s.t1), iw = EXT.width, ih = EXT.height, y0 = 500, h0 = 720, z = lerp(1.0, 1.08, k), sh = Math.min(ih, iw * h0 / W) / z, sw = sh * W / h0, sx = (iw - sw) / 2, sy = (ih - sh) * .10;
  cx.save(); cx.filter = 'blur(26px) brightness(.5)'; cx.drawImage(HOLD, -60, -100, W + 120, H + 200); cx.filter = 'none';
  cx.shadowColor = 'rgba(0,0,0,.75)'; cx.shadowBlur = 70; cx.shadowOffsetY = 20; cx.fillStyle = '#0c0302'; cx.fillRect(0, y0, W, h0); cx.shadowColor = 'transparent';
  cx.drawImage(EXT, sx, sy, sw, sh, 0, y0, W, h0);
  cx.globalCompositeOperation = 'multiply'; cx.fillStyle = 'rgb(244,220,190)'; cx.fillRect(0, y0, W, h0); cx.globalCompositeOperation = 'saturation'; cx.fillStyle = 'rgba(128,120,112,.24)'; cx.fillRect(0, y0, W, h0); cx.globalCompositeOperation = 'source-over';
  cx.fillStyle = '#b98a3c'; cx.fillRect(0, y0 - 6, W, 4); cx.fillRect(0, y0 + h0 + 2, W, 4); cx.restore();
}
function rule(t, y, t0, t1, w = 300) { // เส้นทองบาง ลากออกจากกลาง
  const k = outQ(seg(t, t0, t0 + .8)) * clamp(1 - (t - t1) / .35); if (k <= 0) return;
  cx.save(); cx.globalAlpha = k * .8; cx.strokeStyle = bright; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(540 - w * k, y); cx.lineTo(540 + w * k, y); cx.stroke(); cx.restore();
}
let PS = 68;
async function render(t) {
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.filter = 'none';
  const s = shotAt(t), f = Math.min(Math.round(t * F24), Math.round(DUR * F24) - 1);
  if (!s.cam) HOLD = HOLD || await img(`.out/cg/${String(Math.round(T('final').t0 * F24)).padStart(5, '0')}.jpg`);
  if (s.cam) { cg(await frame(f)); shaft(t, s.id === 'plate' || s.id === 'face' ? .035 : .055); } else exterior(t, s);
  // ตัดต่อ: ช็อตสามมิติตัดตรง · ภาพหน้าตำหนักจางเข้าออกผ่านความมืด
  const x = T('exterior'), d = Math.max(1 - seg(t, x.t0, x.t0 + .3), 0) * (t >= x.t0 && t < x.t1) + seg(t, x.t0 - .3, x.t0) * (t < x.t0) + seg(t, x.t1 - .3, x.t1) * (t < x.t1 && t >= x.t0) + (1 - seg(t, x.t1, x.t1 + .3)) * (t >= x.t1);
  if (d > 0) { cx.fillStyle = `rgba(${DK},${sm(d)})`; cx.fillRect(0, 0, W, H); }
  finish(t);

  const A = (id) => T(id).t0, B = (id) => T(id).t1, on = (id, a = .25, b = .25) => sm(seg(t, A(id), A(id) + a)) * (1 - sm(seg(t, B(id) - b, B(id))));
  // 1 เปิด: คำถาม
  scrim(1000, 0, .9 * (t < B('rise') ? 1 : 0));
  block(t, E.hook.map((q, i) => ({ text: q, fam: 'tri', w: 600, size: i ? 86 : 104, color: i ? gold : cream })), 540, 150, 0, B('rise') - .35, { instant: true, plate: true });
  // 2 เผยองค์: ชื่อปาง
  scrim(760, 0, .9 * on('reveal'));
  seriesTag(on('reveal', .6, .3) * sm(seg(t, A('reveal') + .5, A('reveal') + 1.1)), 150, `ปางที่ ${6} ใน 33 ปาง`, 56);
  block(t, [
    { text: E.name, fam: 'tri', w: 600, size: 108, color: cream },
    { text: E.zh, fam: 'tc', w: 700, size: 104, color: bright, gapBefore: 2, lh: 126 },
    { text: E.reading, fam: 'plex', w: 500, size: 60, color: gold },
  ], 540, 205, A('reveal') + .9, B('reveal') - .35);
  // 3 กล้องโค้งรอบองค์: แก่นของปาง
  scrim(1040, 1640, .74 * on('arc')); if (t >= A('arc') && t < B('arc')) { cx.fillStyle = `rgba(${DK},${.74 * on('arc')})`; cx.fillRect(0, 1640, W, 280); }
  block(t, [
    { text: E.meaning.label, fam: 'plex', w: 500, size: 60, color: gold, track: 2 },
    ...E.meaning.lines.map((q, i) => ({ text: q, fam: 'tri', w: 600, size: 78, color: cream, gapBefore: i ? 0 : 10 })),
  ], 540, 1150, A('arc') + .5, B('arc') - .35);
  rule(t, 1136, A('arc') + .4, B('arc') - .35, 190);
  // 4 ป้ายที่ฐาน: รู้ไหม
  scrim(860, 0, .9 * on('plate'));
  block(t, [
    { text: 'รู้ไหม', fam: 'plex', w: 500, size: 60, color: gold, track: 2 },
    ...E.know.map((q, i) => ({ text: q, fam: 'tri', w: 600, size: 76, color: cream, gapBefore: i ? 0 : 8 })),
  ], 540, 140, A('plate') + .4, B('plate') - .35, { plate: true });
  // 5 หมวดขอพร
  scrim(700, 0, .7 * on('hero'));
  block(t, [
    { text: 'ตามธรรมเนียมของตำหนัก', fam: 'tri', w: 600, size: 68, color: cream },
    { text: 'ปางนี้อยู่ในหมวด', fam: 'tri', w: 600, size: 68, color: cream },
  ], 540, 130, A('hero') + .25, B('hero') - .3);
  const n = E.wishes.length; E.wishes.forEach((w, i) => chip(t, w, 540 + (i - (n - 1) / 2) * 330, 420, A('hero') + .6 + i * .15, B('hero') - .3));
  // 6 พระพักตร์: คำอธิษฐาน
  scrim(600, 0, .7 * on('face'));
  block(t, [
    { text: 'คำอธิษฐานตามธรรมเนียมตำหนัก', fam: 'plex', w: 500, size: 54, color: gold },
    ...E.prayer.map((q, i, arr) => ({ text: (i ? '' : '“') + q + (i === arr.length - 1 ? '”' : ''), fam: 'tri', w: 600, size: PS, color: cream, gapBefore: i ? 0 : 10 })),
  ], 540, 120, A('face') + .3, B('face') - .3, { maxW: 880 });
  // 7 ตำหนักจริง
  block(t, [
    { text: 'ตำหนักผู่โถวเจ้าแม่กวนอิม', fam: 'tri', w: 600, size: 76, color: cream },
    { text: '普陀觀音堂', fam: 'tc', w: 700, size: 100, color: bright, gapBefore: 8, lh: 132 },
  ], 540, 196, A('exterior') + .3, B('exterior') - .3);
  block(t, [
    { text: 'ถนนพุทธมณฑลสาย 2', fam: 'plex', w: 500, size: 62, color: gold },
    { text: 'ไม่จุดธูปเทียน', fam: 'tri', w: 600, size: 66, color: cream, gapBefore: 10 },
    { text: 'กราบด้วยการพนมมือ', fam: 'tri', w: 600, size: 66, color: cream },
  ], 540, 1262, A('exterior') + .6, B('exterior') - .3);
  // 8 ปิด
  scrim(720, 0, .66 * sm(seg(t, A('final'), A('final') + .4)) * (t >= A('final')));
  seriesTag(outQ(seg(t, A('final') + .4, A('final') + .9)) * (t >= A('final')), 160, '33 ปางเจ้าแม่กวนอิม', 58);
  block(t, [
    { text: 'อ่านเรื่องเต็มของปางนี้', fam: 'plex', w: 500, size: 62, color: gold },
    { text: 'putuoguanyin.com', fam: 'tri', w: 600, size: 94, color: cream, gapBefore: 6 },
  ], 540, 226, A('final') + .6, 99);
  const fo = seg(t, DUR - .7, DUR); if (fo > 0) { cx.fillStyle = `rgba(8,2,1,${inOut(fo) * .5})`; cx.fillRect(0, 0, W, H); }
}

window.FPS = F24; window.render = render;
window.READY = (async () => {
  SH = await new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', 'shots.json'); x.onload = () => ok(JSON.parse(x.responseText)); x.onerror = no; x.send(); }); DUR = SH.dur; window.DUR = DUR;
  EXT = await img('../../photos-src/shrine-exterior.jpg');
  const gc = mk(W + 256, H + 256), gg = gc.getContext('2d'), id = gg.createImageData(gc.width, gc.height); let s = 1234567;
  for (let i = 0; i < id.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const v = (s >> 16) & 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  gg.putImageData(id, 0, 0); GRAIN = gc;
  // ลำแสง: แถบไล่เฉดเอียงจากซ้ายบน วาดครั้งเดียวที่ขนาดเล็ก
  SHAFT = mk(270, 480); const q = SHAFT.getContext('2d'); q.filter = 'blur(14px)'; q.translate(-30, -40); q.rotate(Math.atan2(.62 * 480, 270));
  for (const [y, h, a] of [[-10, 120, .9], [60, 46, .7], [-70, 60, .5]]) { const g = q.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, 'rgba(255,196,128,0)'); g.addColorStop(.5, `rgba(255,196,128,${a})`); g.addColorStop(1, 'rgba(255,196,128,0)'); q.fillStyle = g; q.fillRect(0, y - h / 2, 700, h); }
  await loadFonts();
  cx.font = font({ fam: 'tri', w: 600, size: 100 }); const m = Math.max(...E.prayer.map((p, i, a) => cx.measureText((i ? '' : '“') + p + (i === a.length - 1 ? '”' : '')).width)); PS = Math.max(60, Math.min(72, Math.floor(880 / m * 100)));
  await render(0); return true;
})();

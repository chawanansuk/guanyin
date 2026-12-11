// ตัวช่วยกลางของคลิปซีรีส์ ๓๓ ปาง — ทุกฟังก์ชันวาดจากเวลา t เท่านั้น (ห้าม Date.now / random ไม่มี seed)
// หน้าของแต่ละตอนโหลดไฟล์นี้ก่อน แล้วประกาศ DUR, render(t) และ READY ของตัวเอง
const W = 1080, H = 1920, FPS = 30;
const C = {
  red: '#A0201C', redDeep: '#5E0E0C', ink: '#1E0706',
  goldBright: '#D8A93F', goldPale: '#F2DCA6', cream: '#FFF5E2',
};
const gold = C.goldPale, bright = C.goldBright, cream = C.cream;
const cv = document.getElementById('c'), cx = cv.getContext('2d');
const off = document.createElement('canvas'); off.width = W; off.height = H; const ox = off.getContext('2d');
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('โหลดภาพไม่ได้: ' + src)); i.src = src; });

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const outQ = (k) => 1 - Math.pow(1 - clamp(k), 4);
const inOut = (k) => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const seg = (t, a, b) => clamp((t - a) / (b - a));

/** กล้องบนภาพองค์ คีย์: [เวลา, u, v, sx, sy, scale] — จุด (u,v) บนภาพ วางที่ (sx,sy) บนจอ
 *  ช่วงที่ยาวกว่า 3 วิ เลื่อนแบบ linear (ดันช้า) ช่วงสั้นเป็นการย้ายกล้อง ใช้ ease-in-out
 *  คีย์แรกที่เวลา 0 ใช้ ease-out ให้ภาพขยับทันทีในวินาทีแรก */
function cam(keys, t) {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t <= b[0]) {
      const r = (t - a[0]) / (b[0] - a[0]);
      const k = a[0] === 0 ? 1 - Math.pow(1 - r, 2) : (b[0] - a[0]) > 3 ? r : inOut(r);
      return a.slice(1).map((v, j) => lerp(v, b[j + 1], k));
    }
  }
  return keys[keys.length - 1].slice(1);
}

function background() {
  const g = cx.createRadialGradient(540, 900, 80, 540, 960, 1250);
  g.addColorStop(0, '#A8231E'); g.addColorStop(.55, '#86170F'); g.addColorStop(1, C.redDeep);
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
}

/** วาดภาพองค์ (โปร่งพื้นหลัง) ตามกล้อง c  sweep 0..1 = แสงทองกวาดผ่านเนื้อองค์ */
function drawStatue(im, c, sweep = -1, alpha = 1, fade = null) {
  const [u, v, sx, sy, s] = c;
  const w = im.width * s, h = im.height * s;
  ox.clearRect(0, 0, W, H); ox.globalCompositeOperation = 'source-over';
  ox.drawImage(im, sx - u * w, sy - v * h, w, h);
  if (fade) { // fade = [y0, y1]: ส่วนล่างขององค์จางเข้าพื้นหลัง ให้ตัวหนังสือวางบนพื้นแดงได้โดยไม่ทับเนื้อองค์
    ox.globalCompositeOperation = 'destination-in';
    const g = ox.createLinearGradient(0, fade[0], 0, fade[1]);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ox.fillStyle = g; ox.fillRect(0, 0, W, H); ox.globalCompositeOperation = 'source-over';
  }
  if (sweep > 0 && sweep < 1) {
    ox.globalCompositeOperation = 'source-atop';
    const bx = lerp(-500, W + 500, sweep);
    const g = ox.createLinearGradient(bx - 260, 0, bx + 260, 0);
    g.addColorStop(0, 'rgba(255,226,150,0)'); g.addColorStop(.5, `rgba(255,226,150,${window.SWEEP_ALPHA ?? .28})`); g.addColorStop(1, 'rgba(255,226,150,0)');
    ox.fillStyle = g; ox.fillRect(0, 0, W, H); ox.globalCompositeOperation = 'source-over';
  }
  cx.save(); cx.globalAlpha = alpha; cx.filter = window.STATUE_FILTER ?? 'contrast(1.1) brightness(.95)';
  cx.shadowColor = 'rgba(30,4,3,.55)'; cx.shadowBlur = 60; cx.shadowOffsetY = 24;
  cx.drawImage(off, 0, 0); cx.restore();
}

// ตัวจีนที่แทรกในบรรทัดไทยใช้ Noto Serif TC เป็นฟอนต์สำรอง
function font(f) { return `${f.w || 500} ${f.size}px ${{ tri: 'Tri', plex: 'Plex', tc: 'TC' }[f.fam]}, TC`; }

/** บล็อกตัวหนังสือ y = ขอบบน  แต่ละบรรทัดลอยขึ้นทีละบรรทัด  opt.plate = แผ่นเข้มขอบฟุ้งหลังข้อความ */
/** ตัดบรรทัดภาษาไทยที่ยาวเกินจอ ตามขอบคำ (Intl.Segmenter) — บรรทัดที่สั้นพออยู่แล้วไม่แตะ */
const _seg = new Intl.Segmenter('th', { granularity: 'word' });
function wrapLines(lines, maxW = 960) {
  const out = [];
  for (const L of lines) {
    cx.font = font(L);
    if (cx.measureText(L.text).width <= maxW) { out.push(L); continue; }
    const words = [..._seg.segment(L.text)].map((s) => s.segment);
    // แบ่งให้แต่ละบรรทัดยาวใกล้เคียงกัน: หาจำนวนบรรทัดน้อยที่สุดที่พอ แล้วตัดที่ความยาวเฉลี่ย
    const total = cx.measureText(L.text).width, n = Math.ceil(total / maxW), target = total / n;
    let cur = '', first = true;
    for (const w of words) {
      const next = cur + w;
      if (cur && (cx.measureText(next).width > maxW || (cx.measureText(cur).width >= target && out.length + 1 < 99 && /\s$/.test(cur) === false && cx.measureText(next).width > target * 1.08))) {
        out.push({ ...L, text: cur.trim(), gapBefore: first ? L.gapBefore : 0 }); first = false; cur = w.trimStart();
      } else cur = next;
    }
    if (cur.trim()) out.push({ ...L, text: cur.trim(), gapBefore: first ? L.gapBefore : 0 });
  }
  return out;
}

function block(t, lines, x, y, t0, t1, opt = {}) {
  if (t < t0 || t > t1 + .4) return 0;
  lines = wrapLines(lines, opt.maxW);
  const stag = opt.stagger ?? .14, dur = .6;
  let yy = y, vis = 0;
  const out = t1 < DUR ? clamp(1 - (t - t1) / .35) : 1;
  if (opt.plate) {
    let hgt = 0, wid = 0;
    for (const L of lines) { cx.font = font(L); wid = Math.max(wid, cx.measureText(L.text).width); hgt += (L.gapBefore || 0) + (L.lh || L.size * 1.42); }
    const pa = outQ((t - t0) / .5) * out;
    cx.save(); cx.filter = 'blur(34px)'; cx.fillStyle = `rgba(34,4,3,${.68 * pa})`;
    cx.beginPath(); cx.roundRect(x - wid / 2 - 70, y - 30, wid + 140, hgt + 50, 60); cx.fill(); cx.restore();
  }
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    const k = outQ((t - t0 - (opt.instant ? 0 : i * stag)) / dur);
    const a = (opt.instant ? 1 : k) * out;
    yy += (L.gapBefore || 0);
    if (a > 0) {
      cx.save();
      cx.globalAlpha = a; cx.font = font(L); cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      cx.shadowColor = 'rgba(25,3,2,.75)'; cx.shadowBlur = 22; cx.shadowOffsetY = 3;
      if (L.track) cx.letterSpacing = L.track + 'px';
      cx.fillStyle = L.color || C.goldPale;
      cx.fillText(L.text, x, yy + L.size * 1.02 + (opt.instant ? 0 : (1 - k) * 30) - (1 - out) * 10);
      cx.restore();
    }
    yy += L.lh || L.size * 1.42;
    vis = Math.max(vis, a);
  }
  return vis;
}

function shade(where, h, a) {
  if (a <= 0) return;
  const g = where === 'top' ? cx.createLinearGradient(0, 0, 0, h) : cx.createLinearGradient(0, H, 0, H - h);
  g.addColorStop(0, `rgba(36,4,3,${.92 * a})`); g.addColorStop(.55, `rgba(36,4,3,${.66 * a})`); g.addColorStop(1, 'rgba(40,5,4,0)');
  cx.fillStyle = g;
  if (where === 'top') cx.fillRect(0, 0, W, h); else cx.fillRect(0, H - h, W, h);
}

function chip(t, text, x, y, t0, t1) {
  const k = outQ((t - t0) / .6) * clamp(1 - (t - t1) / .35);
  if (k <= 0) return;
  cx.save(); cx.globalAlpha = k;
  cx.font = '500 50px Plex'; const w = cx.measureText(text).width + 72, h = 86, yy = y + (1 - k) * 24;
  cx.beginPath(); cx.roundRect(x - w / 2, yy - h / 2, w, h, h / 2);
  cx.fillStyle = 'rgba(40,5,4,.62)'; cx.fill();
  cx.lineWidth = 2.5; cx.strokeStyle = C.goldBright; cx.stroke();
  cx.fillStyle = C.goldPale; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText(text, x, yy + 3);
  cx.restore();
}

function seriesTag(a, y = 100, text = '๓๓ ปางเจ้าแม่กวนอิม', size = window.TAG_SIZE ?? 52) {
  if (a <= 0) return;
  cx.save(); cx.globalAlpha = a;
  cx.font = `500 ${size}px Plex`; cx.letterSpacing = '4px'; cx.fillStyle = C.goldPale; cx.textAlign = 'center';
  cx.fillText(text, 540, y);
  cx.strokeStyle = 'rgba(216,169,63,.55)'; cx.lineWidth = 2;
  cx.beginPath(); cx.moveTo(300, y + 28); cx.lineTo(780, y + 28); cx.stroke();
  cx.restore();
}

/** ภาพหน้าอาคารตำหนัก ช็อตปิดท้ายที่ทุกตอนใช้ร่วมกัน (t ในช่วง t0..t1) */
function shrineShot(t, EXT, t0, t1, path = 0) {
  // path 0: ซูมเข้า เลื่อนซ้าย · 1: ซูมออก เลื่อนขวา · 2: ซูมเข้า ไล่ขึ้น
  const k = seg(t, t0, t1), P = [[1.2, 1.3, 30, -30, 0, 0], [1.34, 1.22, -40, 40, 0, 0], [1.22, 1.36, 0, 0, 40, -40]][path];
  const z = lerp(P[0], P[1], k), w = 1080 * z, h = EXT.height * (w / EXT.width);
  cx.save(); cx.globalAlpha = outQ(seg(t, t0, t0 + .4)); cx.shadowColor = 'rgba(30,4,3,.6)'; cx.shadowBlur = 50;
  cx.drawImage(EXT, 540 - w / 2 + lerp(P[2], P[3], k), 845 - h / 2 + lerp(P[4], P[5], k), w, h); cx.restore();
  block(t, [
    { text: 'ตำหนักผู่โถวเจ้าแม่กวนอิม', fam: 'tri', w: 600, size: 72, color: cream },
    { text: '普陀觀音堂', fam: 'tc', w: 700, size: 92, color: bright, gapBefore: 8, lh: 124 },
  ], 540, 96, t0 + .3, t1 - .3);
  block(t, [
    { text: 'ถนนพุทธมณฑลสาย ๒', fam: 'plex', w: 500, size: 58, color: gold },
    { text: 'ไม่จุดธูปเทียน กราบด้วยการพนมมือ', fam: 'tri', w: 600, size: 58, color: cream, gapBefore: 14 },
  ], 540, 1368, t0 + 1, t1 - .3);
}

/** เงาองค์สีทองเรือง ใช้เป็นฉากหลังจาง ๆ (แทนการวาดภาพองค์โปร่ง ที่ดูเป็นรอยเปื้อนบนพื้นมืด) */
function goldGhost(im, c, a) {
  if (a <= 0) return;
  const [u, v, sx, sy, s] = c, w = im.width * s, h = im.height * s;
  ox.clearRect(0, 0, W, H); ox.globalCompositeOperation = 'source-over';
  ox.drawImage(im, sx - u * w, sy - v * h, w, h);
  ox.globalCompositeOperation = 'source-in';
  const g = ox.createLinearGradient(0, sy - v * h, 0, sy + (1 - v) * h);
  g.addColorStop(0, 'rgba(240,200,120,1)'); g.addColorStop(1, 'rgba(240,200,120,0)');
  ox.fillStyle = g; ox.fillRect(0, 0, W, H); ox.globalCompositeOperation = 'source-over';
  cx.save(); cx.globalAlpha = a * .22; cx.shadowColor = 'rgba(240,200,120,.9)'; cx.shadowBlur = 50;
  cx.drawImage(off, 0, 0); cx.restore();
}

async function loadFonts() {
  await Promise.all(['600 80px Tri', '500 80px Tri', '400 40px Plex', '500 40px Plex', '700 80px TC']
    .map((f) => document.fonts.load(f, 'กวน水月觀音普陀堂')));
}

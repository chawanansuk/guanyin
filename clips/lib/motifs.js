// ลายเส้นทองประกอบความหมายของปาง วาดด้วยโค้ดจากเวลา t (ภาพประกอบ ไม่ใช่ภาพถ่าย)
// motif(name, t, k, o): k = ความคืบหน้าในการลากเส้น 0..1  o.a = ความทึบ  o.y0/o.y1 = แถบที่วาด
const MOTIF = {};

function _ink(a, w = 3) {
  cx.strokeStyle = `rgba(242,220,166,${a})`; cx.lineWidth = w; cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.shadowColor = `rgba(242,220,166,${a * .45})`; cx.shadowBlur = 12;
}
// ค่าสุ่มแบบมี seed (เฟรมเดิมได้ค่าเดิมเสมอ)
const _r = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// กิ่งหลิวห้อยจากมุมบน ใบไหว หยดน้ำตกลงเป็นระลอก
MOTIF.willow = (t, k, o) => {
  const { a = 1, y0 = 760, y1 = 1580 } = o;
  cx.save(); _ink(a * .9, 3);
  const branches = 7;
  for (let b = 0; b < branches; b++) {
    const bx = 160 + b * 120 + _r(b) * 40, len = (y1 - y0) * (.55 + .35 * _r(b + 9)) * clamp(k * 1.4 - b * .06);
    if (len <= 0) continue;
    const sway = Math.sin(t * 1.1 + b) * 22;
    cx.beginPath(); cx.moveTo(bx, y0 - 80);
    cx.bezierCurveTo(bx + 10, y0 + len * .3, bx + sway, y0 + len * .7, bx + sway * 1.4, y0 + len); cx.stroke();
    for (let l = 0; l < len / 46; l++) { // ใบ
      const p = (l * 46) / len, lx = bx + sway * 1.4 * p * p + 4, ly = y0 - 80 + len * p + 30;
      const side = l % 2 ? 1 : -1;
      cx.beginPath(); cx.ellipse(lx + side * 13, ly, 16, 5, side * .7 + Math.sin(t * 2 + l) * .15, 0, Math.PI * 2); cx.stroke();
    }
  }
  // หยดน้ำ (รอบละ 2.4 วิ ตำแหน่งตายตัว)
  for (let i = 0; i < 4; i++) {
    const ph = ((t + i * .6) % 2.4) / 2.4, x = 300 + i * 160, yy = lerp(y0 + 300, y1 - 60, ph);
    if (ph < .85) { cx.beginPath(); cx.ellipse(x, yy, 5, 9, 0, 0, Math.PI * 2); cx.stroke(); }
    else { const rr = (ph - .85) / .15 * 70; cx.beginPath(); cx.ellipse(x, y1 - 60, rr, rr * .22, 0, 0, Math.PI * 2); cx.stroke(); }
  }
  cx.restore();
};

// คลื่นหลายชั้น เลื่อนช้า ๆ
MOTIF.waves = (t, k, o) => {
  const { a = 1, y0 = 900, y1 = 1560 } = o;
  cx.save();
  for (let L = 0; L < 7; L++) {
    const y = lerp(y0, y1, L / 6), amp = 16 + L * 4, len = clamp(k * 1.5 - L * .08);
    if (len <= 0) continue;
    _ink(a * (.35 + .1 * L), 2.6);
    cx.beginPath();
    for (let x = 0; x <= W * len; x += 12) {
      const yy = y + Math.sin(x * .012 + t * (.9 + L * .12) + L) * amp + Math.sin(x * .031 - t * .7) * amp * .3;
      x ? cx.lineTo(x, yy) : cx.moveTo(x, yy);
    }
    cx.stroke();
    // ยอดคลื่นม้วน
    if (L % 2 === 0) for (let c = 0; c < 4; c++) {
      const cxp = ((c * 290 + t * 40 * (L % 3 ? 1 : -1)) % (W + 200) + W + 200) % (W + 200) - 100;
      if (cxp > W * len) continue;
      cx.beginPath(); cx.arc(cxp, y - amp * .4, 18, Math.PI * .2, Math.PI * 1.6); cx.stroke();
    }
  }
  cx.restore();
};

// คัมภีร์ม้วนคลี่ออก มีเส้นอักษรเรียง
MOTIF.scroll = (t, k, o) => {
  const { a = 1, y0 = 760, y1 = 1500 } = o;
  const open = outQ(k), w = lerp(120, 820, open), cy = (y0 + y1) / 2, h = (y1 - y0) * .78;
  cx.save(); _ink(a, 3.2);
  cx.strokeRect(540 - w / 2, cy - h / 2, w, h);
  for (const sx of [-1, 1]) { // แกนม้วน
    cx.beginPath(); cx.ellipse(540 + sx * (w / 2 + 14), cy, 16, h / 2 + 26, 0, 0, Math.PI * 2); cx.stroke();
  }
  _ink(a * .7, 2.4);
  const cols = Math.floor((w - 80) / 70);
  for (let c = 0; c < cols; c++) { // แนวอักษร (ไม่ใช่ตัวบทจริง)
    const x = 540 + w / 2 - 70 - c * 70;
    for (let r = 0; r < 7; r++) {
      const show = clamp(k * 2.2 - .6 - c * .05 - r * .01); if (show <= 0) continue;
      const y = cy - h / 2 + 50 + r * (h - 90) / 7;
      cx.beginPath(); cx.moveTo(x - 14, y); cx.lineTo(x + 14 * (2 * show - 1), y + 6); cx.stroke();
    }
  }
  cx.restore();
};

// รัศมีวงกลมแผ่แสง
MOTIF.rays = (t, k, o) => {
  const { a = 1, cy = 1150, r = 260 } = o;
  cx.save();
  const g = cx.createRadialGradient(540, cy, r * .2, 540, cy, r * 2.4);
  g.addColorStop(0, `rgba(242,220,166,${.28 * a * k})`); g.addColorStop(1, 'rgba(242,220,166,0)');
  cx.fillStyle = g; cx.fillRect(0, cy - r * 2.6, W, r * 5.2);
  _ink(a, 3);
  for (let i = 0; i < 3; i++) { cx.beginPath(); cx.arc(540, cy, r * (.55 + i * .32) * outQ(k * 1.3 - i * .1), 0, Math.PI * 2); cx.stroke(); }
  _ink(a * .7, 2);
  const n = 36;
  for (let i = 0; i < n; i++) {
    const ang = i / n * Math.PI * 2 + t * .08, l0 = r * 1.3, l1 = r * (1.6 + .35 * Math.sin(t * 1.4 + i * 1.7)) * clamp(k * 1.5 - .3);
    if (l1 <= l0) continue;
    cx.beginPath(); cx.moveTo(540 + Math.cos(ang) * l0, cy + Math.sin(ang) * l0); cx.lineTo(540 + Math.cos(ang) * l1, cy + Math.sin(ang) * l1); cx.stroke();
  }
  cx.restore();
};

// เมฆมงคลลอยช้า ๆ
function _cloud(x, y, s) {
  cx.beginPath();
  cx.arc(x - 60 * s, y, 34 * s, Math.PI * .9, Math.PI * 2.1);
  cx.arc(x, y - 26 * s, 46 * s, Math.PI, Math.PI * 2);
  cx.arc(x + 64 * s, y, 32 * s, Math.PI * 1.1, Math.PI * 2.2);
  cx.moveTo(x - 94 * s, y + 8 * s); cx.lineTo(x + 96 * s, y + 8 * s);
  cx.stroke();
  cx.beginPath(); cx.arc(x, y - 26 * s, 20 * s, Math.PI * 1.1, Math.PI * 2.4); cx.stroke(); // ก้นหอยกลางเมฆ
}
MOTIF.clouds = (t, k, o) => {
  const { a = 1, y0 = 760, y1 = 1540 } = o;
  cx.save();
  for (let i = 0; i < 9; i++) {
    const show = clamp(k * 1.6 - i * .07); if (show <= 0) continue;
    _ink(a * show * (.55 + .45 * _r(i)), 3);
    const s = .8 + _r(i + 3) * .9, y = lerp(y0, y1, _r(i + 7));
    const x = ((_r(i + 1) * (W + 400) + t * (14 + _r(i + 5) * 26)) % (W + 400)) - 200;
    _cloud(x, y, s);
  }
  cx.restore();
};

// ดอกบัวลายเส้นค่อย ๆ บาน บนผิวน้ำ
MOTIF.lotus = (t, k, o) => {
  const { a = 1, cy = 1260, s = 1.4 } = o;
  const open = outQ(k);
  cx.save(); cx.translate(540, cy); cx.scale(s, s); _ink(a, 3 / s);
  const petals = [[-1, .9], [1, .9], [-.6, .55], [.6, .55], [0, 0]];
  for (const [side, tilt] of petals) {
    const ang = side * tilt * .9 * open;
    cx.save(); cx.rotate(ang);
    cx.beginPath(); cx.moveTo(0, 0);
    cx.bezierCurveTo(-60, -60, -40, -170, 0, -210 * (.6 + .4 * open));
    cx.bezierCurveTo(40, -170, 60, -60, 0, 0); cx.stroke();
    cx.restore();
  }
  // ใบบัวและระลอกน้ำ
  cx.beginPath(); cx.ellipse(-150, 30, 120, 26, -.1, 0, Math.PI * 2); cx.stroke();
  cx.beginPath(); cx.ellipse(170, 40, 100, 22, .12, 0, Math.PI * 2); cx.stroke();
  for (let i = 0; i < 3; i++) {
    const ph = ((t * .4 + i / 3) % 1), rr = 80 + ph * 260;
    cx.globalAlpha = (1 - ph) * .6; cx.beginPath(); cx.ellipse(0, 40, rr, rr * .18, 0, 0, Math.PI * 2); cx.stroke();
  }
  cx.restore();
};

// น้ำตก: สายน้ำแนวตั้งไหลลง ละอองที่ปลาย
MOTIF.falls = (t, k, o) => {
  const { a = 1, y0 = 640, y1 = 1500 } = o;
  cx.save(); _ink(a * .8, 2.4);
  for (let i = 0; i < 14; i++) {
    const x = 330 + i * 30 + Math.sin(i * 2.1) * 8, len = (y1 - y0) * clamp(k * 1.4 - i * .02);
    cx.setLineDash([60 + _r(i) * 60, 30 + _r(i + 4) * 40]); cx.lineDashOffset = -t * (260 + _r(i) * 120);
    cx.beginPath(); cx.moveTo(x, y0); cx.lineTo(x + Math.sin(t + i) * 4, y0 + len); cx.stroke();
  }
  cx.setLineDash([]);
  for (let i = 0; i < 4; i++) { // ละอองที่ฐาน
    const ph = ((t * .5 + i / 4) % 1), rr = 60 + ph * 260;
    cx.globalAlpha = (1 - ph) * .7 * k; cx.beginPath(); cx.ellipse(540, y1, rr, rr * .2, 0, 0, Math.PI * 2); cx.stroke();
  }
  cx.restore();
};

// ใบไม้ร่วงหมุนลงช้า ๆ
MOTIF.leaves = (t, k, o) => {
  const { a = 1, y0 = 620, y1 = 1560 } = o;
  cx.save(); _ink(a, 2.8);
  for (let i = 0; i < 12; i++) {
    const show = clamp(k * 1.6 - i * .06); if (show <= 0) continue;
    const ph = ((t * (.07 + _r(i) * .05) + _r(i + 2)) % 1);
    const y = lerp(y0, y1, ph), x = 120 + _r(i + 5) * 840 + Math.sin(t * 1.2 + i) * 50;
    cx.save(); cx.globalAlpha = show * Math.sin(ph * Math.PI); cx.translate(x, y); cx.rotate(Math.sin(t * 1.5 + i * 2) * .9 + i);
    cx.beginPath(); cx.moveTo(0, -34); cx.quadraticCurveTo(26, 0, 0, 34); cx.quadraticCurveTo(-26, 0, 0, -34); cx.stroke();
    cx.beginPath(); cx.moveTo(0, -30); cx.lineTo(0, 30); cx.stroke();
    cx.restore();
  }
  cx.restore();
};

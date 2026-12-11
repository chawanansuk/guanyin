// แม่แบบตอน ๓๓ ปาง ขับด้วยข้อมูลใน ep.js ของแต่ละตอน (window.EP)
// โครง ๕๐ วิ: ฮุก (ลายเส้น) → ชื่อปาง → ความหมาย → รู้ไหม (ลายเส้น) → หมวดพร → คำอธิษฐาน → ตำหนัก → ปิด (ลายเส้น)
// EP = {
//   no: '๑', name, zh, reading,
//   hook: [บรรทัด...]            บรรทัดแรกตัวใหญ่ ที่เหลือตัวรอง
//   meaning: { label, lines: [...] }   ข้อความจากหน้าปาง
//   know: [บรรทัด...]            "รู้ไหม" ข้อเท็จจริงจากหน้าปาง
//   wishes: ['สุขภาพ', ...], note: 'บรรทัดกำกับ (ถ้ามี)',
//   prayer: [บรรทัด...],
//   motif: 'willow' | 'waves' | 'scroll' | 'rays' | 'clouds' | 'lotus' | 'falls' | 'leaves',
//   face: [u, v], hand: [u, v]   ตำแหน่งพระพักตร์ / พระหัตถ์บนภาพองค์ (0..1)
// }
const DUR = 50;
let STATUE, EXT;
const E = window.EP;

function motifScene(t, k, o = {}) {
  cx.fillStyle = 'rgba(30,4,3,.55)'; cx.fillRect(0, 0, W, H);
  (MOTIF[E.motif] || MOTIF.clouds)(t, k, o);
}

function cams() {
  // ขนาดอ้างอิง: องค์เต็มสูง 1000 px  ครอปต่าง ๆ ขยายไม่เกิน 1.5 เท่าของภาพจริง
  const sh = STATUE.height, base = 1000 / sh, cap = (x) => Math.min(x, 1.5);
  const ar = STATUE.width / STATUE.height, wide = ar > .7;
  const full = wide ? 900 / STATUE.width * 1.0 : base * .93;
  const [fu, fv] = E.face, [hu, hv] = E.hand;
  const upper = cap(base * (wide ? 1.55 : 1.8)), handS = cap(base * 2.2), faceS = cap(base * 2.6);
  // ครอปพระหัตถ์: ถ้ามงกุฎอยู่ในกรอบได้ทั้งหมดก็เอาไว้ ถ้าไม่ได้ให้พระพักตร์พ้นขอบบนไปเลย ไม่ตัดครึ่งพระพักตร์
  const hh = STATUE.height * handS, hu2 = lerp(hu, .5, .55), hyDown = 90 + hv * hh, hyUp = (hv - fv) * hh - 200;
  const hy = hyDown <= 760 ? Math.max(600, hyDown) : Math.max(hyUp, 420);
  // ครอปพระพักตร์: เลื่อนกรอบให้พระหัตถ์ไม่ไปอยู่ใต้ปุ่มแอปขอบขวา (หรือชิดขอบซ้าย)
  const fw = STATUE.width * faceS, hx = 540 + (hu - fu) * fw;
  const fx = 540 - (hx > 880 ? Math.min(220, hx - 860) : 0) + (hx < 160 ? Math.min(160, 180 - hx) : 0);
  return {
    // ฮุก: องค์ค่อย ๆ ลอยขึ้นจากขอบล่าง จนพระพักตร์อยู่กลางจอ ใต้ข้อความ (ต่างจากครอปอื่นที่นิ่ง)
    hook: [[0, fu, fv, fx, 1480, upper * 1.08], [6.6, fu, fv, fx, 1040, upper * 1.14]],
    end: [[42, .5, .5, 540, 1270, full * .78], [50, .5, .5, 540, 1250, full * .82]],
    title: [
      [6.2, .50, .55, 540, 760, full * 1.15],
      [7.2, .50, .50, 540, 560, full],
      [12.5, .50, .50, 540, 552, full * 1.03],
      [13.9, fu, fv + .2, 540, 600, upper],
      [19.5, fu, fv + .17, 540, 585, upper * 1.06],
    ],
    hand: [[26.5, hu2, hv, 540, hy, handS], [30.8, hu2, hv - .02, 540, hy - 15, handS * 1.05]],
    face: [[30.8, fu, fv + .02, fx, 470, faceS], [35.5, fu, fv + .02, fx, 465, faceS * 1.05]],
  };
}

function render(t) {
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.filter = 'none';
  background();
  const K = cams();

  if (t < 7.2) {
    motifScene(t, seg(t, -2.6, 3.6), { a: .7 * clamp(1 - seg(t, 5.6, 6.6)) });
    drawStatue(STATUE, cam(K.hook, t), seg(t, .2, 3.4), clamp(1 - seg(t, 5.8, 6.6)), [1520, 1880]);
    if (t > 6.2) drawStatue(STATUE, cam(K.title, t), -1, outQ(seg(t, 6.2, 6.9)));
    seriesTag(clamp(1 - seg(t, 5.4, 5.8)), 150, `ปางที่ ${E.no} จาก ๓๓`);
    block(t, E.hook.map((s, i) => ({ text: s, fam: 'tri', w: 600, size: i ? 80 : 100, color: i ? gold : cream })), 540, 222, 0, 5.6, { instant: true });
  } else if (t < 19.5) {
    drawStatue(STATUE, cam(K.title, t), -1, 1, t < 12.5 ? null : [lerp(1700, 900, seg(t, 12.5, 13.9)), lerp(1920, 1090, seg(t, 12.5, 13.9))]);
    block(t, [
      { text: `ปางที่ ${E.no} ใน ๓๓ ปาง`, fam: 'plex', w: 500, size: 62, color: gold, track: 2 },
      { text: E.name, fam: 'tri', w: 600, size: 104, color: cream, gapBefore: 4 },
      { text: E.zh, fam: 'tc', w: 700, size: 112, color: bright, gapBefore: 8, lh: 132 },
      { text: E.reading, fam: 'plex', w: 500, size: 62, color: gold },
    ], 540, 1032, 6.9, 12.7);
    block(t, [
      { text: E.meaning.label, fam: 'plex', w: 500, size: 62, color: gold, track: 2 },
      ...E.meaning.lines.map((s, i) => ({ text: s, fam: 'tri', w: 600, size: E.meaning.size || 74, color: i === E.meaning.lines.length - 1 ? gold : cream, gapBefore: i ? 0 : 8 })),
    ], 540, 1110, 13.9, 19.2);
  } else if (t < 26.5) {
    const ka = outQ(seg(t, 19.5, 20.1)) * clamp(1 - seg(t, 26.1, 26.5));
    goldGhost(STATUE, cam(K.end, t + 22), .5 * ka);
    motifScene(t, seg(t, 19.6, 22.8), { a: ka });
    block(t, [
      { text: 'รู้ไหม', fam: 'plex', w: 500, size: 64, color: gold, track: 2 },
      ...E.know.map((s, i) => ({ text: s, fam: 'tri', w: 600, size: E.knowSize || 68, color: i % 2 ? gold : cream, gapBefore: i ? 0 : 6 })),
    ], 540, 150, 19.8, 26.2);
  } else if (t < 35.5) {
    const crop = t < 30.8 ? K.hand : K.face;
    if (t >= 30.8) {
      // ฉากคำอธิษฐาน: พื้นมืดลง มีแสงส่องเฉพาะพระพักตร์ ให้ต่างจากฉากก่อนหน้าชัด ๆ
      const k = outQ(seg(t, 30.8, 31.5));
      cx.fillStyle = `rgba(28,4,3,${.55 * k})`; cx.fillRect(0, 0, W, H);
      const g = cx.createRadialGradient(540, 470, 60, 540, 560, 900);
      g.addColorStop(0, `rgba(190,60,40,${.35 * k})`); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(15,2,1,${.6 * k})`);
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    }
    drawStatue(STATUE, cam(crop, t), seg(t, 31.6, 34.2), 1, t < 30.8 ? [900, 1090] : [780, 1060]);
    block(t, [
      { text: 'ตามธรรมเนียมของตำหนัก', fam: 'tri', w: 600, size: 66, color: cream },
      { text: 'ปางนี้อยู่ในหมวด', fam: 'tri', w: 600, size: 66, color: cream },
    ], 540, 1100, 26.9, 30.6);
    const n = E.wishes.length;
    E.wishes.forEach((w, i) => chip(t, w, 540 + (i - (n - 1) / 2) * 320, 1375, 27.5 + i * .15, 30.6));
    if (E.note) block(t, [{ text: E.note, fam: 'plex', w: 500, size: 52, color: gold }], 540, 1440, 27.4, 35.2, { maxW: 820 });
    block(t, [
      { text: 'คำอธิษฐานตามธรรมเนียมตำหนัก', fam: 'plex', w: 500, size: 62, color: gold, track: 1 },
      ...E.prayer.map((s, i, arr) => ({ text: (i ? '' : '“') + s + (i === arr.length - 1 ? '”' : ''), fam: 'tri', w: 600, size: 70, color: cream, gapBefore: i ? 0 : 8 })),
    ], 540, 1110, 31.0, 35.2);
  } else if (t < 42) {
    shrineShot(t, EXT, 35.5, 42, (E.name.length + E.zh.charCodeAt(0)) % 3);
  } else {
    motifScene(t + 40, 1, { a: outQ(seg(t, 42, 42.8)) * .45 });
    drawStatue(STATUE, cam(K.end, t), seg(t, 44, 47.5), outQ(seg(t, 42.2, 43.2)), [1550, 1900]);
    seriesTag(outQ(seg(t, 42.3, 42.9)), 150);
    block(t, [
      { text: 'อ่านเรื่องเต็มของปางนี้', fam: 'plex', w: 500, size: 62, color: gold },
      { text: 'putuoguanyin.com', fam: 'tri', w: 600, size: 88, color: cream, gapBefore: 6 },
    ], 540, 240, 42.6, 99);
    const f = seg(t, 49.3, 50);
    if (f > 0) { cx.fillStyle = `rgba(20,3,2,${inOut(f) * .92})`; cx.fillRect(0, 0, W, H); }
  }
}

window.SWEEP_ALPHA = window.SWEEP_ALPHA ?? .45;
window.TAG_SIZE = 58;
window.DUR = DUR; window.FPS = FPS; window.render = render;
window.READY = (async () => {
  [STATUE, EXT] = await Promise.all([img('assets/statue.webp'), img('../../photos-src/shrine-exterior.jpg')]);
  await loadFonts();
  render(0);
  return true;
})();

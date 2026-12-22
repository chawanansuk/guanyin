// แม่แบบ "สมจริง" ของซีรีส์ ๓๓ ปาง (รุ่น ๒) ขับด้วย window.EP ชุดเดียวกับ episode.js
// องค์ = ภาพถ่ายเดิม + แสงใหม่จาก relief.png (WebGL)  ห้อง แท่น วัตถุ = ภาพเรนเดอร์จาก clips/scene (ภาพจำลอง)
// หน่วยโลกเป็นเมตร องค์สูง 1 ม. เท้าอยู่ที่ z=0  กล้องเรนเดอร์ฉากอยู่ห่างองค์ 3 ม. สูง .85 ม.
const DUR = 50, E = window.EP;
const num = (s) => String(s).replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) & 15)); // เว็บใช้เลข 0–9
let IM = {}, RIP = [], GRAIN;
const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const L2 = mk(), l2 = L2.getContext('2d'), BGC = mk(W / 4, H / 4), bgx = BGC.getContext('2d'), RC = mk(), rcx = RC.getContext('2d');

// ---------- องค์: เปลี่ยนแสง และเลื่อนตามความลึกเมื่อกล้องขยับข้าง ----------
const GLC = mk(), gl = GLC.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
const FS = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
uniform sampler2D T, N; uniform vec4 box; uniform vec2 par; uniform vec3 key, rim, amb; uniform vec4 kc, rc; uniform float gloss; uniform vec2 fall;
void main(){
  vec2 uv = (p - box.xy) / box.zw;                       // พิกเซลจอ → ตำแหน่งบนภาพองค์
  vec2 q = uv; for (int i = 0; i < 4; i++) q = uv - par * (texture(N, clamp(q, 0., 1.)).b - .35);
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) { o = vec4(0); return; }
  vec4 c = texture(T, q); if (c.a < .004) { o = vec4(0); return; }
  vec3 n = vec3(texture(N, q).rg * 2. - 1., 0.); n.z = sqrt(max(.02, 1. - dot(n.xy, n.xy)));
  vec3 a = pow(c.rgb / max(c.a, .01), vec3(2.2));
  float k = clamp(dot(n, normalize(key)) * .84 + .16, 0., 1.), r = pow(clamp(dot(n, normalize(rim)), 0., 1.), 2.2);
  vec3 hv = normalize(normalize(key) + vec3(0, 0, 1)); float s = pow(clamp(dot(n, hv), 0., 1.), 46.) * gloss;
  float foot = mix(1., .72, smoothstep(.72, 1., q.y)) * (1. - .965 * smoothstep(fall.x, fall.y, p.y));    // แสงอ่อนลงใกล้แท่น
  float ed = pow(1. - n.z, 2.) * .7, dn = 1. - .93 * smoothstep(fall.x, fall.y, p.y);
  vec3 l = a * (amb * dn + kc.rgb * kc.a * k * foot + rc.rgb * rc.a * (r + ed) * dn) + kc.rgb * s * kc.a * .22 * dn;
  float lum = dot(c.rgb / max(c.a, .01), vec3(.333));      // ประกายบนผิวเคลือบจากภาพถ่ายเดิม
  l += kc.rgb * smoothstep(.925, 1., lum) * .55 * (.25 + k) * dn;
  l = l * (1. + l * .10) / (1. + l * .36);                // เก็บส่วนสว่างไม่ให้ขาวโพลน
  o = vec4(pow(l, vec3(1. / 2.2)) * c.a, c.a);
}`;
const VS = `#version 300 es
in vec2 a; out vec2 p; void main(){ p = vec2(a.x * .5 + .5, .5 - a.y * .5) * vec2(${W}., ${H}.); gl_Position = vec4(a, 0, 1); }`;
let U;
function glInit() {
  const pr = gl.createProgram();
  for (const [ty, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  [IM.statue, IM.relief].forEach((im, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i === 0); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });
  U = Object.fromEntries(['T', 'N', 'box', 'par', 'key', 'rim', 'amb', 'kc', 'rc', 'gloss', 'fall'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  gl.uniform1i(U.T, 0); gl.uniform1i(U.N, 1);
}

// ---------- กล้อง ----------
// คีย์: [เวลา, จุดโฟกัส x, z (ม.), ตำแหน่งบนจอ sx, sy, S = พิกเซลต่อเมตร, ระยะกล้อง c, กล้องเยื้องข้าง ox]
const ease = (r) => r * r * (3 - 2 * r);
function camAt(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], r = clamp((t - a[0]) / (b[0] - a[0])), k = (b[0] - a[0]) > 3 ? r : ease(r);
  const [fx, fz, sx, sy, S, c, ox] = a.slice(1).map((v, j) => lerp(v, b[j + 1], k));
  // ยอดมงกุฎต้องห่างขอบบนอย่างน้อย 150 px เสมอ แม้ระหว่างกล้องเคลื่อน
  const py = sy + S * (fz - .85), top = py - S * (1 - BASE.drop - .85);
  return { S, c, ox, px: sx - S * (fx - ox), py: py + Math.max(0, 150 - top) };   // จุดหลักของภาพ (แนวแกนกล้อง)
}

const BASE = { drop: .0607, ar: .409, br: .202, bd: .202, bx: 0 };
/** วาดห้อง + แท่น + องค์  o = { bgBlur, blur, light: {...}, bgDim } */
function hall(g, t, C, o = {}) {
  const dBG = 2.3, F = C.S * C.c, sB = F * ((3 + dBG) / 3) / (C.c + dBG);       // พิกเซลต่อเมตรของแผ่นฉากหลัง
  const bw = 1.96875 * sB, bh = 3.5 * sB, bX = C.px - C.ox * F / (C.c + dBG) - bw / 2, bY = C.py + .85 * sB - bh / 2;
  bgx.filter = `blur(${(o.bgBlur ?? 0) / 4 + .01}px)`; bgx.fillStyle = '#120302'; bgx.fillRect(0, 0, W / 4, H / 4);
  bgx.drawImage(IM.bg, bX / 4, bY / 4, bw / 4, bh / 4);
  g.save(); g.imageSmoothingQuality = 'high';
  if ((o.bgBlur ?? 0) > 3) g.drawImage(BGC, 0, 0, W, H); else { g.fillStyle = '#120302'; g.fillRect(0, 0, W, H); g.drawImage(IM.bg, bX, bY, bw, bh); }
  const wx = bX + bw / 2, wy = bY + bh / 2 - .822 * sB, wr = .464 * sB;
  let q = g.createRadialGradient(wx - wr * .25, wy - wr * .35, wr * .1, wx, wy, wr * 1.5); q.addColorStop(0, '#fff'); q.addColorStop(.45, '#c79a78'); q.addColorStop(.72, '#7a5040'); q.addColorStop(1, '#8a7a74');
  g.globalCompositeOperation = 'multiply'; g.fillStyle = q; g.fillRect(0, 0, W, H);
  q = g.createRadialGradient(wx - wr * .25, wy - wr * .35, 0, wx - wr * .1, wy - wr * .1, wr * 1.25); q.addColorStop(0, 'rgba(255,176,84,.34)'); q.addColorStop(.5, 'rgba(190,90,30,.14)'); q.addColorStop(1, 'rgba(80,20,8,0)');
  g.globalCompositeOperation = 'screen'; g.fillStyle = q; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  if (o.bgDim) { g.fillStyle = `rgba(10,2,1,${o.bgDim})`; g.fillRect(0, 0, W, H); }
  const X = (x) => C.px + C.S * (x - C.ox), Y = (z) => C.py - C.S * (z - .85);
  if (o.blur) g.filter = `blur(${o.blur}px)`;
  if (!E.noBase) g.drawImage(IM.table, X(-.7875), Y(1.4), 1.575 * C.S, 2.8 * C.S);
  const br = BASE.br, cs = (dx, r, a, b) => { g.save(); g.filter = `blur(${b + (o.blur || 0)}px)`; g.fillStyle = `rgba(5,1,0,${a})`; g.beginPath(); g.ellipse(X(BASE.bx + dx), Y(-.004), r * C.S, r * C.S * .285 * BASE.bd / br, 0, 0, 7); g.fill(); g.restore(); };
  if (!E.noBase) { cs(.035, br * 1.10, .55, .022 * C.S); cs(.004, br * 1.012, .85, .006 * C.S); }   // เงาตรงจุดที่ฐานแตะแท่น
  const l = { key: [-.72, -.42, .55], k: 1.22, rim: [.9, -.15, .25], r: .50, amb: .060, gloss: 1.1, ...o.light };
  gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const w = BASE.ar * C.S;
  gl.uniform4f(U.box, X(0) - w / 2, Y(1 - BASE.drop), w, C.S);
  gl.uniform2f(U.par, C.ox * .13 / C.c / BASE.ar, 0);
  gl.uniform3f(U.key, ...l.key); gl.uniform3f(U.rim, ...l.rim); gl.uniform3f(U.amb, l.amb * 1.15, l.amb * .72, l.amb * .62);
  gl.uniform4f(U.kc, 1, .87, .70, l.k); gl.uniform4f(U.rc, 1, .62, .34, l.r); gl.uniform1f(U.gloss, l.gloss); gl.uniform2f(U.fall, ...(o.fall || [5000, 6000]));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  g.drawImage(GLC, 0, 0); g.restore();
}

/** ฉากประกอบเรื่องเต็มจอ  view = มุมครอปและทิศเลื่อน [zoom0, zoom1, dx0, dx1, dy0, dy1] (หน่วยเป็นสัดส่วนจอ) */
const VIEWS = { know: [1.07, 1.15, 0, -.013, 0, -.007], open: [1.30, 1.18, .02, -.02, -.05, -.02] };
function seq(g, f, x, y, w, h) { // เฟรมที่ f (ทศนิยมได้ ใช้ซ้อนสองเฟรมติดกัน)
  f = clamp(f, 0, RIP.length - 1.001); const i = Math.floor(f);
  g.drawImage(RIP[i], x, y, w, h); g.globalAlpha = f - i; g.drawImage(RIP[i + 1], x, y, w, h); g.globalAlpha = 1;
}
function prop(g, t, t0, t1, view = 'know') {
  const v = (E.views || {})[view] || (PROP.views || {})[view] || VIEWS[view], k = seg(t, t0, t1), z = lerp(v[0], v[1], k), w = W * z, h = H * z;
  const lim = (z - 1) / 2, x = (W - w) / 2 + clamp(lerp(v[2], v[3], k), -lim, lim) * W, y = (H - h) / 2 + clamp(lerp(v[4], v[5], k), -lim, lim) * H;
  g.save(); g.imageSmoothingQuality = 'high'; if (E.flip) { g.translate(W, 0); g.scale(-1, 1); }
  const f = (t - t0 + (view === 'know' ? 0 : 1.5)) * PROP.fps;
  if (PROP.full) seq(g, f, x, y, w, h);
  else {
    g.drawImage(IM.prop, x, y, w, h);
    if (IM.propB) { g.globalAlpha = ease(view === 'know' ? k : k * .5); g.drawImage(IM.propB, x, y, w, h); g.globalAlpha = 1; } // แสงเคลื่อนช้า ๆ
    if (RIP.length) {
      const [x0, y0, x1, y1] = PROP.box; rcx.globalCompositeOperation = 'source-over'; rcx.clearRect(0, 0, W, H); seq(rcx, f, x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H);
      rcx.globalCompositeOperation = 'destination-in'; rcx.filter = 'blur(7px)'; rcx.beginPath(); rcx.ellipse(...PROP.ellipse.map((q, j) => q * [W, H, W, H][j]), 0, 0, 7); rcx.fill(); rcx.filter = 'none';
      g.drawImage(RC, x, y, w, h);
    }
  }
  if (PROP.dust) dust(g, t);
  g.restore();
}
/** ละอองฝุ่นลอยในลำแสง */
function dust(g, t) {
  g.globalCompositeOperation = 'screen';
  for (let i = 0; i < 70; i++) {
    const a = Math.sin(i * 127.1) * 43758.5453, b = Math.sin(i * 311.7) * 24634.6345, c = Math.sin(i * 74.7) * 19642.349, u = a - Math.floor(a), v = b - Math.floor(b), q = c - Math.floor(c);
    const x = (u + t * (.004 + .006 * q) + .010 * Math.sin(t * .7 + i)) % 1, y = (v + t * .006 * (q - .3) + .008 * Math.sin(t * .5 + i * 2)) % 1;
    const beam = clamp(1 - Math.abs((y - (.80 - .62 * x)) / .30)) * clamp((.86 - x) * 6); if (beam <= 0) continue;
    const r = 2 + q * q * 9, d = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r); d.addColorStop(0, `rgba(255,214,160,${beam * (.75 - q * .5) * (.6 + .4 * Math.sin(t * 1.3 + i * 3))})`); d.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = d; g.fillRect(x * W - r, y * H - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over';
}

/** ภาพหน้าตำหนักจริง เต็มจอ: ต่อท้องฟ้าด้านบนและลานด้านล่างด้วยขอบภาพเดิมที่เบลอ */
function exterior(g, t, t0, t1) {
  const k = seg(t, t0, t1), z = lerp(1.62, 1.78, k), w = W * z, h = IM.ext.height * w / IM.ext.width, x = 540 - w * .5, y = 965 - h * .52, iw = IM.ext.width, ih = IM.ext.height;
  g.save(); g.fillStyle = '#1b1a20'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.filter = 'blur(16px)';
  g.drawImage(IM.ext, 0, 0, iw, ih * .02, x, -60, w, y + 90); g.drawImage(IM.ext, 0, ih * .97, iw, ih * .03, x, y + h - 30, w, H - y - h + 90); g.filter = 'none';
  l2.globalCompositeOperation = 'source-over'; l2.clearRect(0, 0, W, H); l2.drawImage(IM.ext, x, y, w, h); l2.globalCompositeOperation = 'destination-in';
  const m = l2.createLinearGradient(0, y, 0, y + h); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.07, '#000'); m.addColorStop(.93, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
  l2.fillStyle = m; l2.fillRect(0, 0, W, H); l2.globalCompositeOperation = 'source-over'; g.drawImage(L2, 0, 0); g.restore();
}

function scrim(g, y0, y1, a, col = '14,3,2') { // แถบมืดไล่เฉดใต้ข้อความ
  const s = g.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, `rgba(${col},0)`); s.addColorStop(.45, `rgba(${col},${a * .8})`); s.addColorStop(1, `rgba(${col},${a})`);
  g.fillStyle = s; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); if (y1 >= H) return; if (y1 > y0) { g.fillStyle = `rgba(${col},${a})`; g.fillRect(0, y1, W, H - y1); }
}
function finish(t) { // ขอบมืดแบบเลนส์ และเกรนฟิล์มบาง ๆ ให้ภาพถ่ายกับฉากเรนเดอร์เป็นเนื้อเดียวกัน
  const g = cx.createRadialGradient(540, 900, 620, 540, 960, 1260); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(6,1,0,.42)');
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  const f = Math.round(t * FPS); cx.save(); cx.globalCompositeOperation = 'overlay'; cx.globalAlpha = .055;
  cx.drawImage(GRAIN, -((f * 97) % 256), -((f * 61) % 256)); cx.restore();
}

const HOOK = () => E.hook.map((s, i) => ({ text: num(s), fam: 'tri', w: 600, size: (E.hookSize || [100, 80])[i ? 1 : 0], color: i ? gold : cream }));
const FU = (E.face[0] - .5) * BASE.ar, FZ = () => 1 - BASE.drop - E.face[1];
const HU = (E.hand[0] - .5) * BASE.ar, HZ = () => 1 - BASE.drop - E.hand[1];
let K;
// ฉากประกอบเรื่อง (clips/scene/props.py)  full = เฟรมเต็มจอ, b = มีภาพแสงอีกทิศ, low = มีวัตถุไว้วางหน้าองค์ตอนเปิด
const PROPS = {
  willow: { low: 1, frames: 105, fps: 15, box: [.04, .40, .92, .74], ellipse: [.457, .611, .355, .087] },
  sea: { full: 1, frames: 90, fps: 12, views: { open: [1.36, 1.28, .02, -.02, .17, .13], know: [1.20, 1.28, 0, -.02, .09, .12] } }, lake: { full: 1, frames: 72, fps: 9.7 }, moon: { full: 1, frames: 72, fps: 9.7 }, falls: { full: 1, frames: 60, fps: 8 }, silk: { full: 1, frames: 48, fps: 6.4 },
  clouds: { full: 1, frames: 24, fps: 3.2 }, lotus: { full: 1, low: 1, frames: 60, fps: 8 }, leaves: { full: 1, low: 1, frames: 48, fps: 6.4 },
  rays: { dust: 1 }, scroll: { b: 1, low: 1 }, basket: { b: 1 },
};
const PROP = PROPS[E.prop];
function keys() {
  const f = FZ(), h = HZ(), mz = Math.min(h, f - .02);
  const wide = Math.max(1, BASE.ar / .62); // องค์กว้างมาก (ทรงสิงห์) ถอยกล้องให้เห็นครบ
  const dy = Math.max(0, wrapLines(HOOK(), undefined).length - 3) * 80;     // ข้อความเปิดเกินสามบรรทัด เลื่อนองค์ลงให้พ้น
  K = {
    hook: [[0, FU, f, 560, 1010 + dy, 1330, 2.5, -.16], [7.4, FU, f, 540, 930 + dy, 1520 - dy, 2.15, .05]],
    main: [...(E.noBase ? [[6.6, 0, .55, 540, 640, 1130, 2.7, -.16], [12.4, 0, .55, 540, 640, 1190, 2.5, .02]] : [[6.6, 0, 0, 540, 926, 815, 3.15, -.20], [12.4, 0, 0, 540, 934, 850, 2.9, .02]]), [14.2, FU * .6, .60, 540, 690, 1600, 1.95, .02], [19.8, FU, f, 540, 470, 1660, 1.75, .16]],
    hand: [[26.0, lerp(HU, FU, .5), mz, 520, 590, 1840, 1.9, -.20], [30.5, lerp(HU, FU, .5), mz, 540, 580, 1930, 1.8, -.10], [32.0, FU, f, 540, 560, 2180, 1.7, .0], [36, FU, f, 540, 550, 2280, 1.62, .08]],
    end: E.noBase ? [[41.6, 0, .55, 540, 1080, 960, 3.2, .18], [50, 0, .55, 540, 1070, 1080, 2.8, -.10]] : [[41.6, 0, 0, 540, 1385, 760, 3.4, .22], [50, 0, 0, 540, 1410, 890 / wide, 2.85, -.12]],
  };
}
// ภาพของแต่ละฉาก (ยังไม่มีข้อความ)
const SHOTS = [];
const heroShot = (g, t) => {
    if (!IM.low) { // องค์ค่อย ๆ สว่างจากเงามืด
      const up = ease(seg(t, 2.2, 5.2)); hall(g, t, camAt(K.hook, t), { bgBlur: 14, bgDim: lerp(.38, .22, up), fall: [1380, 1900], light: { key: [lerp(-.95, -.55, up), -.38, lerp(.16, .62, up)], k: lerp(.95, 1.28, up), r: lerp(.9, .55, up) } });
      scrim(g, 860, 0, .62); return;
    }
    const f = ease(seg(t, .5, 1.9)), up = ease(seg(t, 0, 3.6)); // ปรับโฟกัสจากชามน้ำไปที่องค์ พร้อมแสงค่อย ๆ สว่าง
    hall(g, t, camAt(K.hook, t), { bgBlur: 14, blur: lerp(4, 0, f), bgDim: lerp(.45, .25, up), light: { key: [lerp(-.95, -.6, up), -.38, lerp(.12, .62, up)], k: lerp(.9, 1.28, up), r: lerp(.8, .5, up), amb: lerp(.045, .060, up) } });
    const z = lerp(1.02, 1.16, seg(t, 0, 7.2)), w = W * z, h = H * z; g.save();
    if (f > .01) g.filter = `blur(${lerp(0, 9, f)}px)`;
    for (let n = f > .01 ? 2 : 1; n--;) g.drawImage(IM.low, 540 - w / 2 + lerp(20, -50, seg(t, 0, 7.2)), lerp(600, 700, seg(t, 0, 7.2)) - (h - H) * .5, w, h); g.restore();
    scrim(g, 860, 0, .62);
};
const openShot = (g, t) => { prop(g, t, 0, 2.7, 'open'); scrim(g, 1000, 0, .60); };
SHOTS.push(...[
  [7.0, 19.5, (g, t) => { const c = camAt(K.main, t), n = seg(t, 12.4, 14.2);
    hall(g, t, c, { bgBlur: lerp(0, 11, n), bgDim: .10 * n, fall: E.noBase ? [lerp(840, 760, n), lerp(1190, 1130, n)] : n ? [lerp(2600, 760, n), lerp(3000, 1130, n)] : null, light: { key: [lerp(-.8, -.45, seg(t, 7, 19.5)), -.45, .58], k: 1.16, r: .95 } });
    if (n || E.noBase) scrim(g, 800, 1300, .90 * (E.noBase ? 1 : n), '30,6,4'); }],
  [19.5, 26.3, (g, t) => { prop(g, t, 19.3, 26.6); scrim(g, 1000, 0, .60); }],
  [26.3, 35.5, (g, t) => { const n = ease(seg(t, 30.5, 32));
    hall(g, t, camAt(K.hand, t), { bgBlur: lerp(11, 15, n), bgDim: lerp(.12, .32, n), fall: [780, 1120], light: { key: [lerp(-.9, -.25, seg(t, 26.3, 33.5)), -.5, .6], k: lerp(1.2, 1.3, n), r: lerp(.45, .65, n), amb: lerp(.06, .045, n) } });
    scrim(g, 800, 1300, .90, '30,6,4'); }],
  [35.5, 42, (g, t) => { exterior(g, t, 35.3, 42.2); scrim(g, 520, 0, .74); scrim(g, 1180, 1420, .80); }],
  [42, 50, (g, t) => { hall(g, t, camAt(K.end, t), { fall: E.noBase ? [1240, 1640] : null, light: { key: [lerp(-.55, -.8, seg(t, 42, 50)), -.42, .58], k: 1.16, r: .95 } }); scrim(g, 640, 0, .72); }],
]);
const XF = .56; // ช่วงหรี่ไฟระหว่างฉาก (ลงครึ่งหนึ่ง ขึ้นครึ่งหนึ่ง)

function render(t) {
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.filter = 'none';
  let i = SHOTS.findIndex((s) => t < s[1]); if (i < 0) i = SHOTS.length - 1;
  SHOTS[i][2](cx, t);
  const [a0, a1] = SHOTS[i], d = Math.max(i < SHOTS.length - 1 ? seg(t, a1 - XF / 2, a1) : 0, i ? 1 - seg(t, a0, a0 + XF / 2) : 0);
  if (d > 0) { cx.fillStyle = `rgba(16,3,2,${ease(d)})`; cx.fillRect(0, 0, W, H); }
  finish(t);

  const no = num(E.no), all = num('๓๓'), th = (s) => num(s);
  seriesTag(clamp(1 - seg(t, 5.8, 6.3)), 150, `ปางที่ ${no} ใน ${all} ปาง`);
  block(t, HOOK(), 540, 222, 0, 6.1, { instant: true });
  block(t, [
    { text: E.name, fam: 'tri', w: 600, size: E.nameSize || 104, color: cream, gapBefore: 0 },
    { text: E.zh, fam: 'tc', w: 700, size: 108, color: bright, gapBefore: 4, lh: 128 },
    { text: E.reading, fam: 'plex', w: 500, size: 58, color: gold },
  ], 540, 1200, 7.2, 12.3);
  block(t, [
    { text: E.meaning.label, fam: 'plex', w: 500, size: 62, color: gold, track: 2 },
    ...E.meaning.lines.map((s, i) => ({ text: th(s), fam: 'tri', w: 600, size: E.meaning.size || 72, color: i === E.meaning.lines.length - 1 ? gold : cream, gapBefore: i ? 0 : 8 })),
  ], 540, 1110, 13.9, 19.1);
  block(t, [
    { text: 'รู้ไหม', fam: 'plex', w: 500, size: 64, color: gold, track: 2 },
    ...E.know.map((s, i) => ({ text: th(s), fam: 'tri', w: 600, size: E.knowSize || 68, color: i % 2 ? gold : cream, gapBefore: i ? 0 : 6 })),
  ], 540, 118, 19.8, 25.9);
  block(t, [
    { text: 'ตามธรรมเนียมของตำหนัก', fam: 'tri', w: 600, size: 66, color: cream },
    { text: 'ปางนี้อยู่ในหมวด', fam: 'tri', w: 600, size: 66, color: cream },
  ], 540, 1100, 26.7, 30.6);
  const n = E.wishes.length; E.wishes.forEach((w, i) => chip(t, w, 540 + (i - (n - 1) / 2) * 320, 1375, 27.3 + i * .15, 30.6));
  if (E.note) block(t, [{ text: E.note, fam: 'plex', w: 500, size: 52, color: gold }], 540, 1440, 27.2, 35.1, { maxW: 820 });
  block(t, [
    { text: 'คำอธิษฐานตามธรรมเนียมตำหนัก', fam: 'plex', w: 500, size: 62, color: gold, track: 1 },
    ...E.prayer.map((s, i, arr) => ({ text: (i ? '' : '“') + th(s) + (i === arr.length - 1 ? '”' : ''), fam: 'tri', w: 600, size: 70, color: cream, gapBefore: i ? 0 : 8 })),
  ], 540, 1110, 31.0, 35.1);
  block(t, [
    { text: 'ตำหนักผู่โถวเจ้าแม่กวนอิม', fam: 'tri', w: 600, size: 72, color: cream },
    { text: '普陀觀音堂', fam: 'tc', w: 700, size: 92, color: bright, gapBefore: 8, lh: 124 },
  ], 540, 110, 35.8, 41.6);
  block(t, [
    { text: 'ถนนพุทธมณฑลสาย 2', fam: 'plex', w: 500, size: 58, color: gold },
    { text: 'ไม่จุดธูปเทียน กราบด้วยการพนมมือ', fam: 'tri', w: 600, size: 58, color: cream, gapBefore: 14 },
  ], 540, 1368, 36.4, 41.6);
  seriesTag(outQ(seg(t, 42.3, 42.9)), 150, `${all} ปางเจ้าแม่กวนอิม`);
  block(t, [
    { text: 'อ่านเรื่องเต็มของปางนี้', fam: 'plex', w: 500, size: 62, color: gold },
    { text: 'putuoguanyin.com', fam: 'tri', w: 600, size: 88, color: cream, gapBefore: 6 },
  ], 540, 210, 42.6, 99);
  const f = seg(t, 49.3, 50); if (f > 0) { cx.fillStyle = `rgba(14,3,2,${inOut(f) * .92})`; cx.fillRect(0, 0, W, H); }
}

window.TAG_SIZE = 58; window.DUR = DUR; window.FPS = FPS; window.render = render;
window.READY = (async () => {
  const S = '../scene/assets/', n = E.prop, src = { statue: 'assets/statue.webp', relief: 'assets/relief.png', table: 'assets/table.webp', bg: S + 'hall-bg.webp', ext: '../../photos-src/shrine-exterior.jpg' };
  if (E.noBase) delete src.table;
  if (!PROP.full) src.prop = `${S}${n}.webp`; if (PROP.b) src.propB = `${S}${n}-b.webp`; if (PROP.low) src.low = `${S}${n}-low.webp`;
  await Promise.all(Object.entries(src).map(async ([k, v]) => { IM[k] = await img(v); }));
  RIP = await Promise.all(Array.from({ length: PROP.frames || 0 }, (_, i) => img(`${S}${n}-seq/${String(i).padStart(3, '0')}.webp`)));
  SHOTS.unshift(...(IM.low ? [[0, 7.0, heroShot]] : [[0, 2.45, openShot], [2.45, 7.0, heroShot]]));
  BASE.ar = IM.statue.width / IM.statue.height; if (E.base) { [BASE.br, BASE.bd, BASE.bx] = E.base; BASE.drop = .85 * 3 / (3 - BASE.bd) - .85; }
  const gc = mk(W + 256, H + 256), gg = gc.getContext('2d'), id = gg.createImageData(gc.width, gc.height); let s = 1234567;
  for (let i = 0; i < id.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const v = (s >> 16) & 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  gg.putImageData(id, 0, 0); GRAIN = gc;
  glInit(); await loadFonts(); keys(); render(0); return true;
})();

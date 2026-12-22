// แม่แบบ "สมจริง" ของซีรีส์ ๓๓ ปาง ขับด้วย window.EP
// องค์ = ภาพถ่ายเดิม + แสงใหม่จาก relief.png (WebGL)  ห้อง แท่น วัตถุ = ภาพเรนเดอร์จาก clips/scene (ภาพจำลอง)
// หน่วยโลกเป็นเมตร องค์สูง 1 ม. เท้าอยู่ที่ z=0  กล้องเรนเดอร์ฉากอยู่ห่างองค์ 3 ม. สูง .85 ม.
const DUR = 45, E = window.EP;
const num = (s) => String(s).replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) & 15)); // เว็บใช้เลข 0–9
// บรรยากาศห้อง: amber = โคมอุ่นยามค่ำ, dawn = แสงเช้านวล, night = แสงจันทร์  ผูกกับฉากประกอบเรื่องของปาง
const MOOD = {
  amber: { dk: '14,3,2', g1: ['#fff', '#c79a78', '#7a5040', '#8a7a74'], g2: ['255,176,84,.34', '190,90,30,.14', '80,20,8,0'], kc: [1, .86, .67], rc: [1, .60, .30] },
  dawn: { dk: '20,10,5', f: 'saturate(.62) brightness(1.30)', mul: 'rgb(255,238,214)', g1: ['#fff', '#e6cfae', '#a98c74', '#9a8a80'], g2: ['255,232,190,.42', '236,190,130,.20', '120,70,40,0'], kc: [1, .93, .80], rc: [1, .80, .56] },
  night: { dk: '5,7,14', f: 'saturate(.16) brightness(1.10)', mul: 'rgb(150,184,240)', g1: ['#fff', '#aab6cc', '#5c6884', '#6c7488'], g2: ['176,208,255,.36', '90,124,190,.16', '20,34,70,0'], kc: [.92, .95, 1], rc: [.62, .78, 1] },
}, M = MOOD[E.mood || 'amber'], DK = M.dk;
let IM = {}, GRAIN;
const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const L2 = mk(), l2 = L2.getContext('2d'), BGC = mk(W / 4, H / 4), bgx = BGC.getContext('2d'), RC = mk(), rcx = RC.getContext('2d'), SX1 = mk(), sx1 = SX1.getContext('2d');

// ---------- องค์: เปลี่ยนแสง และเลื่อนตามความลึกเมื่อกล้องขยับข้าง ----------
const GLC = mk(), gl = GLC.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
const FS = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
uniform sampler2D T, N; uniform vec4 box; uniform vec2 par; uniform vec3 key, rim, amb; uniform vec4 kc, rc; uniform float gloss; uniform vec2 fall; uniform vec4 wrap; uniform float con, uL;
void main(){
  vec2 uv = (p - box.xy) / box.zw;                       // พิกเซลจอ → ตำแหน่งบนภาพองค์
  vec2 q = uv; for (int i = 0; i < 4; i++) q = uv - par * (texture(N, clamp(q, 0., 1.)).b - .35);
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) { o = vec4(0); return; }
  vec4 c = texture(T, q); if (c.a < .004) { o = vec4(0); return; }
  vec3 n = vec3(texture(N, q).rg * 2. - 1., 0.); n.z = sqrt(max(.02, 1. - dot(n.xy, n.xy)));
  vec3 a = pow(c.rgb / max(c.a, .01), vec3(2.2));
  float ce = mix(1., con, smoothstep(.72, .97, textureLod(T, q, 3.).a)); a = pow(a, vec3(ce)) * (1. + (ce - 1.) * uL); float hk = con > 1. ? .55 : 1.;     // ภาพที่ถ่ายในแสงแบน: เพิ่มคอนทราสต์ของภาพเดิม และลดประกายไม่ให้กลบพระพักตร์
  float k = clamp(dot(n, normalize(key)) * .92 + .08, 0., 1.), r = pow(clamp(dot(n, normalize(rim)), 0., 1.), 2.2);
  vec3 hv = normalize(normalize(key) + vec3(0, 0, 1)); float s = pow(clamp(dot(n, hv), 0., 1.), 46.) * gloss;
  float foot = mix(1., .72, smoothstep(.72, 1., q.y)) * (1. - .93 * smoothstep(fall.x, fall.y, p.y));    // แสงอ่อนลงใกล้แท่น
  float ed = pow(1. - n.z, 2.) * .7, dn = 1. - .80 * smoothstep(fall.x, fall.y, p.y);
  vec3 l = a * (amb * dn + kc.rgb * kc.a * k * foot + rc.rgb * rc.a * (r + ed) * dn) + kc.rgb * s * kc.a * .22 * dn * hk;
  float lum = dot(c.rgb / max(c.a, .01), vec3(.333));      // ประกายบนผิวเคลือบจากภาพถ่ายเดิม
  l += kc.rgb * smoothstep(.925, 1., lum) * .55 * (.25 + k) * dn * hk * hk;
  l = l * (1. + l * .10) / (1. + l * .36);                // เก็บส่วนสว่างไม่ให้ขาวโพลน
  float al = c.a;
  if (wrap.a > 0.) {                                       // แสงจากฉากหลังล้นเข้าขอบองค์ และตัดขอบมืดที่ติดมาจากภาพถ่าย
    float e1 = 1. - textureLod(T, q, 3.).a, e2 = 1. - textureLod(T, q, 5.).a; al = smoothstep(.45, .98, c.a) * smoothstep(.62, .30, e1);
    l = mix(l, wrap.rgb * .62, clamp(e1 * 1.5 + e2 * .30, 0., 1.) * wrap.a * dn);
  }
  o = vec4(pow(l, vec3(1. / 2.2)) * al, al);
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
  U = Object.fromEntries(['T', 'N', 'box', 'par', 'key', 'rim', 'amb', 'kc', 'rc', 'gloss', 'fall', 'wrap', 'con', 'uL'].map((n) => [n, gl.getUniformLocation(pr, n)]));
  gl.uniform1i(U.T, 0); gl.uniform1i(U.N, 1);
}

// ---------- กล้อง ----------
// คีย์: [เวลา, จุดโฟกัส x, z (ม.), ตำแหน่งบนจอ sx, sy, S = พิกเซลต่อเมตร, ระยะกล้อง c, กล้องเยื้องข้าง ox]
const ease = (r) => r * r * (3 - 2 * r);
function camAt(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], r = clamp((t - a[0]) / (b[0] - a[0])), k = (b[0] - a[0]) > 3 ? r : a[0] === 0 ? 1 - Math.pow(1 - r, 2) : ease(r);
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
  if (o.scene) { // องค์อยู่หน้าฉากประกอบเรื่อง ฉากหลุดโฟกัสเล็กน้อย
    sx1.save(); o.scene(sx1); sx1.restore(); g.save(); g.fillStyle = '#120302'; g.fillRect(0, 0, W, H); g.filter = `blur(${o.bgBlur ?? 5}px)`; g.drawImage(SX1, -12, -12, W + 24, H + 24); g.restore();
    if (o.bgDim) { g.fillStyle = `rgba(10,2,1,${o.bgDim})`; g.fillRect(0, 0, W, H); }
    g.save(); return statue(g, C, o);
  }
  bgx.filter = `blur(${(o.bgBlur ?? 0) / 4 + .01}px)`; bgx.fillStyle = '#120302'; bgx.fillRect(0, 0, W / 4, H / 4);
  bgx.drawImage(IM.bg, bX / 4, bY / 4, bw / 4, bh / 4);
  g.save(); g.imageSmoothingQuality = 'high';
  if ((o.bgBlur ?? 0) > 3) g.drawImage(BGC, 0, 0, W, H); else { g.fillStyle = '#120302'; g.fillRect(0, 0, W, H); g.drawImage(IM.bg, bX, bY, bw, bh); }
  const wx = bX + bw / 2, wy = bY + bh / 2 - .822 * sB, wr = .464 * sB;
  let q = g.createRadialGradient(wx - wr * .25, wy - wr * .35, wr * .1, wx, wy, wr * 1.5); [0, .45, .72, 1].forEach((v, i) => q.addColorStop(v, M.g1[i]));
  g.globalCompositeOperation = 'multiply'; g.fillStyle = q; g.fillRect(0, 0, W, H);
  q = g.createRadialGradient(wx - wr * .25, wy - wr * .35, 0, wx - wr * .1, wy - wr * .1, wr * 1.25); [0, .5, 1].forEach((v, i) => q.addColorStop(v, `rgba(${M.g2[i]})`));
  g.globalCompositeOperation = 'screen'; g.fillStyle = q; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  if (o.bgDim) { g.fillStyle = `rgba(10,2,1,${o.bgDim})`; g.fillRect(0, 0, W, H); }
  const X = (x) => C.px + C.S * (x - C.ox), Y = (z) => C.py - C.S * (z - .85);
  if (o.blur) g.filter = `blur(${o.blur}px)`;
  if (!E.noBase) g.drawImage(IM.table, X(-.7875), Y(1.4), 1.575 * C.S, 2.8 * C.S);
  if (o.fall) { g.filter = 'none'; scrim(g, o.fall[0] - 60, o.fall[1] + 60, .93, DK); }   // ผนังและแท่นด้านล่างมืดตามแสงที่ตกบนองค์
  const br = BASE.br, cs = (dx, r, a, b) => { g.save(); g.filter = `blur(${b + (o.blur || 0)}px)`; g.fillStyle = `rgba(5,1,0,${a})`; g.beginPath(); g.ellipse(X(BASE.bx + dx), Y(-.004), r * C.S, r * C.S * .285 * BASE.bd / br, 0, 0, 7); g.fill(); g.restore(); };
  if (!E.noBase) { cs(.035, br * 1.10, .55, .022 * C.S); cs(.004, br * 1.012, .85, .006 * C.S); }   // เงาตรงจุดที่ฐานแตะแท่น
  statue(g, C, o);
}
/** องค์อย่างเดียว (ผู้เรียก save ไว้แล้ว) */
function statue(g, C, o) {
  const X = (x) => C.px + C.S * (x - C.ox), Y = (z) => C.py - C.S * (z - .85);
  if (o.blur) g.filter = `blur(${o.blur}px)`;
  const l = { key: [-.72, -.42, .55], k: 1.22, rim: [.9, -.15, .25], r: .50, amb: .060, gloss: 1.1, ...o.light };
  gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const w = BASE.ar * C.S;
  gl.uniform4f(U.box, X(0) - w / 2, Y(1 - BASE.drop), w, C.S);
  gl.uniform2f(U.par, C.ox * .13 / C.c / BASE.ar, 0);
  gl.uniform3f(U.key, ...l.key); gl.uniform3f(U.rim, ...l.rim); gl.uniform3f(U.amb, l.amb * 1.15, l.amb * .72, l.amb * .62);
  gl.uniform4f(U.kc, ...(l.kc || (o.scene ? MOOD.amber : M).kc), l.k); gl.uniform4f(U.rc, ...(l.rc || (o.scene ? MOOD.amber : M).rc), l.r); gl.uniform1f(U.gloss, l.gloss); gl.uniform1f(U.con, 1 + ((E.con || 1) - 1) * lerp(.40, 1, clamp((C.S / H - .55) / .6))); gl.uniform1f(U.uL, E.lift || .60); gl.uniform4f(U.wrap, ...(o.scene ? l.wrap || [.42, .30, .20, .75] : [0, 0, 0, 0])); gl.uniform2f(U.fall, ...(o.fall || [5000, 6000]));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  g.drawImage(GLC, 0, 0); g.restore();
}

/** ฉากประกอบเรื่องเต็มจอ  view = มุมครอปและทิศเลื่อน [zoom0, zoom1, dx0, dx1, dy0, dy1] (หน่วยเป็นสัดส่วนจอ) */
const VIEWS = { know: [1.07, 1.15, 0, -.013, 0, -.007], open: [1.30, 1.18, .02, -.02, -.05, -.02] };
function seq(g, RIP, f, x, y, w, h) { // เฟรมที่ f (ทศนิยมได้ ใช้ซ้อนสองเฟรมติดกัน)
  f = clamp(f, 0, RIP.length - 1.001); const i = Math.floor(f);
  g.drawImage(RIP[i], x, y, w, h); g.globalAlpha = f - i; g.drawImage(RIP[i + 1], x, y, w, h); g.globalAlpha = 1;
}
function prop(g, t, t0, t1, view = 'know') {
  const { P: PROP, I: IM, RIP } = SC[view], v = (E.views || {})[view] || (PROP.views || {})[view] || VIEWS[view], k = seg(t, t0, t1), z = lerp(v[0], v[1], k), w = W * z, h = H * z;
  const lim = (z - 1) / 2, x = (W - w) / 2 + clamp(lerp(v[2], v[3], k), -lim, lim) * W, y = (H - h) / 2 + clamp(lerp(v[4], v[5], k), -lim, lim) * H;
  g.save(); g.imageSmoothingQuality = 'high'; if (E.flip !== undefined && FLIP(view)) { g.translate(W, 0); g.scale(-1, 1); }
  const f = (t - t0) * PROP.fps;
  if (PROP.full) seq(g, RIP, f, x, y, w, h);
  else {
    g.drawImage(IM.prop, x, y, w, h);
    if (IM.propB) { g.globalAlpha = ease(view === 'know' ? k : k * .5); g.drawImage(IM.propB, x, y, w, h); g.globalAlpha = 1; } // แสงเคลื่อนช้า ๆ
    if (RIP.length) {
      const [x0, y0, x1, y1] = PROP.box; rcx.globalCompositeOperation = 'source-over'; rcx.clearRect(0, 0, W, H); seq(rcx, RIP, f, x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H);
      rcx.globalCompositeOperation = 'destination-in'; rcx.filter = 'blur(7px)'; rcx.beginPath(); rcx.ellipse(...PROP.ellipse.map((q, j) => q * [W, H, W, H][j]), 0, 0, 7); rcx.fill(); rcx.filter = 'none';
      g.drawImage(RC, x, y, w, h);
    }
  }
  if (PROP.sun) { // แสงฟุ้งรอบดวงอาทิตย์ และทางแสงบนผิวน้ำ
    const X = x + PROP.sun[0] * w, Y = y + PROP.sun[1] * h; g.globalCompositeOperation = 'screen';
    let q = g.createRadialGradient(X, Y, 0, X, Y, W * .62); q.addColorStop(0, 'rgba(255,226,170,.95)'); q.addColorStop(.09, 'rgba(255,196,116,.62)'); q.addColorStop(.35, 'rgba(236,132,56,.24)'); q.addColorStop(1, 'rgba(160,60,20,0)');
    g.fillStyle = q; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'color-dodge';
    q = g.createLinearGradient(0, Y + h * .03, 0, Y + h * .40); q.addColorStop(0, 'rgba(168,160,150,.85)'); q.addColorStop(1, 'rgba(120,112,104,0)'); g.fillStyle = q; g.filter = 'blur(26px)';
    g.beginPath(); g.moveTo(X - W * .05, Y + h * .025); g.lineTo(X + W * .05, Y + h * .025); g.lineTo(X + W * .20, Y + h * .40); g.lineTo(X - W * .20, Y + h * .40); g.fill(); g.filter = 'none'; g.globalCompositeOperation = 'source-over';
  }
  if (PROP.sun && (E.seaNight || (E.hours && view === 'know'))) {
    const n = E.seaNight ? 1 : ease(seg(k, .16, .40)) * (1 - ease(seg(k, .66, .88))), m = E.seaNight ? 0 : ease(seg(k, .68, .90));
    g.globalCompositeOperation = 'saturation'; g.fillStyle = `rgba(110,110,112,${.82 * n + .35 * m})`; g.fillRect(-W, 0, W * 3, H);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgba(74,104,176,${.90 * n})`; g.fillRect(-W, 0, W * 3, H); g.fillStyle = `rgba(255,214,206,${.6 * m})`; g.fillRect(-W, 0, W * 3, H); 
    if (n > 0) { // ดวงจันทร์นวลแทนดวงอาทิตย์ในช่วงกลางคืน
      const X = x + PROP.sun[0] * w, Y = y + PROP.sun[1] * h; g.globalCompositeOperation = 'screen'; const q = g.createRadialGradient(X, Y, 0, X, Y, W * .42);
      q.addColorStop(0, `rgba(214,224,246,${.80 * n})`); q.addColorStop(.20, `rgba(206,218,244,${.74 * n})`); q.addColorStop(.225, `rgba(130,156,214,${.26 * n})`); q.addColorStop(1, 'rgba(60,84,150,0)'); g.fillStyle = q; g.fillRect(-W, 0, W * 3, H);
    }
    g.globalCompositeOperation = 'source-over';
  }
  if (PROP.moon) { // เงาจันทร์: เกลี่ยขอบให้นุ่ม ผิวน้ำสีน้ำเงินรับแสง และแสงเรื่อรอบเงา
    g.globalCompositeOperation = 'lighten'; g.filter = 'blur(16px)'; g.globalAlpha = .55; seq(g, RIP, f, x, y, w, h); g.filter = 'none'; g.globalAlpha = 1;
    const X = x + .5 * w, Y = y + .555 * h; g.globalCompositeOperation = 'screen';
    g.save(); g.translate(X, Y); g.scale(1, 1.25); let q = g.createRadialGradient(0, 0, W * .10, 0, 0, W * .95); q.addColorStop(0, 'rgba(96,132,214,.42)'); q.addColorStop(.45, 'rgba(48,78,150,.34)'); q.addColorStop(1, 'rgba(14,26,58,.22)'); g.fillStyle = q; g.fillRect(-W * 1.5, -H, W * 3, H * 2); g.restore();
    for (let i = 0; i < 46; i++) { // ริ้วแสงบาง ๆ บนผิวน้ำ
      const a = Math.sin(i * 91.7) * 9341.13, b = Math.sin(i * 47.3) * 7712.7, u = a - Math.floor(a), v = b - Math.floor(b), yy = H * (.40 + .60 * v), ww = W * (.05 + .16 * u) * (.5 + v), al = .08 * (.5 + .5 * Math.sin(t * (.8 + u) + i * 1.7));
      const c = W * (.5 + (u - .5) * 1.1 + .012 * Math.sin(t * .6 + i)), e = g.createRadialGradient(0, 0, 0, 0, 0, ww); e.addColorStop(0, `rgba(170,196,246,${al})`); e.addColorStop(1, 'rgba(120,150,220,0)'); g.save(); g.translate(c, yy); g.scale(1, .035 + .02 * v); g.fillStyle = e; g.fillRect(-ww, -ww, ww * 2, ww * 2); g.restore();
    }
    g.globalCompositeOperation = 'source-over';
  }
  if (PROP.dust) dust(g, t);
  g.restore();
  if (PROP.scrim) scrim(g, 1080, 60, PROP.scrim);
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

/** ภาพหน้าตำหนักจริง ทั้งภาพกว้างเต็มจอ บนผนังห้องที่หลุดโฟกัส */
const EXT = [490, 0];
function exterior(g, t, t0, t1) {
  const k = seg(t, t0, t1), iw = IM.ext.width, ih = IM.ext.height, y0 = EXT[0], h0 = 720, z = lerp(1.0, 1.07, ease(k)), sh = Math.min(ih, iw * h0 / W) / z, sw = sh * W / h0, sx = (iw - sw) / 2, sy = (ih - sh) * .10;
  bgx.filter = 'blur(7px)'; bgx.drawImage(IM.bg, -W / 4 * .5, -H / 4 * lerp(.42, .36, k), W / 4 * 2, H / 4 * 2); bgx.filter = 'none';
  g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(BGC, 0, 0, W, H); g.fillStyle = 'rgba(12,3,2,.62)'; g.fillRect(0, 0, W, H);
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 60; g.shadowOffsetY = 18; g.fillStyle = '#0c0302'; g.fillRect(0, y0, W, h0); g.shadowColor = 'transparent';
  g.drawImage(IM.ext, sx, sy, sw, sh, 0, y0, W, h0);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(246,222,192)'; g.fillRect(0, y0, W, h0); g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,120,112,.26)'; g.fillRect(0, y0, W, h0); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#b98a3c'; g.fillRect(0, y0 - 6, W, 5); g.fillRect(0, y0 + h0 + 1, W, 5); g.restore();
}

function scrim(g, y0, y1, a, col = DK) { // แถบมืดไล่เฉดใต้ข้อความ
  const s = g.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, `rgba(${col},0)`); s.addColorStop(.45, `rgba(${col},${a * .8})`); s.addColorStop(1, `rgba(${col},${a})`);
  g.fillStyle = s; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); if (y1 >= H) return; if (y1 > y0) { g.fillStyle = `rgba(${col},${a})`; g.fillRect(0, y1, W, H - y1); }
}
function finish(t) { // ขอบมืดแบบเลนส์ และเกรนฟิล์มบาง ๆ ให้ภาพถ่ายกับฉากเรนเดอร์เป็นเนื้อเดียวกัน
  const g = cx.createRadialGradient(540, 900, 620, 540, 960, 1260); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(6,1,0,.42)');
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  const f = Math.round(t * FPS); cx.save(); cx.globalCompositeOperation = 'overlay'; cx.globalAlpha = .055;
  cx.drawImage(GRAIN, -((f * 97) % 256), -((f * 61) % 256)); cx.restore();
}

const HOOK = () => E.hook.flatMap((s, i) => s.split('|').map((q) => [q, i])).map(([s, i]) => ({   // | = จุดแบ่งบรรทัดตามวลี
   text: num(s), fam: 'tri', w: 600, size: (E.hookSize || [100, 80])[i ? 1 : 0], color: i ? gold : cream }));
const MEAN = () => [
    { text: E.meaning.label, fam: 'plex', w: 500, size: 64, color: gold, track: 2 },
    ...E.meaning.lines.map((s, i) => ({ text: num(s), fam: 'tri', w: 600, size: E.meaning.size || 74, color: cream, gapBefore: i ? 0 : 8 })),
  ];
const FU = (E.face[0] - .5) * BASE.ar, FZ = () => 1 - BASE.drop - E.face[1];
const HU = (E.hand[0] - .5) * BASE.ar, HZ = () => 1 - BASE.drop - E.hand[1];
let K;
// ฉากประกอบเรื่อง (clips/scene/props.py)  full = เฟรมเต็มจอ, b = มีภาพแสงอีกทิศ, low = มีวัตถุไว้วางหน้าองค์ตอนเปิด
const PROPS = {
  willow: { low: 1, frames: 105, fps: 15, box: [.04, .40, .92, .74], ellipse: [.457, .611, .355, .087], views: { know: [1.22, 1.26, 0, -.013, .10, .09] } },
  sea: { side: 1, light: { k: 1.18, r: 1.7, rc: [1, .52, .22], kc: [1, .83, .62], amb: .15, wrap: [1, .52, .20, .85] }, sun: [.675, .385], full: 1, frames: 90, fps: 12, views: { open: [1.36, 1.28, .02, -.02, .17, .13], know: [1.20, 1.28, 0, -.02, .09, .12] } }, lake: { full: 1, frames: 72, fps: 9.7, scrim: .5, light: { kc: [1, .93, .86], rc: [.80, .84, 1], wrap: [.34, .33, .36, .6] }, views: { open: [1.36, 1.28, .02, -.02, .18, .14], know: [1.34, 1.26, 0, -.013, .17, .13] } }, moon: { full: 1, moon: 1, frames: 72, fps: 9.7, views: { know: [1.24, 1.16, 0, 0, .06, .05] } }, falls: { full: 1, frames: 60, fps: 8 }, silk: { dim: .58, light: { k: 1.4, amb: .16 }, full: 1, frames: 48, fps: 6.4 },
  clouds: { side: 1, dim: .46, full: 1, frames: 24, fps: 3.2, light: { kc: [1, .93, .82], rc: [1, .82, .60], wrap: [.40, .33, .30, .6] } }, lotus: { full: 1, low: 1, lowY: 300, views: { know: [1.2, 1.12, 0, 0, .09, .06] }, frames: 60, fps: 8 }, leaves: { full: 1, low: 1, frames: 48, fps: 6.4 },
  rays: { side: 1, dust: 1, light: { r: 1.5, rc: [1, .80, .56], wrap: [.34, .25, .16, .7] } }, scroll: { b: 1, low: 1 }, clam: { low: 1, lowY: -170, views: { know: [1.14, 1.2, 0, 0, -.03, -.05] } }, basket: { b: 1, low: 1, lowZ: .62, lowX: 400, lowY: 60 },
};
const FLIP = (view) => Array.isArray(E.flip) ? E.flip[view === 'know' ? 1 : 0] : E.flip;
const SC = {}; for (const [v, n] of [['open', E.prop], ['know', E.prop2 || E.prop]]) SC[v] = { n, P: PROPS[n], I: {}, RIP: [] };
const PROP = SC.open.P;
function keys() {
  const f = FZ(), h = HZ(), mz = Math.min(h, f - .02);
  const tw = clamp(.50 / BASE.ar, .80, 1);
  const wide = Math.max(1, BASE.ar / .62); // องค์กว้างมาก (ทรงสิงห์) ถอยกล้องให้เห็นครบ
  const dy = 40 + Math.max(0, wrapLines(HOOK(), undefined).length - 3) * 80;     // ข้อความเปิดเกินสามบรรทัด เลื่อนองค์ลงให้พ้น
  const md = Math.max(0, wrapLines(MEAN(), undefined).length - 3) * 85;
  K = {
    hook: E.hookKeys ? E.hookKeys : [[0, FU, f, 585, 1000 + dy, 1270, 2.6, -.22], [2.0, FU, f, 560, 965 + dy, 1440 - dy * .5, 2.4, -.08], [7.4, FU, f, 540, 925 + dy, 1600 - dy, 2.15, .06]],
    main: [...(E.noBase ? [[6.6, 0, .55, 540, 640, 1130, 2.7, -.16], [12.4, 0, .55, 540, 640, 1190, 2.5, .02]] : [[6.6, 0, 0, 540, 926, 815, 3.15, -.20], [12.4, 0, 0, 540, 934, 850, 2.9, .02]]), [14.4, FU * tw, f, 520, 1000 + md, 2050 * tw, 1.75, .02], [19.9, FU * tw, f, 560, 960 + md, 2240 * tw, 1.6, .16]],
    hand: [[26.0, lerp(HU, FU, .5), mz, 520, 590, 1840 * tw, 1.9, -.20], [29.7, lerp(HU, FU, .5), mz, 540, 580, 1930 * tw, 1.8, -.10], [31.1, FU, f, 540, 560, 2160 * tw, 1.7, .0], [36, FU, f, 540, 550, 2260 * tw, 1.62, .08]],
    end: E.noBase ? [[40.2, 0, .55, 540, 1120, 960, 3.2, .20], [45, 0, .55, 540, 1070, 1080, 2.8, -.10]] : [[40.2, 0, 0, 540, 1400, 770, 3.4, .24], [45, 0, 0, 540, 1410, 890 / wide, 2.85, -.12]],
  };
}
// ภาพของแต่ละฉาก (ยังไม่มีข้อความ)
const SHOTS = [];
const side = () => (SC.open.P.side || -1) * (FLIP('open') ? -1 : 1);   // ด้านที่แสงของฉากเปิดมา
const heroShot = (g, t) => {
  if (E.openHall) { // เปิดในห้องบนแท่น เห็นถึงฐาน
    const up = 1 - Math.pow(1 - seg(t, 0, 2.6), 2.2);
    hall(g, t, camAt(K.hook, t), { bgBlur: 5, bgDim: .18, light: { key: [lerp(-1.1, -.55, up), -.36, lerp(.34, .62, up)], k: lerp(1.16, 1.28, up), rim: [.9, -.2, .1], r: 1.0 } });
    scrim(g, 900, 0, .62); return;
  }
  if (!SC.open.I.low) { // องค์อยู่หน้าฉากประกอบเรื่องตั้งแต่เฟรมแรก แสงมาจากด้านเดียวกับฉาก
    const d = side(), up = 1 - Math.pow(1 - seg(t, 0, 2.6), 2.2), L = SC.open.P.light || {};
    hall(g, t, camAt(K.hook, t), { scene: (q) => prop(q, t, 0, 7.4, 'open'), bgBlur: SC.open.P.sun ? lerp(8, 13, ease(seg(t, .3, 2.2))) : lerp(2.5, 6, ease(seg(t, .3, 2.2))), bgDim: SC.open.P.dim ?? (SC.open.P.sun ? 0 : .10),
      light: { key: [d * lerp(1.3, .62, up), -.34, lerp(.36, .62, up)], k: lerp(1.16, 1.26, up), rim: [d * .75, -.3, -.12], r: 1.2, amb: .075, ...L, ...(E.seaNight ? { kc: [.90, .95, 1], rc: [.50, .70, 1], wrap: [.26, .36, .62, .7] } : {}) } });
    scrim(g, 900, 0, .60); scrim(g, SC.open.P.sun ? 1180 : 1420, 1960, SC.open.P.sun ? .88 : .55, '10,3,2'); return;
  }
  const f = ease(seg(t, .5, 1.9)), up = 1 - Math.pow(1 - seg(t, 0, 2.8), 2); // ปรับโฟกัสจากวัตถุด้านหน้าไปที่องค์ พร้อมแสงค่อย ๆ สว่าง
  hall(g, t, camAt(K.hook, t), { bgBlur: 14, blur: lerp(1.4, 0, f), bgDim: lerp(.45, .25, up), light: { key: [lerp(-.95, -.65, up), -.38, lerp(.34, .58, up)], k: lerp(1.14, 1.30, up), r: lerp(1.0, .8, up), amb: .055 } });
  const z = lerp(1.02, 1.16, seg(t, 0, 7.2)) * (SC.open.P.lowZ || 1), w = W * z, h = H * z, lo = SC.open.P.lowY || 0; g.save();
  const lb = SC.open.P.lowZ ? 4 : 9; if (f > .01) g.filter = `blur(${lerp(0, lb, f)}px)`;
  for (let n = f > .01 ? 2 : 1; n--;) g.drawImage(SC.open.I.low, 540 + (SC.open.P.lowX || 0) - w / 2 + lerp(20, -50, seg(t, 0, 7.2)), lo + lerp(600, 700, seg(t, 0, 7.2)) - (h - H) * .5, w, h); g.restore();
  scrim(g, 900, 0, .62);
};
const nb = !!E.noBase;
SHOTS.push(
  [0, 7.0, heroShot],
  [7.0, 19.5, (g, t) => { const n = ease(seg(t, 12.4, 14.4));
    hall(g, t, camAt(K.main, t), { bgBlur: lerp(0, 13, n), bgDim: .22 * n, fall: nb && n < 1 ? [lerp(840, 2600, n), lerp(1250, 3000, n)] : null, light: { key: [lerp(-.95, .35, seg(t, 7, 19.5)), -.42, .52], rim: [lerp(.9, -.9, ease(seg(t, 11.5, 16))), -.15, .1], k: 1.2, r: .95 } });
    if (n) scrim(g, 860, 0, .60 * n); }],
  [19.5, 26.3, (g, t) => { prop(g, t, 19.3, 26.6); scrim(g, 1000, 0, .60); }],
  [26.3, 35.5, (g, t) => { const n = ease(seg(t, 29.7, 31.1));
    hall(g, t, camAt(K.hand, t), { bgBlur: lerp(11, 15, n), bgDim: lerp(.12, .30, n), fall: [610, 1020], light: { key: [lerp(-1.0, -.2, seg(t, 26.3, 34.5)), -.5, .5], k: lerp(1.24, 1.32, n), r: .95, amb: .05 } });
    scrim(g, 740, 1130, .42); }],
  [35.5, 40.6, (g, t) => exterior(g, t, 35.2, 40.9)],
  [40.6, DUR, (g, t) => { hall(g, t, camAt(K.end, t), { fall: nb ? [1240, 1700] : null, light: { key: [lerp(-1.0, -.45, seg(t, 40.6, DUR)), -.42, lerp(.3, .58, seg(t, 40.6, 43))], k: 1.2, r: 1.0 } }); scrim(g, 700, 0, .72); }],
);
const XF = .5; // หรี่ไฟสั้น ๆ ระหว่างฉาก ไม่ซ้อนภาพ เพราะองค์จะดูโปร่งและมีสิ่งอื่นพาดพระพักตร์

// ขนาดคำอธิษฐาน: ย่อให้บรรทัดยาวสุดอยู่ในแนว ไม่ให้คำท้ายตกบรรทัด
let PS = 68;
function fitPrayer() { // สองบรรทัดพอดีแนวได้ก็ย่อ (ไม่ต่ำกว่า 58) ถ้ายังยาวกว่านั้นปล่อยให้แบ่งบรรทัด
  cx.font = font({ fam: 'tri', w: 600, size: 100 }); const m = Math.max(...E.prayer.map((q, i, a) => cx.measureText((i ? '' : '“') + num(q) + (i === a.length - 1 ? '”' : '')).width));
  const f = Math.floor(812 / m * 100); PS = f >= 58 ? Math.min(68, f) : 68;
}

function render(t) {
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.filter = 'none';
  let i = SHOTS.findIndex((s) => t < s[1]); if (i < 0) i = SHOTS.length - 1;
  SHOTS[i][2](cx, t);
  const d = Math.max(i < SHOTS.length - 1 ? seg(t, SHOTS[i][1] - XF / 2, SHOTS[i][1]) : 0, i ? 1 - seg(t, SHOTS[i][0], SHOTS[i][0] + XF / 2) : 0);
  if (d > 0) { cx.fillStyle = `rgba(${DK},${ease(d)})`; cx.fillRect(0, 0, W, H); }
  finish(t);

  const no = num(E.no), all = num('๓๓'), th = (s) => num(s);
  seriesTag(clamp(1 - seg(t, 6.0, 6.5)), 196, `ปางที่ ${no} ใน ${all} ปาง`);
  block(t, HOOK(), 540, 262, 0, 6.3, { instant: true });
  block(t, [
    { text: E.name, fam: 'tri', w: 600, size: E.nameSize || 104, color: cream, gapBefore: 0 },
    { text: E.zh, fam: 'tc', w: 700, size: 108, color: bright, gapBefore: 4, lh: 128 },
    { text: E.reading, fam: 'plex', w: 500, size: 66, color: gold },
  ], 540, 1196, 7.3, 12.2);
  block(t, MEAN(), 540, 190, 14.0, 19.0);
  block(t, [
    { text: 'รู้ไหม', fam: 'plex', w: 500, size: 64, color: gold, track: 2 },
    ...E.know.map((s, i) => ({ text: th(s), fam: 'tri', w: 600, size: E.knowSize || 68, color: cream, gapBefore: i ? 0 : 6 })),
  ], 540, 180, 19.9, 25.8);
  block(t, [
    { text: 'ตามธรรมเนียมของตำหนัก', fam: 'tri', w: 600, size: 66, color: cream },
    { text: 'ปางนี้อยู่ในหมวด', fam: 'tri', w: 600, size: 66, color: cream },
  ], 540, 940, 26.7, 29.8);
  const n = E.wishes.length; E.wishes.forEach((w, i) => chip(t, w, 540 + (i - (n - 1) / 2) * 330, 1218, 27.3 + i * .15, 29.8));
  if (E.note) block(t, [{ text: E.note, fam: 'plex', w: 500, size: 62, color: gold }], 540, 1305, 27.2, 29.8, { maxW: 780 });
  block(t, [
    { text: 'คำอธิษฐานตามธรรมเนียมตำหนัก', fam: 'plex', w: 500, size: 56, color: gold },
    ...E.prayer.map((s, i, arr) => ({ text: (i ? '' : '“') + th(s) + (i === arr.length - 1 ? '”' : ''), fam: 'tri', w: 600, size: PS, color: cream, gapBefore: i ? 0 : 8 })),
    ...(E.note ? [{ text: E.note, fam: 'plex', w: 500, size: 60, color: gold, gapBefore: 22 }] : []),
  ], 540, 925, 30.3, 35.1, { maxW: 815 });
  block(t, [
    { text: 'ตำหนักผู่โถวเจ้าแม่กวนอิม', fam: 'tri', w: 600, size: 76, color: cream },
    { text: '普陀觀音堂', fam: 'tc', w: 700, size: 100, color: bright, gapBefore: 8, lh: 132 },
  ], 540, 222, 35.7, 40.2);
  block(t, [
    { text: 'ถนนพุทธมณฑลสาย 2', fam: 'plex', w: 500, size: 64, color: gold },
    { text: 'ไม่จุดธูปเทียน', fam: 'tri', w: 600, size: 64, color: cream, gapBefore: 10 },
    { text: 'กราบด้วยการพนมมือ', fam: 'tri', w: 600, size: 64, color: cream },
  ], 540, 1244, 35.9, 40.2);
  seriesTag(outQ(seg(t, 40.8, 41.3)), 196, `${all} ปางเจ้าแม่กวนอิม`);
  block(t, [
    { text: 'อ่านเรื่องเต็มของปางนี้', fam: 'plex', w: 500, size: 64, color: gold },
    { text: 'putuoguanyin.com', fam: 'tri', w: 600, size: 92, color: cream, gapBefore: 6 },
  ], 540, 252, 41.0, 99);
  const f = seg(t, DUR - .6, DUR); if (f > 0) { cx.fillStyle = `rgba(14,3,2,${inOut(f) * .45})`; cx.fillRect(0, 0, W, H); }
}

window.TAG_SIZE = 62; window.DUR = DUR; window.FPS = FPS; window.render = render;
window.READY = (async () => {
  const S = '../scene/assets/', src = { statue: 'assets/statue.webp', relief: 'assets/relief.png', table: 'assets/table.webp', bg: S + 'hall-bg.webp', ext: '../../photos-src/shrine-exterior.jpg' };
  if (E.noBase) delete src.table;
  await Promise.all(Object.entries(src).map(async ([k, v]) => { IM[k] = await img(v); }));
  if (M.f) for (const k of ['bg', 'table']) if (IM[k]) { // เปลี่ยนสีแสงของห้องและแท่นพร้อมกัน
    const im = IM[k], c = mk(im.width, im.height), q = c.getContext('2d'); q.filter = M.f; q.drawImage(im, 0, 0); q.filter = 'none';
    q.globalCompositeOperation = 'multiply'; q.fillStyle = M.mul; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0); IM[k] = c;
  }
  for (const [v, c] of Object.entries(SC)) {
    if (v === 'know' && c.n === SC.open.n) { Object.assign(c.I, SC.open.I); c.RIP = SC.open.RIP; continue; }
    const { n, P } = c, useLow = v === 'open' && P.low;
    if (useLow) { c.I.low = await img(`${S}${n}-low.webp`); if (E.prop2) continue; }
    if (!P.full) c.I.prop = await img(`${S}${n}.webp`); if (P.b) c.I.propB = await img(`${S}${n}-b.webp`);
    c.RIP = await Promise.all(Array.from({ length: P.frames || 0 }, (_, i) => img(`${S}${n}-seq/${String(i).padStart(3, '0')}.webp`)));
  }
  BASE.ar = IM.statue.width / IM.statue.height; if (E.base) { [BASE.br, BASE.bd, BASE.bx] = E.base; BASE.drop = .85 * 3 / (3 - BASE.bd) - .85; }
  const gc = mk(W + 256, H + 256), gg = gc.getContext('2d'), id = gg.createImageData(gc.width, gc.height); let s = 1234567;
  for (let i = 0; i < id.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const v = (s >> 16) & 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  gg.putImageData(id, 0, 0); GRAIN = gc;
  glInit(); await loadFonts(); keys(); fitPrayer(); render(0); return true;
})();

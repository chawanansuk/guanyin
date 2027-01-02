# ตัดต่อคลิปเดินชมตำหนัก 9:16 (1080×1920, 30 เฟรม/วิ)
#   1) python3 scripts/edit-tour-photos.py                                   ภาพนิ่งที่แต่งแล้ว
#   2) python3 scripts/edit-tour-film.py 6527 0 210 <งาน>/a.mp4              เดินผ่านประตู
#      python3 scripts/edit-tour-film.py 6528 96 340 <งาน>/b.mp4             ลานบัวถึงหน้าแท่น
#   3) node scripts/tour-film-titles.mjs <งาน>/t                             ตัวหนังสือ
#   4) python3 scripts/build-tour-film.py <งาน> <ออก.mp4> [--still วินาที,...] [--part a b]
# เปิดเรื่อง: ภาพหน้าอาคาร → ประตูเปิด → ทะลุเข้าเฟรมแรกของคลิปจริง (จับคู่กรอบประตู ป้าย และกลอนคู่ให้ทับกัน)
# คลิปต้นฉบับ 24 เฟรม/วิ เล่นที่ 30 จึงเร็วขึ้น 1.25 เท่าพอดีและได้ทุกเฟรม
import json, subprocess, sys
from pathlib import Path
import cv2, numpy as np

ROOT = Path(__file__).resolve().parent.parent; W, H, FPS, X = 1080, 1920, 30, .5; META = json.loads((ROOT / 'src/data/tour-photos.json').read_text())
work, out = Path(sys.argv[1]), sys.argv[2]
def photo(n): m = META[n]; return cv2.imread(str(ROOT / f"public/images/tour/{n}-{m['widths'][-1]}.{m['v']}.webp"))
def clamp(x): return min(1., max(0., x))
def ease(x): x = clamp(x); return x * x * (3 - 2 * x)
def sm(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def mix(a, b, k): return cv2.addWeighted(a, 1 - k, b, k, 0) if 0 < k < 1 else (b if k >= 1 else a)
def over(f, g, m): return (f * (1 - m[..., None]) + g * m[..., None] + .5).astype(np.uint8)


class Clip:
    def __init__(s, name, n): s.cap = cv2.VideoCapture(str(work / f'{name}.mp4')); s.n, s.at, s.dur = n, -1, n / FPS
    def frame(s, t):
        i = max(0, min(s.n - 1, int(t * FPS + .5)))
        if i not in (s.at, s.at + 1): s.cap.set(cv2.CAP_PROP_POS_FRAMES, i); s.at = i - 1
        if i == s.at + 1: _, s.img = s.cap.read(); s.at = i
        return s.img


class Gate:
    """หน้าอาคาร ประตูเปิด แล้วทะลุเข้าไป"""
    dur = 4.8
    # จุดเดียวกันบนภาพหน้าอาคารกับเฟรมแรกของคลิปดิบ 540×960: ป้ายเหนือประตู กรอบประตู กลอนคู่ซ้ายขวา
    EXT = [(461.1, 338.4), (614.6, 338.4), (614, 368.4), (460.9, 368.7), (461.7, 375.6), (613.1, 375.6), (458, 567.9), (614, 567.9), (430.6, 374.7), (447.4, 374.7), (426.9, 509.9), (444.6, 509.9), (627.7, 375.3), (644.3, 375.3), (628.6, 510.1), (646, 510.1)]
    RAW = [(86, 161.3), (445.5, 150.8), (448.8, 219.7), (84.6, 229.6), (83.3, 242.7), (450.8, 234.2), (72.8, 689.6), (471.1, 688.9), (15.1, 244.7), (53.8, 244.7), (4.6, 553.7), (45.3, 553.7), (481, 234.8), (521, 234.2), (497.4, 550.4), (538, 550.4)]
    HOLE = [(232.3, 552.3), (838.6, 549.7), (872.7, 1325.3), (223.1, 1322.7)]                # ช่องประตูบนเฟรมแรก
    LEAF = [[(472, 387.3), (536.9, 387.3), (536.9, 559.3), (470.9, 559.3)], [(600.6, 387.3), (536.9, 387.3), (536.9, 559.3), (601.7, 559.3)]]

    def __init__(s, clip):
        e = cv2.imread(str(ROOT / 'photos-src/shrine-exterior.jpg')); h, w = e.shape[:2]; s.top = 700; s.bot = 1300
        sky = cv2.GaussianBlur(np.repeat(e[:6].mean(0, keepdims=True), 8, 0).astype(np.float32), (0, 0), 160)[:1]; u = np.linspace(1, 0, s.top)[:, None, None]; sky = sky * (1 - .42 * u) + np.float32([150, 88, 40]) * (.42 * u)      # ท้องฟ้าต่อขึ้นไป
        v = np.linspace(0, 1, s.bot)[:, None, None]; low = (np.float32([20, 14, 62]) * (1 - v) + np.float32([12, 8, 34]) * v) * np.ones((1, w, 1), np.float32); e = e.astype(np.float32); d = sm(h - 150, h - 2, np.arange(h))[:, None, None]; e = e * (1 - d) + low[:1] * d      # ลานหน้าอาคารละลายเป็นพื้นแดงเข้ม ที่วางชื่อตำหนัก
        big = np.vstack([np.repeat(sky, 1, 0) if sky.shape[0] == s.top else sky, e.astype(np.float32), low]); k = np.ones(big.shape[0], np.float32)
        y = np.arange(big.shape[0]); a = sm(s.top + 9, s.top - 1, y)[:, None, None]; big = big * (1 - a) + cv2.GaussianBlur(big, (0, 0), 7) * a
        hsv = cv2.cvtColor((big / 255).astype(np.float32), cv2.COLOR_BGR2HSV); hsv[..., 1] *= .86; s.ext = np.clip(cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR) * 255, 0, 255).astype(np.uint8); s.w = w
        s.first = clip.frame(0).copy(); raw = cv2.resize(next(iter([cv2.VideoCapture(str(ROOT / 'photos-src/tour/6527.mp4')).read()[1]])), (W, H), interpolation=cv2.INTER_CUBIC)
        f = cv2.SIFT_create(3000); g = lambda i: cv2.cvtColor(i, cv2.COLOR_BGR2GRAY); ka, da = f.detectAndCompute(g(raw), None); kb, db = f.detectAndCompute(g(s.first), None); m = [p for p, q in cv2.BFMatcher().knnMatch(da, db, k=2) if p.distance < .7 * q.distance]
        A, _ = cv2.estimateAffinePartial2D(np.float32([ka[p.queryIdx].pt for p in m]), np.float32([kb[p.trainIdx].pt for p in m]), method=cv2.RANSAC, ransacReprojThreshold=2); A = np.vstack([A, [0, 0, 1]])
        ext = np.float32(s.EXT) + np.float32([0, s.top]); Hm, _ = cv2.findHomography(ext, cv2.perspectiveTransform((np.float32(s.RAW) * 2 + .5)[None], A)[0], 0); s.H = Hm / Hm[2, 2]; s.Hi = np.linalg.inv(s.H)
        d = cv2.perspectiveTransform(ext[None], s.H)[0] - cv2.perspectiveTransform((np.float32(s.RAW) * 2 + .5)[None], A)[0]; print('ประตูสองภาพเหลื่อมกันเฉลี่ย', round(float(np.hypot(*d.T).mean()), 1), 'พิกเซล')
        s.hole = np.zeros((H, W), np.uint8); cv2.fillPoly(s.hole, [np.int32(cv2.perspectiveTransform(np.float32(s.HOLE)[None], A)[0])], 255)
        z = 1.14; s.S0 = np.array([[z, 0, W / 2 - 537 * z], [0, z, 610 - (s.top + 300) * z], [0, 0, 1]]); s.s0, s.s1 = z, float(np.sqrt(abs(np.linalg.det(s.H[:2, :2]))))

    def frame(s, t):
        k = .03 * clamp(t / 2.) + .97 * ease((t - 1.6) / (s.dur - 1.6)); sc = s.s0 * (s.s1 / s.s0) ** k; w = (sc - s.s0) / (s.s1 - s.s0); M = (1 - w) * s.S0 + w * s.H
        f = cv2.warpPerspective(s.ext, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); th = np.radians(84) * ease((t - 2.) / 1.6)
        if th > 0:
            C = M @ s.Hi; inner = cv2.warpPerspective(s.first, C, (W, H), flags=cv2.INTER_AREA if sc < s.s1 * .6 else cv2.INTER_CUBIC); hole = cv2.GaussianBlur(cv2.warpPerspective(s.hole, C, (W, H)), (0, 0), 1.2).astype(np.float32) / 255
            f = over(f, (inner * (.35 + .65 * np.sin(th))).astype(np.uint8), hole); cx, cy, D = 537., s.top + 480., 620.
            if th < np.radians(83.5):
                for q in s.LEAF:
                    q = np.float32(q) + np.float32([0, s.top]); p = q.copy()
                    for i in range(4):
                        hx = q[0 if i < 2 else 3][0]; d = (q[i][0] - hx); Z = abs(d) * np.sin(th); g = D / (D + Z); p[i] = (cx + (hx + d * np.cos(th) - cx) * g, cy + (q[i][1] - cy) * g)
                    P = M @ cv2.getPerspectiveTransform(q, p); m = np.zeros(s.ext.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(q.round())], 255)
                    leaf = cv2.warpPerspective(s.ext, P, (W, H), flags=cv2.INTER_LINEAR); m = cv2.warpPerspective(m, P, (W, H), flags=cv2.INTER_LINEAR).astype(np.float32) / 255; f = over(f, (leaf * (1 - .6 * np.sin(th))).astype(np.uint8), m)
            a = ease((t - 3.0) / 1.1); r = sc / s.s1
            if a > 0:
                e = 24 + min(460., 900 * (1 - r)); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); edge = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)); mask = np.maximum(sm(0, e, edge), ease((r - .965) / .035)).astype(np.float32); m = cv2.warpPerspective(mask, C, (W, H)) * a; f = over(f, inner, m)
                if t >= s.dur - 1e-3: f = s.first.copy()
        return f


class Still:
    """ภาพนิ่งเคลื่อนช้า ๆ ระดับเศษพิกเซล p → q = (จุดกลาง x, y เป็นสัดส่วนภาพ, ความสูงกรอบเป็นสัดส่วนความสูงภาพ) · melt = ภาพละลายเป็นพื้นแดงเข้มด้านล่าง เหลือที่ให้ชื่อปาง"""
    def __init__(s, name, dur, p, q, melt=False, stops=()):
        s.stops = stops
        if stops:                                                                              # หยุดดูทีละองค์: (x) ต่อองค์ เลื่อนระหว่างองค์ราว 1 วินาที ระหว่างหยุดยังไหลช้า ๆ
            n = len(stops); move = 1.; hold = (dur - move * (n - 1)) / n; K = []
            for j, c in enumerate(stops): K += [(j * (hold + move), c - .012), (j * (hold + move) + hold, c + .012)]
            s.T = np.linspace(-.5, dur + .5, 600); x = np.interp(s.T, *zip(*K)); s.X = cv2.GaussianBlur(np.float32(x)[:, None], (0, 0), sigmaX=.01, sigmaY=.24 / (s.T[1] - s.T[0]), borderType=cv2.BORDER_REPLICATE)[:, 0]; s.cut = [j * (hold + move) - move / 2 for j in range(1, n)]
        s.img = photo(name); s.dur, s.p, s.q, s.hh = dur, p, q, 1470 if melt else H; s.a = None
        if melt:
            y = np.arange(H, dtype=np.float32); s.a = sm(1470, 1190, y)[:, None, None].astype(np.float32); u = np.clip((y - 1190) / (H - 1190), 0, 1)[:, None, None]; s.bg = (np.float32([22, 16, 74]) * (1 - u) + np.float32([12, 8, 34]) * u) * np.ones((1, W, 1), np.float32)
    def cam(s, t):
        u = clamp(t / s.dur); k = ease(u) * .35 + u * .65; x, y, v = [a + (b - a) * k for a, b in zip(s.p, s.q)]; return (float(np.interp(t, s.T, s.X)) if s.stops else x), y, v
    def spot(s, t, x): h, w = s.img.shape[:2]; c = s.cam(t); return W / 2 + (x - c[0]) * w * s.hh / (h * c[2])          # x ในภาพ → x บนจอ
    def at(s, t):
        h, w = s.img.shape[:2]; x, y, v = s.cam(t); z = s.hh / (h * v); m = np.float32([[z, 0, W / 2 - x * w * z], [0, z, s.hh / 2 - y * h * z]])
        return cv2.warpAffine(s.img, m, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
    def frame(s, t):
        f = sum(s.at(t + d / FPS).astype(np.float32) for d in (-.22, 0., .22)) / 3
        if s.a is not None: f = f * s.a + s.bg * (1 - s.a)
        return (f + .5).astype(np.uint8)


class Cards:
    """ภาพแนวนอนในกรอบทองบนพื้นแดงเข้ม ขึ้นมาทีละภาพ"""
    def __init__(s, dur, items):
        yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot((xx / W - .5) * .8, yy / H - .42); s.dur = dur; s.bg = (np.float32([26, 20, 74]) * (1 - .75 * np.clip(r / .75, 0, 1))[..., None]).astype(np.uint8); s.items = []
        for n, w, y, t0 in items: i = photo(n); s.items.append((cv2.copyMakeBorder(cv2.resize(i, (w, round(i.shape[0] * w / i.shape[1])), interpolation=cv2.INTER_AREA), 3, 3, 3, 3, cv2.BORDER_CONSTANT, value=(99, 180, 222)), y, t0))
    def frame(s, t):
        f = s.bg.copy()
        for c, y, t0 in s.items:
            k = ease((t - t0) / .9)
            if k <= 0: continue
            h, w = c.shape[:2]; m = np.float32([[1, 0, (W - w) / 2], [0, 1, y + (1 - k) * 46]]); f = over(f, cv2.warpAffine(c, m, (W, H)), cv2.warpAffine(np.ones((h, w), np.float32), m, (W, H)) * k)
        return f


a = Clip('a', 206); g = Gate(a)
row = lambda n, dur, stops, *who: (Still(n, dur, (stops[0], .5, 1), (stops[-1], .5, 1), True, stops), who)          # stops = กล้องหยุดที่ x · who = (ปาง, ตำแหน่ง x ในภาพเป็นสัดส่วน)
S = [(g, ()), (a, ()), (Clip('b', 236), ()),
     (Still('thousand-hands', 5.4, (.5, .47, .94), (.478, .37, .56)), ()), (Still('two-guanyin', 4.2, (.5, .62, .76), (.5, .47, .92)), ()),
     row('statues-l1', 4.8, (.381, .62), (27, .20), (12, .69)), row('statues-l2', 7., (.259, .51, .741), (19, .165), (9, .51), (13, .854)), row('statues-c', 3.6, (.47,), (32, .363)),
     row('statues-r1', 7., (.259, .53, .741), (29, .131), (8, .571), (3, .893)), row('statues-r2', 7., (.259, .52, .741), (4, .148), (16, .536), (31, .833)), row('statues-r3', 3.6, (.70,), (7, .75)),
     (Still('altar-lotus', 5., (.5, .33, .66), (.5, .66, .68)), ()), (Still('dragon-left', 3.6, (.40, .60, .78), (.40, .40, .78)), ()),
     (Cards(4.6, [('phoenix', 960, 190, .2), ('gold-lotus', 960, 846, .7), ('lotus-pond', 960, 1272, 1.2)]), ()), (Still('altar-kneel', 6., (.508, .43, .80), (.508, .5, .97)), ())]
start = [0.]
for i, (s, _) in enumerate(S[:-1]): start.append(start[-1] + s.dur - (0 if i == 0 else X))         # ฉากแรกต่อเข้าคลิปโดยไม่ต้องจาง
TOTAL = start[-1] + S[-1][0].dur; at = lambda n: start[n]
TITLES = [('open', -9, 2.5), ('door', at(1) + .4, at(1) + 4.6), ('walk', at(2) + 1.2, at(2) + 6.2), ('main', at(3) + .6, at(3) + 5.), ('mid', at(4) + .5, at(4) + 3.9), ('canopy', at(11) + .6, at(11) + 4.6), ('dragon', at(12) + .5, at(12) + 3.3), ('art', at(13) + 1.3, at(13) + 4.3), ('end', at(14) + .9, TOTAL + 9)]
PINS = []
for i, (s, who) in enumerate(S):                                                               # ชื่อปางเปลี่ยนเมื่อกล้องถึงกึ่งกลางระหว่างสององค์
    if not who: continue
    cut = [.3] + s.cut + [s.dur - .3]
    PINS += [(f'n{n}', start[i] + cut[j], start[i] + cut[j + 1] + .06, i, x) for j, (n, x) in enumerate(who)]
    TITLES += [(f'p{n}', start[i] + cut[j], start[i] + cut[j + 1] + .12) for j, (n, _) in enumerate(who)]
lay = {}
for n, *_ in TITLES + PINS:
    p = cv2.imread(str(work / 't' / f'{n}.png'), cv2.IMREAD_UNCHANGED); m = p[..., 3].astype(np.float32) / 255; r = np.where(m.max(1) > 0)[0]; y0, y1 = r[0], r[-1] + 1; lay[n] = (y0, y1, p[y0:y1, :, :3].astype(np.float32) * m[y0:y1, :, None], m[y0:y1, :, None])


def frame(t):
    i = max(j for j in range(len(S)) if t >= start[j] - 1e-6); f = S[i][0].frame(t - start[i])
    if i > 1 and t - start[i] < X: f = mix(S[i - 1][0].frame(t - start[i - 1]), f, ease((t - start[i]) / X))
    for n, a, b, j, x in PINS:
        k = min(ease((t - a) / .3), ease((b - t) / .3)) * (1 if j <= 1 or t - start[j] > 0 else 0)
        if k > 0:
            y0, y1, c, m = lay[n]; px = S[j][0].spot(t - start[j], x); A = np.float32([[1, 0, px - 540], [0, 1, 0]]); c, m = cv2.warpAffine(c, A, (W, y1 - y0)), cv2.warpAffine(m, A, (W, y1 - y0))[..., None]; f = f.copy(); y = 1300; f[y:y + y1 - y0] = np.clip(f[y:y + y1 - y0] * (1 - m * k) + c * k, 0, 255).astype(np.uint8)
    for n, a, b in TITLES:
        fade = .32 if n[0] == 'p' else .6; k = min(ease((t - a) / fade), ease((b - t) / fade))
        if k > 0: y0, y1, c, m = lay[n]; f = f.copy(); f[y0:y1] = np.clip(f[y0:y1] * (1 - m * k) + c * k, 0, 255).astype(np.uint8)
    k = ease((TOTAL - t) / .9); return f if k >= 1 else (f * k).astype(np.uint8)


print('ยาว', round(TOTAL, 2), 'เริ่มฉาก', [round(x, 2) for x in start])
if '--still' in sys.argv:
    fs = [cv2.resize(frame(float(t)), (360, 640), interpolation=cv2.INTER_AREA) for t in sys.argv[-1].split(',')]; c = 8; fs += [fs[0] * 0] * (-len(fs) % c); cv2.imwrite(out, np.vstack([np.hstack(fs[i:i + c]) for i in range(0, len(fs), c)]), [1, 90]); sys.exit()
if '--part' in sys.argv: cv2.setNumThreads(1)
n0, n1 = (int(sys.argv[-2]), int(sys.argv[-1])) if '--part' in sys.argv else (0, int(TOTAL * FPS))                                # แบ่งเรนเดอร์หลายส่วนพร้อมกัน แล้วต่อด้วย concat
ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p', '-g', '30', out], stdin=subprocess.PIPE)
for i in range(n0, min(n1, int(TOTAL * FPS))): ff.stdin.write(frame(i / FPS).tobytes())
ff.stdin.close(); ff.wait()

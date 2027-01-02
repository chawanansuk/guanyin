# ลบแถบสว่าง–มืดที่ไฟส่องกะพริบทิ้งไว้บนภาพถ่าย และเกลี่ยผนังแดงด้านหลังให้เรียบ
#
# กล้องมือถืออ่านเซนเซอร์ทีละแถว แถวที่ไฟติดกับดับจึงสว่างไม่เท่ากัน แถบเป็นรูปแบบเดียวกันทั้งความกว้างภาพ
# จึงวัดรูปแบบจากค่ากลางของผิวหินในแต่ละแถว หาว่าแต่ละตำแหน่งโดนไฟแรงเท่าไร แล้วชดเชยกลับทีละแถว
# แยกแดง เขียว น้ำเงิน เพราะไฟส่องขาวกว่าไฟห้อง · ไม่วาดรายละเอียดขององค์พระเพิ่ม
import warnings
import cv2
import numpy as np

warnings.filterwarnings('ignore', 'All-NaN')
E = 3e-3


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


def stone(a):
    """ผิวหินขาวและฐานหินเทา: สีจืด ไม่ใช่ผนังแดงหรือทอง"""
    mx, mn = a.max(2), a.min(2); return (mx > .12) & ((mx - mn) / (mx + 1e-4) < .42)


def deband(bgr, zones, half=56, far=.0):
    """zones = ช่วงแถวที่ไฟกำลังเปลี่ยน [(y0, y1), ...] คืนภาพ linear ที่แสงต่อเนื่องกัน โดยถือแถบกลาง (แสงห้องนุ่ม ๆ) เป็นหลัก"""
    a = bgr.astype(np.float32) / 255; lin = a ** 2.2; h, w = lin.shape[:2]; lg = np.log(lin + E); G = np.zeros_like(lg)
    m = cv2.erode(stone(a).astype(np.uint8), np.ones((5, 5))).astype(bool); mid = (zones[0][1] + zones[-1][0]) / 2; cols = np.arange(0, w, 16); info = []
    for y0, y1 in zones:
        d = np.diff(lg[y0:y1 + 1], axis=0); ok = m[y0:y1] & m[y0 + 1:y1 + 1]; n = y1 - y0
        med = lambda s: np.nan_to_num(np.nanmedian(np.where(ok[:, s, None], d[:, s], np.nan), axis=1))
        q = med(slice(0, w)).mean(1); q = q / q.sum()                                          # รูปแบบของแถบ รวมกันได้ 1
        C, R, M = np.zeros((n, len(cols)), np.float32), np.zeros(len(cols)), np.zeros((len(cols), 3))
        for j, x in enumerate(cols):
            x0 = slice(max(0, x - half), x + half + 1); g = med(x0); c = np.minimum(ok[:, x0].sum(1) / 30., 1)[:, None]; C[:, j] = np.cumsum(g.mean(1)); R[j] = (c[:, 0] * np.abs(q)).sum() / np.abs(q).sum()
            M[j] = (c * g * q[:, None]).sum(0) / ((c * q[:, None] ** 2).sum(0) + 1e-6)          # ความแรงของแถบ วัดจากลายริ้ว
        sg = -1 if (y0 + y1) / 2 < mid else 1; J = C[-1] * sg; good = M[R > .5] * sg; J0 = np.quantile(good.mean(1), .6); tint = np.quantile(good, .6, axis=0); tint = tint / tint.mean()
        wt = smooth(.45, .8, R) * smooth(.05, .25, J / J0) * (J < J0 * 2.3); C = C * np.minimum(1, 1.3 * J0 / np.maximum(J, 1e-3)); ker = lambda v, k=2.2: cv2.GaussianBlur(v.astype(np.float32), (0, 0), sigmaX=k, sigmaY=.01); w2 = np.repeat(wt[None], n, 0)
        cum = (ker(C * w2) + np.cumsum(q)[:, None] * J0 * sg * .05) / (ker(w2) + .05)          # ตรงที่หินน้อย ใช้ค่ากลางของทั้งภาพ
        cum = cum[..., None] * tint[None, None]                                            # สีของไฟส่องเท่ากันทั้งภาพ
        full = cv2.resize(cum.astype(np.float32), (w, n), interpolation=cv2.INTER_LINEAR); info.append([round(float(J0), 2), np.round(full[-1, ::192].mean(1), 2).tolist()])
        if (y0 + y1) / 2 < mid: G[:y0 + 1] += full[-1]; G[y0 + 1:y1 + 1] += full[-1] - full
        else: G[y0 + 1:y1 + 1] -= full; G[y1 + 1:] -= full[-1]
    return np.clip(np.exp(lg + G * (1 - far)) - E, 0, None), G, info


def destripe(lin, zones, sx=(26., 11.), sy=4.5):
    """ริ้วแนวนอนที่ยังเหลือบนผิวหินในช่วงที่ไฟเปลี่ยน: หาส่วนที่ยาวตามแนวนอนแต่สลับเร็วในแนวตั้ง แล้วหักออก"""
    lg = np.log(lin + E); h = lin.shape[0]; y = np.arange(h); w = np.zeros(h, np.float32)
    for y0, y1 in zones: w = np.maximum(w, smooth(y0 - 26, y0 - 6, y) * (1 - smooth(y1 + 6, y1 + 26, y)))
    m = cv2.erode(stone(np.clip(lin, 0, 1) ** (1 / 2.2)).astype(np.uint8), np.ones((3, 3))).astype(np.float32)
    for s in sx:
        bl = lambda v, a, b: cv2.GaussianBlur(v, (0, 0), sigmaX=a, sigmaY=b); c = bl(m, s, .01); long = bl(lg.mean(2) * m, s, .01) / (c + 1e-3); ok = smooth(.35, .7, c)
        line = (long - bl(long * ok, .01, sy) / (bl(ok, .01, sy) + 1e-3)) * ok; lg -= (np.clip(line, -.35, .35) * m * w[:, None])[..., None]
    return np.exp(lg) - E


def backdrop(lin, edge, glow, keep=(), soft=None):
    """ผนังแดงเหนือแท่น: เอาเงาและแสงวูบวาบออก เหลือไล่แสงเรียบ ๆ · edge = เส้นขอบล่างของผนัง [(x, y), ...] · keep = กรอบป้ายที่ห้ามแตะ"""
    h, w = lin.shape[:2]; b, g, r = cv2.split(lin.astype(np.float32)); rho = .86; line = np.interp(np.arange(w), *zip(*edge))
    zone = (np.arange(h)[:, None] < line[None]).astype(np.float32)
    for poly in keep: cv2.fillPoly(zone, [np.int32(poly)], 0)
    if soft:                                                                          # ช่องแคบที่ผนังต่อกับผ้าแดงด้านล่าง ให้ไล่กลืนกัน
        x0, x1, y0, sg = soft; t = (smooth(x0 - 4, x0 + 10, np.arange(w)) * (1 - smooth(x1 - 10, x1, np.arange(w))))[None] * smooth(y0, y0 + 30, np.arange(h))[:, None]; zone = (zone * (1 - t) + cv2.GaussianBlur(zone, (0, 0), sigmaX=.01, sigmaY=sg) * t).astype(np.float32)
    red = ((r > .0035) & (g < .17 * r + .0012) & (b < .20 * r + .0015)).astype(np.float32) * (zone > 0); red = cv2.morphologyEx(red, cv2.MORPH_OPEN, np.ones((5, 5))); core = cv2.erode(red, np.ones((3, 3)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(core.astype(np.uint8))                # ทิ้งหย่อมเล็กบนองค์พระ
    core = (np.r_[0, st[1:, 4]] > 1500)[lab].astype(np.float32)
    k = lambda v, s: cv2.GaussianBlur(v, (0, 0), s); W = np.dstack([b, g, r]); near = None
    for s in (3, 7, 16, 40, 120):                                                        # สีผนังใกล้ที่สุดเท่าที่หาได้
        c = k(core, s); v = k(W * core[..., None], s) / (c[..., None] + 1e-5); t = smooth(.02, .2, c)[..., None]; near = v if near is None else near * seen + v * (1 - seen)
        seen = t if s == 3 else np.maximum(seen, t)
    wht = ((r > .05) & (g > .55 * r)).astype(np.float32) * (1 - cv2.dilate(core, np.ones((9, 9)))); rho = (k(g * wht, 9) + .8e-3) / (k(r * wht, 9) + 1e-3); rho = np.clip(rho, .6, 1.05)   # สีหินข้างขอบ
    beta = np.clip((g - rho * r) / np.minimum(near[..., 1] - rho * near[..., 2], -6e-3), 0, 1)
    beta = beta * cv2.GaussianBlur(cv2.dilate(core, np.ones((7, 7))), (0, 0), .8)           # เฉพาะขอบที่ติดผนังจริง ไม่ล้ำเข้าองค์
    beta = np.where(core > 0, 1, beta) * cv2.GaussianBlur(zone, (0, 0), 1.)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); cx, cy, rx, ry, hi, lo = glow
    f = np.exp(-(((xx / w - cx) / rx) ** 2 + ((yy / h - cy) / ry) ** 2)); lum = lo + (hi - lo) * f
    new = np.dstack([lum * .030, lum * .020, lum]); noise = np.random.default_rng(3).normal(0, .012, (h, w)).astype(np.float32); new *= (1 + k(noise, .7) * 1.6)[..., None]
    return np.clip(np.dstack([b, g, r]) - beta[..., None] * near, 0, None) + beta[..., None] * new, beta


ZONES = {6518: [(366, 424), (622, 708)], 6519: [(528, 604), (722, 816)], 6520: [(522, 604), (756, 856)], 6521: [(462, 542), (748, 880)], 6522: [(512, 584), (744, 836)]}
WALL = {6517: dict(edge=[(0, 770), (1535, 752)], glow=(.5, .42, .7, .8, .30, .07)),
        6518: dict(edge=[(0, 762), (1535, 752)], glow=(.5, .42, .7, .8, .30, .07), keep=[[(975, 0), (985, 52), (1536, 92), (1536, 0)]]),
        6519: dict(edge=[(0, 742), (584, 742), (586, 832), (700, 832), (1040, 672), (1535, 655)], glow=(.45, .4, .7, .8, .30, .07), keep=[[(400, 0), (1236, 182), (1212, 0)]], soft=(586, 700, 690, 26)),
        6520: dict(edge=[(0, 760), (1535, 760)], glow=(.55, .42, .7, .8, .30, .07), keep=[[(0, 0), (0, 40), (798, 64), (798, 0)]]),
        6521: dict(edge=[(0, 748), (1535, 742)], glow=(.5, .42, .7, .8, .30, .07)),
        6522: dict(edge=[(0, 800), (1535, 790)], glow=(.45, .42, .7, .8, .30, .07), keep=[[(1368, 0), (1392, 700), (1410, 800), (1536, 800), (1536, 0)]])}

if __name__ == '__main__':
    import sys
    from pathlib import Path
    R = Path(__file__).resolve().parent.parent / 'photos-src' / 'tour'; enc = lambda v: (np.clip(v, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
    for n in map(int, sys.argv[2:]):
        im = cv2.imread(str(R / f'{n}.webp')); lin, info = (im.astype(np.float32) / 255) ** 2.2, None
        if n in ZONES: lin, G, info = deband(im, ZONES[n]); lin = destripe(lin, ZONES[n])
        cv2.imwrite(f'{sys.argv[1]}/{n}.png', enc(lin)); out, beta = backdrop(lin, **WALL[n]); cv2.imwrite(f'{sys.argv[1]}/{n}w.png', enc(out)); cv2.imwrite(f'{sys.argv[1]}/{n}b.png', (np.clip(beta, 0, 1) * 255).astype(np.uint8)); print(n, info)

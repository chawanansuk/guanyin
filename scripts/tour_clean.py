# ลบโคมไฟส่องและสายไฟที่วางบนแท่นออกจากภาพมุมกว้าง โดยหยิบลายแกะสลักข้าง ๆ หรือลายฝั่งตรงข้ามที่สมมาตรกันมาปิด
# แต่ละจุดจำกัดบริเวณที่หยิบได้ จะได้ไม่เกิดของบูชาหรือป้ายชื่อซ้ำ · ต้องใช้ opencv-contrib-python-headless
import cv2
import numpy as np


def poisson(src, dst, m):
    """เกลี่ยความสว่างและสีของส่วนที่ปะให้ต่อกับรอบข้าง"""
    P = 8; s, d, k = (cv2.copyMakeBorder(v, P, P, P, P, cv2.BORDER_REPLICATE) for v in (src, dst, m)); k[:3] = k[-3:] = 0; k[:, :3] = k[:, -3:] = 0; bx, by, bw, bh = cv2.boundingRect(k)
    o = cv2.seamlessClone(s, d, k, (bx + bw // 2, by + bh // 2), cv2.NORMAL_CLONE)[P:-P, P:-P]; return np.where(cv2.dilate(m, np.ones((3, 3)))[..., None] > 0, o, dst)


def patch(img, lane, polys, grow=5, blend=True):
    """lane = แถวของลายที่ให้หยิบได้ (รูปหลายเหลี่ยม) · polys = สิ่งที่จะลบ เฉพาะส่วนที่อยู่ในแถวนั้น"""
    h, w = img.shape[:2]; lane = np.int32(lane); x0, y0 = np.maximum(lane.min(0), 0); x1, y1 = np.minimum(lane.max(0) + 1, (w, h)); m, L = np.zeros((h, w), np.uint8), np.zeros((h, w), np.uint8)
    for p in polys: cv2.fillPoly(m, [np.int32(p)], 255)
    cv2.fillPoly(L, [lane], 255); m = cv2.bitwise_and(cv2.dilate(m, np.ones((grow, grow))), L)[y0:y1, x0:x1]; c = img[y0:y1, x0:x1].copy(); d = np.zeros_like(c); good = cv2.bitwise_and(L[y0:y1, x0:x1], 255 - m)
    cv2.setRNGSeed(7); cv2.xphoto.inpaint(cv2.cvtColor(c, cv2.COLOR_BGR2Lab), good, d, cv2.xphoto.INPAINT_SHIFTMAP); d = cv2.cvtColor(d, cv2.COLOR_Lab2BGR); out = np.where(m[..., None] > 0, d, c)
    img[y0:y1, x0:x1] = poisson(out, c, m) if blend else out


def mirror(img, axis, poly, search=10, blend=False):
    """แท่นสมมาตรซ้ายขวา: เอาฝั่งตรงข้ามมากลับด้านปิด poly โดยเลื่อนหาตำแหน่งที่ลายรอบ ๆ ต่อกันพอดีที่สุด"""
    h, w = img.shape[:2]; m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(poly)], 255); ring = (cv2.dilate(m, np.ones((21, 21))) > 0) & (cv2.dilate(m, np.ones((5, 5))) == 0)
    fl = img[:, ::-1]; base = round(2 * axis - (w - 1)); best = (1e9, 0, 0); ys, xs = np.nonzero(ring); ref = img[ys, xs].astype(np.float32)
    for dy in range(-search, search + 1):
        for dx in range(-search, search + 1):
            X = np.clip(xs - base - dx, 0, w - 1); Y = np.clip(ys - dy, 0, h - 1); e = np.abs(fl[Y, X].astype(np.float32) - ref).mean()
            if e < best[0]: best = (e, dx, dy)
    _, dx, dy = best; M = np.float32([[1, 0, base + dx], [0, 1, dy]]); s = cv2.warpAffine(fl, M, (w, h), borderMode=cv2.BORDER_REPLICATE).astype(np.float32); f = img.astype(np.float32)
    if blend: img[:] = poisson(s.astype(np.uint8), img.copy(), m); return best
    gain = np.median(f[ring].reshape(-1, 3), 0) / np.maximum(np.median(s[ring].reshape(-1, 3), 0), 1); a = cv2.GaussianBlur(m, (0, 0), 2.)[..., None] / 255.
    img[:] = (np.clip(s * np.clip(gain, .8, 1.25), 0, 255) * a + f * (1 - a) + .5).astype(np.uint8); return best


def wires(img, lines, thick=6):
    """สายไฟเส้นบางบนพื้นเรียบ"""
    m = np.zeros(img.shape[:2], np.uint8)
    for l in lines: cv2.polylines(m, [np.int32(l)], False, 255, thick, cv2.LINE_AA)
    img[:] = cv2.inpaint(img, (m > 40).astype(np.uint8), 5, cv2.INPAINT_TELEA)


def flat(img, box, soft=5):
    """พื้นเรียบ: ไล่สีจากขอบซ้ายไปขวาทีละแถว"""
    x0, y0, x1, y1 = box; f = img.astype(np.float32); u = np.linspace(0, 1, x1 - x0)[None, :, None]; l, r = f[y0:y1, x0 - 8:x0].mean(1), f[y0:y1, x1:x1 + 8].mean(1)
    v = l[:, None] * (1 - u) + r[:, None] * u + np.random.default_rng(1).normal(0, 1.1, (y1 - y0, x1 - x0, 1)); a = np.zeros(img.shape[:2], np.float32); a[y0:y1, x0:x1] = 1; a = cv2.GaussianBlur(a, (0, 0), 1.2)[y0:y1, x0:x1, None]
    img[y0:y1, x0:x1] = np.clip(v * a + f[y0:y1, x0:x1] * (1 - a), 0, 255).astype(np.uint8)


def align(img, src, src_box, box):
    """ดัดภาพแท่นเดียวกันจากอีกมุม (ที่เก็บสะอาดแล้ว) ให้ลายแกะสลักทับกับภาพนี้พอดี"""
    g = lambda a, b: cv2.cvtColor(a[b[1]:b[3], b[0]:b[2]], cv2.COLOR_BGR2GRAY); k = 3.; f = cv2.SIFT_create(6000, contrastThreshold=.01)
    A, B = (cv2.resize(g(i, b), None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC) for i, b in ((src, src_box), (img, box))); ka, da = f.detectAndCompute(A, None); kb, db = f.detectAndCompute(B, None)
    m = [x for x, y in cv2.BFMatcher().knnMatch(da, db, k=2) if x.distance < .78 * y.distance]
    pa = np.float32([ka[x.queryIdx].pt for x in m]) / k + src_box[:2]; pb = np.float32([kb[x.trainIdx].pt for x in m]) / k + box[:2]
    H, ok = cv2.findHomography(pa, pb, cv2.RANSAC, 2.5, maxIters=20000); return cv2.warpPerspective(src, H, img.shape[1::-1], flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE), int(ok.sum())


def flip(img, axis):
    """แท่นสมมาตรซ้ายขวา: ภาพกลับด้านรอบแกนกลางแท่น"""
    h, w = img.shape[:2]; return cv2.warpAffine(img[:, ::-1], np.float32([[1, 0, round(2 * axis - (w - 1))], [0, 1, 0]]), (w, h), borderMode=cv2.BORDER_REPLICATE)


def paste(img, W, poly, shift=(0, 0), search=0, feather=1.3, rows=None, tone=False):
    """ปิด poly ด้วยลายจาก W · search = เลื่อนหาตำแหน่งที่ลายรอบ ๆ ต่อกันพอดี · ปรับความสว่างและสีให้เท่ารอบข้าง"""
    h, w = img.shape[:2]; m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(poly)], 255); ring = (cv2.dilate(m, np.ones((31, 31))) > 0) & (cv2.dilate(m, np.ones((7, 7))) == 0)
    if rows: ring[:rows[0]] = ring[rows[1]:] = False
    ys, xs = np.nonzero(ring); ref = img[ys, xs].astype(np.float32); best = None
    for dy in range(-search, search + 1):
        for dx in range(-search, search + 1):
            X, Y = np.clip(xs - dx - shift[0], 0, w - 1), np.clip(ys - dy - shift[1], 0, h - 1); v = W[Y, X].astype(np.float32); ok = (v.min(1) > 12) & (ref.min(1) > 12) & (v.max(1) < 240) & (ref.max(1) < 240)
            gain = np.clip(np.median((ref[ok] + 6) / (v[ok] + 6), 0), .5, 2.); e = np.abs(v * gain - ref).mean(1); e = np.minimum(e, 60).mean()
            if best is None or e < best[0]: best = (e, dx, dy, gain)
    _, dx, dy, gain = best; s = cv2.warpAffine(W, np.float32([[1, 0, dx + shift[0]], [0, 1, dy + shift[1]]]), (w, h), borderMode=cv2.BORDER_REPLICATE)
    if tone:                                                                         # ภาพจากกล้องคนละมุม: เทียบทั้งความสว่าง ความจัดของสี และคอนทราสต์
        lab = lambda v: cv2.cvtColor(v.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); A, B = lab(img), lab(s); q = ring & (B[..., 0] < 92) & (A[..., 0] < 92); ma, sa, mb, sb = A[q].mean(0), A[q].std(0), B[q].mean(0), B[q].std(0)
        s = cv2.cvtColor((B - mb) * np.clip(sa / sb, .45, 1.3) + ma, cv2.COLOR_LAB2BGR) * 255
    else: s = s.astype(np.float32) * gain
    a = cv2.GaussianBlur(m, (0, 0), feather)[..., None] / 255.; img[:] = np.clip(s * a + img * (1 - a) + .5, 0, 255).astype(np.uint8); return round(float(best[0]), 1), dx, dy, np.round(gain, 2)


def clean(img, n):
    if n == 6533:
        patch(img, [(0, 800), (1535, 786), (1535, 925), (0, 925)], [[(966, 836), (976, 824), (1056, 822), (1062, 896), (976, 907), (960, 886)], [(1056, 838), (1094, 838), (1094, 866), (1056, 866)]])
        wires(img, [[(1042, 869), (1070, 876), (1099, 882), (1128, 886), (1148, 891), (1154, 896), (1148, 901), (1128, 902), (1103, 897), (1079, 888), (1054, 880)], [(1046, 867), (1111, 876), (1136, 871), (1152, 857), (1168, 853), (1181, 862)], [(1080, 866), (1092, 872)]])
        wires(img, [[(1206, 861), (1240, 868), (1271, 876), (1332, 876), (1373, 872), (1405, 865), (1454, 867), (1535, 877)], [(1218, 872), (1262, 866)], [(1222, 866), (1260, 880)]], 5)
        flat(img, (1012, 866, 1172, 912))
        mirror(img, 761, [(916, 824), (1012, 820), (1014, 862), (998, 896), (946, 896), (916, 862)])
        mirror(img, 761, [(396, 838), (474, 845), (512, 893), (486, 912), (396, 910), (402, 884)], blend=True)
        wires(img, [[(352, 880), (372, 890), (410, 888)], [(370, 872), (400, 878)], [(165, 873), (200, 877), (255, 874)]])
        mirror(img, 761, [(-5, 786), (20, 784), (109, 789), (108, 903), (60, 909), (-5, 924)], blend=True)
    return img


STRIP = (0, 780, 1536, 912)                                                          # แถบแกะสลักหน้าแท่นในภาพ 6533


def clean_level(img, n, src):
    """ภาพ 6531 และ 6530 หลังดัดให้ตรงแล้ว (tour_level.VIEW) · src = ภาพ 6533 ที่เก็บสะอาดแล้ว
    โคมดำปิดด้วยลายจริงจาก 6533 · โคมขาวปิดด้วยลายฝั่งตรงข้ามที่สมมาตรกัน"""
    if n == 6531:
        W, _ = align(img, src, STRIP, (215, 290, 1160, 350)); t = dict(rows=(303, 341), tone=True)
        paste(img, W, [(573, 314), (612, 314), (612, 343), (573, 343)], **t); paste(img, W, [(608, 314), (617, 314), (629, 338), (624, 343), (608, 343)], shift=(8, 0), **t)
        paste(img, W, [(834, 311), (876, 309), (878, 343), (829, 346), (821, 334)], **t); paste(img, W, [(874, 334), (922, 334), (922, 343), (874, 343)], **t); F = flip(img, 743.3)
        paste(img, F, [(367, 303), (431, 303), (431, 345), (345, 345), (345, 330), (367, 324)], search=5, rows=(300, 345)); paste(img, F, [(1159, 303), (1221, 303), (1221, 329), (1242, 340), (1242, 350), (1156, 350)], search=5, rows=(300, 345))
        flat(img, (366, 290, 432, 304)); flat(img, (1158, 292, 1222, 304))
    if n == 6530:
        W, _ = align(img, src, STRIP, (130, 515, 930, 568)); t = dict(rows=(527, 558), tone=True)
        paste(img, W, [(420, 540), (450, 540), (450, 560), (420, 560)], **t); paste(img, W, [(446, 540), (456, 540), (466, 556), (463, 560), (446, 560)], shift=(6, 0), **t)
        paste(img, W, [(644, 536), (680, 534), (682, 559), (634, 563), (628, 552)], **t); paste(img, W, [(678, 551), (734, 551), (734, 559), (678, 559)], **t); F = flip(img, 566)
        paste(img, F, [(248, 527), (296, 527), (298, 563), (228, 563), (228, 553), (248, 547)], search=5, rows=(524, 561)); paste(img, F, [(927, 527), (981, 527), (981, 542), (1004, 555), (1004, 563), (925, 563)], search=5, rows=(524, 561))
        flat(img, (247, 516, 297, 528)); flat(img, (926, 517, 982, 528))
    return img

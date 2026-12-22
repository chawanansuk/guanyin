"""ประมาณความลึกขององค์จากภาพนิ่ง → assets/relief.png (RG = ทิศผิว, B = ความสูง)
ใช้ให้แสงในคลิปตกบนรอยพับผ้าและพระพักตร์ได้ ไม่ได้แก้ภาพองค์
  python relief.py statue.webp relief.png
หลัก: รูปทรงใหญ่ = พองออกจากเส้นขอบ (สมการปัวซอง)  รายละเอียด = ร่องมืดคือส่วนลึก"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, zoom
im = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32) / 255
A, L = im[..., 3], im[..., :3].mean(-1); H, W = A.shape
# รูปทรงใหญ่ (แก้ที่ความละเอียดต่ำ)
q = 6; pad = 4
a = np.pad(zoom(A, 1 / q, order=1) > .5, pad); u = np.zeros(a.shape, np.float32)
for _ in range(2500):
    u = np.where(a, (np.roll(u, 1, 0) + np.roll(u, -1, 0) + np.roll(u, 1, 1) + np.roll(u, -1, 1)) / 4 + 1, 0)
base = np.sqrt(u)[pad:-pad, pad:-pad] * q
base = zoom(base, (H / base.shape[0], W / base.shape[1]), order=3)[:H, :W]; base = G(base, 11)   # กลบรอยขั้นบันไดจากความละเอียดต่ำตรงขอบฐาน
# รายละเอียด: เติมนอกองค์ด้วยค่าเฉลี่ยข้างเคียง กันขอบเพี้ยน แล้วแยกย่านความถี่
m = A > .9; w = G(m.astype(np.float32), 14) + 1e-4; fill = G(np.where(m, L, 0), 14) / w; Lf = np.where(m, L, fill)
# จุดสะท้อนแสงบนผิวมันไม่ใช่ส่วนนูน: ตัดยอดที่สว่างกว่ารอบข้างมากออกก่อน
ref = G(Lf, 9); Lf = np.minimum(Lf, ref + .035)
det = sum(k * (G(Lf, s) - G(Lf, s * 3)) for s, k in ((1.6, 26), (4, 60), (10, 85)))
# พระพักตร์: ลดรายละเอียดลงครึ่งหนึ่ง แสงจะได้ไม่เปลี่ยนสีพระพักตร์ (รับตำแหน่งด้วย --face u,v)
fk = np.zeros_like(L)
if '--face' in sys.argv:
    fu, fv = map(float, sys.argv[sys.argv.index('--face') + 1].split(',')); yy, xx = np.mgrid[0:H, 0:W]
    fk = np.exp(-(((xx - fu * W) / (.062 * H)) ** 2 + ((yy - fv * H) / (.062 * H)) ** 2) ** 2)
h = base * .75 + det * .55 * (1 - .55 * fk)
gy, gx = np.gradient(h); n = np.dstack([-gx, -gy, np.full_like(h, 1.15)]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
out = np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(base / base.max(), 0, 1)])
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2])
if len(sys.argv) > 3 and sys.argv[3][0] != '-':  # ภาพลองแสงสามทิศ
    tiles = []
    for d in ((0, 0, 1), (-.75, -.45, .5), (.8, -.2, .5), (-.2, -.9, .4)):
        d = np.array(d) / np.linalg.norm(d); k = np.clip((n * d).sum(-1) * .85 + .15, 0, 1)[..., None]
        c = im[..., :3] ** 2.2 * (np.array([.10, .055, .05]) + k * np.array([1.0, .86, .68])); c = np.clip(c, 0, 1) ** (1 / 2.2)
        tiles.append(c * A[..., None] + (1 - A[..., None]) * np.array([.12, .03, .025]))
    Image.fromarray((np.hstack(tiles) * 255).astype(np.uint8)).resize((W * 4 * 3 // 4, H * 3 // 4)).save(sys.argv[3])

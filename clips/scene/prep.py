"""เตรียมภาพองค์ให้สีขาวและความสว่างเสมอกันทุกปาง (แก้สีเพี้ยนจากแสงตอนถ่าย ไม่แตะรูปทรง)
  python prep.py statue.webp out.webp [แรง 0..1]"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, label
im = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32) / 255; k = float(sys.argv[3]) if len(sys.argv) > 3 else .5
C, A = im[..., :3], im[..., 3]
lb, n = label(A > .35)                                             # เก็บเฉพาะชิ้นใหญ่ ตัดเศษพื้นหลังที่หลุดมา
if n > 1: sz = np.bincount(lb.ravel()); sz[0] = 0; keep = G((lb == sz.argmax()).astype(np.float32), 1.5) > .02; A = A * keep
L = C @ np.array([.3, .59, .11], np.float32)
if 'edge' in sys.argv:                                               # เศษพื้นหลังสีคล้ำที่ติดขอบ (ห่างขอบไม่เกิน ~3%)
    near = 1 - np.clip((G((A > .5).astype(np.float32), im.shape[0] * .012) - .80) / .1, 0, 1); A = A * (1 - near * (1 - np.clip((G(L, 1.2) - .42) / .14, 0, 1)))
m = (A > .9).astype(np.float32); H = im.shape[0]
s = H * .055; w = G(m, s) + 1e-4; low = G(L * m, s) / w                 # แสงรวมระดับกว้าง
tgt = .81 if k > .6 else .87; gain = (tgt / np.maximum(low, .25)) ** k; L2 = np.clip(L * gain, 0, 1)
if k > .6: x = tgt + (L2 - tgt) * 1.12; L2 = np.clip(np.where(x > .86, .86 + .13 * np.tanh((x - .86) / .13), x), 0, .985)
chroma = C / np.maximum(L, .02)[..., None]; warm = np.array([1.012, .998, .972], np.float32); mix = min(1, k * 1.15)
C2 = np.clip(L2[..., None] * (chroma * (1 - mix) + warm * mix), 0, 1)
Image.fromarray((np.dstack([C2, A]) * 255 + .5).astype(np.uint8)).save(sys.argv[2], quality=94, method=6)

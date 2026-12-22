"""เพิ่มคอนทราสต์เฉพาะที่ให้ภาพองค์ที่ถ่ายในแสงแบน (ปรับแค่ความสว่าง ไม่แตะรูปทรง)
  python contrast.py <เข้า.webp> <ออก.webp> [แรง=1.6]"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
src, out, k = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1.6
im = np.asarray(Image.open(src).convert('RGBA')).astype(float) / 255; a = im[..., 3]; rgb = im[..., :3]
L = rgb @ [.2126, .7152, .0722]; h = L.shape[0]; w = (a > .6).astype(float)
blur = lambda s: G(L * w, s) / np.maximum(G(w, s), 1e-3)                      # เบลอเฉพาะในองค์ ขอบจะได้ไม่เกิดวงสว่าง
fine, mid, wide = blur(h * .0015), blur(h * .007), blur(h * .03)
d = (L - fine) + (fine - mid) * k * 1.25 + (mid - wide) * k                    # รายละเอียดละเอียดสุดคงเดิม เม็ดภาพไม่เพิ่ม
d = np.where(d > 0, .16 * np.tanh(d / .16), .30 * np.tanh(d / .30))
L2 = np.clip(wide * .93 + d, 0, 1); inner = np.clip((G(w, h * .002) - .55) / .4, 0, 1); L2 = L + (L2 - L) * inner
o = np.clip(rgb * (L2 / np.maximum(L, 1e-3))[..., None], 0, 1)
Image.fromarray((np.dstack([o, a]) * 255 + .5).astype('uint8'), 'RGBA').save(out, quality=93, method=6)

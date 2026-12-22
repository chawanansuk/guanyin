"""ปรับสีฉากทะเลเมฆ: ฟ้ายามเช้า (น้ำเงินหม่น → ทองที่ขอบฟ้า) เมฆสว่างนวล ไม่มีดวงอาทิตย์เป็นวง
  python grade_clouds.py <โฟลเดอร์ภาพเรนเดอร์ clouds-*.png> <โฟลเดอร์ webp>"""
import sys, glob, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
fs = sorted(glob.glob(sys.argv[1] + '/clouds-*.png')); os.makedirs(sys.argv[2], exist_ok=True)
mix = lambda a, b, k: np.asarray(a) * (1 - k[..., None]) + np.asarray(b) * k[..., None]
st = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
for i, f in enumerate(fs):
    im = np.asarray(Image.open(f).convert('RGB').resize((720, 1280), Image.LANCZOS)).astype(float) / 255; h, w, _ = im.shape
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]; L = im.mean(-1); sat = (im.max(-1) - im.min(-1)) / np.maximum(im.max(-1), .02)
    sky = np.where(np.hypot((x - .754) * w, (y - .315) * h) < .085 * w, 1., st(.385, .43, sat)) * (1 - st(.415, .432, y)); sky = np.where(y < .385, 1., sky); sky = G(sky, 1.2)
    s = mix((.13, .19, .33), (.40, .42, .54), st(0, .26, y)); s = s + (mix((.40, .42, .54), (.98, .74, .52), st(.18, .425, y)) - (.40, .42, .54)) * 1.0
    k = st(.10, .80, G(L, .6)); c = mix((.27, .33, .43), (.64, .61, .64), st(0, .5, k)); c = c + (np.array((.97, .88, .77)) - (.64, .61, .64)) * st(.45, 1, k)[..., None]
    c = c * (1 - .40 * st(.62, 1.0, y))[..., None]                                         # เมฆใกล้กล้องมืดลง ข้อความและองค์จะเด่น
    o = c * (1 - sky[..., None]) + s * sky[..., None]
    g = np.exp(-(((x - .72) / .42) ** 2 + ((y - .415) / .10) ** 2)); o = 1 - (1 - o) * (1 - g[..., None] * np.array((.62, .42, .22)))   # แสงเรื่อที่ขอบฟ้า
    Image.fromarray((np.clip(o, 0, 1) * 255 + .5).astype('uint8')).save(f'{sys.argv[2]}/{i:03d}.webp', quality=86, method=6)
print(len(fs), 'เฟรม')

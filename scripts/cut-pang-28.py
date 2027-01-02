# ภาพปาง ๒๘ 馬郎婦 จากภาพแท่นฝั่งขวา (photos-src/tour/6522.webp · ป้ายที่ฐานอ่านได้ …妇观音 จากคลิป 6529) → photos-src/pang-28-b.jpg
#   python3 scripts/cut-pang-28.py [ออก.jpg] [--alpha องค์พื้นโปร่งใส.webp]
# แยกองค์จากผนังแดงด้วยสี แล้วเกลี่ยแสงที่เป็นแถบให้เสมอกัน ไม่ได้วาดหรือเติมส่วนใดขององค์
# ชายผ้าซ้ายล่างอยู่นอกกรอบภาพ จึงใช้ภาพครึ่งองค์บน จนกว่าจะมีรูปถ่ายเต็มองค์
import sys
from pathlib import Path
import cv2, numpy as np
import tour_deband as B

ROOT = Path(__file__).resolve().parent.parent; RED = np.float32([2, 1, 151]); W, H = 1086, 1448
img = cv2.imread(str(ROOT / 'photos-src/tour/6522.webp')); lin = B.destripe(B.deband(img, B.ZONES[6522])[0], B.ZONES[6522]); f = (np.clip(lin, 0, None) ** (1 / 2.2)).astype(np.float32)[:760, :460]
b, g, r = [cv2.GaussianBlur(f[..., i], (0, 0), .6) for i in range(3)]; sat = (r - np.maximum(b, g)) / np.maximum(r, 1e-3); alpha = np.clip((.80 - sat) / (.80 - .42), 0, 1)
area = np.zeros(alpha.shape, np.float32); cv2.fillPoly(area, [np.int32([(0, 40), (250, 40), (300, 300), (316, 560), (290, 660), (0, 660)])], 1.); alpha = alpha * area
n, lab, st, _ = cv2.connectedComponentsWithStats((alpha > .5).astype(np.uint8)); big = 1 + np.argmax(st[1:, 4]); alpha *= cv2.GaussianBlur(cv2.dilate((lab == big).astype(np.uint8), np.ones((5, 5))).astype(np.float32), (0, 0), .8)
wall = cv2.GaussianBlur(f * (alpha < .02)[..., None], (0, 0), 14) / np.maximum(cv2.GaussianBlur((alpha < .02).astype(np.float32), (0, 0), 14), 1e-3)[..., None]; a = np.maximum(alpha, .2)[..., None]; F = np.clip((f - (1 - a) * wall) / a, 0, None)      # เอาสีผนังที่ปนตรงขอบออก
m = np.clip((alpha - .85) / .15, 0, 1); L = F @ np.float32([.11, .59, .30]); low = lambda s: cv2.GaussianBlur(L * m, (0, 0), s) / np.maximum(cv2.GaussianBlur(m, (0, 0), s), 1e-3)
fine, mid, broad = low(1.1), low(9), low(34); rel = np.log(np.maximum(L, .02) / np.maximum(broad, .02)); soft = np.log(np.maximum(mid, .02) / np.maximum(broad, .02)); tex = np.log(np.maximum(fine, .02) / np.maximum(mid, .02)); hi = rel - soft - tex
k = m[..., None][..., 0]; e = soft * .68 + tex * 1.6 + hi * .9; Y = .845 * np.exp(np.clip(e, -.9, .9)); Y = np.where(Y > .87, .87 + .11 * (1 - np.exp(-(Y - .87) / .11)), Y)
C = np.clip(Y[..., None] * np.float32([.945, .992, 1.015]) * (1 + .18 * (F / np.maximum(L, .02)[..., None] - 1)), 0, 1) * 255                             # งาช้างแบบเดียวกับองค์อื่น เหลือสีเดิมไว้เล็กน้อย
x0, y0, w = -38, 42, 400; M = np.float32([[W / w, 0, -x0 * W / w], [0, W / w, -y0 * W / w]]); big = cv2.warpAffine(C, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); big = big + (big - cv2.GaussianBlur(big, (0, 0), 2.4)) * .7
al = np.clip((np.clip(cv2.warpAffine(alpha, M, (W, H), flags=cv2.INTER_CUBIC), 0, 1) - .15) / .75, 0, 1); out = np.clip(big, 0, 255) * al[..., None] + RED * (1 - al[..., None])
cv2.imwrite(sys.argv[1] if len(sys.argv) > 1 and sys.argv[1][0] != '-' else str(ROOT / 'photos-src/pang-28-b.jpg'), (out + .5).astype(np.uint8), [1, 93])
if '--alpha' in sys.argv:                                                                          # องค์พื้นโปร่งใสสำหรับคลิป (clips/pang-28-ma-lang-fu/assets/statue.webp)
    a8 = (al * 255).astype(np.uint8); xs, ys = np.where(a8.max(0) > 40)[0], np.where(a8.max(1) > 40)[0]; cv2.imwrite(sys.argv[-1], np.dstack([np.clip(big, 0, 255).astype(np.uint8), a8])[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1], [cv2.IMWRITE_WEBP_QUALITY, 95])

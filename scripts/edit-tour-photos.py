# แต่งภาพถ่ายในตำหนัก: photos-src/tour/<เลข>.webp → public/images/tour/<ชื่อ>-<กว้าง>.webp + src/data/tour-photos.json
#
# แก้เฉพาะแสง สี มุมเอียง กรอบภาพ และของวางเกะกะเล็ก ๆ (โคมไฟส่อง พัดลมบนผนังเปล่า) ไม่วาดหรือแก้รูปองค์พระ
# ภาพแท่นมุมกว้าง photos-src/shrine-altar*.jpg แต่งด้วย grade(lift=.3, warm=1) แล้ว โดยไม่ขยับภาพ เพราะหมุดผังแท่นอ้างตำแหน่งเดิม
#   pip install numpy opencv-python-headless && python3 scripts/edit-tour-photos.py [ชื่อ ...]
import json, sys
from pathlib import Path
import cv2, numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'photos-src' / 'tour', ROOT / 'public' / 'images' / 'tour'
WIDTHS = [480, 960, 1440]

# crop = x0,y0,x1,y1 บนภาพต้นฉบับ (หรือบนภาพที่ดัดมุมแล้ว) · quad/to = ดัดมุมสี่จุด · clone = (กล่อง, เลื่อนไปหยิบลาย dx,dy) · fill = ลบของบนผนังเรียบ
# wb = แรงปรับสมดุลขาว · red = ความอิ่มของแดง · lift = ยกเงา · warm = ความอุ่น · band = แก้แถบไฟกะพริบ
P = {
    'altar-wide':   dict(src=6533, crop=(0, 92, 1536, 800), lift=.25),
    'altar-lotus':  dict(src=6530, crop=(40, 0, 1112, 1520), clone=[((246, 566, 306, 630), (64, 0)), ((922, 556, 994, 620), (-76, 0))], lift=.3),
    'altar-kneel':  dict(src=6531, quad=[(80, 0), (1465, 0), (1400, 610), (185, 630)], to=[(118, 0), (1428, 0), (1408, 610), (168, 630)], crop=(120, 0, 1430, 1090),
                         clone=[((396, 292, 462, 356), (74, 4)), ((1206, 288, 1276, 342), (-80, 2))], lift=.2),
    'thousand-hands': dict(src=6534, crop=(6, 0, 1134, 1398), lift=.15, warm=1),
    'two-guanyin':  dict(src=6535, crop=(96, 24, 1064, 1274), lift=.1, warm=1),
    'left-group':   dict(src=6517, crop=(0, 50, 1120, 890), lift=.45),
    'left-inner':   dict(src=6518, crop=(50, 66, 1100, 1116), lift=.35, band=.8),
    'lotus-stand':  dict(src=6519, crop=(70, 96, 1080, 860), lift=.3, band=.7),
    'right-inner':  dict(src=6520, crop=(330, 64, 1470, 1050), lift=.3, band=.8),
    'heaven-earth': dict(src=6524, crop=(634, 296, 1068, 990), lift=.15, warm=2),
    'rest-corner':  dict(src=6525, crop=(284, 300, 846, 930), fill=[(272, 812, 306, 848)], lift=.15, warm=2),
    'lotus-pond':   dict(src=6536, crop=(36, 236, 1500, 848), lift=.1, red=.95),
    'phoenix':      dict(src=6537, quad=[(262, 202), (1265, 218), (1368, 938), (84, 840)], to=[(0, 0), (1400, 0), (1400, 900), (0, 900)], size=(1400, 900), crop=(6, 6, 1394, 892), clone2=[((318, 0, 470, 84), (150, 0)), ((962, 0, 1106, 92), (152, 0))], lift=.1, red=.95),
    'dragon-left':  dict(src=6539, crop=(226, 20, 1152, 1206), lift=.25),
    'dragon-right': dict(src=6538, crop=(100, 110, 912, 1330), lift=.25),
    'gold-lotus':   dict(src=6540, quad=[(316, 478), (1346, 498), (1332, 836), (318, 856)], to=[(316, 488), (1340, 488), (1340, 846), (316, 846)], crop=(176, 400, 1470, 916), lift=.1, wb=0, warm=4),
}


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


def clone(img, box, d, match=True):
    """หยิบลายข้าง ๆ มาปิดของเกะกะ ขอบไล่ให้กลืน"""
    x0, y0, x1, y1 = box; h, w = y1 - y0, x1 - x0
    patch = img[y0 + d[1]:y1 + d[1], x0 + d[0]:x1 + d[0]].copy(); tgt = img[y0:y1, x0:x1]
    m = np.zeros((h, w), np.float32); m[6:-6, 6:-6] = 1; m = cv2.GaussianBlur(m, (0, 0), 3)[..., None]
    rows = 6                                                     # ให้ความสว่างเท่าขอบบนล่างของเป้าหมาย
    ref = np.vstack([tgt[:rows], tgt[-rows:]]).reshape(-1, 3).mean(0); got = np.vstack([patch[:rows], patch[-rows:]]).reshape(-1, 3).mean(0)
    if match: patch = np.clip(patch * (.5 + .5 * ref / np.maximum(got, 1)), 0, 255)
    img[y0:y1, x0:x1] = (patch * m + tgt * (1 - m)).astype(np.uint8)


def fill(img, box):
    """ผนังเรียบ: ไล่สีจากขอบกล่องทั้งสี่ด้าน แล้วเติมเม็ดละเอียดให้เหมือนผนังเดิม"""
    x0, y0, x1, y1 = box; h, w = y1 - y0, x1 - x0; b = img[max(0, y0 - 4):y1 + 4, max(0, x0 - 4):x1 + 4].astype(np.float32)
    top, bot, lef, rig = b[:4].mean(0)[4:4 + w], b[-4:].mean(0)[4:4 + w], b[:, :4].mean(1)[4:4 + h], b[:, -4:].mean(1)[4:4 + h]
    k = lambda a: cv2.GaussianBlur(a[None], (0, 0), 8)[0]
    top, bot, lef, rig = map(k, (top, bot, lef, rig)); u = np.linspace(0, 1, w)[None, :, None]; v = np.linspace(0, 1, h)[:, None, None]
    wy = 1 / np.minimum(v + .02, 1.02 - v); wx = 1 / np.minimum(u + .02, 1.02 - u)
    a = ((top[None] * (1 - v) + bot[None] * v) * wy + (lef[:, None] * (1 - u) + rig[:, None] * u) * wx) / (wx + wy)
    a += np.random.default_rng(1).normal(0, 1.2, (h, w, 1))
    img[y0:y1, x0:x1] = np.clip(a, 0, 255).astype(np.uint8)


def band(rgb, amount):
    """แถบมืดสว่างแนวนอนจากไฟ LED กะพริบ: เทียบความสว่างขององค์ขาวทีละแถว แล้วเกลี่ยเข้าหาค่ากลาง"""
    L = rgb.max(2); s = (L - rgb.min(2)) / (L + 1e-4); m = ((L > .35) & (s < .28)).astype(np.float32)
    w = m.sum(1); prof = (np.log(L + .02) * m).sum(1) / (w + 1e-3); ok = w > 40
    y = np.arange(len(prof)); prof = np.interp(y, y[ok], prof[ok])
    fine = prof - cv2.GaussianBlur(prof[:, None].astype(np.float32), (0, 0), 7)[:, 0]
    slow = cv2.GaussianBlur(prof[:, None].astype(np.float32), (0, 0), 22)[:, 0]; slow -= np.median(slow)
    return rgb * np.exp(-(fine + slow * .55) * amount)[:, None, None]


def grade(bgr, o, gain=None):
    rgb = (bgr[..., ::-1].astype(np.float32) / 255) ** 2.2
    if o.get('band'): rgb = band(rgb, o['band'])
    # สมดุลขาว: วัดจากผิวที่เกือบขาวซึ่งไม่ล้น
    mx, mn = rgb.max(2), rgb.min(2); m = (mx > .3) & (mx < .93) & ((mx - mn) / (mx + 1e-4) < .3)
    if gain is not None: rgb = rgb * gain                                          # คลิปวิดีโอ: ใช้ค่าเดียวที่เกลี่ยตามเวลา
    elif m.sum() > 2000:
        g = rgb[m].mean(0); gain = (g.mean() / g) ** (.8 * o.get('wb', 1)); rgb = rgb * gain
    # ยกเงาแบบดูพื้นที่รอบ ๆ และกดส่วนสว่างให้เห็นเนื้อหิน
    Y = (rgb * [.2126, .7152, .0722]).sum(2).astype(np.float32)
    base = cv2.GaussianBlur(np.log(Y + .01), (0, 0), max(Y.shape) / 28); ref = np.log(.16)
    gain = np.exp((ref - base) * np.where(base < ref, o.get('lift', .2), .16)); rgb = rgb * gain[..., None]
    Y = (rgb * [.2126, .7152, .0722]).sum(2); roll = np.where(Y > .55, .55 + .40 * (1 - np.exp(-(Y - .55) / .40)), Y); rgb = rgb * (roll / (Y + 1e-5))[..., None]
    img = np.clip(rgb, 0, 1) ** (1 / 2.2)
    lab = cv2.cvtColor(img.astype(np.float32), cv2.COLOR_RGB2LAB); L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.hypot(a, b); H = np.degrees(np.arctan2(b, a))
    red = smooth(38, 62, C) * (1 - smooth(44, 56, H)) * smooth(-10, 8, H)
    # แดงชาดของตำหนัก: อิ่มน้อยลง เข้มขึ้น และไม่ออกส้ม
    k = 1 - red * (1 - .80 * o.get('red', 1)); H2 = H - red * np.clip(H - 30, -8, 12) * .55
    a, b = C * k * np.cos(np.radians(H2)), C * k * np.sin(np.radians(H2)); L = L - red * np.clip(L - 30, 0, 22) * .42
    gold = smooth(14, 30, C) * smooth(58, 68, H) * (1 - smooth(96, 110, H)); a += gold * (1.5 + np.clip(H - 78, 0, 18) * .22); b *= 1 + gold * .08
    white = 1 - smooth(6, 16, C); b += white * smooth(45, 85, L) * (2.2 + o.get('warm', 0)); a += white * .5
    L = L + 5.5 * np.sin((L / 100 - .5) * 2 * np.pi) * -.45 * -1 * (np.abs(L / 100 - .5) < .5)          # เพิ่มคอนทราสต์กลางเล็กน้อย
    d = cv2.bilateralFilter(L.astype(np.float32), 0, 7, 9); L = d + (L - d) * 1.35                      # เน้นลายสลักโดยไม่เร่งขอบ
    out = cv2.cvtColor(np.dstack([np.clip(L, 0, 99), a, b]).astype(np.float32), cv2.COLOR_LAB2RGB)
    h, w = L.shape; yy, xx = np.mgrid[0:h, 0:w]; r = np.hypot((xx / w - .5) * 1.0, (yy / h - .48) * 1.0)
    out *= (1 - .24 * smooth(.42, .74, r))[..., None]
    return (np.clip(out, 0, 1)[..., ::-1] * 255 + .5).astype(np.uint8)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); data = ROOT / 'src' / 'data' / 'tour-photos.json'
    meta = json.loads(data.read_text()) if data.exists() else {}
    for name in [n for n in sys.argv[1:] if n in P] or P:
        o = P[name]; img = cv2.imread(str(SRC / f"{o['src']}.webp"))
        for box, d in o.get('clone', []): clone(img, box, d)
        for box in o.get('fill', []): fill(img, box)
        if 'quad' in o:
            M = cv2.getPerspectiveTransform(np.float32(o['quad']), np.float32(o['to'])); img = cv2.warpPerspective(img, M, o.get('size', img.shape[1::-1]), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
        for box, d in o.get('clone2', []): clone(img, box, d, False)                      # หลังดัดมุม
        x0, y0, x1, y1 = o['crop']; img = grade(img[y0:y1, x0:x1], o)
        h, w = img.shape[:2]; widths = [s for s in WIDTHS if s < min(w, 1440) * .97] + [min(w, 1440)]
        for s in widths: cv2.imwrite(str(OUT / f'{name}-{s}.webp'), cv2.resize(img, (s, round(h * s / w)), interpolation=cv2.INTER_AREA) if s != w else img, [cv2.IMWRITE_WEBP_QUALITY, 82])
        meta[name] = dict(w=w, h=h, widths=widths); print(name, w, h, widths)
    data.write_text(json.dumps(meta, indent=1) + '\n')

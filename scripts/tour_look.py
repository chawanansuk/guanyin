# โทนภาพเดียวกันทั้งภาพนิ่งและคลิปของหน้าเดินชมตำหนัก: แดงชาดลึก หินอ่อนอุ่นมีมิติ ทองเป็นประกาย แสงรวมที่กลางภาพ
# ปรับเฉพาะแสงและสี ไม่เปลี่ยนรูปทรงขององค์พระ
import cv2
import numpy as np


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


def guided(I, r, eps):
    """แยกพื้นแสงออกจากลายละเอียดโดยไม่เกิดขอบขาวรอบองค์ (self-guided filter)"""
    k = (2 * r + 1,) * 2; m = cv2.blur(I, k); v = cv2.blur(I * I, k) - m * m; a = v / (v + eps); b = m * (1 - a)
    return cv2.blur(a, k) * I + cv2.blur(b, k)


def marble(lab):
    """ผิวที่เกือบขาว: หินอ่อนและกระเบื้อง"""
    return smooth(50, 66, lab[..., 0]) * (1 - smooth(15, 27, np.hypot(lab[..., 1], lab[..., 2])))


def balance(lab, strength=1.):
    """ค่าเลื่อนสีที่ทำให้หินอ่อนเป็นสีงาเหมือนกันทุกภาพ"""
    m = marble(lab) * (lab[..., 0] < 96); s = m.sum()
    if s < 2000: return np.zeros(2, np.float32)
    return np.float32([(1.2 - (lab[..., 1] * m).sum() / s) * strength, (6.2 - (lab[..., 2] * m).sum() / s) * strength])


def look(bgr, o=None, shift=None):
    o = o or {}; h, w = bgr.shape[:2]; S = max(h, w) / 1600
    lab = cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); L, a, b = lab[..., 0] / 100, lab[..., 1], lab[..., 2]
    if shift is None: shift = balance(lab, o.get('wb', .85))
    k = smooth(.25, .75, L); a = a + shift[0] * k; b = b + shift[1] * k
    wht = cv2.GaussianBlur(marble(np.dstack([L * 100, a, b])), (0, 0), 1.2 * S) * o.get('stone', 1.)        # ภาพที่ไม่มีหินอ่อนใส่ stone=0
    if o.get('even'):                                                                # ไฟสองชนิดทำให้หินองค์เดียวกันอมเหลืองครึ่งหนึ่ง อมฟ้าครึ่งหนึ่ง
        c = cv2.GaussianBlur(wht, (0, 0), 30 * S) + 1e-3; near = smooth(.0, .06, c); e = o['even'] * wht * near
        a = a - e * (cv2.GaussianBlur(a * wht, (0, 0), 30 * S) / c - 1.2); b = b - e * (cv2.GaussianBlur(b * wht, (0, 0), 30 * S) / c - 6.4)
    # มิติของหินอ่อน: แยกเป็นพื้นแสง ลายกลาง ลายละเอียด แล้วขยายคนละส่วน
    mid = guided(L, max(2, round(7 * S)), .0012); base = guided(mid, max(6, round(52 * S)), .012); d1, d2 = L - mid, mid - base
    core = np.abs(d1) / (np.abs(d1) + .006)                                       # ไม่ขยายเม็ดรบกวน
    top = o.get('top', .86)                                                       # เพดานความสว่างของหินอ่อน เหลือที่ให้แสงสะท้อน
    flat = np.where(base > .6, .6 + (base - .6) * (top - .6) / .38, base)
    base = base * (1 - wht) + flat * wht
    L = base + d2 * (o.get('local', 1.15) + o.get('model', .9) * wht) + d1 * (1 + (o.get('fine', .55) + .15 * wht) * core)
    # แสงรวม: สว่างตรงเรื่องหลัก ค่อย ๆ มืดลงไปที่ขอบ
    cx, cy, rx, ry = o.get('pool', (.5, .5, .75, .8)); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = np.hypot((xx / w - cx) / rx, (yy / h - cy) / ry)
    fall = smooth(.35, 1.15, r); L = L * (1 + o.get('lift', .05) * (1 - smooth(0, .7, r)) - o.get('fall', .38) * fall * (1 - .35 * wht))
    # สี
    C, H = np.hypot(a, b), np.degrees(np.arctan2(b, a))
    red = smooth(26, 46, C) * (1 - smooth(46, 58, H)) * smooth(-14, 6, H)
    H2 = H + red * np.clip(o.get('hue', 32.) - H, -14, 8) * .7; cap = o.get('red', 50.); C2 = C * (1 - red) + np.minimum(C * .94, cap + (C - cap) * .25) * red
    L = L - red * np.clip(L - .30, 0, .4) * o.get('deep', .42)
    gold = smooth(16, 30, C) * smooth(58, 68, H) * (1 - smooth(98, 112, H)); H2 = H2 - gold * np.clip(H - 80, 0, 18) * .45; C2 = C2 * (1 + gold * .07); L = L + gold * (L - .55) * o.get('shine', .28)
    a, b = C2 * np.cos(np.radians(H2)), C2 * np.sin(np.radians(H2))
    if o.get('gild'): t = o['gild'] * (1 - smooth(20, 36, C2)) * smooth(.25, .5, L); a, b = a + t * (7 - a), b + t * (34 - b)     # แสงฟ้าบนงานทอง → กลับเป็นทอง (ใช้กับภาพที่เป็นทองทั้งภาพ)
    L = np.clip(L, 0, None); L = np.where(L > .93, .93 + .06 * (1 - np.exp(-(L - .93) / .06)), L)
    L = L + .035 * np.sin((L - .5) * 2 * np.pi) * (L < 1)                            # คอนทราสต์กลางเล็กน้อย
    out = cv2.cvtColor(np.dstack([np.clip(L, .008, 1) * 100, a, b]).astype(np.float32), cv2.COLOR_LAB2BGR); out = np.clip(out, 0, 1)
    # แสงฟุ้งเบา ๆ จากส่วนสว่าง
    g = o.get('glow', .10)
    if g:
        q = cv2.resize(out, (w // 4, h // 4), interpolation=cv2.INTER_AREA); q = q * smooth(.62, .95, q.max(2))[..., None]
        q = cv2.GaussianBlur(q, (0, 0), 9 * S) * .6 + cv2.GaussianBlur(q, (0, 0), 26 * S) * .4; q = cv2.resize(q, (w, h), interpolation=cv2.INTER_LINEAR) * np.float32([.78, .95, 1.1]) * g
        out = 1 - (1 - out) * (1 - np.clip(q, 0, 1))
    return (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)

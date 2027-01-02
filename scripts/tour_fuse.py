# รวมหลายเฟรมที่ติดกันของคลิปให้เป็นภาพเดียวที่คมและสะอาดขึ้น (shift-and-add super-resolution)
#
# กล้องขยับทีละเศษพิกเซล แต่ละเฟรมจึงเก็บรายละเอียดคนละจุด จัดให้ตรงกันด้วย optical flow แล้วเฉลี่ย
# ส่วนที่จัดไม่ตรงจะถูกถ่วงน้ำหนักทิ้ง ไม่มีการวาดหรือเดารายละเอียดเพิ่ม
import cv2
import numpy as np

Z = 2                                                             # ขยายกี่เท่า


def read(path, a, b):
    cap = cv2.VideoCapture(str(path)); cap.set(cv2.CAP_PROP_POS_FRAMES, a); out = []
    for _ in range(a, b):
        ok, f = cap.read()
        if not ok: break
        out.append(f)
    return out


def flow_engine(preset=cv2.DISOPTICAL_FLOW_PRESET_MEDIUM):
    d = cv2.DISOpticalFlow_create(preset); d.setUseSpatialPropagation(True); return d


def gray(f): return cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)


def warp_to(ref_gray, f, dis, grid, size, M=None):
    """ดึงเฟรม f มาอยู่ในพิกัดของเฟรมอ้างอิงที่ขยายแล้ว (M = การกันสั่นของเฟรมอ้างอิง ทำรวบครั้งเดียวไม่ให้ภาพนุ่ม)"""
    fl = dis.calc(ref_gray, gray(f), None); gx, gy = grid
    u = cv2.remap(fl, gx, gy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return cv2.remap(f, gx + u[..., 0], gy + u[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)


def grid_for(shape, M=None, z=Z):
    """พิกัดของทุกพิกเซลผลลัพธ์ (ขนาด z เท่า) บนเฟรมเดิม · M: 2x3 พาพิกัดผลลัพธ์(หน่วยเฟรมเดิม) → เฟรมเดิม"""
    h, w = shape; x, y = np.meshgrid((np.arange(w * z, dtype=np.float32) + .5) / z - .5, (np.arange(h * z, dtype=np.float32) + .5) / z - .5)
    if M is not None: x, y = M[0, 0] * x + M[0, 1] * y + M[0, 2], M[1, 0] * x + M[1, 1] * y + M[1, 2]
    return x.astype(np.float32), y.astype(np.float32)


def fuse(frames, i, radius, dis=None, M=None, sigma=7., z=Z):
    dis = dis or flow_engine(); ref = frames[i]; rg = gray(ref); grid = grid_for(rg.shape, M, z)
    base = cv2.remap(ref, *grid, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    acc, wsum = base.copy(), np.ones(base.shape[:2], np.float32); guide = cv2.blur(base, (5, 5))
    for k in range(max(0, i - radius), min(len(frames), i + radius + 1)):
        if k == i: continue
        w = warp_to(rg, frames[k], dis, grid, None).astype(np.float32)
        d = np.abs(cv2.blur(w, (5, 5)) - guide).max(2); m = np.exp(-(d / sigma) ** 2); m = cv2.blur(m, (5, 5))
        acc += w * m[..., None]; wsum += m
    return acc / wsum[..., None], wsum


def deblur(img, s=1.15, amount=1.1, it=3):
    """คืนความคมที่เสียไปกับการขยาย (Van Cittert แบบจำกัดไม่ให้เกิดขอบขาว)"""
    x = img.copy(); lo = cv2.erode(img, np.ones((5, 5))); hi = cv2.dilate(img, np.ones((5, 5)))
    for _ in range(it): x = x + amount * .6 * (img - cv2.GaussianBlur(x, (0, 0), s))
    pad = (hi - lo) * .12
    return np.clip(np.clip(x, lo - pad, hi + pad), 0, 255)

# เตรียมคลิปเดินชมตำหนักจากไฟล์ดิบ: กันสั่น + รวมเฟรมข้างเคียงให้คม (tour_fuse) + โทนสีเดียวกับภาพนิ่ง (tour_look)
#   python3 scripts/edit-tour-film.py <เลขคลิป> <เฟรมเริ่ม> <เฟรมจบ> <ออก.mp4> [--still เฟรม,...]
# กันสั่นและขยายภาพทำในครั้งเดียวจากเฟรมดิบ ภาพจึงไม่นุ่มจากการแปลงซ้ำ
import subprocess, sys
from multiprocessing import Pool
from pathlib import Path
import cv2, numpy as np
import tour_fuse as F, tour_look as K

cv2.setNumThreads(1); SRC = Path(__file__).resolve().parent.parent / 'photos-src' / 'tour'; RADIUS, ZOOM, SIGMA = 3, 1.045, 15
WARM = {6527: (.35, .92, 70, 190), 6528: (.92, .92, 0, 1)}                                  # แรงปรับสีขาว: ผนังขาวนอกอาคารคงขาว แล้วค่อยอุ่นขึ้นเมื่อเข้าด้านใน
LOOK = {6527: dict(pool=(.5, .46, .85, .8), fall=.30, glow=.12, model=.5, top=.93, wb=.9, lift=.06), 6528: dict(pool=(.5, .42, .85, .8), fall=.32, glow=.12, model=.8, top=.90, wb=.9, lift=.06)}


def path(frames):
    """เส้นทางกล้องสะสม (เลื่อน x, y, หมุน, ขยาย) จากจุดที่ตามได้ระหว่างเฟรมติดกัน"""
    P = [np.zeros(4)]; h, w = frames[0].shape[:2]; c = np.float32([w / 2, h / 2])
    for a, b in zip(frames, frames[1:]):
        ga, gb = F.gray(a), F.gray(b); p = cv2.goodFeaturesToTrack(ga, 700, .006, 9); q, ok, _ = cv2.calcOpticalFlowPyrLK(ga, gb, p, None, winSize=(25, 25), maxLevel=4); ok = ok[:, 0] > 0
        M, _ = cv2.estimateAffinePartial2D(p[ok] - c, q[ok] - c, method=cv2.RANSAC, ransacReprojThreshold=1.5); P.append(P[-1] + [M[0, 2], M[1, 2], np.arctan2(M[1, 0], M[0, 0]), np.log(np.hypot(M[0, 0], M[1, 0]))])
    return np.array(P)


def steady(P):
    """เมทริกซ์ 2x3 ต่อเฟรม: พิกัดผลลัพธ์ → เฟรมดิบ"""
    n = 60; pad = np.vstack([2 * P[0] - P[n:0:-1], P, 2 * P[-1] - P[-2:-n - 2:-1]]); S = np.stack([cv2.GaussianBlur(pad[:, k:k + 1], (0, 0), sigmaX=.01, sigmaY=SIGMA)[:, 0] for k in range(4)], 1)[n:-n]; d = S - P; out = []
    for dx, dy, da, ds in d:
        s = np.exp(ds) * ZOOM; R = np.array([[np.cos(da), -np.sin(da)], [np.sin(da), np.cos(da)]]) * s; Ri = np.linalg.inv(R); c = np.array([269.5, 479.5]); out.append(np.float32(np.hstack([Ri, (c - Ri @ (c + [dx, dy]))[:, None]])))
    return out, np.abs(d).max(0)


def white(f):
    lab = cv2.cvtColor(cv2.resize(f, (270, 480), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, cv2.COLOR_BGR2LAB); t = np.zeros(2, np.float32)
    for _ in range(3): d = K.balance(lab); lab[..., 1:] += d; t += d                     # หินที่อมฟ้ามากต้องวัดซ้ำหลังปรับแล้ว
    return t


def neutral(f, k=.85):
    """แสงฟ้าจากหน้าประตูที่ตกบนองค์หินและโต๊ะทอง → กลับเป็นงาช้างกับทอง · ใบบัวสีเขียวเข้มบนพื้นไม่แตะ เพราะเลือกเฉพาะส่วนสว่าง"""
    lab = cv2.cvtColor(f.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); L, A, B = cv2.split(lab); m = np.clip((cv2.GaussianBlur(L, (0, 0), 3) - 40) / 20, 0, 1) * k
    A = np.where(A < 1, A + (1 - A) * m, A); B = np.where(B < 7, B + (7 - B) * m, B); return np.clip(cv2.cvtColor(cv2.merge([L, A.astype(np.float32), B.astype(np.float32)]), cv2.COLOR_LAB2BGR) * 255 + .5, 0, 255).astype(np.uint8)


def one(i):
    im, _ = F.fuse(frames, i, RADIUS, M=M[i]); f = K.look(np.clip(F.deblur(im), 0, 255), LOOK[num], shift[i]); return neutral(f) if num == 6528 else f


num, a, b, out = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
frames = F.read(SRC / f'{num}.mp4', 0, 2000); M, far = steady(path(frames)); print('แก้สั่นสูงสุด', far.round(3), flush=True)
shift = np.array([white(f) for f in frames]); shift = np.stack([cv2.GaussianBlur(np.float32(shift[:, k:k + 1]), (0, 0), sigmaX=.01, sigmaY=24, borderType=cv2.BORDER_REPLICATE)[:, 0] for k in range(2)], 1); w0, w1, f0, f1 = WARM[num]; shift = shift * (w0 + (w1 - w0) * np.clip((np.arange(len(frames)) - f0) / (f1 - f0), 0, 1))[:, None]
todo = [int(x) for x in sys.argv[6].split(',')] if '--still' in sys.argv else range(a, b)
with Pool(4) as pool:
    if '--still' in sys.argv: cv2.imwrite(out, np.hstack(pool.map(one, todo, 1)), [1, 92]); sys.exit()
    ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1080x1920', '-r', '24', '-i', '-', '-c:v', 'libx264', '-crf', '11', '-preset', 'veryfast', '-pix_fmt', 'yuv444p', out], stdin=subprocess.PIPE)
    for f in pool.imap(one, todo, 2): ff.stdin.write(f.tobytes())
    ff.stdin.close(); ff.wait()
print(out, b - a, 'เฟรม')

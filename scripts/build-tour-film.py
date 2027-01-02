# ตัดต่อคลิปเดินชมตำหนัก 9:16
#   1) กันสั่น: ffmpeg -i X.mp4 -vf vidstabdetect=shakiness=7:accuracy=15:result=X.trf -f null -  แล้ว  vidstabtransform=input=X.trf:smoothing=36:optzoom=1:zoom=1.5
#   2) แต่งสี: edit-tour-film.py → a.mp4 (ประตู) b.mp4 (ลานบัวถึงแท่น) c.mp4 (ไล่องค์พระ) ที่ 1080×1920
#   3) ป้าย:  tour-film-titles.mjs <โฟลเดอร์>/t
#   4) python3 scripts/build-tour-film.py <โฟลเดอร์งาน> <ออก.mp4> [--still วินาที,...]
# ต้นฉบับ 24 เฟรม/วิ เล่นที่ 30 จึงเร็วขึ้น 1.25 เท่าพอดีและได้ทุกเฟรม ไม่กระตุก
import subprocess, sys
from pathlib import Path
import cv2, numpy as np

ROOT = Path(__file__).resolve().parent.parent; W, H, FPS, X = 1080, 1920, 30, .6
work = Path(sys.argv[1]); out = sys.argv[2]
photo = lambda n: cv2.imread(str(max((ROOT / 'public/images/tour').glob(f'{n}-[0-9]*.webp'), key=lambda p: int(p.stem.split('-')[-1]))))
ease = lambda x: (lambda x: x * x * (3 - 2 * x))(min(1, max(0, x)))


class Clip:
    def __init__(s, name, a, b): s.cap = cv2.VideoCapture(str(work / f'{name}.mp4')); s.a = round(a * 24); s.n = round((b - a) * 24); s.at = -1; s.dur = s.n / FPS
    def frame(s, t):
        i = s.a + min(s.n - 1, int(t * FPS + .5))
        if i != s.at + 1 and i != s.at: s.cap.set(cv2.CAP_PROP_POS_FRAMES, i); s.at = i - 1
        if i == s.at + 1: ok, s.img = s.cap.read(); s.at = i
        return s.img


class Push:
    """ภาพนิ่งเคลื่อนช้า ๆ ระดับเศษพิกเซล: (จุดกลาง x, y เป็นสัดส่วน, ความกว้างกรอบเป็นสัดส่วนของภาพ) จากต้นไปปลาย"""
    def __init__(s, name, dur, p, q): s.img = photo(name); s.dur, s.p, s.q = dur, p, q
    def frame(s, t):
        k = ease(t / s.dur) * .6 + t / s.dur * .4; h, w = s.img.shape[:2]; x, y, f = [a + (b - a) * k for a, b in zip(s.p, s.q)]
        z = W / (w * f); m = np.float32([[z, 0, W / 2 - x * w * z], [0, z, H / 2 - y * h * z]])
        return cv2.warpAffine(s.img, m, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)


def ground():
    yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot((xx / W - .5) * .8, yy / H - .42)
    return (np.float32([26, 20, 74]) * (1 - .75 * np.clip(r / .75, 0, 1))[..., None]).astype(np.uint8)


class Cards:
    """ภาพแนวนอนใส่กรอบทองบนพื้นแดงเข้ม ขึ้นมาทีละภาพ"""
    def __init__(s, dur, items): s.dur, s.bg, s.items = dur, ground(), [(cv2.resize(i, (w, round(i.shape[0] * w / i.shape[1])), interpolation=cv2.INTER_AREA), y, t0) for i, w, y, t0 in ((photo(n), w, y, t0) for n, w, y, t0 in items)]
    def frame(s, t):
        f = s.bg.copy()
        for img, y, t0 in s.items:
            k = ease((t - t0) / .9)
            if k <= 0: continue
            h, w = img.shape[:2]; x = (W - w) // 2; dy = (1 - k) * 46; c = cv2.copyMakeBorder(img, 3, 3, 3, 3, cv2.BORDER_CONSTANT, value=(63, 169, 216))
            z = 1 + .0; m = np.float32([[z, 0, x - 3], [0, z, y - 3 + dy]]); lay = cv2.warpAffine(c, m, (W, H), flags=cv2.INTER_LINEAR); a = cv2.warpAffine(np.ones(c.shape[:2], np.float32), m, (W, H)) * k
            y0, y1 = max(0, int(y - 6)), min(H, int(y + h + 60)); f[y0:y1] = (f[y0:y1] * (1 - a[y0:y1, :, None]) + lay[y0:y1] * a[y0:y1, :, None]).astype(np.uint8)
        return f


S = [Clip('a', .1, 10.5), Clip('b', 2, 15.6), Push('thousand-hands', 5.6, (.5, .5, .69), (.478, .40, .40)), Clip('c', .2, 40.8),
     Cards(5.4, [('lotus-pond', 960, 170, .2), ('phoenix', 960, 601, .8), ('gold-lotus', 960, 1244, 1.4)]), Cards(5.6, [('altar-wide', 1000, 460, .1)])]
start = [0.]
for s in S[:-1]: start.append(start[-1] + s.dur - X)
TOTAL = start[-1] + S[-1].dur
c0 = start[3]
TITLES = [('open', .5, 5.2), ('walk', start[1] + .9, start[1] + 5.6), ('main', start[2] + .7, start[2] + 5), ('left', c0 + .8, c0 + 5.4), ('mid', c0 + 12.6, c0 + 16.4), ('right', c0 + 18.2, c0 + 23), ('art', start[4] + 1.6, start[5] + .2), ('end', start[5] + .9, TOTAL + 2)]
lay = {}
for n, *_ in TITLES:
    p = cv2.imread(str(work / 't' / f'{n}.png'), cv2.IMREAD_UNCHANGED); a = p[..., 3].astype(np.float32) / 255; r = np.where(a.max(1) > 0)[0]; y0, y1 = r[0], r[-1] + 1
    lay[n] = (y0, y1, p[y0:y1, :, :3].astype(np.float32) * a[y0:y1, :, None], a[y0:y1, :, None])


def frame(t):
    i = max(j for j in range(len(S)) if t >= start[j] - 1e-6); f = S[i].frame(t - start[i])
    if i and t - start[i] < X: k = ease((t - start[i]) / X); f = cv2.addWeighted(S[i - 1].frame(t - start[i - 1]), 1 - k, f, k, 0)
    for n, a, b in TITLES:
        k = min(ease((t - a) / .7), ease((b - t) / .6))
        if k > 0: y0, y1, c, m = lay[n]; f = f.copy(); f[y0:y1] = np.clip(f[y0:y1] * (1 - m * k) + c * k, 0, 255).astype(np.uint8)
    k = ease((TOTAL - t) / .8)
    return f if k >= 1 else (f * k).astype(np.uint8)


print('ยาว', round(TOTAL, 2), 'เริ่มฉาก', [round(x, 2) for x in start])
if '--still' in sys.argv:
    fs = [cv2.resize(frame(float(t)), (360, 640), interpolation=cv2.INTER_AREA) for t in sys.argv[-1].split(',')]; fs += [fs[0] * 0] * (-len(fs) % 6)
    cv2.imwrite(out, np.vstack([np.hstack(fs[i:i + 6]) for i in range(0, len(fs), 6)])); sys.exit()
music = ROOT / 'public/audio/long-putuo-sea.m4a'
ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-ss', '0', '-t', str(TOTAL), '-i', str(music),
                       '-af', f'afade=t=in:d=0.6,afade=t=out:st={TOTAL - 3.5}:d=3.5,volume=7.6dB,alimiter=limit=0.84:level=false', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out], stdin=subprocess.PIPE)
for i in range(int(TOTAL * FPS)): ff.stdin.write(frame(i / FPS).tobytes())
ff.stdin.close(); ff.wait()

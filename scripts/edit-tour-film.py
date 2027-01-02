# แต่งสีคลิปเดินชมตำหนัก: ใช้สูตรสีเดียวกับภาพนิ่ง (edit-tour-photos.py) สมดุลขาวเกลี่ยตามเวลาไม่ให้สีวูบ
#   python3 scripts/edit-tour-film.py <เข้า.mp4> <ออก.mp4> [กว้าง สูง]
import importlib.util, subprocess, sys
from multiprocessing import Pool
from pathlib import Path
import cv2, numpy as np

spec = importlib.util.spec_from_file_location('photos', Path(__file__).with_name('edit-tour-photos.py'))
ph = importlib.util.module_from_spec(spec); spec.loader.exec_module(ph)
cv2.setNumThreads(1)


def white(f):
    rgb = (cv2.resize(f, (270, 480), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255) ** 2.2
    mx, mn = rgb.max(2), rgb.min(2); m = (mx > .3) & (mx < .93) & ((mx - mn) / (mx + 1e-4) < .3)
    if m.sum() < 300: return [np.nan] * 3
    g = rgb[m].mean(0); return list((g.mean() / g) ** .8)


def work(a):
    f, gain, size = a; f = ph.grade(f, dict(lift=.22, warm=.6), np.float32(gain))
    return cv2.resize(f, size, interpolation=cv2.INTER_LANCZOS4)


if __name__ == '__main__':
    src, dst = sys.argv[1:3]; size = tuple(map(int, sys.argv[3:5])) or (1080, 1920)
    cap = cv2.VideoCapture(src); fps = cap.get(5); frames = []
    while True:
        ok, f = cap.read()
        if not ok: break
        frames.append(f)
    with Pool(4) as pool:
        g = np.array(pool.map(white, frames, 16)); i = np.arange(len(g))
        for c in range(3): ok = ~np.isnan(g[:, c]); g[:, c] = np.interp(i, i[ok], g[ok, c])
        g = np.stack([cv2.GaussianBlur(np.float32(g[:, c])[:, None], (0, 0), 20, borderType=cv2.BORDER_REPLICATE)[:, 0] for c in range(3)], 1)
        out = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{size[0]}x{size[1]}', '-r', str(fps), '-i', '-', '-vf', 'unsharp=5:5:.6:5:5:0', '-c:v', 'libx264', '-crf', '13', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', dst], stdin=subprocess.PIPE)
        for f in pool.imap(work, ((f, g[k], size) for k, f in enumerate(frames)), 8): out.stdin.write(f.tobytes())
        out.stdin.close(); out.wait()
    print(dst, len(frames), 'เฟรม')

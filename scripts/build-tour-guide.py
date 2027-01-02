# เสียงนำชมของหน้า /tour: วางเสียงพูดเดิม (public/audio/tour-th-1.mp3) ให้ตรงกับคลิปยาว 75 วินาที แล้วคลอด้วยเพลงของคลิปเบา ๆ
#   python3 scripts/build-tour-guide.py        ต้องมี numpy, scipy และ ffmpeg → public/audio/tour-th-2.mp3
# ถ้าตัดคลิปใหม่ให้แก้ PLACE และ chapters ใน src/data/tour.ts ไปด้วยกัน
import subprocess, tempfile
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d

ROOT = Path(__file__).resolve().parent.parent
SR, LEN = 48000, 74.83
# (เริ่ม, จบ) ในไฟล์เสียงพูดเดิม → วินาทีในคลิปใหม่
PLACE = [
    (.34, 6.80, .5),                                   # ยินดีต้อนรับ … เชิญเดินผ่านประตู (ประตูในคลิปเปิดพอดี)
    (7.98, 10.30, 11.6), (10.98, 15.62, 14.27),        # ลองมองที่พื้นหน้าแท่น
    (18.50, 22.38, 19.2),                              # ตรงกลางคือองค์ประธาน
    (35.16, 36.24, 23.5), (36.76, 39.82, 24.86),       # จากจุดกราบ จะเห็นองค์พระซ้อนกัน
    (23.96, 32.86, 28.5),                              # เริ่มชมจากฝั่งซ้าย
    (41.30, 52.66, 41.9),                              # เมื่อมองไปทางขวา
    (55.34, 60.32, 65.3), (60.76, 63.94, 70.7),        # ก่อนกลับ … เดินทางกลับโดยสวัสดิภาพ
]


def load(name, ch):
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(ROOT / 'public/audio' / name), '-t', '80', '-ac', str(ch), '-ar', str(SR), f.name], check=True)
        return wavfile.read(f.name)[1].astype(float) / 32768


db = lambda x: 10 ** (x / 20)
voice, n = load('tour-th-1.mp3', 1), int(LEN * SR)
say, talk = np.zeros(n), np.zeros(n)
for a, b, at in PLACE:
    pad = int(.06 * SR)
    i, j, k = int(a * SR) - pad, int(b * SR) + pad, int(at * SR) - pad
    seg = voice[i:j].copy()
    f = int(.03 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    say[k:k + len(seg)] += seg
    talk[k:k + len(seg)] = 1
# ลดช่วงดัง-เบาของเสียงพูดเล็กน้อย แล้วตั้งระดับให้ฟังชัดจากลำโพงมือถือ
env = np.sqrt(uniform_filter1d(say ** 2, int(.12 * SR))) + 1e-5
ref = np.sqrt((say[talk > 0] ** 2).mean())
say *= np.clip((env / ref) ** -.3, .6, 1.7)
say *= db(-18) / np.sqrt((say[talk > 0] ** 2).mean())

music = load('long-putuo-sea.m4a', 2)[:n]
music *= db(-18) / np.sqrt((music ** 2).mean())
# เพลงหลบลงระหว่างพูด ดังขึ้นในช่วงที่ไม่มีคำบรรยาย (ซุ้มทองและเสามังกร)
near = (uniform_filter1d(talk, int(1.3 * SR)) > .02).astype(float)
duck = uniform_filter1d(near, int(.9 * SR))
music *= db(-5 - 14 * duck)[:, None]
fade = lambda s: np.clip(np.arange(n) / (s * SR), 0, 1)
music *= (fade(.6) * np.clip((n - np.arange(n)) / (3.2 * SR), 0, 1))[:, None]
mix = music + say[:, None]
print('เสียงพูดดังกว่าเพลงตอนพูด %.1f dB' % (20 * np.log10(np.sqrt((say[talk > 0] ** 2).mean()) / np.sqrt((music[talk > 0] ** 2).mean()))))
with tempfile.NamedTemporaryFile(suffix='.wav') as f:
    wavfile.write(f.name, SR, mix.astype(np.float32))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-af', 'volume=3dB,alimiter=limit=0.84:level=false', '-c:a', 'libmp3lame', '-b:a', '96k', str(ROOT / 'public/audio/tour-th-2.mp3')], check=True)

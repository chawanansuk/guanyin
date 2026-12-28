# เพลงคลอการสวดพระนาม 南無觀世音菩薩 สำหรับห้องสวดมนต์ (/chanting)
#
# ทำนองแต่งใหม่ บันไดเสียงห้าเสียงโหมดกง (宮) หนึ่งจบ = 8 จังหวะ: เจ็ดพยางค์แล้วลากพยางค์สุดท้าย
# วรรค 起承轉合 สี่จบเป็นหนึ่งรอบ เล่นสองรอบ (รอบสองมีขลุ่ยตอบ) แล้ววนต่อ ไฟล์มีหางเสียงเกินมา TAIL วินาที
# หน้าเว็บเริ่มรอบถัดไปทับหางเสียงของรอบก่อน จึงวนได้ไม่สะดุด — ห้ามเปลี่ยน BPM หรือ BEATS โดยไม่แก้ src/lib/chant.mjs
#
# ใช้เสียงเครื่องดนตรีชุดเดียวกับ render-pang-music.py (FluidR3_GM สัญญา MIT) วิธีติดตั้งอยู่หัวไฟล์นั้น
#   python3 scripts/render-chant-music.py
import importlib.util, os, subprocess, tempfile, wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('pang_music', ROOT / 'scripts' / 'render-pang-music.py')
pm = importlib.util.module_from_spec(spec); spec.loader.exec_module(pm)
SR, SF2, OUT = pm.SR, pm.SF2, pm.OUT
TEMPI = {'slow': 54, 'normal': 72}
BEATS, TAIL = 64, 4.0
D = 62                                             # เร กลาง: ผู้หญิงร้องตามได้ ผู้ชายร้องต่ำลงหนึ่งเทฟ
SCALE = [0, 2, 4, 7, 9]
key = lambda d: D + SCALE[d % 5] + 12 * (d // 5)
# ขั้นเสียงของเจ็ดพยางค์: 南 無 觀 世 音 菩 薩 (พยางค์สุดท้ายลาก 2 จังหวะ)
PHRASES = [[0, 1, 2, 3, 4, 3, 2], [2, 3, 4, 3, 2, 2, 1], [3, 4, 5, 4, 3, 2, 3], [4, 3, 2, 1, 2, 1, 0]]
BASS = [[0, 3], [0, 1], [3, 0], [1, 0]]            # เบสที่จังหวะ 1 และ 5
ANSWER = [[4, 5], [3, 2], [5, 4], [1, 0]]          # ขลุ่ยตอบช่วงลากพยางค์สุดท้าย รอบที่สอง


def song(bpm):
    rng = np.random.default_rng(3300 + bpm)
    S = pm.Song(rng, bpm); b = S.beat
    for verse in range(2):
        for p, notes in enumerate(PHRASES):
            t0 = (verse * 32 + p * 8) * b
            for i, d in enumerate(notes):
                long = 2 if i == 6 else 1
                S.note('lead', t0 + i * b, key(d), long * b * 1.25, 70 + (8 if i == 0 else 0), 0.006)
                S.note('voice', t0 + i * b, key(d) - 12, long * b * 0.97, 52 if verse == 0 else 58, 0.004)
            for j, d in enumerate(BASS[p]):
                S.note('bass', t0 + j * 4 * b, key(d) - 24, 4 * b, 58, 0.004)
                S.note('bass', t0 + (j * 4 + 2) * b, key(d) - 12, 2 * b, 40, 0.004)
            if verse:
                for j, d in enumerate(ANSWER[p]):
                    S.note('flute', t0 + (6.5 + j * 0.75) * b, key(d) + 12, 0.8 * b, 54, 0.004)
        S.note('bells', verse * 32 * b, D, 6.0, 50, 0)
    return S


# เครื่องดนตรี: พิณนำ · เสียงฮัมหมู่คลอทำนองเบา ๆ ต่ำลงหนึ่งเทฟ · พิณเบส · ขลุ่ย · ระฆัง
PROG = {'lead': (107, 54, 1.0, .40), 'voice': (52, 70, .42, .55), 'bass': (107, 46, .55, .25), 'flute': (77, 84, .38, .50), 'bells': (14, 64, .40, .60)}


def render(bpm):
    S = song(bpm); end = BEATS * S.beat + TAIL
    dry = np.zeros((int(end * SR), 2)); bus = np.zeros_like(dry)
    for part, evs in S.parts.items():
        prog, pan, level, send = PROG[part]
        y = pm.render_part(SF2, evs, prog, pan, end).astype(np.float64) * level
        dry += y; bus += y * send
    out = dry * .8 + pm.reverb(bus, np.random.default_rng(bpm))
    fade = int(SR * 2.5); out[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
    return out


def muyu():
    # ไม้ปลา: บล็อกไม้เสียงต่ำ ลดลงอีก 2 ครึ่งเสียง ห้องก้องสั้น ๆ
    import tinysoundfont
    s = tinysoundfont.Synth(gain=0, samplerate=SR); sf = s.sfload(str(SF2))
    s.program_select(0, sf, 128, 0, True); s.pitchbend_range(0, 2.0); s.pitchbend(0, 0)
    s.noteon(0, 77, 100)
    x = np.frombuffer(s.generate(int(SR * .5)), dtype=np.float32).reshape(-1, 2).astype(np.float64).copy()
    on = int(np.argmax(np.abs(x).max(1) > np.abs(x).max() * .05)); x = np.roll(x, -on, 0); x[-on or len(x):] = 0
    x = x + pm.reverb(x, np.random.default_rng(1), .5, .004) * .25
    x[-2000:] *= np.linspace(1, 0, 2000)[:, None]
    return x


def write(name, x, lufs=None, rate='72k', mono=False):
    x = x / np.abs(x).max() * .8
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf: tmp = tf.name
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    gain = 0.0
    if lufs is not None:                            # ยกความดังคงที่ทั้งไฟล์ ไม่ใช้ loudnorm: รอยต่อของวงต้องดังเท่ากัน
        r = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        gain = lufs - float(r.rsplit('I:', 1)[1].split()[0])
    dst = OUT / name
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-af', f'highpass=f=45,volume={gain:.2f}dB,alimiter=limit=0.8:level=0', '-ac', '1' if mono else '2',
                    '-c:a', 'libmp3lame', '-b:a', rate, str(dst)], check=True)
    os.unlink(tmp); print(name, f'{len(x) / SR:.2f} วินาที', dst.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    for name, bpm in TEMPI.items(): write(f'chant-{name}.mp3', render(bpm), -20)
    write('chant-muyu.mp3', muyu(), rate='64k', mono=True)

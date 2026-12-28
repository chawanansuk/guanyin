# เพลงคลอการสวดพระนาม 南無觀世音菩薩 สำหรับห้องสวดมนต์ (/chanting)
#
# ทำนองแต่งใหม่ บันไดเสียงห้าเสียงโหมดกง (宮) หนึ่งจบ = 8 จังหวะ: เจ็ดพยางค์แล้วลากพยางค์สุดท้าย
# วรรค 起承轉合 สี่จบเป็นหนึ่งรอบ หนึ่งท่อนมีสองรอบ (8 จบ) มีห้าท่อน เครื่องดนตรีและทำนองต่างกัน
# หน้าเว็บเล่นต่อกันจนครบแล้วจึงวน แต่ละไฟล์มีหางเสียงเกินมา TAIL วินาที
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
A = [[0, 1, 2, 3, 4, 3, 2], [2, 3, 4, 3, 2, 2, 1], [3, 4, 5, 4, 3, 2, 3], [4, 3, 2, 1, 2, 1, 0]]
B = [[3, 4, 5, 6, 5, 4, 5], [5, 6, 7, 6, 5, 4, 3], [4, 5, 6, 5, 4, 3, 4], [3, 4, 3, 2, 1, 1, 0]]
# คอร์ดที่จังหวะ 1 และ 5 ของแต่ละวรรค (ครึ่งเสียงจากโน้ตหลัก)
I, II, IV, V, VI = [0, 4, 7], [2, 5, 9], [5, 9, 0], [7, 11, 2], [9, 0, 4]
CA = [[I, VI], [VI, V], [IV, V], [IV, I]]
CB = [[I, VI], [VI, V], [IV, VI], [V, I]]
ANSWER = [[4, 5], [3, 2], [5, 4], [1, 0]]          # ขลุ่ยตอบช่วงลากพยางค์สุดท้าย
# ท่อน: (ทำนองสองรอบ, เครื่องนำ, เสียงฮัม, เครื่องสาย, ขลุ่ยตอบในรอบที่สอง)
SECTIONS = [('AA', 'koto', 1.0, 0, True), ('AA', 'flute', .8, .8, False), ('BA', 'strings', .9, .7, True), ('AB', 'harp', 1.3, .5, False), ('BB', 'both', 1.1, 1.0, False)]


def song(bpm, section):
    verses, lead, hum, pads, reply = SECTIONS[section]
    rng = np.random.default_rng(3300 + bpm + section)
    S = pm.Song(rng, bpm); b = S.beat
    for v, which in enumerate(verses):
        for p, notes in enumerate(A if which == 'A' else B):
            t0 = (v * 32 + p * 8) * b
            for i, d in enumerate(notes):
                long = 2 if i == 6 else 1; k = key(d); accent = 8 if i == 0 else 0
                if lead in ('koto', 'harp', 'both'): S.note('harp' if lead == 'harp' else 'koto', t0 + i * b, k, long * b * 1.3, 70 + accent, .006)
                if lead == 'harp': S.note('harp', t0 + i * b, k + 12, long * b * 1.3, 52, .006)
                if lead in ('flute', 'both'): S.note('flute', t0 + i * b, k + 12, long * b * 1.0, 60 + accent, .005)
                if lead == 'strings': S.note('strings', t0 + i * b, k, long * b * 1.03, 64 + accent, .005)
                S.note('voice', t0 + i * b, k - 12 if which == 'A' else k - 12, long * b * .97, 50 + 6 * v, .004)
            for j, c in enumerate((CA if which == 'A' else CB)[p]):
                at = t0 + j * 4 * b; root = D - 24 + c[0]
                S.note('bass', at, root, 4 * b, 60, .004); S.note('bass', at + 2 * b, root + 12, 2 * b, 42, .004)
                tones = sorted(D - 12 + x for x in c)
                if pads:
                    for n in tones: S.note('pad', at, n, 4 * b + .2, 50, .01)
                if lead != 'koto':                      # ดีดกระจายคอร์ดเบา ๆ ใต้ทำนอง
                    run = tones + [tones[0] + 12, tones[1] + 12]
                    for i, n in enumerate([0, 1, 2, 3, 4, 3, 2, 1]): S.note('arp', at + i * b / 2, run[n], b * 1.5, 46 if i else 54, .01)
            if reply and v:
                for j, d in enumerate(ANSWER[p]): S.note('flute', t0 + (6.5 + j * .75) * b, key(d) + 12, .8 * b, 54, .004)
        if not v: S.note('bells', 0, D, 6.0, 50, 0)
    return S


# เสียง GM, ซ้ายขวา, ความดัง, ส่งเข้าห้องก้อง (เสียงฮัมกับเครื่องสายคูณตามท่อน)
PROG = {'koto': (107, 54, 1.0, .40), 'harp': (46, 54, 1.0, .45), 'strings': (48, 58, .55, .5), 'voice': (52, 70, .42, .55), 'bass': (107, 46, .55, .25), 'arp': (46, 42, .55, .4),
        'pad': (49, 64, .26, .55), 'flute': (73, 82, .42, .50), 'bells': (14, 64, .40, .60)}


def render(bpm, section):
    S = song(bpm, section); end = BEATS * S.beat + TAIL
    dry = np.zeros((int(end * SR), 2)); bus = np.zeros_like(dry)
    for part, evs in S.parts.items():
        prog, pan, level, send = PROG[part]
        level *= {'voice': SECTIONS[section][2], 'pad': SECTIONS[section][3]}.get(part, 1)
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
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-af', f'highpass=f=45,treble=g=2.5:f=3500,volume={gain:.2f}dB,alimiter=limit=0.8:level=0', '-ac', '1' if mono else '2',
                    '-c:a', 'libmp3lame', '-b:a', rate, str(dst)], check=True)
    os.unlink(tmp); print(name, f'{len(x) / SR:.2f} วินาที', dst.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    import sys
    for name, bpm in TEMPI.items():
        if sys.argv[1:] and name not in sys.argv[1:]: continue
        for i in range(len(SECTIONS)): write(f'chant-{name}-{i + 1}.mp3', render(bpm, i), -20)
    write('chant-muyu.mp3', muyu(), rate='64k', mono=True)

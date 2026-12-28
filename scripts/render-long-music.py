# เพลงฟังยาวในห้องสวดมนต์ (/chanting) สามเพลง เพลงละราว 6–8 นาที
#
# ทำนองแต่งใหม่ทั้งหมด เขียนด้วยตัวเลขโน้ต (1 2 3 5 6 บันไดห้าเสียง) วางบนคอร์ดที่เดินตามวรรค
# ' = สูงขึ้นหนึ่งเทฟ , = ต่ำลงหนึ่งเทฟ r = หยุด ตัวเลขหลัง : คือจำนวนจังหวะ
# ใช้เสียงเครื่องดนตรีชุดเดียวกับ render-pang-music.py (FluidR3_GM สัญญา MIT) วิธีติดตั้งอยู่หัวไฟล์นั้น
#   python3 scripts/render-long-music.py [ชื่อเพลง ...]
import importlib.util, json, os, re, subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('pang_music', ROOT / 'scripts' / 'render-pang-music.py')
pm = importlib.util.module_from_spec(spec); spec.loader.exec_module(pm)
SR, OUT = pm.SR, pm.OUT
MAJOR = [0, 2, 4, 5, 7, 9, 11]
CHORD = {'I': [0, 4, 7], 'ii': [2, 5, 9], 'iii': [4, 7, 11], 'IV': [5, 9, 0], 'V': [7, 11, 2], 'vi': [9, 0, 4], 'Vs': [7, 0, 2], 'I2': [0, 2, 7]}
GM = dict(piano=0, celesta=8, bells=14, harp=46, strings=48, slow=49, choir=52, cello=42, flute=73, shaku=77, koto=107, pad=89)


def tune(text):
    """'3:1.5 5:.5' → [(ครึ่งเสียงจากโน้ตหลัก หรือ None, จังหวะ)]"""
    out = []
    for tok in text.replace('|', ' ').split():
        n, b = tok.split(':')
        out.append((None if n[0] == 'r' else MAJOR[int(n[0]) - 1] + 12 * (n.count("'") - n.count(',')), float(b)))
    return out


# แต่ละท่อน: (ทำนอง, คอร์ดทีละห้อง — ห้องที่มีสองคอร์ดคั่นด้วย /)
SONGS = {
    'putuo-sea': dict(
        key=57, bpm=60, meter=4, arp='harp', lead='flute', second='cello', amb='waves',
        A=("3:1.5 5:.5 6:1 5:1 | 1':2 6:1 5:1 | 6:1.5 1':.5 6:1 5:1 | 5:1 3:1 2:2 | 3:1.5 5:.5 6:1 1':1 | 6:1 5:1 3:2 | 2:1 3:.5 5:.5 3:1 2:1 | 1:3 r:1", 'I vi IV Vs I vi ii/V I'),
        B=("1':1.5 2':.5 1':1 6:1 | 5:3 3:1 | 6:1.5 1':.5 2':1 1':1 | 2':3 r:1 | 3':1.5 2':.5 1':1 6:1 | 5:1 6:1 5:1 3:1 | 6:1 1':1 2':1 5:1 | 1':3 r:1", 'IV I IV V vi iii ii/V I'),
        C=("6:2 1':1 6:1 | 6:1.5 5:.5 6:2 | 5:2 3:1 5:1 | 2:3 r:1 | 6:1 1':1 2':1 1':1 | 6:1 5:1 6:2 | 2:1 3:1 5:1 2:1 | 1:3 r:1", 'vi IV I Vs vi IV ii/V I')),
    'moon-water': dict(
        key=57, bpm=54, meter=4, arp='koto', lead='shaku', second='celesta', amb='stream',      # จบวรรคที่ 6: สีสันแบบไมเนอร์ห้าเสียง
        A=("6,:2 1:1 2:1 | 3:3 5:1 | 6:1.5 5:.5 3:1 2:1 | 3:3 r:1 | 5:1 6:1 5:1 3:1 | 2:1.5 3:.5 2:1 1:1 | 2:1 3:1 1:1 5,:1 | 6,:3 r:1", 'vi iii IV iii I ii/IV ii/iii vi'),
        B=("6:2 1':1 6:1 | 5:1.5 6:.5 5:1 3:1 | 6:1 1':1 2':1 1':1 | 3':3 r:1 | 2':1.5 1':.5 6:1 1':1 | 6:1 5:1 3:2 | 2:1 3:1 5:1 3:1 | 6:3 r:1", 'IV I IV vi ii iii ii/iii vi'),
        C=("3':2 2':1 1':1 | 2':1.5 1':.5 6:2 | 1':1 6:1 5:1 3:1 | 5:3 r:1 | 6:1.5 1':.5 6:1 5:1 | 3:1 5:1 6:2 | 5:1 3:1 2:1 3:1 | 6,:3 r:1", 'vi ii I Vs IV vi I/iii vi')),
    'lotus-dawn': dict(
        key=65, bpm=76, meter=3, arp='piano', lead='strings', second='flute', amb=None, flute_oct=0,          # สามจังหวะ ไหวเอนช้า ๆ
        A=("3:2 5:1 | 6:2 5:1 | 1':2 6:1 | 5:3 | 3:2 5:1 | 6:1 5:1 3:1 | 2:2 3:1 | 2:3 | 3:2 5:1 | 6:2 1':1 | 2':2 1':1 | 6:3 | 5:1 6:1 5:1 | 3:2 2:1 | 1:3 | 1:2 r:1", 'I vi IV I I vi ii V I vi ii IV I V I I'),
        B=("1':2 2':1 | 3':2 2':1 | 1':1 2':1 1':1 | 6:3 | 6:2 1':1 | 2':2 1':1 | 6:1 5:1 6:1 | 5:3 | 1':2 2':1 | 3':2 5':1 | 3':1 2':1 1':1 | 6:3 | 5:2 6:1 | 2':2 6:1 | 1':3 | 1':2 r:1", 'IV I vi vi ii V IV I IV I vi IV I V I I'),
        C=("6:3 | 3:2 5:1 | 6:2 1':1 | 6:3 | 5:2 3:1 | 2:2 3:1 | 5:3 | 5:2 r:1 | 6:3 | 1':2 2':1 | 1':2 6:1 | 5:3 | 3:2 5:1 | 2:2 3:1 | 1:3 | 1:2 r:1", 'vi iii IV IV I ii Vs V vi IV IV I I V I I')),
}
# ลำดับท่อน: (ท่อน, เครื่องนำ, ความแน่นของวง 0–3, เลื่อนคีย์)
FORM = [('intro', None, 0, 0), ('A', 'second', 0, 0), ('A', 'lead', 1, 0), ('B', 'lead', 2, 0), ('A', 'lead', 1, 0), ('inter', None, 1, 0),
        ('C', 'second', 1, 0), ('C', 'lead', 2, 0), ('B', 'both', 3, 0), ('A', 'lead', 2, 0), ('inter', None, 0, 0),
        ('A', 'second', 1, 2), ('B', 'both', 3, 2), ('C', 'lead', 2, 2), ('A', 'both', 3, 2), ('A', 'second', 0, 2), ('outro', None, 0, 2)]
FORM3 = [('intro', None, 0, 0), ('A', 'second', 0, 0), ('A', 'lead', 1, 0), ('B', 'lead', 2, 0), ('C', 'second', 1, 0), ('A', 'lead', 2, 0), ('inter', None, 0, 0),
         ('C', 'lead', 2, 2), ('B', 'both', 3, 2), ('A', 'both', 2, 2), ('A', 'second', 0, 2), ('outro', None, 0, 2)]
# เครื่องดนตรี: เสียง GM, ตำแหน่งซ้ายขวา, ความดัง, ส่งเข้าห้องก้อง, เลื่อนเทฟ
MIX = {'flute': ('flute', 74, .62, .55, 12), 'shaku': ('shaku', 72, .60, .60, 12), 'strings': ('strings', 58, .62, .50, 0), 'cello': ('cello', 50, .80, .45, 0),
       'celesta': ('celesta', 80, .85, .60, 12), 'harp': ('harp', 46, .95, .45, 0), 'koto': ('koto', 48, .85, .45, 0), 'piano': ('piano', 60, 1.05, .45, 0)}


def chords(spec): return [[c for c in bar.split('/')] for bar in spec.split()]


def nearest(prev, pcs, lo, hi):
    """วางคอร์ดให้แต่ละแนวขยับน้อยที่สุดจากคอร์ดก่อน"""
    cands = [[n for n in range(lo, hi) if n % 12 == p % 12] for p in pcs]
    best = None
    for a in cands[0]:
        for b in cands[1]:
            for c in cands[2]:
                v = sorted((a, b, c))
                if v[2] - v[0] > 14 or v[1] - v[0] < 3: continue
                cost = sum(abs(x - y) for x, y in zip(v, prev))
                if best is None or cost < best[0]: best = (cost, v)
    return best[1]


def arrange(name, rng):
    g = SONGS[name]; m = g['meter']; beat = 60 / g['bpm']; S = pm.Song(rng, g['bpm'])
    t = 1.2; voicing = [g['key'] - 5, g['key'], g['key'] + 4]
    form = FORM3 if m == 3 else FORM
    S.note('bells', .3, g['key'], 6, 46, 0)
    for si, (sec, who, dense, shift) in enumerate(form):
        key = g['key'] + shift
        if sec in 'ABC': notes, prog = tune(g[sec][0]), chords(g[sec][1])
        else: notes, prog = [], chords({'intro': 'I vi IV Vs', 'inter': 'vi IV ii Vs', 'outro': 'IV I/Vs I I'}[sec]) if name != 'moon-water' else chords({'intro': 'vi IV ii iii', 'inter': 'IV I ii iii', 'outro': 'IV ii/iii vi vi'}[sec])
        bars = len(prog); last = sec == 'outro'
        # เส้นเวลาของท่อน: หายใจเล็กน้อยท้ายวรรค และช้าลงตอนจบเพลง
        step = np.ones(bars * m * 2)
        for b in range(bars):
            if (b + 1) % (8 if m == 3 else 4) == 0: step[b * m * 2 + m * 2 - 2:b * m * 2 + m * 2] = 1.08
        if last: step *= np.linspace(1.03, 1.5, len(step))
        grid = t + np.concatenate([[0], np.cumsum(step * beat / 2)])
        at = lambda b: float(np.interp(b * 2, np.arange(len(grid)), grid))
        full = 50 + 6 * dense
        # คอร์ด: เครื่องดีดกระจาย + เครื่องสายลากยาว + เบส
        for b, bar in enumerate(prog):
            span = m / len(bar)
            for ci, c in enumerate(bar):
                b0 = b * m + ci * span; pcs = [key + x for x in CHORD[c]]
                voicing = nearest(voicing, pcs, key - 9, key + 12)
                root = key - 24 + CHORD[c][0]; root += 12 if root < 36 else 0
                end = at(b0 + span)
                S.note('bass', at(b0), root, (end - at(b0)) * 1.05, 50 + 4 * dense, .004)
                if dense >= 1 or last:
                    for v in voicing: S.note('pad', at(b0), v, end - at(b0) + .25, 38 + 6 * dense, .01)
                if dense >= 3:
                    for v in voicing[1:]: S.note('choir', at(b0), v, end - at(b0) + .2, 48, .01)
                low = [n for n in range(key - 12, key + 16) if n % 12 in [p % 12 for p in pcs]]
                k = int(span * 2)
                shape = [0, 2, 3, 4, 5, 4, 3, 2] if m == 4 else [0, 2, 3, 4, 3, 2]
                if last and b == bars - 1: S.note('arp', at(b0), low[0], 4, 46, 0); S.note('arp', at(b0) + .12, low[2], 4, 42, 0); S.note('arp', at(b0) + .24, low[4], 4, 40, 0); continue
                for i in range(k):
                    if dense == 0 and i % 2: continue                       # ท่อนโปร่ง: ดีดเฉพาะจังหวะหลัก
                    S.note('arp', at(b0 + i / 2), low[min(shape[i], len(low) - 1)], beat * 1.8, full + (7 if i == 0 else 0) - (4 if i % 2 else 0), .012)
        # ทำนอง
        leads = {'lead': [g['lead']], 'second': [g['second']], 'both': [g['lead'], g['second']], None: []}[who]
        total = sum(b for _, b in notes); phrase = total / 2
        for inst in leads:
            b0 = 0.0
            for n, d in notes:
                if n is not None:
                    pos = (b0 % phrase) / phrase
                    vel = 66 + 5 * dense + 12 * np.sin(np.pi * min(1, pos + .1)) - (14 if who == 'both' and inst == g['second'] else 0)
                    k = key + n + (g.get('flute_oct', 12) if inst == 'flute' else MIX[inst][4])
                    if inst == 'cello': k = key + n - 12 if n >= 0 else key + n
                    if who == 'both' and inst == 'cello': k = key + n - 12
                    t0, t1 = at(b0), at(b0 + d)
                    # โน้ตประดับสั้น ๆ ก่อนโน้ตยาว เฉพาะเครื่องเป่าและเครื่องดีด
                    if d >= 2 and inst in ('flute', 'shaku') and rng.random() < .45: S.note(inst, t0 - .02, k - 2 if (n % 12) in (2, 4, 9) else k + 2, .09, vel - 16, 0); t0 += .07
                    S.note(inst, t0, k, (t1 - t0) * (1.02 if inst in ('strings', 'cello', 'flute', 'shaku') else 1.5), vel, .008)
                    if d >= 2 and inst in ('flute', 'shaku', 'cello'):       # สั่นเสียงช้า ๆ ครึ่งหลังของโน้ตยาว
                        for j in range(int((t1 - t0 - .6) / .04)): S.ev(inst, t0 + .5 + j * .04, 'bend', int(8192 + min(1, j / 14) * 330 * np.sin(2 * np.pi * 4.8 * j * .04)))
                        S.ev(inst, t1 - .03, 'bend', 8192)
                b0 += d
        if si and sec in 'ABC' and dense == 3: S.note('bells', at(0), key, 5, 44, 0)
        t = float(grid[-1])
    S.note('bells', t - beat, g['key'] + 2, 7, 44, 0)
    return S, t + 7, g


def render(name):
    rng = np.random.default_rng(sum(map(ord, name)))
    S, end, g = arrange(name, rng)
    lanes = {**{k: v[:4] for k, v in MIX.items()}, 'arp': MIX[g['arp']][:4], 'pad': ('slow', 66, .24, .55), 'choir': ('choir', 70, .30, .65), 'bass': ('cello', 62, .50, .22) if g['arp'] == 'harp' else ('harp', 62, 1.3, .25), 'bells': ('bells', 64, .34, .7)}
    dry = np.zeros((int(end * SR), 2)); bus = np.zeros_like(dry)
    for part, evs in S.parts.items():
        prog, pan, level, send = lanes[part]
        y = pm.render_part(pm.SF2, evs, GM[prog], pan, end).astype(np.float64) * level
        dry += y; bus += y * send
        if '--levels' in sys.argv: a = np.abs(y).max(1); print(f'  {name} {part}: {20 * np.log10(np.sqrt((y[a > 1e-4] ** 2).mean()) + 1e-9):.1f} dB')
    out = dry * .78 + pm.reverb(bus, rng, 3.8)
    if g['amb']:
        a = pm.synth.noise_swell(rng, end, *((11.0, .05, 520) if g['amb'] == 'waves' else (4.0, .025, 2300)))[:len(out)]
        out[:len(a)] += a[:, None] * np.abs(out).max() * (.42 if g['amb'] == 'waves' else .35)
    fi, fo = int(SR * 1.0), int(SR * 6)
    out[:fi] *= np.linspace(0, 1, fi)[:, None]; out[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.3
    return out / np.abs(out).max() * .9


def write(name, x):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf: tmp = tf.name
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gain = -18 - float(r.rsplit('I:', 1)[1].split()[0]); dst = OUT / f'long-{name}.m4a'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-af', f'highpass=f=38,treble=g=3.5:f=3500,volume={gain:.2f}dB,alimiter=limit=0.72:level=0', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', str(dst)], check=True)
    os.unlink(tmp); print(f'{name}: {len(x) / SR:.0f} วินาที {dst.stat().st_size // 1024} KB ยอด {pm.true_peak(dst)} dB', flush=True)


def check():
    """ทุกห้องต้องครบจังหวะ และโน้ตบนจังหวะหนักต้องไม่ชนคอร์ดครึ่งเสียง"""
    for name, g in SONGS.items():
        for sec in 'ABC':
            prog = chords(g[sec][1]); bars = [tune(b) for b in g[sec][0].split('|')]
            assert len(bars) == len(prog), (name, sec, len(bars), len(prog))
            for i, (bar, ch) in enumerate(zip(bars, prog)):
                assert abs(sum(b for _, b in bar) - g['meter']) < 1e-6, (name, sec, i)
                pos = 0
                for n, b in bar:
                    c = CHORD[ch[int(pos / (g['meter'] / len(ch)))]]
                    if n is not None and (pos == 0 or b >= 2) and any((n - p) % 12 in (1, 11) for p in c): print('ชนคอร์ด', name, sec, i + 1, n, ch)
                    pos += b


if __name__ == '__main__':
    check()
    for name in [a for a in sys.argv[1:] if a in SONGS] or SONGS: write(name, render(name))

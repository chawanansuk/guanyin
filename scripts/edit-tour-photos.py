# แต่งภาพถ่ายในตำหนัก: photos-src/tour/<เลข>.webp → public/images/tour/<ชื่อ>-<กว้าง>.<รุ่น>.webp + src/data/tour-photos.json
#
#   ลำดับ: ลบแถบไฟกะพริบและเกลี่ยผนัง (tour_deband) → ลบของเกะกะ (tour_clean) → ตั้งเสาให้ตรง (tour_level) → ครอบ → โทนสีเดียวกัน (tour_look)
#   แก้เฉพาะแสง สี มุมกล้อง กรอบภาพ และโคมไฟ สายไฟ พัดลม ไม่วาดหรือแก้รูปทรงขององค์พระ
#   ชื่อไฟล์มีรหัสรุ่นจากเนื้อไฟล์ แก้ภาพแล้วผู้ชมเห็นภาพใหม่ทันทีโดยไม่ติดภาพเก่าในเครื่อง
# ภาพแท่นมุมกว้างของผังแท่น photos-src/shrine-altar*.jpg แต่งแยกโดยไม่ขยับภาพ เพราะหมุดผังแท่นอ้างตำแหน่งเดิม
#   pip install numpy opencv-contrib-python-headless && python3 scripts/edit-tour-photos.py [ชื่อ ...]
import hashlib, json, sys
from multiprocessing import Pool
from pathlib import Path
import cv2, numpy as np
import tour_clean as clean, tour_deband as band, tour_level as lev, tour_look as tone

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT, DATA = ROOT / 'photos-src' / 'tour', ROOT / 'public' / 'images' / 'tour', ROOT / 'src' / 'data' / 'tour-photos.json'
WIDTHS, MAX = [480, 960, 1440], 1536
stone = dict(pool=(.5, .5, .8, .85), fall=.46, glow=.10, even=.8)                      # องค์พระบนผนังแดง
hall = dict(pool=(.5, .36, .8, .8), fall=.34, glow=.14, even=.5, top=.88, model=1.2)   # มุมกว้างหน้าแท่น
art = dict(pool=(.5, .5, .95, .95), fall=.26, glow=.05, wb=0., red=46., stone=0)      # ลายพื้นและงานแกะ
gild = dict(pool=(.5, .45, .85, .85), fall=.40, glow=.07, wb=.5, shine=.20, stone=.5)  # เสามังกร
room = dict(wb=.8, fall=.14, glow=.05, stone=0, local=1.05, fine=.35, lift=.10)       # พื้นที่ด้านข้าง

# src = เลขภาพ · wall = องค์พระหน้าผนังแดง · crop = x0,y0,x1,y1 · view = กรอบหลังตั้งตรง · quad/size = ดัดงานแบนให้ตรง · near = ปิดกล่องด้วยลายข้าง ๆ (กล่อง, เลื่อนมาเท่าไร) · wires = สายไฟบนผนัง
P = {
    'altar-wide':    dict(src=6533, clean=True, crop=(0, 92, 1536, 956), look=dict(pool=(.5, .56, .72, .80), fall=.42, glow=.12, even=.7, top=.84, model=1.5, fine=.6)),
    'altar-lotus':   dict(src=6530, crop=(82, 32, 1078, 1526), look=hall | dict(pool=(.5, .30, .85, .75))),
    'altar-kneel':   dict(src=6531, crop=(24, 68, 1428, 1191), look=hall),
    'thousand-hands': dict(src=6534, crop=(6, 0, 1134, 1410), look=stone | dict(pool=(.5, .42, .75, .85), even=.3)),
    'two-guanyin':   dict(src=6535, crop=(96, 24, 1064, 1274), look=stone | dict(pool=(.5, .55, .75, .8), even=0)),
    'statues-l1':    dict(src=6517, wall=True, crop=(0, 40, 1104, 1144), look=stone),
    'statues-l2':    dict(src=6518, wall=True, crop=(0, 96, 1536, 1120), look=stone),
    'statues-c':     dict(src=6519, wall=True, crop=(96, 0, 1076, 1152), look=stone),
    'statues-r1':    dict(src=6520, wall=True, crop=(20, 64, 1520, 1064), look=stone),
    'statues-r2':    dict(src=6521, wall=True, crop=(0, 60, 1536, 1084), look=stone),
    'statues-r3':    dict(src=6522, wall=True, crop=(0, 40, 1536, 1064), look=stone),
    'lotus-pond':    dict(src=6536, crop=(36, 236, 1500, 848), look=art),
    'phoenix':       dict(src=6537, quad=[(262, 202), (1265, 218), (1368, 938), (84, 840)], size=(1400, 900), after=[((318, -4, 470, 84), (-150, 0)), ((962, -4, 1106, 92), (-152, 0))], crop=(6, 6, 1394, 892), look=art),
    'gold-lotus':    dict(src=6540, quad=[(316, 478), (1346, 498), (1332, 836), (318, 856)], to=[(316, 488), (1340, 488), (1340, 846), (316, 846)], crop=(176, 400, 1470, 916), look=art | dict(glow=.08, local=1., shine=.1, fall=.34, gild=.8)),
    'dragon-left':   dict(src=6539, view=(130, -520, 1060, 720), box=(300, 0, 900, 1536), look=gild | dict(pool=(.42, .45, .85, .85))),
    'dragon-right':  dict(src=6538, view=(150, -390, 980, 717), box=(400, 150, 1000, 1536), look=gild | dict(pool=(.58, .45, .85, .85))),
    'heaven-earth':  dict(src=6524, wires=[[(1018, 617), (1037, 624)], [(1029, 623), (1034, 641), (1041, 667), (1050, 688), (1053, 705), (1065, 720), (1073, 745)], [(1034, 650), (1038, 668), (1046, 690), (1049, 710)]], crop=(634, 286, 1068, 990), look=room),
    'rest-corner':   dict(src=6525, near=[((836, 378, 956, 512), (-2, 150)), ((268, 806, 312, 854), (0, -60))], crop=(290, 300, 976, 930), look=room),
}



def edit(name):
    o = P[name]; n = o['src']; img = cv2.imread(str(SRC / f'{n}.webp'))
    if o.get('wall'):
        lin = (img.astype(np.float32) / 255) ** 2.2
        if n in band.ZONES: lin = band.destripe(band.deband(img, band.ZONES[n])[0], band.ZONES[n])
        x0, y0, x1, y1 = o['crop']; a = np.clip(lin[y0:y1, x0:x1], 0, 1) ** (1 / 2.2); m = band.stone(a) & (a.max(2) > .45); lin = lin * np.clip(.66 / np.quantile(lin[y0:y1, x0:x1][m].mean(1), .85), .7, 2.2)
        lin = np.where(lin > .6, .6 + .4 * (1 - np.exp(-(lin - .6) / .4)), lin); img = (np.clip(band.backdrop(lin, **band.WALL[n])[0], 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
    if o.get('clean'): clean.clean(img, n)
    near = lambda key: [clean.paste(img, img.copy(), [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], shift=d, search=3, feather=3) for (x0, y0, x1, y1), d in o.get(key, [])]; near('near')
    if 'wires' in o: clean.wires(img, o['wires'], 9)
    if n in lev.LINES: img = lev.level(img, **lev.LINES[n], view=lev.VIEW[n])[0]; clean.clean_level(img, n, clean.clean(cv2.imread(str(SRC / '6533.webp')), 6533))
    if 'view' in o: img = lev.level(img, None, None, o['view'], box=o['box'])[0]
    if 'quad' in o:
        w, h = o.get('size', img.shape[1::-1]); img = cv2.warpPerspective(img, cv2.getPerspectiveTransform(np.float32(o['quad']), np.float32(o.get('to', [(0, 0), (w, 0), (w, h), (0, h)]))), (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    near('after')
    x0, y0, x1, y1 = o.get('crop', (0, 0, *img.shape[1::-1])); return tone.look(img[y0:y1, x0:x1], o['look'])


def save(name):
    cv2.setNumThreads(1); img = edit(name); h, w = img.shape[:2]; widths = [s for s in WIDTHS if s < min(w, MAX) * .97] + [min(w, MAX)]
    enc = {s: cv2.imencode('.webp', cv2.resize(img, (s, round(h * s / w)), interpolation=cv2.INTER_AREA) if s != w else img, [cv2.IMWRITE_WEBP_QUALITY, 84])[1].tobytes() for s in widths}
    v = hashlib.sha1(enc[widths[-1]]).hexdigest()[:6]
    for f in OUT.glob(f'{name}-[0-9]*.webp'): f.unlink()
    for s, d in enc.items(): (OUT / f'{name}-{s}.{v}.webp').write_bytes(d)
    return name, dict(w=w, h=h, widths=widths, v=v)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); meta = json.loads(DATA.read_text()) if DATA.exists() else {}
    with Pool(4) as pool: meta |= dict(pool.imap(save, [n for n in sys.argv[1:] if n in P] or P))
    for f in OUT.glob('*.webp'):
        if f.name.rsplit('-', 1)[0] not in P: f.unlink()
    DATA.write_text(json.dumps({n: meta[n] for n in P if n in meta}, indent=1) + '\n'); print({n: (m['w'], m['h']) for n, m in meta.items() if n in P})

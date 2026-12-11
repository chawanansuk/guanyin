#!/usr/bin/env python3
"""สร้างโฟลเดอร์ตอนจากข้อมูล: python3 clips/make-episode.py <ไฟล์ข้อมูล.json>
ไฟล์ข้อมูลเป็นรายการตอน แต่ละตอนมี n (เลขปาง 2 หลัก), slug, music_len และฟิลด์ของ EP (ดู clips/lib/episode.js)
ภาพองค์ต้องอยู่ที่ clips/pang-NN-slug/assets/statue.webp แล้ว"""
import json, sys, os
INDEX = """<!doctype html>
<html><head><meta charset="utf-8"><link rel="stylesheet" href="../lib/fonts.css"></head>
<body><canvas id="c" width="1080" height="1920"></canvas>
<script src="../lib/clip.js"></script>
<script src="../lib/motifs.js"></script>
<script src="ep.js"></script>
<script src="../lib/episode.js"></script>
</body></html>
"""
for ep in json.load(open(sys.argv[1])):
    n, slug = ep.pop('n'), ep.pop('slug')
    d = f'clips/pang-{n}-{slug}'
    assert os.path.exists(f'{d}/assets/statue.webp'), d
    open(f'{d}/index.html', 'w').write(INDEX)
    open(f'{d}/ep.js', 'w').write('// ข้อมูลตอน (ข้อความทุกบรรทัดมาจากหน้าปางบนเว็บ)\nwindow.EP = ' + json.dumps(ep, ensure_ascii=False, indent=2) + ';\n')
    open(f'{d}/clip.json', 'w').write(json.dumps({"slug": slug, "out": f"pang-{n}-{slug}", "music": f"../../public/audio/pang-{n}-{slug}.m4a",
        "music_start": 0, "fade_out": [48.0, 2.0], "poster_at": 9}, ensure_ascii=False, indent=2) + '\n')
    print('ok', d)

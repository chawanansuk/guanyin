#!/usr/bin/env python3
"""ลงทะเบียนคลิปที่สร้างแล้วจาก clips/batches/*.json ลง src/data/pang-clips.json
ใส่เฉพาะตอนที่มีไฟล์ใน public/video/pang/ แล้ว เลขตอนเรียงต่อจากตอนล่าสุด ตามลำดับเลขปาง
ใช้: python3 clips/register.py [วันที่เผยแพร่ YYYY-MM-DD]"""
import json, glob, os, sys, datetime
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
reg_path = os.path.join(root, 'src/data/pang-clips.json')
reg = json.load(open(reg_path, encoding='utf-8'))
clips = reg['clips']
date = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
eps = []
for f in sorted(glob.glob(os.path.join(root, 'clips/batches/*.json'))):
    eps += json.load(open(f, encoding='utf-8'))
eps.sort(key=lambda e: int(e['n']))
n = max((c['episode'] for c in clips.values()), default=0)
for e in eps:
    base = f"pang-{e['n']}-{e['slug']}"
    if e['slug'] in clips or not os.path.exists(os.path.join(root, 'public/video/pang', base + '.mp4')):
        continue
    n += 1
    summary = (' '.join(e['hook']) + ' ' + ' '.join(e['meaning']['lines'])).replace('“', '').replace('”', '')
    clips[e['slug']] = dict(episode=n, file=base + '.mp4', poster=base + '.jpg', seconds=50,
                            width=720, height=1280, published=date,
                            summary=f"{summary} และคำอธิษฐานของ{e['name']}")
    print('ลงทะเบียน', n, e['slug'])
with open(reg_path, 'w', encoding='utf-8') as fh:
    json.dump(reg, fh, ensure_ascii=False, indent=2); fh.write('\n')

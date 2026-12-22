#!/usr/bin/env python3
"""ย้ายทุกตอนมาใช้แม่แบบสมจริง (lib/real.js): เติมฉากประกอบเรื่อง ตำแหน่งพระพักตร์/พระหัตถ์ และขนาดฐานลงใน ep.js
  python3 clips/convert.py pos.json <โฟลเดอร์ที่มีไฟล์ NN.base>   รันซ้ำได้"""
import json, glob, os, sys
os.chdir(os.path.dirname(os.path.abspath(__file__))); pos = json.load(open(sys.argv[1])); bd = sys.argv[2]
SCENE = {1: 'willow', 33: 'willow', 2: 'sea', 13: 'sea', 25: 'clam', 16: 'lake', 19: 'moon', 20: 'lake', 31: 'lake', 4: 'rays', 11: 'clouds', 15: 'falls', 24: 'rays', 26: 'sea', 5: 'clouds', 14: 'clouds', 21: 'clouds', 27: 'clouds', 30: 'clouds',
         7: 'lotus', 17: 'lotus', 29: 'lotus', 32: 'lotus', 3: 'scroll', 28: 'scroll', 9: 'leaves', 22: 'leaves', 8: 'falls', 6: 'silk', 10: 'basket', 12: 'moon'}
PROP2 = {13: 'lotus'}
NIGHT, DAWN = {8, 12, 15, 16, 19, 20, 31}, {5, 6, 7, 9, 11, 14, 17, 21, 22, 27, 29, 30, 32}      # แสงของห้องให้เข้ากับฉากประกอบเรื่อง
HOOK = {33: ['หยดน้ำเล็ก ๆ|ที่กระจายออกไป', 'คือความชุ่มเย็น', 'ที่ไม่เก็บไว้คนเดียว'], 26: ['ความกรุณา|ไม่มีเวลาทำการ', 'ทุกช่วงของวัน', 'คือโอกาสทำความดี'], 24: ['จากพระเนตร|แห่งความสงสาร', 'เกิดเป็นพระแม่', 'ผู้พร้อมลุกขึ้นช่วยทันที'],
        3: ['คัมภีร์', 'ไม่ได้มีไว้อ่านเพียงลำพัง', 'แต่มีไว้ส่งต่อ']}   # ๓: องค์จริงมีคัมภีร์ตั้งอยู่ข้างพระองค์ ไม่ได้ถือไว้
FLIP = {33, 13, 16, 31, 11, 24, 14, 27, 17, 32, 22}      # (28 ไม่กลับ เพราะมีอักษรจีนบนปกคัมภีร์) กลับด้านให้ปางที่ใช้ฉากเดียวกันไม่ซ้ำภาพ
VIEW = {28: {'know': [1.34, 1.22, .06, .02, .10, .08]}, 10: {'know': [1.18, 1.12, 0, -.01, .09, .06], 'open': [1.3, 1.2, 0, 0, 0, 0]}, 
        5: {'know': [1.28, 1.16, -.06, .04, -.08, -.04]}, 30: {'know': [1.10, 1.24, .04, -.05, -.03, -.08]}, 29: {'know': [1.30, 1.18, .02, -.04, -.10, -.06]}, 32: {'know': [1.18, 1.32, -.04, .03, -.05, -.10]}}
OLD = {
 '06': dict(no='๖', name='ปางอาภรณ์ขาว', zh='白衣觀音', reading='ไป๋อีกวนอิน', hook=['กวนอิมชุดขาว', 'ที่คนไทยคุ้นตาที่สุด', 'คือปางไหน'], meaning=dict(label='แก่นของปาง', lines=['ผ้าขาวที่คลุมพระองค์', 'คือสีของใจ', 'ที่ตั้งมั่นจะช่วยเหลือผู้อื่น']),
            know=['พระสีขาว', 'ไม่ได้เป็นปางนี้ทุกองค์', 'ดูชื่อปาง', 'ที่ป้ายบนฐานทุกครั้ง'], wishes=['ขอบุตร', 'คลายทุกข์'], prayer=['ขอให้ได้บุตรที่สมบูรณ์', 'ครอบครัวร่มเย็นเป็นสุข']),
 '10': dict(no='๑๐', name='ปางถือตะกร้าปลา', zh='魚籃觀音', reading='อวี๋หลานกวนอิน', hook=['ความศักดิ์สิทธิ์', 'อาจเดินปะปน', 'อยู่ในตลาดสดข้างบ้านเรา'], meaning=dict(label='ตำนานเล่าว่า', lines=['พระกวนอิมปรากฏเป็นหญิงสามัญ', 'เพื่อชักนำผู้คน', 'ให้ศึกษาพระธรรม'], size=68),
            know=['ในไซอิ๋ว ตอนที่ ๔๙', 'พระองค์รีบมาช่วยโดยไม่แต่งองค์', 'และปราบปีศาจปลาทอง', 'ด้วยตะกร้าไม้ไผ่'], knowSize=64, wishes=['ค้าขาย', 'คุ้มครอง'], prayer=['ขอให้การค้าขายคล่องตัว', 'ปราศจากภัยจากผู้คิดร้าย']),
 '12': dict(no='๑๒', name='ปางจันทร์ในน้ำ', zh='水月觀音', reading='สุ่ยเยว่กวนอิน', hook=['เงาจันทร์ในน้ำงามจนอยากคว้า', 'แต่เมื่อยื่นมือไป', 'พบเพียงน้ำ'], hookSize=[72, 80], meaning=dict(label='ข้อคิดของปาง', lines=['มองเห็นความงาม', 'แต่ไม่ยึดติด'], size=88),
            know=['บันทึกจีนระบุว่า', 'จิตรกรโจวฝ่าง', 'แห่งราชวงศ์ถัง', 'เป็นผู้สร้างแบบภาพนี้'], wishes=['ความรัก', 'คลายทุกข์'], prayer=['ขอให้เห็นความจริง', 'ของสิ่งที่ยึดถือ', 'และคลายจากความลุ่มหลง'])}
INDEX = '<!doctype html>\n<html><head><meta charset="utf-8"><link rel="stylesheet" href="../lib/fonts.css"></head>\n<body><canvas id="c" width="1080" height="1920"></canvas>\n<script src="../lib/clip.js"></script>\n<script src="ep.js"></script>\n<script src="../lib/real.js"></script>\n</body></html>\n'
for d in sorted(glob.glob('pang-*')):
    n = d[5:7]; i = int(n)
    if d.endswith('v2'): continue
    e = OLD.get(n) or json.loads(open(d + '/ep.js').read().split('window.EP =', 1)[1].strip().rstrip(';'))
    if not os.path.exists(f'{bd}/{n}.base'): print('ยังไม่มีแท่น', d); continue
    for k in ('motif', 'faceZoom', 'ripples', 'rippleBox', 'waterEllipse', 'baseR', 'views', 'front', 'flip', 'prop2', 'hookKeys', 'noBase', 'openHall', 'hours'): e.pop(k, None)
    e['prop'] = SCENE[i]; e['face'], e['hand'] = pos[str(i)]; e['base'] = [float(x) for x in open(f'{bd}/{n}.base').read().split()[1:]]
    if i in PROP2: e['prop2'] = PROP2[i]
    if i in FLIP: e['flip'] = True
    e['mood'] = 'night' if i in NIGHT else 'dawn' if i in DAWN else 'amber'
    if i in HOOK: e['hook'] = HOOK[i]
    if i == 2: e['openHall'] = True         # มังกรอยู่ที่ฐาน จึงเปิดบนแท่น ทะเลไปอยู่ในฉากรู้ไหม
    if i == 26: e['hours'] = True; e['meaning'] = dict(label='ข้อคิดของปาง', lines=['ธรรมะอยู่ในชีวิตประจำวัน', 'ของฆราวาส', 'ไม่ใช่เฉพาะในวัด']); e['know'] = ['หกกาล', 'คือหกช่วงเวลา', 'ของวันและคืน', 'ไม่ใช่เวลาหกโมง']
    if i == 2: e['hookKeys'] = [[0, 0, .5, 545, 1230, 1150, 2.8, -.22], [2.0, 0, .5, 528, 1240, 1290, 2.6, -.08], [7.4, 0, .5, 540, 1262, 1390, 2.4, .05]]  # ให้เห็นมังกรที่ฐานตามข้อความเปิด
    if i == 10: e['hookKeys'] = [[0, 0, .80, 380, 1010, 1240, 2.6, -.22], [2.0, 0, .80, 360, 1005, 1370, 2.4, -.08], [7.4, 0, .80, 345, 1000, 1470, 2.15, .05]]   # เว้นที่ด้านขวาให้ตะกร้า
    if i in VIEW: e['views'] = VIEW[i]
    if i == 11: e['nameSize'] = 86
    if i == 17: e['noBase'] = True           # ภาพถ่ายองค์นี้ไม่เห็นฐาน จึงไม่วางบนแท่น
    open(d + '/index.html', 'w').write(INDEX); open(d + '/ep.js', 'w').write('// ข้อมูลตอน (ข้อความทุกบรรทัดมาจากหน้าปางบนเว็บ)\nwindow.EP = ' + json.dumps(e, ensure_ascii=False, indent=2) + ';\n')
    c = json.load(open(d + '/clip.json')); c['fade_out'] = [43.0, 2.0]; c['poster_at'] = 9; c.pop('draft', None); open(d + '/clip.json', 'w').write(json.dumps(c, ensure_ascii=False, indent=2) + '\n')

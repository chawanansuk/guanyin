# แต่งภาพแท่นสองภาพที่ใช้เป็นพื้นหลังและผังองค์ ให้โทนเดียวกับภาพเดินชม (tour_look): หินขาวไม่อมฟ้า ผนังแดงไม่จัดเกิน
#   python3 scripts/edit-altar-photos.py <โฟลเดอร์ภาพต้นฉบับ>   อ่าน shrine-altar.jpg และ shrine-altar-row.jpg เดิม → shrine-altar.jpg และ shrine-altar-row-b.jpg ใน photos-src/
import sys
from pathlib import Path
import cv2
import tour_look as K

src, out = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'photos-src'
a = cv2.imread(str(src / 'shrine-altar.jpg')); cv2.imwrite(str(out / 'shrine-altar.jpg'), K.look(a, dict(pool=(.5, .6, .9, 1.), fall=.25, glow=.08, model=.8, top=.90, wb=.95, even=.8)), [1, 93])
b = cv2.imread(str(src / 'shrine-altar-row.jpg')); cv2.imwrite(str(out / 'shrine-altar-row-b.jpg'), K.look(b, dict(pool=(.5, .5, 1.2, 1.4), fall=.12, glow=.06, model=.8, top=.90, wb=.95, even=.8))[:312], [1, 93])      # ตัดขอบล่างที่เห็นโคมไฟ

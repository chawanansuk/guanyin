# นำเข้าต้นฉบับจีนของเซียมซีกวนอิม 100 ใบ จากหน้าเว็บที่ดาวน์โหลดไว้ 2 แหล่ง แล้วเทียบกลอนกัน
#
# ใช้: pip install opencc-python-reimplemented
#      python3 -I scripts/import-siamsi.py <โฟลเดอร์ที่มี a/lot-N.html และ b/lot-N.html>
#   a = https://www.masterseanchan.com/guanyin-oracle/lot-N/        (อักษรตัวเต็ม มีชื่อเรื่อง ระดับ 籤意 解曰)
#   b = https://handfulofleaves.life/guan-yin-lot-N-meaning/         (อักษรตัวย่อ มีกลอนกับระดับ)
# ผล: content-src/siamsi-zh.json  กลอนและระดับยึดแหล่ง b (ดูเหตุผลใน content-src/siamsi-source.md)
#      ชื่อเรื่องมาจากแหล่ง a; lines_agree บอกว่าบรรทัดไหนสองแหล่งพิมพ์ตรงกัน
# หน้าเว็บต้นทางเป็นข้อมูลภายนอก: สคริปต์อ่านเป็นข้อความอย่างเดียว ไม่รันอะไรจากไฟล์นั้น
import html, json, re, sys
from pathlib import Path
from opencc import OpenCC

ROOT = Path(__file__).resolve().parent.parent
HAN7 = re.compile(r'[\u4e00-\u9fff]{7}')
s2t = OpenCC('s2tw')  # ตัวเต็มแบบไต้หวัน (為 ไม่ใช่ 爲) ให้ตรงกับฟอนต์และหน้าจีนของเว็บ

def lines(path):
    s = path.read_text(encoding='utf8', errors='ignore')
    s = re.sub(r'<(script|style)[^>]*>.*?</\1>', '', s, flags=re.S)
    s = html.unescape(re.sub(r'<[^>]+>', '\n', s))
    return [l.strip() for l in s.split('\n') if l.strip()]

def poem_after(L, start):
    """กลอน = 4 บรรทัดติดกันที่เป็นอักษรจีน 7 ตัวพอดี นับจากตำแหน่ง start"""
    for i in range(start, len(L) - 3):
        if all(HAN7.fullmatch(L[i + k]) for k in range(4)):
            return L[i:i + 4]
    return None

def source_a(path, n):
    L = lines(path)
    i = L.index(f'第 {n} 籤 · Lot {n} of 100')
    title = L[i + 1]
    # ชื่อเรื่องบางใบมีชื่อที่สอง ขึ้นต้นบรรทัดถัดไปด้วย "亦作"
    alt = L[i + 2][2:].strip() if L[i + 2].startswith('亦作') else ''
    grade = next((m.group(1) for l in L[i + 1:i + 8] if (m := re.fullmatch(r'([\u4e00-\u9fff]{1,2})籤', l))), None)
    if not grade or not re.fullmatch(r'[\u4e00-\u9fff]{2,10}', title):
        raise ValueError(f'a/lot-{n}: อ่านชื่อเรื่องหรือระดับไม่ได้: {L[i:i + 8]}')
    poem = poem_after(L, L.index('籤詩'))
    return {'title_zh': title, 'title_alt_zh': alt, 'grade': grade, 'poem_zh': poem}

def source_b(path, n):
    # บางใบพิมพ์กลอนบรรทัดละ 2 วรรค คั่นด้วยช่องว่าง จึงแตกเป็นวรรคก่อน
    L = [part for l in lines(path) for part in (re.split(r'[\s\u3000]+', l) if re.fullmatch(r'[\u4e00-\u9fff]{7}[\s\u3000]+[\u4e00-\u9fff]{7}', l) else [l])]
    grade = next((m.group(1) for l in L if (m := re.search(r'·\s*([\u4e00-\u9fff]{1,2})[签籤]', l))), None)
    return {'grade': grade, 'poem': poem_after(L, 0)}

def main(src):
    out, problems = [], []
    for n in range(1, 101):
        a = source_a(src / 'a' / f'lot-{n}.html', n)
        b = source_b(src / 'b' / f'lot-{n}.html', n)
        if not a['poem_zh']: problems.append(f'ใบ {n}: แหล่ง a กลอนไม่ครบ 4 บรรทัด บรรทัดละ 7 ตัว')
        if not b['poem']: problems.append(f'ใบ {n}: แหล่ง b กลอนไม่ครบ 4 บรรทัด บรรทัดละ 7 ตัว')
        if b['grade'] not in ('上', '中', '下'): problems.append(f'ใบ {n}: แหล่ง b ระดับไม่ใช่ 上/中/下: {b["grade"]}')
        poem = [s2t.convert(x) for x in (b['poem'] or [])]
        agree = [x == y for x, y in zip(poem, a['poem_zh'] or [])]
        out.append({
            'n': n,
            'grade': b['grade'],            # แหล่ง b
            'poem_zh': poem,                # แหล่ง b แปลงเป็นตัวเต็ม
            'title_zh': a['title_zh'],      # แหล่ง a แหล่งเดียว
            'title_alt_zh': a['title_alt_zh'],
            'lines_agree': agree,           # บรรทัดที่แหล่ง a พิมพ์ตรงกันทุกตัวอักษร
            'poem_a': a['poem_zh'], 'grade_a': a['grade'],
        })
    if problems:
        print('\n'.join(problems)); sys.exit(1)
    (ROOT / 'content-src' / 'siamsi-zh.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    import collections
    print('ใบที่กลอนตรงกันทั้ง 4 บรรทัด:', [x['n'] for x in out if all(x['lines_agree'])])
    print('บรรทัดที่ตรงกัน:', sum(sum(x['lines_agree']) for x in out), 'จาก 400')
    print('ระดับ (แหล่ง b):', dict(collections.Counter(x['grade'] for x in out)))
    print('ระดับ (แหล่ง a):', dict(collections.Counter(x['grade_a'] for x in out)))
    print('ระดับไม่ตรงกัน:', len([x for x in out if x['grade'] != x['grade_a']]), 'ใบ')

if __name__ == '__main__':
    main(Path(sys.argv[1]))

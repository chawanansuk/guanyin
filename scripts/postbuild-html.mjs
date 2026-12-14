// หลัง build ไล่แก้ HTML ใน dist/ สองเรื่อง
// ๑. ลบคอมเมนต์ HTML — หมายเหตุถึงผู้ตรวจในไฟล์บทความ (<!-- ... -->) ไม่ควรให้คนทั่วไปเปิดดูซอร์สหน้าเว็บแล้วเห็น
//    คอมเมนต์ในโค้ดคอมโพเนนต์ (เช่นโลโก้ SVG) ก็ลบไปด้วย หน้าเบาลง
// ๒. ภาพจากบทความ markdown ไม่มี loading และขนาดภาพ (ตัวประมวลผล markdown ของ Astro 7 ใส่ปลั๊กอินไม่ได้
//    ถ้าไม่ลงแพ็กเกจเพิ่ม) — ใส่ให้โหลดเมื่อเลื่อนมาถึง และใส่ความกว้างสูงจริง หน้าจึงไม่กระโดดตอนภาพโหลดเสร็จ
//    ภาพที่คอมโพเนนต์ใส่ loading ไว้แล้ว (เช่นภาพแรกของหน้า) ไม่แตะ
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { decimalDigits } from '../src/lib/digits.mjs';

const DIST = 'dist', PUBLIC = 'public';
const sizes = new Map();
const sizeOf = (src) => {
  if (!sizes.has(src)) {
    const file = join(PUBLIC, decodeURI(src.split('?')[0]));
    sizes.set(src, existsSync(file) ? sharp(file).metadata().catch(() => null) : Promise.resolve(null));
  }
  return sizes.get(src);
};
const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => d.isDirectory() ? walk(join(dir, d.name)) : d.name.endsWith('.html') ? [join(dir, d.name)] : []);

let pages = 0, imgs = 0, notes = 0;
for (const file of walk(DIST)) {
  const html = readFileSync(file, 'utf8');
  let out = html.replace(/<!--[\s\S]*?-->/g, () => { notes++; return ''; });
  // Cover article bodies, meta descriptions, JSON-LD and accessible labels.
  // Do not rewrite link destinations, source identifiers or executable scripts.
  out = out.replace(/<script\b(?![^>]*application\/ld\+json)[\s\S]*?<\/script>|\b(?:href|src|id|srcset|poster)="[^"]*"|[\u0e50-\u0e59\uff10-\uff19]+/gi,
    part => /^[\u0e50-\u0e59\uff10-\uff19]/.test(part) ? decimalDigits(part) : part);
  const tags = out.match(/<img\b[^>]*>/g)?.filter((t) => !/\sloading=/.test(t)) ?? [];
  for (const tag of new Set(tags)) {
    let add = ' loading="lazy" decoding="async"';
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1] ?? '';
    if (src.startsWith('/') && !/\swidth=/.test(tag)) {
      const m = await sizeOf(src);
      if (m?.width && m?.height) add += ` width="${m.width}" height="${m.height}"`;
    }
    out = out.split(tag).join(tag.replace(/^<img\b/, '<img' + add));
    imgs++;
  }
  if (out !== html) { writeFileSync(file, out); pages++; }
}
console.log(`แก้ HTML ${pages} หน้า: ลบคอมเมนต์ ${notes} จุด · ภาพในบทความใส่ lazy และขนาดภาพ ${imgs} ภาพ`);

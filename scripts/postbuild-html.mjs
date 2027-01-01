// หลัง build ไล่แก้ HTML ใน dist/ สองเรื่อง
// ๑. ลบคอมเมนต์ HTML — หมายเหตุถึงผู้ตรวจในไฟล์บทความ (<!-- ... -->) ไม่ควรให้คนทั่วไปเปิดดูซอร์สหน้าเว็บแล้วเห็น
//    คอมเมนต์ในโค้ดคอมโพเนนต์ (เช่นโลโก้ SVG) ก็ลบไปด้วย หน้าเบาลง
// ๒. ภาพจากบทความ markdown ไม่มี loading และขนาดภาพ (ตัวประมวลผล markdown ของ Astro 7 ใส่ปลั๊กอินไม่ได้
//    ถ้าไม่ลงแพ็กเกจเพิ่ม) — ใส่ให้โหลดเมื่อเลื่อนมาถึง และใส่ความกว้างสูงจริง หน้าจึงไม่กระโดดตอนภาพโหลดเสร็จ
//    ภาพที่คอมโพเนนต์ใส่ loading ไว้แล้ว (เช่นภาพแรกของหน้า) ไม่แตะ
import { statSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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

// The original Chinese subsets are page-specific. Reuse their glyphs for
// shared controls and for the guide, whose text comes from many pages.
function glyphs(css) {
  const result = new Set();
  for (const [,hex,last] of css.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi)) {
    for(let n=parseInt(hex,16); n<=parseInt(last ?? hex,16); n++) result.add(String.fromCodePoint(n));
  }
  return result;
}
const sharedCSS = readFileSync('src/styles/fonts.css','utf8');
const shared = glyphs(sharedCSS);
// A character may exist only in the regular or bold subset. Chromium chooses
// the weight before checking unicode-range. Fill just those missing pairs.
function coverWeights(css, text) {
  const visible = new Set(text.match(/[\u3400-\u9fff]/g) ?? []);
  const byWeight = {400:new Map(),700:new Map()};
  for (const [face] of css.matchAll(/@font-face\{[^}]*Noto Serif TC[^}]*\}/g)) {
    const weight = face.match(/font-weight:(400|700)/)?.[1];
    if (!weight) continue;
    for (const c of glyphs(face)) if (visible.has(c)) byWeight[weight].set(c,face);
  }
  let extra = '';
  for (const [from,to] of [[400,700],[700,400]]) {
    const ranges = new Map();
    for(const [c,face] of byWeight[from]) {
      if(byWeight[to].has(c))continue;
      if(!ranges.has(face))ranges.set(face,[]);
      ranges.get(face).push('U+'+c.codePointAt(0).toString(16).toUpperCase());
    }
    for(const [face,range] of ranges)extra+=face.replace('font-weight:'+from,'font-weight:'+to).replace(/unicode-range:[^;}]+/,'unicode-range:'+range.join(','));
  }
  return extra;
}
const subsets = Object.values(JSON.parse(readFileSync('src/data/fonts.json','utf8')).pages)
  .flat().filter(f=>f.w===400 && existsSync(join(PUBLIC,f.url)))
  .map(f=>({url:f.url, glyphs:glyphs(f.range), cost:5000+statSync(join(PUBLIC,f.url)).size}));
function supplement(html, file) {
  if (file.startsWith(join(DIST,'admin'))) return html;
  const local = glyphs([...html.matchAll(/unicode-range:([^};]+)/g)].map(m=>m[1]).join(','));
  let text = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,'').replace(/<[^>]+>/g,' ');
  if (file.startsWith(join(DIST,'zh')) && /data-(?:bookmark|resume)/.test(html)) {
    text += '收藏已取消記錄於此裝置無法只在本頁有效繼續參拜完成';
    if (html.includes('data-walk')) text += '聆聽樂曲暫停下一尊上一尊完成未的位置';
  }
  const need = new Set((text.match(/[\u3400-\u9fff]/g) ?? []).filter(c=>!shared.has(c) && !local.has(c)));
  let faces = '';
  while (need.size) {
    let match, best = 0;
    for (const font of subsets) {
      const available = [...need].filter(c=>font.glyphs.has(c));
      const score = available.length/font.cost;
      if(score>best) { best=score; match={url:font.url,available}; }
    }
    if (!match) break; // check-site still reports genuinely missing glyphs
    for (const c of match.available) need.delete(c);
    const range = match.available.map(c=>'U+'+c.codePointAt(0).toString(16).toUpperCase()).join(',');
    faces += "@font-face{font-family:'Noto Serif TC';font-style:normal;font-weight:400;font-display:swap;src:url("+match.url+") format('woff2');unicode-range:"+range+"}";
  }
  const pageCSS = [...html.matchAll(/@font-face\{[^}]*\}/g)].map(m=>m[0]).join('');
  faces += coverWeights(sharedCSS+pageCSS+faces,text);
  return faces ? html.replace('</head>', '<style>'+faces+'</style></head>') : html;
}

import {buildSearch} from './search.mjs';
const search = buildSearch(walk(DIST));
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
  if(out.includes('PUTUO_SEARCH_DATA')){
    const lang=file.replaceAll('\\','/').split('/')[1];
    const docs=search[lang]||search.th;
    const chars=[...new Set(docs.map(d=>d.title).join('').match(/\p{Script=Han}/gu))].join('');
    out=out.replace('PUTUO_SEARCH_DATA',()=>JSON.stringify(docs).replaceAll('<','\\u003c')).replace('PUTUO_SEARCH_FONTS',chars);
  }
  out = supplement(out,file);
  if (out !== html) { writeFileSync(file, out); pages++; }
}
console.log(`แก้ HTML ${pages} หน้า: ลบคอมเมนต์ ${notes} จุด · ภาพในบทความใส่ lazy และขนาดภาพ ${imgs} ภาพ`);

// Pair the final, indexable canonical URLs with their on-page photographs.
await import('./discovery.mjs');

// Assemble the offline reading bundle after HTML and font processing.
await import("./mobile.mjs");
await import('./offline.mjs');

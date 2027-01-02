#!/usr/bin/env node
// Open Graph cards, 1200 × 630. The site and renderer share the same fonts.
import { mkdir, writeFile, readFile, mkdtemp, readdir } from 'node:fs/promises';
import { existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import wawoff2 from 'wawoff2';
import { decimalDigits } from '../src/lib/digits.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(root, 'public', 'og');
const xml = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const esc = s => xml(decimalDigits(s));

// libvips cannot rely on a deployment host to have Thai or CJK fonts.
// Inflate the local webfonts only during prebuild, before importing Sharp.
const temp = await mkdtemp(join(tmpdir(), 'putuo-og-'));
process.once('exit', () => rmSync(temp, { recursive: true, force: true }));
const fonts = join(root, 'public', 'fonts');
for (const file of await readdir(fonts, { recursive: true })) {
  if (!/^(p[\\/].*|noto-serif-tc-.*|noto-serif-thai-(400|600)\..*|trirong-400\..*)\.woff2$/.test(file)) continue;
  const data = await wawoff2.decompress(await readFile(join(fonts, file)));
  await writeFile(join(temp, basename(file, '.woff2') + '.ttf'), data);
}
process.env.FONTCONFIG_FILE = join(temp, 'fonts.conf');
await writeFile(process.env.FONTCONFIG_FILE,
  `<fontconfig><dir>${xml(temp)}</dir><cachedir>${xml(temp)}/cache</cachedir></fontconfig>`);
const { default: sharp } = await import('sharp');

const TH = 'Noto Serif Thai', ZH = 'Noto Serif TC';
const C = { ink: '#271c19', wine: '#691c25', gold: '#966c32', muted: '#694e37' };

// Measure shaped glyphs, including Thai marks, at a consistent reference size.
const metrics = new Map();
async function measure(value, font = TH, weight = 600) {
  if (!value) return 0;
  const key = [font, weight, value].join('|');
  if (!metrics.has(key)) {
    const text = `<span weight="${weight}">${esc(value)}</span>`;
    const { width } = await sharp({ text: { text, font: font + ' 100', dpi: 72 } }).metadata();
    metrics.set(key, width / 100);
  }
  return metrics.get(key);
}
async function heading(value, limit, home) {
  if (home) return { lines: ['ตำหนักผู่โถว', 'เจ้าแม่กวนอิม'], size: 72 };
  const width = await measure(value);
  let result = { lines: [value], size: Math.min(74, limit / width) };
  if (result.size >= 47) return result;
  // Prefer a phrase boundary when it gives two lines of similar length.
  const words = new Intl.Segmenter(/[a-z]/i.test(value)?'en':'th', { granularity: 'word' });
  const cuts = new Map();
  for (const { index } of words.segment(value)) {
    const a = value.slice(0, index).trim(), b = value.slice(index).trim();
    if (!a || !b || /^[,.:?!ฯๆ)]/.test(b)) continue;
    // Do not split the shrine's name, Guanyin's name or a numeric date.
    if (/เจ้าแม่$|กวน$|สัทธรรม$|คน$/.test(a) || /^(?:กวนอิม|อิม|ปุณฑรีกสูตร|ค่ำ|ปาง$)/.test(b)) continue;
    const gap = a.length + b.length < value.length;
    const score = Math.abs(a.length - b.length) / value.length - (gap ? .45 : 0);
    cuts.set(a, { a, b, gap, score });
  }
  let best = Infinity;
  for (const {a,b,gap} of [...cuts.values()].sort((a,b) => a.score-b.score).slice(0,5)) {
    const left = await measure(a), right = await measure(b);
    const longest = Math.max(left, right);
    const cost = longest * (gap ? .73 : 1);
    if (cost < best) {
      result = { lines: [a,b], size: Math.min(58, limit / longest) };
      best = cost;
    }
  }
  return result;
}

const octagon = (x,y,w,h,c) =>
  `M${x+c} ${y} h${w-2*c} l${c} ${c} v${h-2*c} l-${c} ${c} h-${w-2*c} l-${c} -${c} v-${h-2*c} Z`;
const arch = (x,y,r,bottom) => `M${x} ${bottom}V${y+r}a${r} ${r} 0 0 1 ${r*2} 0V${bottom}Z`;
function artwork(photo, portrait, note) {
  if (!photo) return '';
  const outer = portrait ? arch(749,62,180,568) : octagon(640,131,496,368,38);
  const inside = portrait ? arch(758,71,171,559) : octagon(649,140,478,350,33);
  const placement = portrait
    ? (note ? 'x="769" y="81" width="320" height="427"' : 'x="774" y="114" width="310" height="414"')
    : 'x="649" y="140" width="478" height="350"';
  return `<defs><clipPath id="scene"><path d="${inside}"/></clipPath></defs>
    <path d="${outer}" fill="none" stroke="${C.gold}" stroke-width="3"/>
    <g clip-path="url(#scene)">
      <path d="${inside}" fill="#920102"/>
      <image ${placement} xlink:href="${photo}" preserveAspectRatio="xMidYMid slice"/>
      ${note ? `<rect x="758" y="508" width="342" height="51" fill="#441216" opacity=".94"/>
        <text x="929" y="541" font-family="${TH}" font-size="18" text-anchor="middle" fill="white">${esc(note)}</text>` : ''}
    </g>`;
}

async function card({ no, th, zh, py, footer, photo, photoNote, portrait = false, home = false }) {
  const width = !photo ? 1030 : portrait ? 625 : 520;
  const { lines, size } = await heading(th, width, home);
  const subtitle = home ? py : zh || py;
  const latin = home || !/[\u3400-\u9fff]/.test(subtitle);
  const face = latin ? 'Trirong' : ZH;
  const subSize = Math.min(latin ? 28 : 48, width / (await measure(subtitle, face, 400) || 1));
  const footSize = Math.min(24, width / await measure(footer, TH, 400));
  const y = lines.length === 2 ? (home ? 255 : portrait ? 223 : 260) : 295;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630">
    <rect width="1200" height="630" fill="#FBF9F3"/>
    <path d="${octagon(19,19,1162,592,26)}" fill="none" stroke="${C.gold}" stroke-width="3"/>
    <path d="${octagon(27,27,1146,576,22)}" fill="none" stroke="${C.gold}" opacity=".42"/>
    ${artwork(photo, portrait, photoNote)}
    <rect x="75" y="78" width="222" height="61" rx="2" fill="${C.wine}"/>
    <rect x="80" y="83" width="212" height="51" fill="none" stroke="#d0ac75"/>
    <text x="189" y="119" text-anchor="middle" font-family="${ZH}" font-size="28" letter-spacing="6" fill="#fae7c2">普陀觀音堂</text>
    ${no ? `<path d="M326 109h61" stroke="${C.gold}" stroke-width="2"/>
      <text x="413" y="118" font-size="27" font-family="${TH}" fill="${C.muted}">${esc(no)}</text>` : ''}
    ${lines.map((line,i) => `<text x="73" y="${y+i*size*1.35}" font-family="${TH}" font-size="${size}" font-weight="600" fill="${home && i ? C.wine : C.ink}">${esc(line)}</text>`).join('')}
    ${subtitle ? `<text x="75" y="${lines.length === 2 && !portrait ? 429 : 379}" font-family="${face}" font-size="${subSize}" fill="${latin ? C.muted : C.wine}">${esc(subtitle)}</text>` : ''}
    ${portrait && py ? `<text x="75" y="436" font-family="Trirong" font-size="28" fill="${C.muted}">${esc(py)}</text>` : ''}
    <path d="M75 494h${width-10}" stroke="${C.gold}" stroke-width="1.6"/>
    <path d="M${75+width-15} 494l6 -6 6 6 -6 6Z" fill="${C.gold}"/>
    <text x="75" y="550" font-size="${footSize}" font-family="${TH}" fill="${C.muted}">${esc(footer)}</text>
  </svg>`;
}

await mkdir(OUT, { recursive: true });

// ภาพหน้าอาคาร ถ้ามีในคลังจะถูกฝังลงการ์ดแชร์และภาพปกวิดีโอ
// ไลน์กับเฟซบุ๊กดึงเฉพาะภาพนี้ไปแสดง คนส่วนใหญ่เห็นภาพนี้ก่อนเห็นเว็บ
const FACADE = join(root, 'public', 'images', 'pang', 'shrine-exterior-1086.webp');
let facadeUri = null;
if (existsSync(FACADE)) {
  const jpg = await sharp(FACADE).jpeg({ quality: 86 }).toBuffer();
  facadeUri = `data:image/jpeg;base64,${jpg.toString('base64')}`;
} else {
  console.warn('! ยังไม่มีภาพหน้าอาคาร — การ์ดแชร์จะแสดงเฉพาะข้อความ (รัน npm run images ก่อน)');
}

const render = async (cardSvg, file) => {
  const img = sharp(Buffer.from(await cardSvg));
  // การ์ดที่มีภาพถ่ายอยู่ข้างในเก็บเป็น PNG แล้วจะโตเป็นเมกะไบต์
  // ไลน์กับเฟซบุ๊กข้ามภาพพรีวิวที่ใหญ่เกินไป — หน้านั้นจะกลายเป็นกล่องเปล่า
  await (file.endsWith('.jpg')
    ? img.jpeg({ quality: 84, chromaSubsampling: '4:4:4' })
    : img.png({ compressionLevel: 9 })
  ).toFile(join(OUT, file));
};

// ภาพรวมของเว็บ
await render(card({
  home: true, th: 'ตำหนักผู่โถวเจ้าแม่กวนอิม',
  zh: '普陀觀音堂',
  py: 'Putuo Guanyin Shrine',
  footer: 'เจ้าแม่กวนอิม 33 ปาง · ถนนพุทธมณฑลสาย 2',
  photo: facadeUri,
}), 'default.jpg');

// หน้าปางละหนึ่งภาพ
const pangDir = join(root, 'src', 'content', 'pang');

const files = existsSync(pangDir)
  ? (await readdir(pangDir)).filter((f) => f.endsWith('.md')).sort()
  : [];

const photoW = Object.fromEntries(Object.entries(JSON.parse(await readFile(join(root, 'src', 'data', 'photos.json'), 'utf8')).images).map(([k, v]) => [k, v.widths]));
const ART = JSON.parse(await readFile(join(root, 'src', 'data', 'photo-meta.json'), 'utf8')).illustrations;

let made = 0;
for (const f of files) {
  const raw = await readFile(join(pangDir, f), 'utf8');
  const fm = raw.split('---')[1] ?? '';
  const get = (k) => (fm.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, 'm')) ?? [])[1] ?? '';
  const order = Number(get('order'));
  if (!order) continue;
  const shrine = get('name_th_shrine');
  // ภาพองค์ในการ์ดแชร์ — ถ้าเป็นภาพประกอบต้องเขียนกำกับไว้ในภาพด้วย
  // เพราะการ์ดที่ส่งต่อในไลน์จะหลุดจากหน้าเว็บที่มีคำอธิบายอยู่
  const key = get('photo') || `pang-${String(order).padStart(2, '0')}`;
  const src = join(root, 'public', 'images', 'pang', `${key}-${(photoW[key] ?? [])[(photoW[key] ?? []).length - 1]}.webp`);
  let pangUri = null;
  if (photoW[key] && existsSync(src)) {
    const jpg = await sharp(src).jpeg({ quality: 88 }).toBuffer();
    pangUri = `data:image/jpeg;base64,${jpg.toString('base64')}`;
  }
  await render(card({
    no: `${String(order).padStart(2, '0')} / 33`,
    th: shrine || get('name_th'),
    zh: get('name_zh'),
    py: get('name_pinyin'),
    footer: 'ตำหนักผู่โถวเจ้าแม่กวนอิม · พุทธมณฑลสาย 2',
    portrait: true,
    photo: pangUri,
    photoNote: pangUri && ART.includes(key) ? 'ภาพประกอบ ไม่ใช่องค์จริงในตำหนัก' : null,
  }), `pang-${String(order).padStart(2, '0')}.jpg`);
  made++;
}

// ภาพปกวิดีโอไม่ได้สร้างที่นี่แล้ว — build-video.mjs ตัดเฟรมแรกของคลิปจริงมาใช้
// ซึ่งตรงสัดส่วนกับวิดีโอเสมอ ต่างจากการ์ดที่เคยใช้ซึ่งเป็น 16:9 ตายตัว

// ไอคอนสำหรับ "เพิ่มลงหน้าจอโฮม" บนไอโฟน — ซาฟารีไม่รับ favicon.svg
// ถ้าไม่มีไฟล์นี้ ไอคอนบนหน้าจอโฮมจะกลายเป็นภาพหน้าจอของเว็บ
const favicon = join(root, 'public', 'favicon.svg');
if (existsSync(favicon)) {
  await sharp(await readFile(favicon), { density: 384 })
    .resize(180, 180)
    .png({ compressionLevel: 9 })
    .toFile(join(root, 'public', 'apple-touch-icon.png'));
}

// หมวดพร หน้าหลัก และบทความ — ไลน์แสดงภาพพรีวิวใหญ่ ถ้าทุกหน้าใช้ภาพเดียวกัน คนรับไม่รู้ว่าลิงก์นี้เรื่องอะไร
const yaml = (await import('js-yaml')).default;
const og = { pages: {} };
const FOOT = 'ตำหนักผู่โถวเจ้าแม่กวนอิม · พุทธมณฑลสาย 2';
const wishes = yaml.load(await readFile(join(root, 'src', 'content', 'wishes', 'wishes.yaml'), 'utf8'));
for (const w of wishes) {
  await render(card({ no: 'ขอพรเรื่อง', th: w.title, zh: w.title_zh, py: '', footer: FOOT, photo: facadeUri }), `wish-${w.id}.jpg`);
  og.pages[`/wish/${w.id}`] = `/og/wish-${w.id}.jpg`;
  made++;
}
const {invitations}=await import('../src/lib/daily-life.mjs');
const PAGES = {
  ...Object.fromEntries(invitations.map(([slug,title])=>['/'+slug,[title,'普陀觀音堂']])),
  '/share':['ส่งให้คนที่คิดถึง','普陀觀音堂'],
  '/first-visit': ['มาครั้งแรก เตรียมอะไรบ้าง', '初次參拜指南'],
  '/walk': ['เดินไหว้เจ้าแม่กวนอิม', '依序參拜'],
  '/daily': ['บทสรรเสริญ 33 ปาง', '每日觀音'],
  '/museum': ['ห้องชมภาพ 33 ปาง', '造像展'],
  '/search': ['ค้นหาทั้งเว็บไซต์', '搜尋全站'],
  '/33-pang': ['เจ้าแม่กวนอิม 33 ปาง', '33 觀音'],
  '/worship': ['วิธีไหว้เจ้าแม่กวนอิม', '參拜'],
  '/worship/how-to': ['ขั้นตอนการไหว้', '參拜方法'],
  '/worship/offerings': ['เครื่องบูชา', '供品'],
  '/worship/by-wish': ['เลือกปางตามเรื่องที่ขอ', '依祈求選擇法相'],
  '/worship/prayers': ['บทสวดเจ้าแม่กวนอิม', '經咒'],
  '/visit': ['การเดินทางและเวลาเปิด', '交通與開放時間'],
  '/calendar': ['ปฏิทินวันสำคัญ', '節日曆'],
  '/news': ['ข่าวสารและกิจกรรม', '最新消息'],
  '/articles': ['บทความ', '文章'],
  '/faq': ['คำถามที่พบบ่อย', '常見問題'],
  '/about': ['เกี่ยวกับตำหนัก', '關於本堂'],
  '/about/history': ['ประวัติตำหนัก', '沿革'],
  '/about/sacred-objects': ['องค์พระภายในตำหนัก', '堂內參拜位置'],
  '/gallery': ['ประมวลภาพ', '圖集'],
  '/tour': ['เดินชมตำหนัก', '堂內巡禮'],
  '/contact': ['ติดต่อตำหนัก', '聯絡本堂'],
};
for (const [path, [th, zh]] of Object.entries(PAGES)) {
  const file = `page-${path.slice(1).replace(/\//g, '-')}.jpg`;
  const idx=invitations.findIndex(([slug])=>'/'+slug===path);
  const pictures=['shrine-altar','pang-01','pang-06','pang-12','pang-32','shrine-exterior'];
  const key=pictures[idx%pictures.length];
  let picture=facadeUri;
  if(idx>=0&&photoW[key]){
    const input=join(root,'public','images','pang',key+'-'+photoW[key].at(-1)+'.webp');
    if(existsSync(input))picture='data:image/jpeg;base64,'+(await sharp(input).resize({width:850}).jpeg({quality:90}).toBuffer()).toString('base64');
  }
  // หน้าเดินชมใช้ภาพแท่นที่แต่งแล้ว (ไฟล์อยู่ใน Git ส่วน public/og สร้างใหม่ทุกครั้งก่อน build)
  if(path==='/tour')picture='data:image/jpeg;base64,'+(await sharp(join(root,'public','images','tour',(({widths,v})=>`altar-wide-${widths.at(-1)}.${v}.webp`)(JSON.parse(await readFile(join(root,'src','data','tour-photos.json'),'utf8'))['altar-wide']))).resize({width:1100}).jpeg({quality:90}).toBuffer()).toString('base64');
  await render(card({ th, zh, py: '', footer: FOOT, photo: picture,portrait:!!key?.startsWith('pang-') }), file);
  og.pages[path] = `/og/${file}`;
  made++;
}
// English shares use the language of the linked guide and the same shrine photograph.
const english = {
  '/en': 'Putuo Guanyin Shrine', '/en/visit':'Hours and directions',
  '/en/33-pang':'33 forms of Guanyin', '/en/worship':'How to pay your respects',
  '/en/first-visit':'Your first visit', '/en/daily':'Daily prayers',
  '/en/walk':'Guided walk', '/en/calendar':'Lunar calendar',
  '/en/search':'Search the shrine', '/en/about/history':'Our story'
};
for(const [path, heading] of Object.entries(english)){
  const file=path.slice(1).replaceAll('/','-')+'.jpg';
  await render(card({th:heading,zh:'',py:path==='/en'?'33 forms of Guanyin':'Putuo Guanyin Shrine',
    footer:'Phutthamonthon Sai 2 · Bangkok',photo:facadeUri}),file);
  og.pages[path]='/og/'+file;
  made++;
}
const artDir = join(root, 'src', 'content', 'articles');
for (const f of existsSync(artDir) ? (await readdir(artDir)).filter((x) => x.endsWith('.md')).sort() : []) {
  const fm = (await readFile(join(artDir, f), 'utf8')).split('---')[1] ?? '';
  const title = (fm.match(/^title:\s*"?(.*?)"?\s*$/m) ?? [])[1] ?? '';
  if (!title) continue;
  const zhFile = join(root, 'src', 'content', 'articles-zh', f);
  const zhFm = existsSync(zhFile) ? (await readFile(zhFile, 'utf8')).split('---')[1] ?? '' : '';
  const zhTitle = (zhFm.match(/^title:\s*"?(.*?)"?\s*$/m) ?? [])[1] ?? '';
  const slug = f.replace(/\.md$/, '');
  await render(card({ no: 'บทความ', th: title, zh: '', py: zhTitle, footer: FOOT, photo: facadeUri }), `article-${slug}.jpg`);
  og.pages[`/articles/${slug}`] = `/og/article-${slug}.jpg`;
  made++;
}
await writeFile(join(root, 'src', 'data', 'og.json'), JSON.stringify(og, null, 1) + '\n', 'utf8');

await writeFile(join(OUT, '.gitkeep'), '', 'utf8');
console.log(`ภาพแชร์: สร้าง ${made + 1} ไฟล์ที่ public/og/`);
console.log('ก่อนขึ้นเว็บจริง — ส่งลิงก์หน้าปางในไลน์บนมือถือ ต้องเห็นภาพนี้ ไม่ใช่กล่องเปล่า');

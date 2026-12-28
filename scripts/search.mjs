import {readFileSync,readdirSync} from 'node:fs';
import {load} from 'js-yaml';

const read=path=>readFileSync(path,'utf8');
const plain=s=>s.replace(/<!--[\s\S]*?-->|<(script|style|svg|template|nav)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
 .replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&#39;|&#x27;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
const topics={
 health:'สุขภาพ หายป่วย 健康 康復 health healing',children:'บุตร ลูก ครอบครัว 求子 子女 children family',
 career:'การงาน งาน สอบ 事業 工作 career work',trade:'การเงิน เงิน ค้าขาย โชคลาภ 財運 生意 财运 money business',
 peace:'สงบ สบายใจ 心安 peace',travel:'เดินทาง 旅途 travel',love:'ความรัก คู่ครอง 姻緣 love',protection:'คุ้มครอง ปลอดภัย 平安 protection'
};
const aliases={
 '/plan':'วางแผน ไหว้ 10 20 30 45 นาที 参拜时间 plan visit minutes',
 '/driver':'แท็กซี่ คนขับ ที่อยู่ 出租车 司机 地址 taxi driver address',
 '/privacy':'คุกกี้ ลบข้อมูล 隐私 记录 privacy cookies',
 '/new-year':'ตรุษจีน 2570 วันไหว้ 春节 2027 新年 lunar new year',
 '/bangkok-guide':'ไหว้เจ้าแม่กวนอิม ฝั่งธน พุทธมณฑลสาย 2 曼谷观音堂 Guanyin Bangkok',
 '/walk':'เดินไหว้ 依序參拜 guided walk stations',
 '/first-visit':'มาครั้งแรก การแต่งกาย แต่งตัว เสื้อผ้า 初次參拜 穿著 服裝 first visit dress clothing',
 '/visit':'เวลาเปิด ปิด จอดรถ แผนที่ การเดินทาง 交通 開放時間 停車 hours parking directions map',
 '/calendar':'วันพระจีน วันสำคัญ ปฏิทิน วันเกิดเจ้าแม่กวนอิม 初一 十五 農曆 佛誕 calendar festival lunar',
 '/worship/prayers':'บทสวดเจ้าแม่กวนอิม บทสวดมนต์ คาถา 經咒 觀音經',
 '/chanting':'สวดมนต์ นำโมกวนซีอิมผู่สัก มนต์หกพยางค์ โอมมณีปัทเมหูม ไม้ปลา ลูกประคำ 聖號 念佛 誦經 木魚 念珠 chant mantra',
 '/meditation':'นั่งสมาธิ ภาวนา ตั้งเวลา 静坐 meditation timer',
 '/daily':'สวดมนต์ประจำวัน ฟังบทสวด 每日誦經 prayers recitation chant',
 '/worship/offerings':'ของไหว้ ของถวาย ผลไม้ 供品',
 '/worship':'วิธีไหว้เจ้าแม่กวนอิม 參拜方式 worship offerings',
 '/33-pang':'33 ปาง เจ้าแม่กวนอิม 33 觀音 33 forms'
};
export function buildSearch(files){
 const docs={th:[],zh:[],en:[]};
 const forms=readdirSync('src/content/pang').filter(f=>f.endsWith('.md')).map(f=>load(read('src/content/pang/'+f).split(/^---\s*$/m)[1]));
 const english=JSON.parse(read('src/data/english-forms.json'));
 for(const file of files){
  const url=file.replaceAll('\\','/').replace(/^dist/,'').replace(/(index)?\.html$/,'');
  const lang=url.match(/^\/(en|zh)(?:\/|$)/)?.[1]||'th';
  const path=url.replace(/^\/(en|zh)(?=\/|$)/,'')||'/';
  if(/^\/(404|admin|review|search)(\/|$)/.test(path))continue;
  const html=read(file);
  const title=plain(html.match(/<title>(.*?)<\/title>/s)?.[1]||'').split(' · ')[0];
  const desc=html.match(/<meta name="description" content="([^"]*)"/)?.[1]||'';
  const body=plain(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]||'');
  if(!title||path.startsWith('/33-pang/'))continue;
  const pending=html.includes('name="robots" content="noindex')&&/^\/(articles|worship\/prayers)\//.test(path);
  docs[lang].push({url,title,pending,alias:aliases[path]||topics[path.split('/wish/')[1]]||'',text:pending?'':desc+' '+body.slice(0,2600)});
 }
 for(const f of forms)for(const lang of Object.keys(docs)){
  const [name,idea]=english[f.slug];
  const url=lang==='en'?'/en/33-pang#'+f.slug:(lang==='zh'?'/zh':'')+'/33-pang/'+f.slug;
  docs[lang].push({url,title:lang==='en'?name:lang==='zh'?f.name_zh:f.name_th,n:f.order,topics:f.wishes,
   image:'/images/pang/'+f.photo+'-480.webp',alias:[f.name_th,f.name_zh,...(f.name_zh_variants||[]),f.name_pinyin,f.name_thai_reading,name,f.slug].join(' '),
   text:f.wishes.map(w=>topics[w]).join(' ')+' '+(lang==='en'?idea:lang==='th'?f.short_prayer:'')});
 }
 return docs;
}

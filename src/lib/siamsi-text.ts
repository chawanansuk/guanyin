// ข้อความที่หน้าเซียมซีใช้ร่วมกัน (ไทยและจีน) — หน้า ใบ และสคริปต์ในเบราว์เซอร์อ่านจากที่นี่ที่เดียว
export type SiamsiLang = 'th' | 'zh';
/** ภาพไพ่ประจำใบ (ไม่มีตัวอักษร) ที่แสดงบนหน้าใบ */
export const siamsiArt = (n: number) => `/siamsi-ancient/${n}.webp`;
/** ภาพเดียวกันขนาดเล็กสำหรับแสดงในหน้า แตะแล้วจึงเปิดขนาดเต็ม */
export const siamsiArtSmall = (n: number) => `/siamsi-ancient/sm-${n}.webp`;
/** รูปที่ได้จากปุ่มบันทึก: ภาพไพ่คู่กับเลขใบและข้อแนะนำ สร้างด้วย scripts/build-siamsi-cards.mjs */
export function siamsiCard(n: number, lang: SiamsiLang) {
  return {href: `/siamsi-card/${lang === 'zh' ? 'zh-' : ''}${n}.jpg`, filename: `siamsi-${n}.jpg`};
}
export const GRADE_TH = {'上': 'ใบดี', '中': 'ใบกลาง', '下': 'ใบให้เพิ่มความรอบคอบ'} as const;
export const GRADE_ZH = {'上': '上籤', '中': '中籤', '下': '宜多謹慎'} as const;
/** เรื่องที่ถามได้ และหมวดขอพรที่อ่านต่อ (ไม่มีเรื่องสุขภาพ: ให้ปรึกษาแพทย์) */
export const TOPICS = [
  {id: 'work', wish: 'career', short: 'งาน', th: 'งานและการเรียน', zh: '事業學業'},
  {id: 'money', wish: 'trade', short: 'การเงิน', th: 'การเงินและค้าขาย', zh: '生意財運'},
  {id: 'love', wish: 'love', short: 'ความรัก', th: 'ความรักและครอบครัว', zh: '姻緣家庭'},
  {id: 'travel', wish: 'travel', short: 'เดินทาง', th: 'การเดินทาง', zh: '出行'},
] as const;

const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** เลขจีนของ 1–100 เช่น 27 → 二十七 */
export function hanNumber(n: number): string {
  if (n === 100) return '一百';
  const tens = Math.floor(n / 10), ones = n % 10;
  return (tens > 1 ? DIGITS[tens] : '') + (tens ? '十' : '') + DIGITS[ones];
}

const th = {
  title: 'เซียมซีเจ้าแม่กวนอิม',
  description: 'เขย่าติ้วเสี่ยงเซียมซีกวนอิมตามตำราดั้งเดิม พร้อมกลอนจีน ความหมายภาษาไทย และข้อแนะนำ',
  lede: 'ตำรับดั้งเดิม · {count} ใบ · เสี่ยงได้ทุก 7 วัน',
  steps: ['ตั้งจิต', 'เขย่า', 'เปิดใบ'],
  stage: 'กระบอกติ้ว', meter: 'ความคืบหน้าการเขย่า',
  lead: ['สงบใจ ระลึกถึงเจ้าแม่กวนอิม', 'ตั้งจิตอธิษฐาน ถามเพียงเรื่องเดียว'],
  topicLegend: 'เรื่องที่อยากถาม (ไม่เลือกก็ได้)', topicAny: 'ทั่วไป',
  start: 'เริ่มเสี่ยงเซียมซี',
  hintSensor: 'เขย่ามือถือ หรือกดปุ่มค้างไว้จนติ้วหล่น', hintHold: 'กดปุ่มค้างไว้จนติ้วหล่น',
  hold: 'กดค้างเพื่อเขย่า', skip: 'เสี่ยงเซียมซีโดยไม่เขย่า', soundOn: 'เสียง: เปิด', soundOff: 'เสียง: ปิด',
  lot: 'ใบที่ {n}', out: 'ติ้วออกแล้ว ได้ใบที่ {n}',
  tossIdle: 'ตามธรรมเนียม โยนไม้ปวยถามว่าใช่ใบนี้หรือไม่',
  tossYes: 'ได้เซ่งปวย (聖杯) คว่ำหนึ่งหงายหนึ่ง ใบนี้เป็นของคุณ',
  tossLaugh: 'ได้เฉี่ยปวย (笑杯) หงายทั้งคู่ โยนอีกครั้งได้เลย',
  tossNo: 'ได้อิมปวย (陰杯) คว่ำทั้งคู่ ตามธรรมเนียมให้เขย่าติ้วใหม่',
  toss: 'โยนไม้ปวย', tossAgain: 'โยนอีกครั้ง', open: 'เปิดใบเซียมซี', redraw: 'เขย่าติ้วใหม่', openSkip: 'เปิดใบโดยไม่โยนไม้ปวย',
  yours: 'ใบที่คุณเสี่ยงได้', current: 'ใบของคุณในรอบ 7 วันนี้', next: 'เสี่ยงใหม่ได้ตั้งแต่ {date}', slip: 'ใบเซียมซี', wait: 'กำลังเปิดใบเซียมซี…',
  fail: 'เปิดใบไม่ได้ในตอนนี้ ตรวจการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง เลขใบของคุณยังอยู่', retry: 'ลองเปิดอีกครั้ง',
  permalink: 'เปิดหน้าของใบนี้', save: 'บันทึกเป็นรูป', again: 'เสี่ยงใหม่',
  note: 'ตามธรรมเนียม ถามเรื่องเดียว เสี่ยงครั้งเดียว',
  links: [['/worship/how-to', 'วิธีไหว้ที่ตำหนัก'], ['/visit', 'เวลาเปิดและการเดินทาง']],
  history: 'ใบที่เคยได้', historyNote: 'เก็บไว้ในเครื่องนี้เท่านั้น ไม่เกิน 10 ใบ', historyClear: 'ล้างรายการ',
  months: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], date: '{d} {m}',
  lookup: 'ค้นคำทำนายตามเลขใบ', lookupNote: 'หากมีเลขใบเซียมซีอยู่แล้ว กรอกเลขเพื่ออ่านคำทำนายได้ทันที',
  lookupLabel: 'เลขใบ 1–{count}', lookupGo: 'เปิดใบนี้', lookupAll: 'ดูทั้ง {count} ใบ',
  share: 'แชร์หน้านี้', shareLot: 'แชร์ใบนี้', back: '← เซียมซีเจ้าแม่กวนอิม', draw: 'เสี่ยงเซียมซี', pager: 'ใบก่อนหน้าและใบถัดไป',
  saveLot: 'บันทึกใบนี้เป็นรูป', lotTitle: 'เซียมซีกวนอิม ใบที่ {n}',
  // บนใบ
  artOpen: 'เปิดภาพเซียมซีใบที่ {n} ขนาดเต็ม (เปิดแท็บใหม่)', artAlt: 'ภาพไพ่จีนโบราณประจำใบที่ {n} เรื่อง {title}', artHint: 'แตะภาพเพื่อเปิดขนาดเต็ม',
  poemLabel: 'กลอนภาษาจีน', meaning: 'ความหมายของกลอน', reading: 'คำทำนายโดยรวม', advice: 'ข้อแนะนำ',
  poem: 'กลอนจีนและความหมาย', topics: 'คำทำนายรายเรื่อง', topicsOther: 'เรื่องอื่น ๆ', picked: 'เรื่องที่คุณถาม', more: 'อ่านเรื่องขอพรตามธรรมเนียมของตำหนัก',
  foot: ['เซียมซีกวนอิมตามตำราดั้งเดิม', 'ใช้เป็นข้อคิดประกอบการตัดสินใจ เรื่องสุขภาพและกฎหมายควรปรึกษาผู้เชี่ยวชาญ'],
};
const zh: typeof th = {
  title: '觀音靈籤',
  description: '線上求觀音靈籤一百籤：搖籤、擲筊，附籤詩、籤意與建議。',
  lede: '傳統一百籤 · 每七日一籤',
  steps: ['靜心', '搖籤', '解籤'],
  stage: '籤筒', meter: '搖籤進度',
  lead: ['靜下心來，恭念觀世音菩薩', '誠心祈願，一次只問一件事'],
  topicLegend: '想問的事（可不選）', topicAny: '綜合',
  start: '開始求籤',
  hintSensor: '搖動手機，或按住按鈕直到籤落下', hintHold: '按住按鈕直到籤落下',
  hold: '按住搖籤', skip: '不搖動，直接抽籤', soundOn: '音效：開', soundOff: '音效：關',
  lot: '第 {n} 籤', out: '籤已落下，第 {n} 籤',
  tossIdle: '依照習俗，擲筊請示是否為此籤',
  tossYes: '聖杯（一正一反）：此籤屬於您',
  tossLaugh: '笑杯（兩面皆平）：請再擲一次',
  tossNo: '陰杯（兩面皆凸）：依習俗請重新搖籤',
  toss: '擲筊', tossAgain: '再擲一次', open: '開啟籤詩', redraw: '重新搖籤', openSkip: '不擲筊，直接看籤',
  yours: '您求得的籤', current: '您這七日的籤', next: '{date}起可再次求籤', slip: '籤詩', wait: '正在開啟籤詩…',
  fail: '目前無法開啟籤詩，請檢查網路後再試一次，您的籤號仍然保留。', retry: '再試一次',
  permalink: '開啟此籤頁面', save: '儲存圖片', again: '重新求籤',
  note: '依照習俗，一事一籤',
  links: [['/zh/worship/how-to', '參拜方法'], ['/zh/visit', '開放時間與交通']],
  history: '曾求得的籤', historyNote: '僅保存在這台裝置上，最多 10 籤', historyClear: '清除紀錄',
  months: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], date: '{m}月{d}日',
  lookup: '依籤號查詢', lookupNote: '已有籤號，輸入號碼即可閱讀籤意',
  lookupLabel: '籤號 1–{count}', lookupGo: '查看此籤', lookupAll: '查看全部 {count} 籤',
  share: '分享此頁', shareLot: '分享此籤', back: '← 觀音靈籤', draw: '求籤', pager: '上一籤與下一籤',
  saveLot: '儲存此籤圖片', lotTitle: '觀音靈籤 第 {n} 籤',
  artOpen: '開啟第 {n} 籤大圖（新分頁）', artAlt: '第 {n} 籤古風圖：{title}', artHint: '點圖片可看大圖',
  poemLabel: '籤詩', meaning: '', reading: '籤意', advice: '建議',
  poem: '籤詩', topics: '', topicsOther: '', picked: '', more: '延伸閱讀：依心願參拜',
  foot: ['觀音靈籤 傳統一百籤', '僅供參考；健康與法律事務請諮詢專業人士。'],
};
export const SIAMSI = {th, zh};
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));

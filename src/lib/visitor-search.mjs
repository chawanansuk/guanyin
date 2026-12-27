import {simplified} from './han-map.js';
export const normalizeQuery=s=>simplified(s).toLowerCase().normalize('NFKD')
 .replace(/[\u0300-\u036f\s·.,!?？。'’\-]/g,'').replace(/[๐-๙]/g,c=>c.charCodeAt(0)-3664);
const wishes={
 health:'สุขภาพ หายป่วย ป่วย สุขภาบ สุขพาบ สุขภพ สุขภาพดี 健康 康復 health healing',
 children:'บุตร ลูก ขอลูก อยากมีลูก อยากมีบุตร มีลูก ขอบุตร ขอมีลูก ขอให้มีลูก อยากได้ลูก ครอบครัว 求子 子女 children child baby family',
 career:'งาน การงาน หางาน สมัครงาน สอบ เรียน สัมภาษณ์งาน การเรียน 事業 工作 career work job exam',
 trade:'เงิน การเงิน ค้าขาย ขายดี ธุรกิจ โชคลาภ โชคลาบ 財運 生意 财运 money business wealth',
 love:'รัก ความรัก คู่ครอง คู่ชีวิต เนื้อคู่ ความลัก 姻緣 love relationship',
 travel:'เดินทางปลอดภัย เดินทางไกล 旅途 travel',
 peace:'สงบ สบายใจ สงบใจ ใจสงบ 心安 peace',
 protection:'คุ้มครอง แคล้วคลาด ปลอดภัย 平安 protection'
};
const lookup=new Map();
for(const [topic,words] of Object.entries(wishes))
 for(const word of words.split(' '))lookup.set(normalizeQuery(word),topic);
const groups=[
 ['','/driver','คนขับ','คนขับ|แท็กซี่|driver|taxi|司机|出租车'],
 ['','/plan','วางแผน','วางแผน|มีเวลา|เวลาไหว้|参拜时间|planavisit'],
 ['','/new-year','ตรุษจีน','ตรุษจีน|春节|新年|lunarnewyear'],
 ['','/privacy','ความเป็นส่วนตัว','ความเป็นส่วนตัว|คุกกี้|privacy|cookies|隐私'],
 ['parking','/visit','จอดรถ','จอดรถ|ที่จอดรด|parking|parkacar|停車|停车'],
 ['hours','/visit','เวลาเปิด','เปิดกี่|ปิดกี่|เปิดวัน|ปิดวัน|เวลาเปิด|เวลาปิด|เปิดปิด|เวลาทำการ|เปิดไหม|เปิดหรือเปล่า|เปิดมั๊ย|เปิดมั้ย|เปิดใหม|ปิดไหม|เปิดถึง|วันนี้เปิด|วันไหนเปิด|เปิดกีโมง|กี่โมง|เปิดทุกวัน|hours|opentoday|whendoyouopen|whattimedoyouopen|isopen|istheshrineopen|areyouopen|openingtime|開放|開門|幾點|休堂'],
 ['route','/visit','แผนที่','ไปยังไง|ไปไง|ไปอย่างไร|มายังไง|เดินทางยังไง|เส้นทาง|แผนที่|แผนที|แมพ|ที่อยู่|อยู่ไหน|อยู่ที่ไหน|ทางเข้า|นำทาง|การเดินทาง|directions|map|howtoget|whereis|交通|地址|怎麼去'],
 ['','/first-visit','มาครั้งแรก','แต่งตัว|แต่งกาย|ใส่ชุด|ใส่เสื้อ|เตรียมอะไร|ครั้งแรก|ครังแรก|firstvisit|wear|dress|服裝|穿著|初次'],
 ['','/worship/offerings','ของถวาย','ของไหว้|ของใหว้|ของถวาย|ถวายอะไร|offerings|供品'],
 ['','/worship/prayers','บทสวด','บทสวด|คาถา|prayers|經咒'],
 ['','/daily','สวดมนต์','สวดมน|สวดมนท์|chant|recite|讚誦'],
 ['','/calendar','ปฏิทิน','วันพระจีน|วันสำคัญ|ปฏิทิน|ปฎิทิน|calendar|初一|農曆'],
 ['','/clips','คลิป','คลิปปาง|คลิป33|ห้องชมคลิป|ดูคลิป$|^คลิป$|觀音影片|^影片$'],
 ['','/walk','เดินไหว้','เดินไหว้|เดินใหว้|guidedwalk|依序參拜'],
 ['','/worship','วิธีไหว้','ไหว้ยังไง|ไหว้อย่างไร|ไหว้ยังงัย|วิธีไหว้|วิธีใหว้|ใหว้ยังไง|howtopray|參拜方式']
].map(([answer,path,term,words])=>({answer,path,term,pattern:new RegExp(normalizeQuery(words))}));
export function intent(raw,lang){
 const base=lang==='th'?'':'/'+lang;
 const clean=normalizeQuery(raw).replace(/(?:ครับ|ค่ะ|คะ|จ้า|หน่อย)+$/,'');
 const query=clean.replace(/^(?:อยาก)?ขอพร(?:เรื่อง)?/,'').replace(/(?:ไหว้)?ปาง(ไหน|ใด)$/,'');
 const topic=lookup.get(query);
 if(topic)return {topic,q:query,route:lang==='en'?'':base+'/wish/'+topic};
 for(const {answer,path,term,pattern} of groups){
  if(lang==='en'&&path==='/clips')continue;
  if(!pattern.test(clean))continue;
  const target=lang==='en'&&path.startsWith('/worship/')?(path.endsWith('/prayers')?'/daily':'/worship'):path;
  return {q:lang==='th'?normalizeQuery(term):clean,answer,route:base+target};
 }
 return {q:query||clean};
}

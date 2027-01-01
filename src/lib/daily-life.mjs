export const paths=[
 ['ritual','ไหว้ตามลำดับ','lotus'],['sanctuary','ห้องพระของฉัน','shrine'],['here','ถึงตำหนักแล้ว','pin'],['my','ของฉัน','book'],
 ['siamsi','เขย่าเซียมซี','lots'],['blessings','การ์ดรับพร','card'],['chanting','สวดมนต์','lotus'],['33-pang','ทั้ง 33 ปาง','shrine'],
 ['visit','แผนที่และเวลา','pin'],['calendar','วันสำคัญ','date'],['lamp','จุดประทีป','lamp'],['offerings','ถวายดอกบัว','lotus'],
 ['daily-siamsi','ข้อคิดรายวัน','lots'],['metta','แผ่เมตตา','heart'],['beads','นับลูกประคำ','beads'],['night','ก่อนนอน','moon'],
 ['meditation','นั่งภาวนา','lotus'],['merit','สมุดสะสมบุญ','book'],['kindness','ความดี 21 วัน','heart'],['walk','เดินไหว้','pin'],
 ['comfort','เซียมซีแห่งกำลังใจ','lots'],['garden','สวนดอกบัว','lotus'],['device','ติดตั้งและออฟไลน์','book'],['souvenir','การ์ดที่ระลึก','card'],['share','ส่งให้คนที่รัก','card'],['wallpapers','วอลเปเปอร์','shrine'],['prayer-journal','สมุดอธิษฐาน','book']
];
export const steps=[['ritual','ตั้งจิต'],['offerings','ถวายดอกบัว'],['lamp','จุดประทีป'],['chanting','สวดมนต์'],['blessings','รับพร'],['metta','แผ่เมตตา']];
export const keyPins='putuo:shortcuts:1',keyRoom='putuo:room:1';
export function pins(raw){
 const valid=Array.isArray(raw)?[...new Set(raw.filter(k=>paths.some(p=>p[0]===k)))].slice(0,4):[];
 return valid.length?valid:paths.slice(0,4).map(p=>p[0])
}
export function stored(k){
 try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}
}
export function remember(k,v){
 try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}
}
export function dayPart(now=Date.now()){
 const h=new Date(now+7*3600000).getUTCHours();
 return h<5||h>=18?'night':h<11?'morning':'day'
}
export function festival(day,events){
 return events.find(e=>e.start<=day&&e.end>=day)?.kind||''
}
export function monthCells(year,month){
 const start=Date.UTC(year,month,1),end=Date.UTC(year,month+1,1);
 return Array.from({length:(end-start)/86400000},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10))
}
export const themes={health:0,trade:3,career:2,children:4,love:4,travel:5,peace:7,protection:5};
export const invitations=[
 ['ritual','ไหว้เจ้าแม่กวนอิมออนไลน์','มาถวายดอกบัว จุดประทีป และแผ่เมตตาด้วยกัน'],
 ['blessings','การ์ดอวยพรเจ้าแม่กวนอิม','ขอส่งความปรารถนาดีให้คุณและครอบครัว'],
 ['chanting','สวดมนต์ด้วยกัน','ลองสวดพระนามเจ้าแม่กวนอิมด้วยกันสัก 3 จบ'],
 ['sanctuary','ห้องพระส่วนตัว','เลือกภาพปางที่ศรัทธา แล้วพักใจไปกับเสียงธรรมชาติ'],
 ['daily-siamsi','ข้อคิดประจำวัน','มาเปิดใบข้อคิดของวันนี้ด้วยกันนะ'],
 ['siamsi','เซียมซี 100 ใบ','ตั้งจิตให้สงบ แล้วลองเขย่าติ้วที่ตำหนักผู่โถว'],
 ['here','คู่มือเมื่อถึงตำหนัก','เปิดผังแท่นและเริ่มเดินไหว้ด้วยกัน'],
 ['souvenir','ภาพที่ระลึกจากตำหนัก','เลือกปางและวันที่มาไหว้ แล้วเก็บเป็นภาพที่ระลึก'],
 ['lamp','จุดประทีปอธิษฐาน','ชวนจุดประทีปด้วยความตั้งใจดี'],
 ['offerings','ถวายดอกบัวออนไลน์','มาถวายดอกบัวระลึกถึงพระเมตตาด้วยกัน'],
 ['metta','แผ่เมตตา','ส่งความปรารถนาดีให้กันสักครู่'],
 ['night','ก่อนนอน','พักจากเรื่องวุ่นวาย ฟังเสียงสงบ ๆ ก่อนนอน'],
 ['meditation','นั่งภาวนา','หาเวลาพักใจ หายใจช้า ๆ ด้วยกัน'],
 ['beads','ลูกประคำ','สวดตามจังหวะของตัวเองและนับด้วยลูกประคำ'],
 ['kindness','ความดี 21 วัน','ชวนกันทำความดีเล็ก ๆ วันละอย่าง'],
 ['merit','สมุดสะสมบุญ','ชวนบันทึกเรื่องดี ๆ ในสมุดของคุณเอง'],
 ['prayer-journal','สมุดอธิษฐาน','ลองเขียนสิ่งที่ตั้งใจไว้ในสมุดส่วนตัว'],
 ['wallpapers','วอลเปเปอร์ 33 ปาง','เลือกภาพปางที่ศรัทธาไว้บนหน้าจอมือถือ'],
 ['visit','มาตำหนักผู่โถวด้วยกัน','เช็กเวลาเปิดและดูทางเข้าตำหนัก พุทธมณฑลสาย 2'],
 ['calendar','ปฏิทินวันสำคัญ','ดูวันสำคัญและเลือกวันที่เราจะมาไหว้ด้วยกัน'],
 ['walk','เดินไหว้ที่ตำหนัก','เปิดตามป้ายที่ฐานองค์พระ แล้วเดินไหว้ไปทีละจุด'],
 ['33-pang','เจ้าแม่กวนอิม 33 ปาง','อ่านเรื่องราวและความหมายของแต่ละปาง'],
 ['daily','ปางประจำวัน','เปิดดูปางและบทสรรเสริญประจำวันนี้']
];

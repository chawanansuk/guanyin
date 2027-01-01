export function period(now=Date.now()){
 const hour=new Date(now+25200000).getUTCHours();
 return hour<5||hour>=19?'night':hour<10?'morning':hour<16?'day':'evening'
}
export function summary(month,log,rows){
 const days=new Set();let chant=0,sit=0,merit=0;
 for(const [date,entry] of Object.entries(log)){
  if(!date.startsWith(month+'-')||!(entry.chant||entry.sit))continue;
  days.add(date);chant+=entry.chant;sit+=entry.sit
 }
 for(const {day} of rows)if(day.startsWith(month+'-')){days.add(day);merit++}
 return {days:[...days].sort(),chant,sit,merit}
}
export const moods=[
 ['เหนื่อย','วางสิ่งที่ยังทำไม่เสร็จไว้สักครู่ ให้ตัวเองได้พักอย่างเต็มใจ',[31,66,2,60]],
 ['ท้อใจ','ลองนึกถึงเรื่องเล็ก ๆ ที่คุณยังทำได้ แม้วันที่ยากที่สุด',[32,76,22,53]],
 ['กังวล','ค่อย ๆ แยกเรื่องที่ทำได้วันนี้ ออกจากเรื่องที่ยังต้องรอ',[15,38,44,19]],
 ['อยากเริ่มใหม่','ให้ก้าวแรกเล็กพอที่จะลงมือทำได้ตั้งแต่วันนี้',[1,3,25,53]]
];

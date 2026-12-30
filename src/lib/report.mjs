export const themeNames={dawn:'ราชมงคล',pond:'หยกมงคล',moon:'จันทรา',ivory:'บริสุทธิ์',mural:'ศิลป์โบราณ',ink:'หมึกจีน',rose:'ปทุมเมตตา',amber:'แสงบุญ',violet:'บารมี'};
const actions={line:'LINE',native:'เมนูแชร์รูป',link:'คัดลอกลิงก์'};
export function eventName(action,theme){
 if(!['like','line','native','link','save'].includes(action)||!Object.hasOwn(themeNames,theme))return '';
 return 'card_'+action+'_'+theme;
}
function fields(line){
 const row=[];let cell='',quoted=false;
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(c==='"'){
   if(quoted&&line[i+1]==='"'){i++;cell+='"'}else quoted=!quoted;
  }else if(!quoted&&c===','){row.push(cell.trim());cell=''}else cell+=c;
 }
 row.push(cell.trim());return row;
}
export function report(files){
 const groups={pages:new Map(),like:new Map(),share:new Map(),channels:new Map(),save:new Map()};
 const add=(table,key,n)=>table.set(key,(table.get(key)||0)+n);
 for(const file of files){
  let column=-1,dimension=-1,pages=false;
  for(const line of file.replace(/^\uFEFF/,'').split(/\r?\n/)){
   if(!line.trim()||line.trimStart().startsWith('#'))continue;
   const row=fields(line);
   const col=row.findIndex(c=>/^(Event count|จำนวนเหตุการณ์|ยอดเหตุการณ์|Views|การดู|ยอดดู|จำนวนการดู)$/i.test(c));
   const dim=row.findIndex(c=>/^(Event name|ชื่อเหตุการณ์|Page path|Page title|เส้นทางหน้า|ชื่อหน้า|เส้นทางของหน้า)/i.test(c));
   if(dim>=0&&col>=0){
    dimension=dim;pages=!/^(Event name|ชื่อเหตุการณ์)$/i.test(row[dim]);
    column=pages?row.findIndex(c=>/^(Views|การดู|ยอดดู|จำนวนการดู)$/i.test(c)):col;
    continue;
   }
   if(column<0||!row[column])continue;
   const n=Number(row[column].replace(/,/g,'')),name=row[dimension]?.split(/[?#]/)[0];
   if(!name||!Number.isSafeInteger(n)||n<1)continue;
   if(pages){if(name.startsWith('/'))add(groups.pages,name,n);continue}
   const [,action,theme]=/^card_(like|line|native|link|save)_([a-z]+)$/.exec(name)||[];
   if(!eventName(action,theme))continue;
   if(action==='like'||action==='save')add(groups[action],themeNames[theme],n);
   else{add(groups.share,themeNames[theme],n);add(groups.channels,actions[action],n)}
  }
 }
 return Object.fromEntries(Object.entries(groups).map(([key,map])=>[key,[...map.entries()].sort((a,b)=>b[1]-a[1])]));
}

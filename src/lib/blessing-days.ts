import {starts} from './lunar-starts.ts';
const DAY=86400000;
type Occasion={key:number;start:string;end:string};
export function occasions(today:Date,events:Occasion[]){
 const iso=(d:number)=>new Date(d).toISOString().slice(0,10);
 const day=+today;
 const list=events.slice();
 for(const year of [today.getUTCFullYear(),today.getUTCFullYear()+1]){
  for(const [key,m,d,len] of [[4,8,12,1],[5,12,5,1],[6,4,13,3],[7,1,1,1]] as const){
   const start=Date.UTC(year,m-1,d);
   list.push({key,start:iso(start),end:iso(start+(len-1)*DAY)});
  }
 }
 for(const [ymd,m] of starts){
  const first=Date.UTC(Math.floor(ymd/10000),Math.floor(ymd/100)%100-1,ymd%100);
  for(const date of [iso(first),iso(first+14*DAY)]){
   const key=m===8&&date!==iso(first)?3:8;
   list.push({key,start:date,end:date});
  }
 }
 return list.filter(e=>e.end>=iso(day)&&e.start<=iso(day+7*DAY))
  .sort((a,b)=>a.key===8&&b.key!==8?1:b.key===8&&a.key!==8?-1:a.start.localeCompare(b.start));
}
export function currentOccasion(today:Date,events:Occasion[]){
 const iso=today.toISOString().slice(0,10);
 return occasions(today,events).find(e=>e.start<=iso&&iso<=e.end)?.key;
}
export function dailyPick(day:Date){
 // Only general wishes belong in the default daily draw.
 const set=[[0,0],[0,1],[0,4],[0,6],[0,8],[0,14],[0,21],[0,29],[1,0],[1,3],[1,10],[1,14],[1,24],[1,28],[2,1],[2,5],[2,29],[4,0],[4,1],[4,3],[4,6],[4,12],[4,22],[4,27],[5,1],[5,5],[5,15],[6,2],[6,3],[6,4],[6,11],[6,22],[6,23],[6,29],[7,0],[7,3],[7,6],[7,12],[7,13],[7,16],[7,19],[7,20],[7,27],[7,29],[8,4],[8,9],[8,15],[8,19]];
 return set[Math.floor(+day/DAY)*17%set.length]!;
}
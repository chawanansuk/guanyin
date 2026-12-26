import { getCollection } from 'astro:content';
import { asEvent } from '../../lib/calendar';
import type { APIRoute } from 'astro';
export async function getStaticPaths() {
  const events=await getCollection('events');
  const valid=events.filter(e=>!e.data.approx).sort((a,b)=>+a.data.date- +b.data.date);
  const singles=valid.flatMap(e=>[false,true].map(zh=>{
    const event=asEvent(e,zh);
    return {params:{file:event.file}, props:{rows:[{event,id:e.id}]}};
  }));
  const years=[...new Set(valid.map(e=>e.data.date.getUTCFullYear()))];
  return [...singles,...years.flatMap(year=>[false,true].map(zh=>({
    params:{file:(zh?'zh':'th')+'-year-'+year+'.ics'},
    props:{rows:valid.filter(e=>e.data.date.getUTCFullYear()===year).map(e=>({id:e.id,event:asEvent(e,zh)}))}
  })))];
}
// Escape iCalendar TEXT values, then fold at 75 octets without cutting a code point.
const text=(s:string)=>s.replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/\r\n|\r|\n/g,'\\n');
function fold(line:string) {
  let bytes=0, out='';
  for(const char of line) {
    const n=Buffer.byteLength(char);
    if(bytes+n>75){out+='\r\n '; bytes=1;}
    out+=char; bytes+=n;
  }
  return out;
}
export const GET:APIRoute=({props})=>{
  const {rows}=props;
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
  const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Putuo Guanyin//Temple Calendar//TH',
    'CALSCALE:GREGORIAN',...rows.flatMap(({event:e,id}:{event:ReturnType<typeof asEvent>,id:string})=>['BEGIN:VEVENT','UID:'+id+'@putuoguanyin.com','DTSTAMP:'+stamp,
    'DTSTART;VALUE=DATE:'+e.begin,'DTEND;VALUE=DATE:'+e.end,'SUMMARY:'+text(e.title),
    'LOCATION:'+text(e.location),'DESCRIPTION:'+text(e.details),'URL:'+e.url,'TRANSP:TRANSPARENT',
    'END:VEVENT']),'END:VCALENDAR',''].map(fold).join('\r\n');
  return new Response(file,{headers:{'Content-Type':'text/calendar; charset=utf-8'}});
};

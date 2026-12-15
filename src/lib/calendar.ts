import type { CollectionEntry } from 'astro:content';
import { decimalDigits } from './digits.mjs';
import { isoDate } from './format';
import { hoursOn } from './schedule.mjs';
import site from './site';

export function asEvent(e:CollectionEntry<'events'>, zh:boolean) {
  const d=e.data;
  const compact=(day:Date)=>isoDate(day).replaceAll('-','');
  const begin=compact(d.date);
  // Both iCalendar and Google use an exclusive end for all-day entries.
  const end=compact(new Date(+(d.end_date ?? d.date) + 86400000));
  const title=decimalDigits((zh && d.title_zh) || d.title);
  const url=site.url+(zh?'/zh':'')+'/calendar';
  const location=decimalDigits(zh ? site.name_zh+' · '+site.address.full_zh : site.name_th+' · '+site.address.full_th);
  const desc = [d.kind==='shrine' ? (zh ? '本堂法會' : 'งานที่ตำหนักจัด') : (zh?'節日不一定有法會。':'วันสำคัญตามปฏิทิน โปรดตรวจประกาศพิธีก่อนเดินทาง')];
  for(let t=+d.date;t<=+(d.end_date??d.date);t+=86400000) {
    const date=isoDate(new Date(t));
    const slot=hoursOn(site.hours,date);
    desc.push(date+' '+(slot ? (zh?'開放 ':'เปิด ')+slot.open+'–'+slot.close : (zh?'休堂':'ปิด')));
  }
  const details=desc.concat(url).join('\n');
  const google='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title,dates:begin+'/'+end,details,location,ctz:'Asia/Bangkok'});
  return {title, location, begin, end, details, url, google, file:(zh?'zh':'th')+'-'+e.id+'.ics'};
}

// Count a start once per player instance, including after pauses or buffering.
const played = new WeakSet();
const finished = new WeakSet();
const language = document.documentElement.lang.split('-')[0];
function track(name, fields = {}) {
  if(window.gtag && document.documentElement.hasAttribute('data-ga-ready')){
    window.gtag('event',name.toLowerCase().replaceAll(' ','_'),{language,...fields});
  }
  if (!document.querySelector('script[data-site-insights]') || typeof window.va !== 'function') return;
  try { window.va('event', {name, data: {language, ...fields}}); } catch {}
}
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[href]');
  if (!link) return;
  if (link.hostname === 'maps.app.goo.gl') {
    const page=location.pathname.replace(/^\/(zh|en)(?=\/|$)/,'').split('/')[1]||'home';
    track('Directions',{source_page:['home','visit','plan','driver','first-visit','calendar','contact','articles','33-pang','new-year','bangkok-guide','walk','wish'].includes(page)?page:'other'});
  }
  if(link.pathname.endsWith('.ics')||link.hostname==='calendar.google.com')
    track('calendar_click',{format:link.hostname==='calendar.google.com'?'google':link.pathname.includes('-year-')?'annual':'ics'});
  if(link.matches('.lang__item')&&!link.hasAttribute('aria-current'))
    track('language_change',{target_language:link.lang.split('-')[0]});
  if (link.closest('.share__links') && ['social-plugins.line.me','www.facebook.com'].includes(link.hostname))
    track('Share click', {channel: link.hostname === 'www.facebook.com' ? 'Facebook' : 'LINE'});
}, true);
document.addEventListener('putuo:recite', () => track('Recitation start'), {once:true});
document.addEventListener('putuo:walk-start', () => track('Walk first check'), {once:true});
for(const [signal,event] of Object.entries({'walk-complete':'walk_complete',bookmark:'bookmark_add','no-results':'search_no_results',card:'card_create'}))
 document.addEventListener('putuo:'+signal,()=>track(event));
document.addEventListener('click',e=>{
 if(e.target.closest?.('[data-hans]'))track('language_change',{target_language:document.documentElement.lang});
});
function media(event) {
  const node = event.target;
  if (!(node instanceof HTMLMediaElement)) return;
  const done = event.type === 'ended';
  const seen = done ? finished : played;
  if (seen.has(node) || (done && !played.has(node))) return;
  seen.add(node);
  const clip = node.closest('.clip');
  if (clip) {
    const form = clip.querySelector('h2')?.id.match(/^clip-([a-z-]{1,48})$/)?.[1];
    if (form) track(done ? 'Clip complete' : 'Clip start', {form});
  } else if (!done && node.closest('#map-guide')) track('Entrance video start');
  else if (!done && node.matches('audio')) track('Audio start');
}
for (const type of ['playing','ended']) document.addEventListener(type, media, true);

import {eventName} from './report.mjs';
// Only whitelisted catalogue identifiers. No typed text, personal records or URLs.
document.addEventListener('putuo:card-action',event=>{
 if(!document.documentElement.hasAttribute('data-ga-ready')||typeof window.gtag!=='function')return;
 const {action,theme,category}=event.detail||{};
 const name=eventName(action,theme);
 if(!name||!Number.isInteger(category)||category<0||category>11)return;
 window.gtag('event',name,{language,card_theme:theme,card_category:category,card_action:action});
});

function countPublic(name,fields={}){
 if(document.documentElement.hasAttribute('data-ga-ready')&&typeof window.gtag==='function'&&!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1')
 window.gtag('event',name,{language,...fields});
}
document.addEventListener('putuo:draw',()=>countPublic('siamsi_draw'));
const film=document.querySelector('video#film');
if(film){
 let active=false;
 film.addEventListener('playing',()=>{if(!active&&document.documentElement.hasAttribute('data-ga-ready')){active=true;countPublic('tour_start')}});
 film.addEventListener('ended',()=>{if(active)countPublic('tour_complete');active=false});
}
const order=Number(document.querySelector('[data-form-number]')?.dataset.formNumber);
if(Number.isInteger(order)&&order>=1&&order<=33){
 const send=()=>countPublic('pang_view',{form_number:order});
 if(document.documentElement.hasAttribute('data-ga-ready'))send();
 else {const ob=new MutationObserver(()=>{if(document.documentElement.hasAttribute('data-ga-ready')){ob.disconnect();send()}});ob.observe(document.documentElement,{attributes:true,attributeFilter:['data-ga-ready']})}
}
document.querySelector('#save-art')?.addEventListener('click',e=>{
 const {kind,design}=e.currentTarget.dataset;
 if(['art','month'].includes(kind)&&/^[1-6]$/.test(design))countPublic('keepsake_save',{item_kind:kind,design_id:design});
});

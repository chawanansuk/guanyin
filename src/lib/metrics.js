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
  if (link.hostname === 'maps.app.goo.gl') track('Directions');
  if (link.closest('.share__links') && ['social-plugins.line.me','www.facebook.com'].includes(link.hostname))
    track('Share click', {channel: link.hostname === 'www.facebook.com' ? 'Facebook' : 'LINE'});
}, true);
document.addEventListener('putuo:recite', () => track('Recitation start'), {once:true});
document.addEventListener('putuo:walk-start', () => track('Walk first check'), {once:true});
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

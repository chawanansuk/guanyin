// Run only in the existing Linux CI job. Serve the built pages on loopback.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
execFileSync(process.execPath,['--experimental-strip-types','--test','tests/lotus.test.mjs','tests/daily-life.test.mjs','tests/quiet.test.mjs','tests/shrine.test.mjs','tests/chant.test.mjs','tests/siamsi.test.mjs','tests/siamsi-text.test.mjs'],{stdio:'inherit'});
const {promise,resolve,reject}=Promise.withResolvers();
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
const catalog=JSON.parse(readFileSync('src/data/blessings.json','utf8'));
for(const [items,count,languages] of [[catalog.verses.flat(),365,[0,1,2]],[catalog.poems,100,[1]],[catalog.han,108,[0]]]){
 if(items.length!==count||languages.some(k=>items.some(row=>!row[k]?.trim())||new Set(items.map(row=>row[k])).size!==count))throw Error('Invalid blessings collection');
}
const {greetings}=await import('../src/lib/greeting-collection.mjs');
const unique=[...catalog.verses.flat().map(r=>r[0]),...catalog.poems.map(r=>r[1]),...greetings.map(r=>r.text)].map(s=>s.normalize().replace(/\s/g,''));
if(new Set(unique).size!==unique.length||greetings.length!==910||greetings.some(g=>!catalog.han[g.han]||!catalog.verses[g.cat]||!g.text.trim()||g.text.includes('undefined')))throw Error('Greeting catalogue');
for(let i=0;i<8;i++){
 if(greetings.filter(x=>x.group===i).length!==(i?100:210))throw Error('Collection '+i);
 if(i<7&&greetings.filter(x=>x.day===i).length!==30)throw Error('Weekday '+i);
}
console.log('Checked 910 greeting cards and 465 original wishes and poems');
const pages=['index','zh','blessings','en/blessings','zh/blessings','calendar','zh/calendar','zh/33-pang','plan','siamsi','siamsi/100','daily','33-pang','zh/driver','en/bangkok-guide','new-year','privacy','chanting','zh/chanting','meditation','jiaobei','prayer-journal','merit','offerings','stats','wallpapers','lamp','beads','metta','night','kindness','daily-siamsi','my','here','qr','share','souvenir','sanctuary','ritual','search','garden','comfort','device','journey','bloom'];
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/progress'){console.log('Check step',req.url);res.end('ok');return}
 if(path.startsWith('/_vercel/')){res.writeHead(204);res.end();return}
 if(path==='/result'){res.end('ok');resolve(req.url);return}
 if(path==='/check'){
  res.setHeader('Content-Type','text/html;charset=utf-8');
  res.end('<body>'+pages.map(k=>'<iframe width="360" height="780" src="/'+k+'.html"></iframe>').join('')+
  ['index','33-pang','calendar','blessings'].map(k=>'<iframe width="1366" height="900" src="/'+k+'.html"></iframe>').join('')+
  `<script>
    const stageNote=step=>fetch('/progress?'+encodeURIComponent(step));
    window.onerror=message=>stageNote(message);
    window.onunhandledrejection=e=>stageNote(e.reason);
    stageNote('start');
    window.onload=async()=>{
      stageNote('frames loaded');
      const progressTimeout=setTimeout(()=>fetch('/result?browser-deadline'),72000);
      const frames=[...document.querySelectorAll('iframe')];
      const errors=frames.filter(el=>{const d=el.contentDocument;return !d.querySelector('h1')||d.documentElement.scrollWidth>Number(el.width)+2}).map(el=>el.src);
      const page=path=>frames.find(f=>f.getAttribute('src')==='/'+path+'.html').contentDocument;
      const expect=(ok,label)=>{if(!ok)throw Error(label)};
      try {
       const waitFor=async (condition,tag)=>{for(let i=0;i<180;i++){if(condition())return;await new Promise(done=>setTimeout(done,70))}throw Error(tag)};
       stageNote('pond');const pond=page('garden'),feel=page('comfort');
       await waitFor(()=>!pond.querySelector('#garden-save').disabled,'garden preview');
       pond.querySelector('#garden-save').click();
       expect(pond.querySelector('#garden-dialog').open,'garden open');
       await waitFor(()=>pond.querySelector('#garden-image').naturalWidth>0,'garden PNG');
       expect(pond.querySelector('#garden-image').naturalWidth===1080,'garden image');
       pond.querySelector('dialog#garden-dialog').close();
       for(const item of feel.querySelectorAll('[data-mood]')){
        item.click();const slip=feel.querySelector('[data-tip-lot]:not([hidden])');
        expect(slip&&slip.querySelector('a').hash.startsWith('#lot-'),'mood');
       }
       const place=page('here');
       place.querySelector('.amap__row a').click();
       expect(place.querySelector('#pin-info').open&&place.querySelectorAll('[data-pin-info]:not([hidden])').length===1,'map detail');
       place.querySelector('#pin-info').close();
       stageNote('qr');const codes=[...page('qr').querySelectorAll('.code')];
       expect(codes.length===33&&new Set(codes.map(a=>a.pathname)).size===33&&codes.every(a=>a.querySelector('svg')&&a.hash==='#listen'),'33 QR codes');
       const qrFilter=page('qr').querySelector('#qr-filter');
       qrFilter.value='yes';qrFilter.dispatchEvent(new Event('change'));
       expect(page('qr').querySelectorAll('.plaque:not([hidden])').length===21,'only confirmed altar labels');
       qrFilter.value='all';qrFilter.dispatchEvent(new Event('change'));
       expect(page('here').querySelector('#here-walk')&&page('here').querySelector('#altar'),'visitor map');
       const room=page('sanctuary'),focus=room.querySelector('#room-focus');
       expect(room.querySelector('#room-form').options.length===33,'33 forms in sanctuary');
       focus.click();expect(focus.getAttribute('aria-pressed')==='true','focus mode');focus.click();
       const kind=page('share').querySelector('#share-kind');
       kind.value='lamp';kind.dispatchEvent(new Event('change'));
       expect(decodeURIComponent(page('share').querySelector('#invite-line').href).includes('/lamp'),'LINE link');
       const searchField=page('search').querySelector('#find');
       searchField.value='สุขภาพ';searchField.dispatchEvent(new Event('input'));
       expect(page('search').querySelectorAll('#topic-links a').length>=3,'health search');
       expect(page('my').querySelectorAll('#month-days button').length>=28,'lotus calendar');
       const memory=page('souvenir').querySelector('#memory-card');
       for(let n=0;n<80&&(!memory.naturalWidth||memory.hidden);n++)await new Promise(r=>setTimeout(r,60));
       expect(!memory.hidden&&memory.naturalWidth===1080&&memory.naturalHeight===1350,'souvenir image');
       for(const f of frames){
         const doc=f.contentDocument;
         const path=f.getAttribute('src').slice(1,-5);
         if(!['index','zh','siamsi','blessings','zh/blessings','siamsi/100'].includes(path))continue;
         const prefix=path==='zh'||path.startsWith('zh/')?'/zh':'';
         for(const kind of ['siamsi','blessings']){
           const url=prefix+'/'+kind;
           const find=selector=>doc.querySelector(selector+' a[href="'+url+'"]');
           const visible=link=>link&&link.offsetWidth>0&&link.offsetHeight>=42;
           expect(visible(find('.site-nav'))&&find('.site-foot'),'navigation '+url+' '+path);
           if(Number(f.width)<950)expect(visible(find('.dock')),'mobile menu '+url);
           if(path==='index'||path==='zh'){
             const link=find('.ritual-pair');
             expect(visible(link)&&link.getBoundingClientRect().bottom<Number(f.height)-64,'homepage shortcuts '+url+' '+f.width);
           }
           if(('/'+path).startsWith(url)){
             expect(find('.site-nav').getAttribute('aria-current')==='page','active '+url);
             expect(find('.dock').getAttribute('aria-current')==='location','active mobile '+url);
           }
         }
       }
       stageNote('hub');const hub=page('index'),menu=hub.getElementById('activity-menu');
       expect(hub.querySelectorAll('.dock > *').length===5,'five mobile destinations');
       hub.querySelector('.dock [data-menu-open]').click();
       expect(menu.open&&menu.scrollWidth<=362,'more menu');
       const filter=menu.querySelector('input');
       filter.value='แผนที่';filter.dispatchEvent(new Event('input'));
       expect(menu.querySelector('section a:not([hidden])').pathname==='/visit','find directions');
       menu.querySelector('[data-menu-dismiss]').click();
       hub.querySelector('.dock [data-menu-open]').click();
       const senior=menu.querySelector('[data-pref=senior]');
       senior.click();expect(hub.documentElement.hasAttribute('data-senior')&&hub.documentElement.scrollWidth<=362,'senior mode');senior.click();
       menu.querySelector('[data-menu-dismiss]').click();
       for(const lang of ['','zh/']){
         const home=page(lang?'zh':'index'),directory=page(lang+'33-pang'),cal=page(lang+'calendar');
         const $=sel=>directory.querySelector(sel), date=sel=>cal.querySelector(sel);
         home.querySelector('[data-exhibit] [data-step="1"]').click();
         expect(home.querySelector('[data-exhibit] img').src.includes('shrine-altar-960'),'home gallery');
         expect($('[data-at]').textContent==='1 / 33','gallery init');
         $('[data-shift="1"]').click();
         expect($('[data-at]').textContent==='2 / 33','gallery next');
         $('[data-size="list"]').click();
         const input=$('#pang-query');input.value='18';input.dispatchEvent(new Event('input'));
         expect($('[data-grid]').classList.contains('list-view')&&!$('[data-art-label]').hidden&&$('[data-at]').textContent==='1 / 1','gallery search');
         expect(directory.documentElement.scrollWidth<=362,'gallery overflow');
         $('[data-reset]').click();$('[data-size="tiles"]').click();
         const sel=date('[data-observe] select');
         sel.value='2027-02';sel.dispatchEvent(new Event('change'));
         expect(cal.querySelectorAll('[data-month-grid] [data-day]').length===28,'calendar length');
         date('[data-day="2027-02-06"]').click();
         expect(date('[data-picked-links] a[download]').href.endsWith('cny-2570.ics')&&date('[data-picked-links] a').href.includes('20270206%2F20270207'),'lunisolar new year');
         date('[data-observe] [data-next]').click();
         expect(sel.value==='2027-03','calendar month');
         sel.value='2027-10';sel.dispatchEvent(new Event('change'));
         date('[data-day="2027-10-04"]').click();
         expect(date('[data-picked-links] a').href.includes('20270930%2F20271009'),'range');
         expect(cal.documentElement.scrollWidth<=362,'calendar overflow');
       }
       for(const lang of ['index','zh']){
         const home=page(lang),card=sel=>home.querySelector('[data-reflect] '+sel);
         card('[data-create]').click();
         const form=card('[data-card-form]'),preview=card('[data-proof]'),save=card('[data-download]');
         expect(form.options.length===33,'form count');
         form.selectedIndex=lang==='zh'?17:0;form.dispatchEvent(new Event('change'));
         const theme=lang==='zh'?'moon':'pond';
         card('[data-card-theme='+theme+']').click();
         const input=card('[data-recipient]');input.value=lang==='zh'?'家人':'คุณแม่';
         input.dispatchEvent(new Event('input'));
         for(let i=0;i<120&&save.hidden;i++)await new Promise(resolve=>setTimeout(resolve,60));
         expect(!save.hidden&&save.download.includes(theme),'card export '+lang+' '+card('[data-status]').textContent);
         await preview.decode();
         expect(preview.naturalWidth===1080&&preview.naturalHeight===1350&&save.href===preview.src,'PNG');
         expect(card('dialog').scrollWidth<=362,'card overflow');
         card('[data-close]').click();
       }
       for(const key of ['blessings','zh/blessings','en/blessings']){
        const doc=page(key),el=k=>doc.querySelector('[data-'+k+']');
        const exported=async height=>{
         for(let i=0;i<150&&!el('save').hasAttribute('href');i++)await new Promise(resolve=>setTimeout(resolve,50));
         expect(el('save').hasAttribute('href'),'export '+key+' '+el('wait').textContent);
         await el('preview').decode();
         expect(el('preview').naturalWidth===1080&&el('preview').naturalHeight===height,'resolution '+key);
        };
        await exported(1350);
        el('edit').click();
        expect(el('editor').open&&el('editor').contains(el('personal')),'mobile card editor');
        el('name').click();expect(el('personal').open,'personal settings');
        el('done').click();expect(!el('editor').open,'return to card');
        el('save-help').click();
        expect(el('export').open&&el('personal-note').hidden,'manual image save '+key);
        el('dismiss').click();
        expect(el('cats').children.length===12&&el('themes').children.length===9&&el('form').options.length===33,'choices');
        expect(doc.documentElement.scrollWidth<=362,'preview overflow '+key);
        if(key!=='blessings')continue;
        expect(el('bundles').children.length===8,'8 collections');
        const source=JSON.parse(el('blessings').dataset.guidance);
        expect(source.length===100&&source.every(a=>a.length>0),'lot advice');
        el('year').click();await exported(1350);
        expect(el('summary').textContent.includes('2570'),'year 2570');
        const sentiment=el('message').textContent;
        const art=el('form').selectedIndex;
        el('random').click();await exported(1350);
        expect(el('message').textContent!==sentiment&&el('form').selectedIndex!==art,'new art and message');
        el('undo').click();await exported(1350);
        expect(el('message').textContent===sentiment&&el('form').selectedIndex===art,'undo');
        el('bundles').children[0].click();el('variants').children[1].click();await exported(1350);
        expect(el('summary').textContent.includes('วันจันทร์'),'weekday');
        el('birthdays').children[5].click();await exported(1350);
        expect(el('summary').textContent.includes('วันศุกร์'),'birthday');
        el('type').click();await exported(1350);
        expect(el('type').getAttribute('aria-pressed')==='true'&&doc.documentElement.scrollWidth<=362,'large text');
        el('type').click();await exported(1350);
        el('motion').click();expect(!el('fx').hidden,'animation');
        el('zoom').click();expect(el('screen').open&&!el('screen-fx').hidden,'large image');el('shrink').click();
        el('line').click();expect(el('send').open,'line menu');
        const gift=new URL(el('send-link').href).searchParams.get('text').split('\\n').pop();
        expect(gift.includes('#gift2='),'share design');
        el('send-close').click();el('motion').click();
        const other=document.createElement('iframe');other.width='360';other.height='780';document.body.append(other);
        async function openDesign(link){
         await new Promise(done=>{other.onload=done;other.src=link});
         const el=k=>other.contentDocument.querySelector('[data-'+k+']');
         for(let i=0;i<120&&el('line').disabled;i++)await new Promise(done=>setTimeout(done,50));
         expect(!el('line').disabled,'render deep link');
         return el;
        }
        stageNote('gift');const inbox=await openDesign(gift);
        expect(!inbox('arrival').hidden&&!inbox('fx').hidden&&inbox('summary').textContent.includes('วันศุกร์'),'gift delivered');
        const envelope=other.contentDocument.querySelector('#red-envelope');
        expect(envelope.open,'envelope arrives');envelope.querySelector('button').click();
        expect(!envelope.open,'open envelope');
        inbox('reply').click();expect(inbox('summary').textContent.includes('ขอบคุณ'),'reply');
        for(const [topic,pattern] of [['children',/ลูก/],['protection',/ภัย|อันตราย/],['love',/รัก|คิดถึง|คู่/]]){
         const wishView=await openDesign('/blessings.html?from='+topic+'#wish-'+topic);
         expect(pattern.test(wishView('message').textContent),'wish '+topic)
        }
        const lotView=await openDesign('/blessings.html?from=lot#lot-87');
        expect(lotView('message').textContent===source[86],'actual lot');
        const chantView=await openDesign('/blessings.html?from=chant#chant');
        expect(chantView('summary').textContent.includes('แผ่เมตตา'),'chant card');other.remove();
        el('bloom').click();expect(el('lotus').open,'lotus');el('skip').click();
        expect(!el('lotus').open,'skip');
        el('cats').children[11].click();el('occasion').children[6].click();
        expect(el('message').textContent.includes('สงกรานต์'),'songkran');
        el('tabs').children[1].click();el('search').value='ping an';el('search').dispatchEvent(new Event('input'));
        expect(el('results').children.length>0,'pinyin search');el('results').children[0].click();
        el('tabs').children[2].click();el('results').children[0].click();
        expect(el('message').textContent.includes('ตื่นเช้า'),'poem');
        el('recipient').value='Private name';el('custom').value='Private words';
        el('custom').dispatchEvent(new Event('input'));
        el('size').value='story';el('size').dispatchEvent(new Event('change'));
        await exported(1920);el('star').click();
        el('save-help').click();
        expect(!el('personal-note').hidden&&/^#card1=[0-9.-]+$/.test(el('external').hash),'private data excluded');
        const copyLink=el('external').href;
        expect(!doc.defaultView.localStorage.getItem('putuo:bless:recent-th').includes('Private'),'history privacy');
        el('dismiss').click();
        // Reopen a catalogue design in an embedded browser and then a normal browser.
        const frame=document.createElement('iframe');
        frame.width='360';frame.height='690';document.body.append(frame);
        async function visit(href){
          await new Promise(done=>{frame.onload=done;frame.src=href});
          const get=k=>frame.contentDocument.querySelector('[data-'+k+']');
          for(let n=0;n<150&&get('line-save').disabled;n++)await new Promise(resolve=>setTimeout(resolve,50));
          await get('preview').decode();
          expect(get('preview').naturalHeight===1920&&!get('preview').alt.includes('Private')&&get('message').textContent.includes('ตื่นเช้า'),'restore non-personal design');
          return get;
        }
        const simulated=new URL(copyLink);
        simulated.search='?test-line=1';
        const app=await visit(simulated.href);
        expect(!app('line-save').hidden&&app('save').hidden&&!app('save').hasAttribute('href'),'no blob download in LINE');
        app('line-save').click();
        for(let n=0;n<60&&!app('full-card').src.startsWith('data:image/png;');n++)await new Promise(resolve=>setTimeout(resolve,30));
        await app('full-card').decode();
        expect(app('export').open&&app('export').scrollWidth<=362&&app('full-card').src.startsWith('data:image/png;')&&app('full-card').naturalWidth===1080,'full PNG in LINE');
        expect(app('external').href===copyLink&&app('external').search==='?openExternalBrowser=1','LINE browser link');
        simulated.search='?test-line=2';
        const ios=await visit(simulated.href);
        expect(!ios('line-save').hidden&&ios('save').hidden,'no blob downloads in iOS LINE');
        ios('line-save').click();
        expect(ios('export').open,'iOS hold image');
        const browser=await visit(copyLink);
        expect(!browser('save').hidden&&browser('save').href===browser('preview').src&&browser('save').download.endsWith('.png'),'normal download after LINE');
        frame.remove();
        expect(!doc.defaultView.localStorage.getItem('putuo:bless:saved').includes('Private'),'private');
        el('cats').children[0].click();
        expect(!el('use').checked&&el('custom').value==='Private words','draft retained');
        el('use').click();expect(el('message').textContent==='Private words','draft restored');
        el('clear').click();
        expect(!el('custom').value&&!el('recipient').value&&el('draft').hidden,'draft cleared');
        el('size').value='square';el('size').dispatchEvent(new Event('change'));
        for(const b of el('themes').children){b.click();await exported(1080)}
        expect(el('recents').children.length===10,'10 recent designs');
        el('forget').click();expect(el('recents').children.length===0,'clear recent');
        expect(doc.documentElement.scrollWidth<=362,'after choices');
       }
       stageNote('siamsi');const s=page('siamsi'),root=s.querySelector('[data-siamsi]'),q=sel=>root.querySelector(sel);
       s.defaultView.addEventListener('error',e=>errors.push(e.message+' '+e.lineno));
       s.defaultView.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
       q('.tube-image').loading='eager';await q('.tube-image').decode();
       expect(q('.tube-image').naturalWidth>0,'tube');
       q('[data-start]').click();
       for(let i=0;i<50&&root.dataset.state==='ready';i++)await new Promise(resolve=>setTimeout(resolve,40));
       if(root.dataset.state==='shaking')q('[data-skip]').click();
       await new Promise(resolve=>setTimeout(resolve,60));
       expect(root.dataset.state==='out','draw '+root.dataset.state+' '+q('[data-sound]')?.getAttribute('aria-pressed'));
       expect(s.documentElement.scrollWidth<=362,'draw overflow');
       q('[data-open-skip]').click();
       for(let i=0;i<100&&!q('[data-slip] .slip');i++)await new Promise(resolve=>setTimeout(resolve,50));
       expect(q('[data-slip] .slip'),'open slip');
       expect(q('[data-lot-card]').hash==='#lot-'+q('[data-permalink]').pathname.split('/').pop(),'lot card link');
       expect(s.documentElement.scrollWidth<=362,'slip overflow');
       q('[data-enlarge]').click();
       expect(q('[data-art-view]').open,'zoom');q('[data-art-view]').close();
       const c=page('chanting').querySelector('[data-chanting]'),choose=val=>c.querySelector('input[value="'+val+'"]').click();
       const ui=(p,id)=>page(p).getElementById(id);
       expect(page('index').querySelectorAll('#practice .tiles a').length===8,'practice links');
       ui('lamp','ignite').click();
       expect(ui('lamp','lamp-scene').classList.contains('lit'),'light lamp');
       ui('metta','metta-end').click();
       expect(!ui('metta','metta-tools').hidden,'metta');
       ui('beads','goals').children[0].click();
       for(let i=0;i<9;i++)ui('beads','strand').click();
       expect(!ui('beads','bead-log').hidden,'bead goal');
       ui('beads','bead-log').click();
       ui('night','durations').children[0].click();
       expect(ui('night','clock').value==='05:00','sleep timer');
       ui('daily-siamsi','unfold').click();
       expect(ui('daily-siamsi','lot-thought').textContent.length>0,'daily lot');
       ui('kindness','step-save').click();
       expect(ui('kindness','step-save').hidden&&page('kindness').querySelectorAll('#garden .complete').length===1,'good deed');
       const gallery=page('wallpapers'),tiles=gallery.querySelectorAll('[data-wall]');
       expect(tiles.length===33,'33 wallpapers');
       tiles[0].click();
       expect(gallery.querySelector('#wall-view').open,'wallpaper preview');
       gallery.querySelector('#wall-prev').click();
       expect(gallery.querySelector('#wall-save').href===tiles[32].href,'wallpaper wrapping');
       gallery.querySelector('#wall-close').click();
       const altar=page('offerings');
       for(const name of ['light','lotus','record-offer'])altar.getElementById(name).click();
       expect(altar.getElementById('record-offer').disabled,'offerings recorded');
       expect(!c.querySelector('#voice iframe'),'voice privacy');
       c.querySelector('#voice-add').click();c.querySelector('#voice-done').click();
       expect(c.querySelector('#voice-notice').textContent.includes('1 จบ'),'voice count');
       const merit=page('merit');
       merit.getElementById('merit-form').querySelector('button').click();
       expect(merit.getElementById('merit-list').textContent.includes('ถวายดอกบัวออนไลน์'),'merit book');
       c.querySelector('[data-mode=listen]').click();
       expect(c.querySelector('#voice').open&&c.querySelector('.chant-prep').hidden,'listen mode');
       c.querySelector('[data-mode=custom]').click();
       expect(c.querySelector('[data-options]').open&&!c.querySelector('#voice').open,'custom mode');
       choose('moon');choose('tap');choose('3');c.querySelector('[data-open]').click();
       expect(c.querySelector('[data-room]').open,'chant');
       expect(c.querySelector('[data-beads]').children.length===3,'beads');
       c.querySelector('[data-tap]').click();
       c.querySelector('[data-leave]').click();await new Promise(resolve=>setTimeout(resolve,80));
       c.querySelector('[data-chant-resume]').click();
       expect(c.querySelector('[data-done]').textContent==='1'&&c.querySelector('[data-room]').open,'resumed count');
       for(let i=0;i<2;i++){await new Promise(resolve=>setTimeout(resolve,320));c.querySelector('[data-tap]').click()}
       expect(c.querySelector('[data-chant-resume]').hidden,'cleared finished session');
       expect(!c.querySelector('[data-finish]').hidden&&c.querySelector('[data-chant-card]').hash==='#chant','dedication');
       expect(c.querySelector('[data-room]').scrollWidth<=362,'chant overflow');
       c.querySelector('[data-leave]').click();
       stageNote('week');const studio=page('blessings'),result=studio.querySelector('#studio-result');
       studio.querySelector('#gift-studio').open=true;
       studio.querySelector('[data-for-person="5"]').click();
       await waitFor(()=>!studio.querySelector('[data-line]').disabled,'recipient');
       expect(studio.querySelector('[data-to]').selectedIndex===8,'colleague');
       studio.querySelector('#create-week').click();
       await waitFor(()=>result.open,'week');
       expect(result.querySelectorAll('img').length===7,'seven cards');
       result.close();await new Promise(done=>setTimeout(done,100));
       if(studio.defaultView.MediaRecorder&&studio.defaultView.HTMLCanvasElement.prototype.captureStream){
        stageNote('film');studio.querySelector('#create-film').click();
        await waitFor(()=>result.open&&result.querySelector('video'),'film');
        expect(result.querySelector('video').src.startsWith('blob:'),'video file');result.close();
       }
       stageNote('guided');const guided=document.createElement('iframe');
       guided.width='360';guided.height='780';document.body.append(guided);
       await new Promise(done=>{guided.onload=done;guided.src='/meditation.html?minutes=3'});
       expect(guided.contentDocument.querySelector('[data-timer-start]').textContent.includes('พัก'),'quick sit');
       guided.contentDocument.querySelector('[data-timer-reset]').click();
       const stages=['offerings','lamp','chanting','blessings','metta'];
       expect(page('ritual').querySelector('.altar-start a').getAttribute('href')==='/offerings?ritual=1','guided start');
       for(const [i,stage] of stages.entries()){
        await new Promise(done=>{guided.onload=done;guided.src='/'+stage+'.html?ritual=1'});
        const d=guided.contentDocument;
        const bar=d.querySelector('[data-stepper]');
        expect(bar&&!bar.hidden&&bar.querySelector('progress').value===i+2&&d.documentElement.scrollWidth<=362,'guided page '+stage);
        if(stage==='offerings')d.querySelector('#lotus').click();
        if(stage==='lamp')d.querySelector('#ignite').click();
        if(stage==='metta')d.querySelector('#metta-end').click();
        const spot=['#offered','#lamp-tools','[data-finish] .practice-actions','.bl-preview','#metta-tools'][i];
        const url=stages[i+1]?'/'+stages[i+1]+'?ritual=1':'/my#lotus-calendar';
        expect(d.querySelector(spot+' a[href="'+url+'"]'),'guided next '+stage);
       }
       stageNote('journey');
       hub.querySelector('[aria-controls="onsite"]').click();
       expect(!hub.querySelector('#onsite').hidden,'arrival switch');
       const trip=page('journey'),lotus=page('bloom');
       expect(trip.querySelectorAll('[data-choice]').length===8,'wish routes');
       trip.querySelector('[data-choice="health"]').click();
       await waitFor(()=>!trip.querySelector('#tour').hidden,'route');
       expect(trip.querySelector('[data-choice="health"]').dataset.stops.split(',').length===3,'health stops');
       trip.querySelector('#forward').click();
       await waitFor(()=>trip.querySelector('#now').textContent.includes('2 / 3'),'advance');
       expect(trip.documentElement.scrollWidth<=362,'route width');
       lotus.querySelector('#ring').checked=false;lotus.querySelector('#flower').click();
       expect(lotus.querySelector('#message').textContent&&!lotus.querySelector('#gifts').hidden,'bloom');
       await new Promise(done=>{guided.onload=done;guided.src=codes[0].pathname+'.html?src=qr#listen'});
       const ink=guided.contentDocument.querySelector('.inkstamp');
       expect(ink&&!ink.hidden,'QR stamp');
       ink.querySelector('button').click();ink.querySelector('button').click();
       expect(ink.querySelector('output').textContent.includes('1/31'),'one stamp per visit');
       await new Promise(done=>{guided.onload=done;guided.src='/walk.html?book=1'});
       await waitFor(()=>guided.contentDocument.querySelector('[data-passport]').open&&guided.contentDocument.querySelector('[data-stamps-count]').textContent==='1 / 31','passport');
       guided.remove();
       stageNote('offline');
       const device=page('device');
       await waitFor(()=>!device.querySelector('#offline-get').disabled,'offline setup');
       device.querySelector('#offline-get').click();
       for(let i=0;i<300&&device.querySelector('#offline-clear').hidden;i++){
        if(device.querySelector('#offline-status').textContent.includes('ไม่สำเร็จ'))throw Error('offline prepare failed');
        await new Promise(done=>setTimeout(done,75));
       }
       expect(!device.querySelector('#offline-clear').hidden,'offline pack');
       const cacheKey=(await caches.keys()).find(k=>k.startsWith('putuo-read-'));
       const cache=await caches.open(cacheKey);
       for(const link of ['/walk','/here','/worship/prayers','/audio/guide-33.mp3'])expect(await cache.match(link),'cached '+link);
       device.querySelector('#offline-clear').click();
       await waitFor(()=>device.querySelector('#offline-clear').hidden,'offline clear');
      }catch(e){errors.push(e.message)}
      clearTimeout(progressTimeout);stageNote('end');fetch('/result?'+(errors.length?encodeURIComponent(errors.join(',')):'mobile-pass'))
    }
  </script></body>`);return;
 }
 try{
  const pretty=path==='/'?'/index.html':(!extname(path)?path+'.html':path);
  const file=readFileSync('dist'+pretty);
  res.setHeader('Content-Type',({'.css':'text/css','.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg'})[extname(pretty)]||'application/octet-stream');


  if(path==='/blessings.html'&&req.url.includes('?test-line=')){
    const mock='<script>Object.defineProperty(navigator,"userAgent",{value:"Android; wv) Mobile Line/15.0.0"});navigator.canShare=()=>{throw Error("unavailable")};navigator.share=async()=>{};</script>';
    const agent=req.url.includes('?test-line=2')?mock.replace('Android; wv) Mobile','iPhone; CPU iPhone OS 17_4 like Mac OS X) Mobile'):mock;
    res.end(file.toString().replace('</head>',agent+'</head>'));return;
  }
  res.end(file)
 }catch{if(/\.m?js$/.test(path))console.error("Missing script",path);res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const profile=mkdtempSync(join(tmpdir(),'shrine-mobile-'));
const child=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-dev-shm-usage','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/check'],{stdio:'ignore'});
child.on('error',reject);
child.on('exit',code=>reject(Error('Browser exited '+code)));
const timeout=setTimeout(()=>reject(Error('Mobile check timed out')),95000);
try{
 const status=await promise;
 if(status!=='/result?mobile-pass')throw Error('Mobile check failed '+decodeURIComponent(status));
 console.log('Mobile checks passed on '+pages.length+' pages, desktop layout on 4 pages');
}finally{
 clearTimeout(timeout);server.close();child.kill();
 await new Promise(done=>setTimeout(done,400));
 rmSync(profile,{recursive:true,force:true,maxRetries:3});
}

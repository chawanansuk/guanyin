// Run only in the existing Linux CI job. Serve the built pages on loopback.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
execFileSync(process.execPath,['--experimental-strip-types','--test','tests/chant.test.mjs','tests/siamsi.test.mjs','tests/siamsi-text.test.mjs'],{stdio:'inherit'});
const {promise,resolve,reject}=Promise.withResolvers();
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
const pages=['index','plan','siamsi','siamsi/100','daily','33-pang','zh/driver','en/bangkok-guide','new-year','privacy','chanting','zh/chanting','meditation','jiaobei','prayer-journal'];
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/result'){res.end('ok');resolve(req.url);return}
 if(path==='/check'){
  res.setHeader('Content-Type','text/html;charset=utf-8');
  res.end('<body>'+pages.map(k=>'<iframe width="360" height="780" src="/'+k+'.html"></iframe>').join('')+
  `<script>
    window.onload=async()=>{
      const frames=[...document.querySelectorAll('iframe')];
      const errors=frames.filter(el=>{const d=el.contentDocument;return !d.querySelector('h1')||d.documentElement.scrollWidth>362}).map(el=>el.src);
      const page=path=>frames.find(f=>f.getAttribute('src')==='/'+path+'.html').contentDocument;
      const expect=(ok,label)=>{if(!ok)throw Error(label)};
      try {
       const s=page('siamsi'),root=s.querySelector('[data-siamsi]'),q=sel=>root.querySelector(sel);
       s.defaultView.addEventListener('error',e=>errors.push(e.message+' '+e.lineno));
       s.defaultView.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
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
       expect(s.documentElement.scrollWidth<=362,'slip overflow');
       q('[data-enlarge]').click();
       expect(q('[data-art-view]').open,'zoom');q('[data-art-view]').close();
       const c=page('chanting').querySelector('[data-chanting]'),choose=val=>c.querySelector('input[value="'+val+'"]').click();
       choose('moon');choose('tap');choose('3');c.querySelector('[data-open]').click();
       expect(c.querySelector('[data-room]').open,'chant');
       expect(c.querySelector('[data-beads]').children.length===3,'beads');
       for(let i=0;i<3;i++){await new Promise(resolve=>setTimeout(resolve,320));c.querySelector('[data-tap]').click()}
       expect(!c.querySelector('[data-finish]').hidden,'dedication');
       expect(c.querySelector('[data-room]').scrollWidth<=362,'chant overflow');
       c.querySelector('[data-leave]').click();
      }catch(e){errors.push(e.message)}
      fetch('/result?'+(errors.length?encodeURIComponent(errors.join(',')):'mobile-pass'))
    }
  </script></body>`);return;
 }
 try{
  const file=readFileSync('dist'+path+(/^\/siamsi\/\d+$/.test(path)?'.html':''));
  res.setHeader('Content-Type',({'.css':'text/css','.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp'})[extname(path)]||'application/octet-stream');
  res.end(file)
 }catch{if(/\.m?js$/.test(path))console.error("Missing script",path);res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const profile=mkdtempSync(join(tmpdir(),'shrine-mobile-'));
const child=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--disable-dev-shm-usage','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/check'],{stdio:'ignore'});
child.on('error',reject);
child.on('exit',code=>reject(Error('Browser exited '+code)));
const timeout=setTimeout(()=>reject(Error('Mobile check timed out')),45000);
try{
 const status=await promise;
 if(status!=='/result?mobile-pass')throw Error('Mobile check failed '+decodeURIComponent(status));
 console.log('360px smoke test passed for '+pages.length+' pages');
}finally{
 clearTimeout(timeout);server.close();child.kill();
 await new Promise(done=>setTimeout(done,400));
 rmSync(profile,{recursive:true,force:true,maxRetries:3});
}

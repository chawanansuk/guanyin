// Run only in the existing Linux CI job. Serve the built pages on loopback.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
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
  '<script>window.onload=()=>{const frames=Array.from(document.querySelectorAll("iframe"));const errors=frames.filter(el=>{const d=el.contentDocument;return !d.querySelector("h1")||d.documentElement.scrollWidth>362}).map(el=>el.src);fetch("/result?"+(errors.length?errors.join(","):"mobile-pass"))}</script></body>');return;
 }
 try{
  const file=readFileSync('dist'+path);
  res.setHeader('Content-Type',({'.css':'text/css','.html':'text/html;charset=utf-8','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp'})[extname(path)]||'application/octet-stream');
  res.end(file)
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const profile=mkdtempSync(join(tmpdir(),'shrine-mobile-'));
const child=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--disable-dev-shm-usage','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/check'],{stdio:'ignore'});
child.on('error',reject);
child.on('exit',code=>reject(Error('Browser exited '+code)));
const timeout=setTimeout(()=>reject(Error('Mobile check timed out')),45000);
try{
 const status=await promise;
 if(status!=='/result?mobile-pass')throw Error('Mobile overflow or missing heading '+status);
 console.log('360px smoke test passed for '+pages.length+' pages');
}finally{
 clearTimeout(timeout);server.close();child.kill();
 await new Promise(done=>setTimeout(done,400));
 rmSync(profile,{recursive:true,force:true,maxRetries:3});
}

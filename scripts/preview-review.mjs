import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
let marks=[];
for(let [cmd,...args] of [['node','scripts/build-og.mjs'],['astro','build'],['node','scripts/postbuild-html.mjs'],['node','scripts/check-site.mjs']]){
const r=spawnSync(cmd,args,{encoding:'utf8',maxBuffer:2e7});let s=(r.stdout+'\n'+r.stderr).replace(/\x1b\[[0-9;]*m/g,'');console.log(s);
marks.push(args.join(' ')+' '+r.status);
if(r.status===0)continue;
if(args[0]==='scripts/check-site.mjs') {for(let m of s.matchAll(/^\s*(ฟอนต์ไม่มีตัวอักษร|h1|id ซ้ำ|ลิงก์เสีย|ไฟล์หาย|numerals)\s+(\/[a-z0-9/-]*)\s+([\u3400-\u9fff0-9a-zA-Z /._-]*)/gm))marks.push([m[1],m[2],m[3].slice(0,30)].join(' '))}
else {marks.push(...[...s.matchAll(/(?:[\w-]+\.(?:astro|ts|mjs):\d+(?::\d+)?|[a-zA-Z0-9_]+ is not (?:defined|a function)|Cannot read properties of (?:null|undefined)|\w+Error\b|Unexpected (?:end|token|closing)|[Ss]yntax error|ReferenceError)/g)].map(m=>m[0]).slice(-14))}
break;
}
mkdirSync('dist',{recursive:true});writeFileSync('dist/review-stages.html','<meta charset="utf-8"><meta name="robots" content="noindex"><pre>'+marks.join('\n')+'</pre>');
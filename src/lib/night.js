import {clock,remaining} from './quiet.mjs';
const el=id=>document.getElementById(id);
const player=el('night-track'),start=el('sound-start'),stop=el('sound-stop'),status=el('sound-msg');
const tracks=[...document.querySelectorAll('#sounds button')],times=[...document.querySelectorAll('#durations button')];
let track=tracks[0],seconds=900,left=seconds,deadline=0,interval,mode='idle',revision=0;
function render(message){
 el('clock').value=clock(left);
 el('dream').classList.toggle('playing',mode==='playing');
 start.textContent=({playing:'พักเสียง',loading:'กำลังโหลด…',paused:'ฟังต่อ',idle:'เริ่มฟัง'})[mode];
 start.disabled=mode==='loading';
 stop.hidden=mode==='idle';
 if(message!==undefined)status.textContent=message;
}
function halt(message){
 revision++;clearInterval(interval);deadline=0;mode='idle';left=seconds;
 player.pause();player.removeAttribute('src');player.load();render(message);
}
function tick(){
 if(mode!=='playing')return;
 left=remaining(deadline,Date.now());
 if(!left){halt('ครบเวลาแล้ว ขอให้คืนนี้พักผ่อนอย่างสบาย');return}
 render();
}
function pause(){
 if(mode!=='playing')return;
 tick();if(mode!=='playing')return;
 mode='paused';clearInterval(interval);player.pause();render('พักเสียงและเวลาไว้แล้ว');
}
async function begin(){
 const id=++revision;
 mode='loading';render('กำลังเตรียมเสียง');
 try{
  if(player.getAttribute('src')!==track.dataset.file)player.src=track.dataset.file;
  await player.play();
  if(id!==revision)return;
  deadline=Date.now()+left*1000;mode='playing';
  clearInterval(interval);interval=setInterval(tick,500);render('กำลังฟัง · จะหยุดเมื่อครบเวลา');
 }catch{if(id===revision)halt('เล่นเสียงไม่ได้ ลองเลือกเสียงอื่นหรือตรวจการเชื่อมต่อ')}
}
start.onclick=()=>mode==='playing'?pause():begin();
stop.onclick=()=>halt('หยุดเสียงแล้ว');
player.addEventListener('pause',()=>{if(player.paused)pause()});
player.addEventListener('play',()=>{if(mode==='paused')begin();else if(mode==='idle')player.pause()});
player.addEventListener('error',()=>{if(mode!=='idle'&&player.hasAttribute('src'))halt('โหลดเสียงไม่ได้ โปรดลองอีกครั้ง')});
for(const b of tracks)b.onclick=()=>{
 if(b===track)return;
 tick();const active=mode==='playing'||mode==='loading';
 revision++;clearInterval(interval);mode=active?'loading':mode;player.pause();
 track=b;tracks.forEach(x=>x.setAttribute('aria-pressed',String(x===track)));
 el('track-name').textContent=track.querySelector('b').textContent;
 if(active)begin();else render('เลือกเสียงแล้ว กดปุ่มเพื่อฟัง');
};
for(const b of times)b.onclick=()=>{
 seconds=left=Number(b.dataset.min)*60;
 times.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 if(mode==='playing')deadline=Date.now()+seconds*1000;
 render('ตั้งเวลาปิด '+b.dataset.min+' นาที');
};
player.addEventListener('timeupdate',tick);
document.addEventListener('visibilitychange',tick);
window.addEventListener('pagehide',()=>halt('หยุดเสียงแล้ว'));
render();

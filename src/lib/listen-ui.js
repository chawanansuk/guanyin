// เครื่องเล่นเพลงฟังยาว: ใช้ <audio> ธรรมดา จึงเล่นต่อได้แม้ล็อกหน้าจอมือถือ
const root=document.querySelector('[data-listen]'),get=s=>root.querySelector(s);
const player=get('[data-player]'),buttons=[...root.querySelectorAll('[data-song]')];
const {songs,forms}=JSON.parse(get('[data-queue]').textContent);
let queue=songs,index=0;
function show(){
 const song=queue[index];
 get('[data-now]').textContent=song.name+(song.of?' · '+song.of:'');
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(queue===forms?b.dataset.song==='forms':b.dataset.song===String(index))));
 try{navigator.mediaSession.metadata=new MediaMetadata({title:song.name,artist:document.documentElement.lang.startsWith('zh')?'普陀觀音堂':'ตำหนักผู่โถวเจ้าแม่กวนอิม'})}catch{}
}
function start(list,i){
 queue=list;index=i%list.length;player.src=queue[index].src;show();
 player.play().catch(()=>{});
}
const next=()=>start(queue,index+1);
buttons.forEach(b=>b.addEventListener('click',()=>{
 const list=b.dataset.song==='forms'?forms:songs,i=list===forms?0:Number(b.dataset.song);
 // แตะเพลงที่กำลังเล่นอยู่อีกครั้ง = พัก/เล่นต่อ ไม่เริ่มใหม่
 if(b.getAttribute('aria-pressed')==='true'&&player.currentTime>0){player.paused?player.play().catch(()=>{}):player.pause();return}
 start(list,i);
}));
player.addEventListener('ended',next);
player.addEventListener('play',show);
get('[data-next]').addEventListener('click',next);
get('[data-repeat]').addEventListener('change',e=>{player.loop=e.target.checked});
try{navigator.mediaSession.setActionHandler('nexttrack',next)}catch{}

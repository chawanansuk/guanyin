// Transparent overlay in artwork coordinates. Still image exports stay printable.
export function animateCard(canvas:HTMLCanvasElement,format:string){
 const ctx=canvas.getContext('2d');
 if(!ctx)return ()=>{};
 const w=canvas.width=540,h=canvas.height=format==='square'?540:format==='story'?960:675;
 const start=performance.now();
 const bloom=ctx.createRadialGradient(270,153,25,270,153,152);
 bloom.addColorStop(0,'rgba(255,254,217,0)');bloom.addColorStop(.67,'#ffe5a2');bloom.addColorStop(1,'rgba(255,200,86,0)');
 let frame=0,last=-100;
 const draw=(now:number)=>{
  frame=requestAnimationFrame(draw);
  if(now-last<40)return;
  last=now;
  const t=(now-start)/1000;
  ctx.clearRect(0,0,w,h);
  ctx.save();ctx.translate(w/2,h/2);if(h===540)ctx.scale(.8,.8);ctx.translate(-270,-337.5);
  ctx.beginPath();ctx.rect(22,22,496,310);ctx.clip();
  ctx.fillStyle=bloom;ctx.globalAlpha=.22+.14*Math.sin(1.6*t);ctx.fillRect(85,0,370,320);
  for(let i=0;i<15;i++){
   const age=(t*(.06+.007*(i%6))+i*.381966)%1;
   const x=264+(i%2?1:-1)*(95+(91*i)%131+17*Math.sin(5*age+i));
   const y=10+310*age*age;
   ctx.save();ctx.translate(x,y);ctx.rotate(i+age*4+.52*Math.sin(t*1.5+i));
   ctx.scale((.52+i%4*.14)*(.7+.3*Math.sin(7*age+i)),.6+i%3*.15);
   ctx.globalAlpha=.83*Math.sin(Math.PI*age);
   const pink=ctx.createLinearGradient(0,-11,0,9);pink.addColorStop(0,'#fff9df');pink.addColorStop(1,'#f28993');
   ctx.fillStyle=pink;ctx.beginPath();ctx.moveTo(0,9);ctx.bezierCurveTo(-9,4,-5,-8,3,-11);ctx.quadraticCurveTo(10,1,0,9);ctx.fill();ctx.restore();
  }
  ctx.strokeStyle='#ffefba';
  for(let i=0;i<14;i++){
   const phase=(t*.27+i*.618)%1;
   ctx.globalAlpha=.51*Math.sin(Math.PI*phase);ctx.lineWidth=.6+i%2*.6;
   ctx.beginPath();ctx.ellipse(45+(i*169)%450,272+i%5*9+phase*12,6+phase*49,phase*3.4,.01,0,Math.PI*(1.45+.3*Math.sin(i+t)));ctx.stroke();
  }
  ctx.restore();
 };
 frame=requestAnimationFrame(draw);
 return ()=>{cancelAnimationFrame(frame);ctx.clearRect(0,0,w,h)};
}

let audio:AudioContext|undefined;
export function ringBell(){
 try{
  const ctx=audio??=new AudioContext();
  if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
  for(const [i,hz] of [523.25,1047.7,1575.5,2092,2773].entries()){
   const voice=ctx.createOscillator(),volume=ctx.createGain(),t=ctx.currentTime;
   voice.frequency.value=hz;volume.gain.setValueAtTime(0,t);
   volume.gain.linearRampToValueAtTime(.085/(1+i),t+.024);
   volume.gain.exponentialRampToValueAtTime(.0001,t+3.6-i*.54);
   voice.connect(volume).connect(ctx.destination);voice.start(t);voice.stop(t+3.7);
  }
 }catch{/* A muted webview must not prevent a blessing. */}
}

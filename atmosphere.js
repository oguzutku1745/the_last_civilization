// Adaptation of bars 1–11, J.S. Bach, BWV 846, Prelude in C major.
// Bach-Gesellschaft XIV, edited by Franz Kroll, Breitkopf & Härtel, 1866.
// Each group is the five distinct voices of one arpeggio figure (MIDI pitch).
// A slow, low-register rendering, with key envelopes and simulated room reflections.
(function () {
  'use strict';
  const score=[
    [60,64,67,72,76],[60,62,69,74,77],[59,62,67,74,77],[60,64,67,72,76],
    [60,64,69,76,81],[60,62,66,69,74],[59,62,67,74,79],[59,60,64,67,72],
    [57,60,64,67,72],[50,57,62,66,72],[55,59,62,67,71]
  ];
  let ctx,bus,timer,next,beat=0;
  let enabled=true;
  const samples=new Map();
  try{enabled=localStorage.getItem('civilization-music')!=='off'}catch{}
  function key(pitch){
    if(samples.has(pitch))return samples.get(pitch);
    const rate=ctx.sampleRate,b=ctx.createBuffer(1,rate*5,rate),out=b.getChannelData(0);
    const freq=440*2**((pitch-69)/12);
    for(let i=0;i<out.length;i++){
      const t=i/rate,x=t*freq*2*Math.PI;
      const body=Math.sin(x)*.68+Math.sin(x*1.0019)*.26;
      const felt=(.23*Math.sin(2.001*x)+.095*Math.sin(3.005*x)+.043*Math.sin(4.012*x))*Math.exp(-2.2*t);
      out[i]=(body+felt)*(1-Math.exp(-90*t))*Math.exp(-1.16*t)*Math.min(1,(5-t)*4);
    }
    samples.set(pitch,b);return b;
  }
  function schedule(){
    if(!ctx||ctx.state!=='running')return;
    if(next<ctx.currentTime)next=ctx.currentTime+.04;
    while(next<ctx.currentTime+.45){
      const index=[0,1,2,3,4,2,3,4][beat%8];
      const pitch=score[Math.floor(beat/16)][index]-12;
      const src=ctx.createBufferSource(),gain=ctx.createGain();
      src.buffer=key(pitch);gain.gain.value=[.36,.26,.23,.22,.21][index];
      src.connect(gain).connect(bus);
      src.start(next);
      next+=.305*(beat>166?1.18:1);
      beat++;
      if(beat===score.length*16){beat=0;next+=2.6}
    }
  }
  function start(){
    if(!enabled||document.hidden||!window.AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=.18;
      const damp=ctx.createBiquadFilter();damp.type='lowpass';damp.frequency.value=1450;
      const delay=ctx.createDelay(),echo=ctx.createGain();delay.delayTime.value=.34;echo.gain.value=.28;
      bus.connect(damp).connect(ctx.destination);damp.connect(delay).connect(echo);echo.connect(delay);echo.connect(ctx.destination);
      next=ctx.currentTime+.05;
    }
    ctx.resume().then(schedule).catch(()=>{});
    if(!timer)timer=setInterval(schedule,140);
  }
  function stop(){
    clearInterval(timer);timer=null;
    if(ctx)ctx.suspend().catch(()=>{});
  }
  let entered=false;
  window.WinterMusic={
    get enabled(){return enabled},
    start(){entered=true;start()},
    toggle(){
      enabled=!enabled;
      try{localStorage.setItem('civilization-music',enabled?'on':'off')}catch{}
      if(enabled){entered=true;start()}else stop();
    }
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(entered)start()});
})();

// The art is static. Workers, cargo rig, weather, embers and signals use their own scene coordinates.
(function(){
  'use strict';
  const canvas=document.getElementById('activity'),c=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const W=1672,H=941;
  let last=0,frame,clock=0,condition='Steady',offline=[];
  const snow=Array.from({length:400},()=>[Math.random()*W,Math.random()*140,Math.random()*1.8+.45]);
  const sparks=Array.from({length:90},()=>[Math.random(),Math.random()*2-1,Math.random()*7,Math.random()*99]);
  function light(x,y,r,alpha,shade='255,155,48'){
    const grad=c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,'rgba('+shade+','+alpha+')');grad.addColorStop(1,'rgba('+shade+',0)');
    c.fillStyle=grad;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function stroke(col,w,...points){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.stroke();
  }
  function person(x,y,s,dir,t){
    const step=Math.sin(t*7),lift=Math.cos(t*7);
    c.save();c.translate(x,y);c.scale(s*dir,s);
    c.lineCap='round';
    for(const side of [-1,1]){
      const stride=side*step;
      stroke('#0c0e0e',3.3,0,-12,1+stride*3,-6,stride*5,-1-Math.max(0,side*lift)*3);
    }
    c.translate(0,-Math.abs(lift)*1.1);
    stroke('#101211',8,0,-22,-1,-13);
    stroke('#101211',3.5,0,-21,-step*4,-13);
    stroke('#111414',3,2,-20,5,-15,8,-16);
    c.fillStyle='#111414';c.beginPath();c.arc(1,-28,3.8,0,Math.PI*2);c.fill();
    c.fillStyle='#e3b571';c.fillRect(-3,-31,9,2);
    c.fillStyle='#ffd38a';c.fillRect(7,-14,3,5);light(9,-12,17,.6);
    c.restore();
  }
  function shuttle(t,period){
    const u=t%period/period*2;
    return u<1?u:2-u;
  }
  function draw(t){
    if(!canvas.clientWidth)return;
    const w=Math.min(W,Math.round(canvas.clientWidth*devicePixelRatio));
    if(canvas.width!==w){canvas.width=w;canvas.height=Math.round(w*H/W)}
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);c.clearRect(0,0,W,H);
    c.save();c.beginPath();c.moveTo(240,0);c.lineTo(580,89);c.lineTo(1672,108);c.lineTo(1672,0);c.clip();
    for(const [x,y,z] of snow){
      const tx=(x+t*65*z)%W,ty=(y+t*29*z)%140;
      stroke('rgba(255,255,255,.82)',z*.75,tx,ty,tx+3*z,ty+z);
    }
    c.restore();
    // The hoist runs on its own cables, with stops at all three galleries.
    const u=t%24;
    const pos=[350,498,795,498,350];
    const leg=Math.floor(u/6),f=Math.min(1,(u%6)/4.3);
    const y=pos[leg]+(pos[leg+1]-pos[leg])*f*f*(3-2*f);
    stroke('#9e988b',1.8,605,190,605,y);stroke('#9e988b',1.8,632,190,632,y);
    c.fillStyle='#282921';c.fillRect(597,174,43,20);
    c.fillStyle='#141514';c.fillRect(593,y-47,51,48);
    c.strokeStyle='#a7a28f';c.lineWidth=2;c.strokeRect(593,y-47,51,48);
    c.fillStyle='#f6c580';c.fillRect(598,y-41,41,9);
    for(let i=0;i<3;i++){c.fillStyle='#7d6a53';c.fillRect(598+i*14,y-26,12,24)}
    light(618,y-37,46,.45);
    const walk=(start,end,floor,period,size,offset)=>{
      const s=t+offset;
      person(start+(end-start)*shuttle(s,period),floor,size,(s%period)<period/2?1:-1,s);
    };
    walk(492,1150,497,32,1,2);
    walk(774,1130,496,21,.93,9);
    if(!offline[0])walk(110,470,356,23,1,11);
    if(!offline[5])walk(1225,1555,808,25,1.05,5);
    if(!offline[3])walk(1200,1550,351,26,1,19);
    const hot=condition==='Strained';
    c.globalCompositeOperation='screen';
    light(800,362,202,.13+.08*Math.sin(t*2),hot?'255,60,25':'255,164,45');
    for(let i=0;i<6;i++)light(705+i*37,359,38,.22+.18*Math.cos(t*3+i));
    for(const [a,dx,sz,phase] of sparks){
      const k=(phase+t*(.4+a*.7))%1;
      const forge=a<.56;
      if(forge&&offline[1])continue;
      const x=(forge?(a<.28?200:330):800)+dx*((forge?16:91)+k*18)+Math.sin(phase+t*3)*k*10;
      const sy=(forge?567:358)-k*(40+sz*10);
      c.fillStyle='rgba(255,170,75,'+(1-k)*.9+')';c.fillRect(x,sy,1+sz/4,2+sz/3);
    }
    for(const [x,y] of [[1370,25],[1560,43],[916,462],[487,327]])light(x,y,10,.5+.48*Math.sin(5*t+x),'255,65,21');
    c.globalCompositeOperation='source-over';
    const boxes=[[0,180,520,185],[0,388,530,220],[0,644,525,198],[1140,178,532,195],[1135,384,537,190],[1080,643,592,202]];
    offline.forEach((off,i)=>{if(off){c.fillStyle='rgba(5,9,12,.87)';c.fillRect(...boxes[i])}});
  }
  function tick(now){
    if(now-last>32){clock+=Math.min(.08,(now-last)/1000);last=now;draw(clock)}
    frame=requestAnimationFrame(tick);
  }
  function run(){
    cancelAnimationFrame(frame);
    if(reduced.matches||document.hidden)return c.clearRect(0,0,W,H);
    frame=requestAnimationFrame(tick);
  }
  window.sceneState=(status,rooms)=>{condition=status;offline=rooms};
  document.addEventListener('visibilitychange',run);reduced.addEventListener('change',run);
  run();
})();

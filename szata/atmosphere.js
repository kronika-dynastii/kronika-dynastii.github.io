const mobile=matchMedia('(max-width:850px)');
const hero=document.querySelector('.hero');

hero.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="scene"></span><canvas aria-hidden="true"></canvas><button id="pause" aria-label="Wstrzymaj animację tła" title="Wstrzymaj animację tła">Ⅱ</button>');
const bg=hero.querySelector('.scene'),cv=hero.querySelector('canvas'),ctx=cv.getContext('2d'),pause=hero.querySelector('#pause');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const variant=document.currentScript.dataset.motion;
const combined=variant==='E',mist=variant==='C'||combined;
if(combined)cv.style.transformOrigin='62% 42%';
let elapsed=0,last=0,raf=0,paused=false,visible=true;
const tau=Math.PI*2;
function cloud(seed){
 const tex=document.createElement('canvas');
 tex.width=600;tex.height=128;
 const pen=tex.getContext('2d');
 for(let i=0;i<6;i++){
  const noise=document.createElement('canvas');
  noise.width=10<<i;noise.height=4<<i;
  const g=noise.getContext('2d'), pixels=g.createImageData(noise.width,noise.height);
  for(let k=0;k<pixels.data.length;k+=4){
   seed=seed*16807%2147483647;
   pixels.data.set([218,216,195,255*(seed/2147483647)**2],k);
  }
  g.putImageData(pixels,0,0);
  pen.globalAlpha=.95/(1+i*.7);pen.drawImage(noise,0,0,600,128);
 }
 pen.globalCompositeOperation='destination-in';pen.globalAlpha=1;
 const fade=pen.createRadialGradient(300,64,0,300,64,300);
 fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
 pen.scale(1,64/300);pen.translate(0,236);pen.fillStyle=fade;pen.fillRect(0,-236,600,600);
 return tex;
}
const layers=mist?[cloud(21),cloud(343),cloud(78)]:[];
function shaft(){
 const img=document.createElement('canvas');img.width=192;img.height=640;
 const g=img.getContext('2d'),fade=g.createLinearGradient(-96,0,96,0);
 fade.addColorStop(0,'#ffb04500');fade.addColorStop(.52,'#ffdc87');fade.addColorStop(1,'#ffb04500');
 for(let j=0;j<640;j++){
  const u=j/640;g.setTransform(.05+.95*u,0,0,1,96,j);g.fillStyle=fade;
  g.globalAlpha=Math.sin(Math.PI*u)**.7;g.fillRect(-96,0,192,1);
 }
 return img;
}
const beam=variant==='C'?null:shaft();
function paintScene(t){
 const w=cv.width,h=cv.height,a=t*tau/18000;
 if(combined)bg.style.transform=cv.style.transform='scale('+(1+.021*(1-Math.cos(a)))+')';
 const W=Math.max(w,h*1983/793),H=W*793/1983;
 const left=(w-W)*(mobile.matches?.64:.5),top=(h-H)*.5;
 ctx.clearRect(0,0,w,h);ctx.save();
 ctx.translate(left,top);ctx.scale(W,H);
 if(mist){
  ctx.fillStyle='rgba(34,54,69,.13)';ctx.fillRect(0,0,1,1);
  const widths=[.58,.51,.49];
  for(let j=0;j<3;j++){
   const x=[.53,.61,.49][j]+[.09,-.075,.115][j]*Math.sin(a+j*.8);
   const y=[.36,.51,.69][j]+.015*Math.cos(a*2+j);
   ctx.globalAlpha=(combined?.80:1)*[.57,.65,.78][j];
   ctx.drawImage(layers[j],x-widths[j]/2,y-.13,widths[j],.26);
  }
 }
 if(!mist||combined){
  ctx.globalAlpha=1;
  const x=.672,y=.194;
  ctx.fillStyle='rgba(29,14,9,'+(.085+.07*Math.cos(a))+')';ctx.fillRect(0,0,1,1);
  ctx.translate(x,y);ctx.scale(H/W,1);
  ctx.globalCompositeOperation='screen';
  for(const [angle,width,power] of [[.25,.09,.26],[.44,.035,.28],[.61,.14,.4],[.83,.045,.32],[1,.11,.21],[-.12,.08,.19]]){
   ctx.save();ctx.rotate(angle+.19*Math.sin(a));
   ctx.globalAlpha=power*(.64+.35*Math.sin(a*2+angle*5));
   ctx.drawImage(beam,-width,0,width*2,.78);   ctx.restore();
  }
  ctx.globalAlpha=.5+.3*Math.sin(a);
  const light=ctx.createRadialGradient(0,0,0,0,0,.39);
  light.addColorStop(0,'#fff4bd');light.addColorStop(.26,'#ffab5077');light.addColorStop(1,'#ff7b2300');
  ctx.fillStyle=light;ctx.fillRect(-.4,-.4,.8,.8);
 }
 ctx.restore();
}
function tick(now){
 if(!last||now-last>=30){elapsed+=last?Math.min(now-last,100):0;last=now;paintScene(elapsed)}
 raf=requestAnimationFrame(tick);
}
function resume(){
 cancelAnimationFrame(raf);raf=last=0;
 if(reduce.matches){ctx.clearRect(0,0,cv.width,cv.height);bg.style.transform=cv.style.transform='none';return}
 if(!paused&&visible&&!document.hidden)raf=requestAnimationFrame(tick);
}
pause.onclick=()=>{
 paused=!paused;pause.textContent=paused?'▶':'Ⅱ';
 pause.title=paused?'Wznów animację tła':'Wstrzymaj animację tła';
 pause.setAttribute('aria-label',pause.title);resume();
};
new ResizeObserver(()=>{
 cv.width=hero.clientWidth;cv.height=hero.clientHeight;
 if(!reduce.matches)paintScene(elapsed);
}).observe(hero);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()}).observe(hero);
reduce.addEventListener('change',resume);
document.addEventListener('visibilitychange',resume);
resume();

const curved=document.currentScript.dataset.turn==='B';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const adapt=()=>dlg.dataset.ui=narrow.matches?'A':'B';
adapt();narrow.addEventListener('change',adapt);
const sound=document.createElement('button');
sound.id='sound';panel.append(sound);
let audioCtx,enabled=false;
function soundLabel(){
 sound.textContent=enabled?'Dźwięk: wł.':'Dźwięk: wył.';
 sound.setAttribute('aria-pressed',String(enabled));
}
soundLabel();
sound.onclick=async()=>{
 if(!enabled){
  audioCtx??=new AudioContext();await audioCtx.resume();
 }
 enabled=!enabled;soundLabel();
};
function rustle(){
 if(!enabled)return;
 const t=audioCtx.currentTime,len=curved?.65:.36;
 const src=audioCtx.createBufferSource(),gain=audioCtx.createGain(),filter=audioCtx.createBiquadFilter();
 src.buffer=audioCtx.createBuffer(1,Math.floor(audioCtx.sampleRate*len),audioCtx.sampleRate);
 const wave=src.buffer.getChannelData(0);
 for(let i=0;i<wave.length;i++)wave[i]=(Math.random()*2-1)*(.72+.28*Math.sin(i*.004));
 filter.type='bandpass';filter.frequency.setValueAtTime(900,t);filter.frequency.linearRampToValueAtTime(3500,t+len*.6);filter.frequency.linearRampToValueAtTime(650,t+len);
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.105,t+len*.32);gain.gain.linearRampToValueAtTime(.025,t+len*.8);gain.gain.linearRampToValueAtTime(0,t+len);
 src.connect(filter).connect(gain).connect(audioCtx.destination);src.start();
}
let running=null,queue=[],frameId;
function buildTurn(dir){
 const single=narrow.matches,step=single?1:2,to=pos+step*dir;
 const from=pages[pos+(single||dir<0?0:1)];
 const dest=pages[to+(single||dir>0?0:1)];
 const w=from.getBoundingClientRect().width,h=from.getBoundingClientRect().height;
 const layer=document.createElement('div'),shadow=document.createElement('div');
 layer.className='turnLayer';shadow.className='shadowTurn';
 layer.inert=true;layer.setAttribute('aria-hidden','true');
 layer.style.cssText='left:'+pages[pos].offsetLeft+'px;top:'+from.offsetTop+'px;width:'+w*step+'px;height:'+h+'px';
 const sign=single?1:dir;
 const axis=single?0:w;
 layer.style.perspectiveOrigin=axis+'px 50%';
 layer.append(shadow);
 const count=curved?16:1,span=w/count,parts=[];
 for(let i=0;i<count;i++){
  const part=document.createElement('div');part.className='segment';
  part.style.width=(span+(curved?.55:0))+'px';
  part.style.left=(axis-(sign<0?span:0))+'px';
  part.style.transformOrigin=sign>0?'left center':'right center';
  for(const back of single?[false]:[false,true]){
   const side=document.createElement('div');side.className='sheetSide'+(back?' back':'');
   const original=single&&dir<0?dest:back?dest:from;
   const copy=original.cloneNode(true);
   copy.style.width=w+'px';
   copy.style.left=-(back===(sign>0)?count-1-i:i)*span+'px';
   side.append(copy);part.append(side);
  }
  layer.append(part);parts.push(part);
 }
 if(!single||dir>0)from.replaceWith(pages[to+(single||dir<0?0:1)]);
 codex.append(layer);
 return {to,draw(t){
  const u=(1-Math.cos(Math.PI*t))/2;
  const phase=single?(dir>0?u:1-u)*.5:u;
  const bend=curved?Math.sin(Math.PI*u)*.94:0;
  let x=0,z=0;
  parts.forEach((part,i)=>{
   const a=phase*Math.PI+bend*(.5-(i+.5)/count);
   part.style.transform='translate3d('+sign*x+'px,0,'+z+'px) rotateY('+(-sign*a)+'rad)';
   part.style.setProperty('--shade',String(.26*Math.abs(Math.sin(a))));
   x+=span*Math.cos(a);z+=span*Math.sin(a);
  });
  const side=sign*(phase<.5?1:-1);
  shadow.style.width=w+'px';shadow.style.left=(side>0?axis:axis-w)+'px';
  shadow.style.transform=side>0?'scaleX(-1)':'none';shadow.style.opacity=Math.sin(Math.PI*t)*.65*Math.abs(Math.cos(Math.PI*phase));
 }};
}
function resetTurn(){
 cancelAnimationFrame(frameId);queue=[];
 if(running){running=null;jump(pos)}
}
function advance(){
 if(running||!queue.length)return;
 const dir=queue.shift(),to=pos+dir*(narrow.matches?1:2);
 if(to<0||to>=pages.length)return advance();
 rustle();
 if(reduce.matches){jump(to);return advance()}
 running=buildTurn(dir);get('#prev').disabled=false;get('#next').disabled=false;
 const start=performance.now(),duration=curved?930:530;
 function tick(now){
  const t=Math.min(1,Math.max(0,(now-start)/duration));
  if(t<1&&!reduce.matches){running.draw(t);frameId=requestAnimationFrame(tick)}
  else{running=null;jump(to);advance()}
 }
 tick(start);
}
function enqueue(dir){
 queue.push(dir);advance();
 if(running){get('#prev').disabled=false;get('#next').disabled=false}
}
get('#prev').onclick=()=>enqueue(-1);
get('#next').onclick=()=>enqueue(1);
dlg.addEventListener('click',e=>{
 if(running&&!e.target.closest('#prev,#next,#sound'))resetTurn();
},true);
dlg.addEventListener('change',resetTurn,true);
dlg.addEventListener('close',resetTurn);
window.addEventListener('resize',resetTurn);

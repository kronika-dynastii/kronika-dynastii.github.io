const paper=document.currentScript.dataset.paper;
const dlg=get('#reader');
dlg.dataset.paper=paper;
dlg.innerHTML='<div class="codex"></div><div class="tools"><button id="prev" aria-label="Poprzednia strona">←</button><button id="toc">Spis treści</button><button id="next" aria-label="Następna strona">→</button><button id="shut">Zamknij księgę</button></div>';
const codex=get('.codex'), narrow=matchMedia('(max-width:760px)');
let pages=[],pos=0,volumeId=2;
const months='stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'.split(' ');
function jump(i){
 const stride=narrow.matches?1:2;
 pos=Math.floor(i/stride)*stride;
 codex.replaceChildren(...pages.slice(pos,pos+stride));
 get('#prev').disabled=pos===0;
 get('#next').disabled=pos+stride>=pages.length;
}
function makePage(title){
 const page=document.createElement('div');
 page.className='folio '+(pages.length%2?'right':'left');
 page.innerHTML='<div class="borderArt"></div><div class="leafText"><div class="running">'+title+'</div><div class="ink"></div><div class="folioNo">❧ &nbsp; '+(pages.length+1)+' &nbsp; ❧</div></div>';
 pages.push(page);codex.replaceChildren(page);
 return page.querySelector('.ink');
}
function openVolume(id,start=0){
 volumeId=id;pages=[];
 if(!dlg.open)dlg.showModal();
 const name=id===2?'Kronika Piastów':'Kronika · '+titles[id];
 const front=makePage('Księga '+(id===2?'dynastii':volumes[id].number));
 front.innerHTML='<div class="frontispiece"><img src="../portal-1.1/piast-eagle-red.png" alt="">'+name+'</div>';
 const index=makePage(name);
 index.innerHTML='<h3>Spis treści</h3>';
 volumes.forEach((v,j)=>{
  if(id!==2&&id!==j)return;
  const years=j?'885–888':'867–885';
  const heading=(j?'II · Czcibór':'I · Siemowit')+' · '+years;
  index.insertAdjacentHTML('beforeend','<h4>'+heading+'</h4>');
  let ink,period;
  v.entries.forEach(([date,title,text],k)=>{
   const [day,month,y]=date.split(' ');
   const year=Number(y),from=Math.max(j?885:867,Math.floor(year/5)*5);
   const end=Math.min(j?888:885,from-from%5+5);
   const range=from+'–'+end;
   if(k && v.entries[k-1][0]===date && v.entries[k-1][2]===text)return;
   let reps=1;
   while(v.entries[k+reps]?.[0]===date && v.entries[k+reps][2]===text)reps++;
   if(period!==range){
    period=range;
    const reuse=k>0 && ink.lastElementChild.getBoundingClientRect().bottom < ink.getBoundingClientRect().top+ink.clientHeight*.49;
    const target=pages.length-(reuse?1:0);
    const link=document.createElement('button');
    link.innerHTML='<span>'+range+' r.</span><b>'+(target+1)+'</b>';
    link.onclick=()=>jump(target);index.append(link);
    if(reuse){
     ink.previousElementSibling.textContent=name+' · '+years;
     ink.insertAdjacentHTML('beforeend','<h4>❧ '+range+' ❧</h4>');
    }else ink=makePage(name+' · '+range);
    if(k===0)ink.innerHTML='<h3>'+titles[j]+'</h3>';
   }
   const entry=document.createElement('div');
   entry.className='passage';
   const stamp=[day,months.indexOf(month)+1,year].map((n,t)=>String(n).padStart(t===2?4:2,'0')).join('.');
   const paragraph=document.createElement('p');
   let bodyText=text.replace(date+' roku ','').replace(date+' ','').trim();
   bodyText=bodyText.charAt(0).toUpperCase()+bodyText.slice(1);
   if(k===0)bodyText=j?'Czcibór przekazał władzę nad hrabstwem Krajna. Nowym władcą został Bolesław.':'Siemowit, najwyższy wódz Polan, rozpoczął wojnę z Wratislawem o podbój Krajny.';
   entry.dataset.count=reps;
   paragraph.textContent=bodyText+(reps>1?' ('+reps+' wpisy w raporcie)':'');
   if(!k)paragraph.className='initial ruler'+j;
   entry.innerHTML='<time>'+stamp+'</time>';entry.append(paragraph);ink.append(entry);
   if(ink.scrollHeight>ink.clientHeight&&ink.querySelectorAll('.passage').length>1){
    ink=makePage(name+' · '+range);ink.append(entry);
   }
  });
 });
 if(pages.length%2)makePage(name).innerHTML='<div class="frontispiece">Finis</div>';
 jump(Math.min(start,pages.length-1));
}
get('#prev').onclick=()=>jump(pos-(narrow.matches?1:2));
get('#next').onclick=()=>jump(pos+(narrow.matches?1:2));
get('#toc').onclick=()=>jump(1);
get('#shut').onclick=()=>dlg.close();
[...shelf.children].forEach((btn,i)=>btn.onclick=()=>openVolume(i));
let pendingResize;
window.addEventListener('resize',()=>{clearTimeout(pendingResize);pendingResize=setTimeout(()=>{if(dlg.open)openVolume(volumeId,pos)},150)});
document.fonts.load('18px Fondamento','Ślężanie').then(()=>openVolume(2,2));

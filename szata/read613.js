const paper=document.currentScript.dataset.paper;
const dlg=get('#reader');
dlg.dataset.paper=paper;
dlg.innerHTML='<div class="codex"></div><div class="tools"><button id="prev" aria-label="Poprzednia strona">←</button><button id="toc">Spis treści</button><button id="next" aria-label="Następna strona">→</button><button id="shut">Zamknij księgę</button></div>';
const codex=get('.codex'), narrow=matchMedia('(max-width:760px)');
let pages=[],pos=0,volumeId=houseIndex;
const months='stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'.split(' ');
function jump(i){
 i=Math.max(0,Math.min(pages.length-1,i));const stride=narrow.matches?1:2;
 pos=Math.floor(i/stride)*stride;
 codex.replaceChildren(...pages.slice(pos,pos+stride));
 anchor=pages[i].querySelector('.passage')?.dataset.anchor||'page'+i;syncReader();get('#prev').disabled=pos===0;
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
 const name=id===houseIndex?'Kronika '+cfg.gen:'Kronika · '+titles[id];
 const front=makePage('Księga '+(id===houseIndex?'dynastii':volumes[id].number));
 front.innerHTML='<div class="frontispiece"><img src="'+cfg.crest+'" alt="">'+name+'</div>';
 const index=makePage(name);
 index.innerHTML='<h3>Spis treści</h3>';
 volumes.forEach((v,j)=>{
  if(id!==houseIndex&&id!==j)return;
  const years=starts[j]+'–'+ends[j];
  const heading=((v.number+' · ')+titles[j])+' · '+years;
  index.insertAdjacentHTML('beforeend','<h4>'+heading+'</h4>');
  let ink,period;
  v.entries.forEach(([date,title,text],k)=>{
   const [day,month,y]=date.split(' ');
   const year=Number(y),from=Math.max(starts[j],Math.floor(year/5)*5);
   const end=Math.min(ends[j],from-from%5+5);
   const range=from+'–'+end;
   if(k && v.entries[k-1][0]===date && v.entries[k-1][2]===text)return;
   let reps=1;
   while(v.entries[k+reps]?.[0]===date && v.entries[k+reps][2]===text)reps++;
   if(period!==range){
    period=range;
    const reuse=k>0 && ink.lastElementChild.getBoundingClientRect().bottom < ink.getBoundingClientRect().top+ink.clientHeight*.49;
    let target=pages.length-(reuse?1:0);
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

   entry.dataset.count=reps;entry.dataset.anchor=j+'-'+k;entry.dataset.year=year;
   paragraph.textContent=bodyText+(reps>1?' ('+reps+' wpisy w raporcie)':'');
   if(!k)paragraph.className='initial ruler'+j;
   entry.innerHTML='<time>'+stamp+'</time>';entry.append(paragraph);ink.append(entry);
   if(ink.scrollHeight>ink.clientHeight&&ink.querySelectorAll('.passage').length>1){
    const head=entry.previousElementSibling;if(head?.tagName==='H4'){head.remove();targetFix(index,pages.length)}ink=makePage(name+' · '+range);ink.append(entry);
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

const ui=document.currentScript.dataset.ui;
dlg.dataset.ui=ui;
let anchor='',zoom=100,pendingResize;
const storageId=(campaign,player,book)=>JSON.stringify(['kd-reader',campaign,player,book]);
const markKey=()=>storageId(campaignId,'P'+(Number(bar.dataset.active)+1),volumeId===houseIndex?2:volumeId<2?volumeId:'ruler-'+rulerIds[volumeId]);
const tools=get('.tools');
const panel=document.createElement('div');
panel.className='readingPanel';
panel.innerHTML='<div class="readTitle">❧ &nbsp; Czytelnia</div><div class="marks"><button id="save">⚑ Zakładka</button><button id="loadMark">Wróć do zakładki</button></div><div class="sizing"><button id="smaller" aria-label="Zmniejsz pismo">A−</button><output id="percent">100%</output><button id="bigger" aria-label="Powiększ pismo">A+</button></div><div class="targets"><label>Rok<select id="pickYear"></select></label><label>Strona<select id="pickPage"></select></label></div><button id="screen">⛶ Pełny ekran</button>';
dlg.prepend(panel);
tools.insertBefore(document.createElement('output'),get('#next')).id='position';
function targetFix(index,n){
 const last=index.querySelector('button:last-child');last.querySelector('b').textContent=n+1;last.onclick=()=>jump(n);
}
function locate(ref){
 if(!ref)return -1;
 if(ref.startsWith('page'))return Math.min(Number(ref.slice(4)),pages.length-1);
 return pages.findIndex(page=>[...page.querySelectorAll('.passage')].some(e=>e.dataset.anchor===ref));
}
function restore(ref){
 const n=locate(ref);if(n<0)return;
 jump(n);anchor=ref;syncReader();
}
function syncReader(){
 const yearMap=new Map();
 pages.forEach(page=>page.querySelectorAll('.passage').forEach(e=>{
  if(!yearMap.has(e.dataset.year))yearMap.set(e.dataset.year,e.dataset.anchor);
 }));
 const n=locate(anchor);
 const year=codex.querySelector('[data-anchor="'+anchor+'"]')?.dataset.year;
 get('#pickYear').replaceChildren(new Option('—',''),...[...yearMap].map(([y,ref])=>new Option(y,ref,false,year===y)));
 get('#pickPage').replaceChildren(...pages.map((_,i)=>new Option(i+1,i,false,n===i)));
 get('#position').textContent=(pos+1)+(narrow.matches?'':'–'+(pos+2))+' / '+pages.length;
 let mark=null;
 try{mark=localStorage.getItem(markKey())}catch{}
 get('#save').textContent=mark===anchor?'⚑ Zapisano':'⚑ Zakładka';
 get('#save').setAttribute('aria-pressed',String(mark===anchor));
 get('#loadMark').disabled=locate(mark)<0;
 get('#loadMark').textContent=locate(mark)<0?'Brak zakładki':'Wróć na str. '+(locate(mark)+1);
 codex.querySelectorAll('.picked').forEach(e=>e.classList.remove('picked'));
 codex.querySelector('[data-anchor="'+anchor+'"]')?.classList.add('picked');
 get('#percent').textContent=zoom+'%';
 get('#smaller').disabled=zoom<=90;get('#bigger').disabled=zoom>=130;
}
codex.onclick=e=>{const el=e.target.closest('.passage');if(el){anchor=el.dataset.anchor;syncReader()}};
get('#pickYear').onchange=e=>restore(e.target.value);
get('#pickPage').onchange=e=>jump(Number(e.target.value));
get('#save').onclick=()=>{
 try{localStorage.setItem(markKey(),anchor);syncReader()}catch{get('#save').textContent='Błąd zapisu'}
};
get('#loadMark').onclick=()=>restore(localStorage.getItem(markKey()));
function repaginate(delta=0){
 const ref=anchor;zoom+=delta;
 dlg.style.setProperty('--scale',zoom/100);
 openVolume(volumeId);restore(ref);
}
get('#smaller').onclick=()=>repaginate(-10);
get('#bigger').onclick=()=>repaginate(10);
let ownScreen=false;dlg.addEventListener('close',()=>{if(location.search.includes('czytaj'))history.replaceState(null,'',location.pathname+'?kampania='+campaignId+'&slot=P'+(cfg.slot+1)+'#books')});
get('#screen').onclick=async()=>{
 try{
 if(document.fullscreenElement)await document.exitFullscreen();
 else{await document.documentElement.requestFullscreen();ownScreen=true}
 }catch{get('#screen').textContent='Pełny ekran niedostępny'}
};
document.addEventListener('fullscreenchange',()=>{get('#screen').textContent=document.fullscreenElement?'Wyjdź z pełnego ekranu':'⛶ Pełny ekran';if(!document.fullscreenElement)ownScreen=false});
dlg.onclose=()=>{if(ownScreen&&document.fullscreenElement)document.exitFullscreen()};
window.addEventListener('resize',()=>{clearTimeout(pendingResize);pendingResize=setTimeout(()=>{if(dlg.open)repaginate()},150)});
const openQuery=new URLSearchParams(location.search).get('czytaj');if(openQuery!==null&&String(Number(openQuery))===openQuery&&Number.isInteger(+openQuery)&&+openQuery>=0&&+openQuery<=houseIndex)document.fonts.load('18px Fondamento','Ślężanie').then(()=>openVolume(+openQuery===houseIndex?houseIndex:rulerIds.indexOf(sourceIds[+openQuery]),2));

const royalStack=document.createElement('div');
royalStack.className='royalStack';
const books=[...shelf.children].filter(button=>button!==dynastyBook);
for(let start=0;start<books.length;start+=2){
 const row=document.createElement('div');
 row.className='rack royalBooks';
 row.setAttribute('role','group');
 row.setAttribute('aria-label','Księgi władców · półka '+(start/2+1));
 if(!start)row.innerHTML='<h3>Księgi władców</h3>';
 row.append(...books.slice(start,start+2));
 royalStack.append(row);
}
const familyRack=document.createElement('div');
familyRack.className='rack houseBook';
familyRack.innerHTML='<h3>Księga rodu</h3>';
familyRack.append(dynastyBook);
shelf.replaceChildren(royalStack,familyRack);

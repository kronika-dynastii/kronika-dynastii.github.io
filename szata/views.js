function node(tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
function control(text,click){
 const b=node('button',text);
 b.type='button'; b.onclick=click; return b;
}
function racks(shelf,p,report){
 const root=document.querySelector('#kroniki');
 let group=root.querySelector('.collection');
 if(!group){
  group=node('div',null,'collection tomes');
  const dynasty=root.querySelector('[data-id=dynasty]').parentElement;
  dynasty.className='rack houseBook';
  dynasty.prepend(dynasty.previousElementSibling);
  shelf.previousElementSibling.remove();
  shelf.before(group);
  group.append(shelf,dynasty);
 }
 shelf.className='royalStack';
 group.dataset.cover='A';
 shelf.dataset.cover='A';
 const buttons=[...shelf.children];
 shelf.replaceChildren();
 let row;
 buttons.forEach((b,i)=>{
  if(i%2===0){
   row=node('section',null,'rack royalBooks');
   if(!i)row.append(node('h3','Księgi władców'));
   shelf.append(row);
  }
  row.append(b);
  const title=b.querySelector('strong').textContent;
  b.setAttribute('aria-label',b.innerText+' · '+title);
  const img=b.querySelector('img');
  if(img&&p.crest)img.src=p.crest;
  const volume=report.volumes[i];
  const year=x=>String(x).match(/\d{3,4}/)?.[0];
  const start=year(volume.first),end=year(report.volumes[i+1]?.first||volume.last);
  b.querySelector('.period').textContent=start?(i===buttons.length-1?'od '+start:start+' – '+(end||'…')):'';
  b.append(node('span',i===buttons.length-1?'Tom bieżący':'Tom zamknięty','state'));
 });
 const dynasty=group.querySelector('.houseBook button');
 if(!dynasty.querySelector('.binding')){
  decorate(dynasty,0,true,p.crest,{profile:{character:p.house}});
  dynasty.querySelector('.mark').className='clasp';
  dynasty.querySelector('.clasp').textContent='❖';
  dynasty.querySelector('.vol').textContent='Dzieje rodu';
 }
 dynasty.querySelector('.writer').textContent=p.house;
 dynasty.querySelector('.period').textContent='';
}
function campaignView(id,p,r,box){
 document.body.dataset.tab=id;
 for(const btn of document.querySelectorAll('aside button[data-slot]')){
  const slot='P'+btn.dataset.slot;
  const profile=players[slot];if(!profile)continue;
  const icon=node('img');icon.alt='';
  if(profile.crest)icon.src=profile.crest;else icon.hidden=true;
  btn.removeAttribute('style');
  btn.replaceChildren(icon,node('b',labelFor(slot)),node('span',profile.name));
  btn.setAttribute('aria-label','Wybierz '+labelFor(slot)+' · '+profile.name);
 }
 const banner=document.querySelector('.banner');
 let strip=document.querySelector('#campaign-title');
 if(!strip){
  strip=node('div',null,'campaign-strip');strip.id='campaign-title';
  document.querySelector('header').after(strip);
 }
 strip.textContent=banner.querySelector('h1').textContent;
 const mobile=document.querySelector('#nav-toggle');
 mobile.textContent=labelFor('P'+slider.value)+' · '+document.querySelector('aside a[aria-current]')?.textContent+' ▾';
 const currentProfile=players['P'+slider.value];
 const volume=reports['P'+slider.value].volumes.at(-1);
 const years=document.querySelector('.reign-years')||node('div',null,'reign-years');
 years.replaceChildren();
 for(const [label,date] of [['Od',volume?.first],['Stan na',currentProfile.date]]){
  if(date){const cell=node('div');cell.append(node('b',label),node('span',date));years.append(cell)}
 }
 const heading=document.querySelector(id==='kroniki'?'#kroniki h2':'#details h2');
 if(heading){
  let caption=heading.parentElement.querySelector('.book-caption');
  if(!caption){caption=node('small',null,'book-caption');heading.before(caption)}
  caption.hidden=!['kroniki','rody'].includes(id);
  caption.textContent=labelFor('P'+slider.value)+' · '+currentProfile.house;
  if(id==='kroniki')heading.textContent='Kroniki';
 }
 document.querySelector('.signature').after(years);
 document.querySelector('aside').classList.toggle('crowned',/^(Król|Królowa|Cesarz|Cesarzowa)\s/.test(currentProfile.title));
 if(currentProfile.portrait){
  const face=node('img');face.src=currentProfile.portrait;face.alt='';
  mobile.prepend(face);
 }
 setDrawer(false);
 if(!r)return;
 const stats=r.stats;
 if(id==='home'){
  const hero=node('div',null,'seal');
  if(p.crest){const img=node('img');img.src=p.crest;img.alt='';hero.append(img)}
  hero.append(node('small',/^Król(owa)?\s/.test(p.title)?'Królestwo':'Kronika · '+p.house),node('h2',p.realm),node('time',p.date));
  const counts=node('div',null,'numbers');
  for(const [key,name] of [['realm_counties','Hrabstwa w państwie'],['personal_counties','Domena władcy'],['active_civil_wars','Wojny domowe w toku'],['vassal_faith_total','Wasale w raporcie']]){
   const item=node('div');item.append(node('b',stats[key]??'—'),node('span',name));counts.append(item);
  }
  const grid=box.querySelector('.realm-grid');
  const latest=[...box.children].find(el=>el.tagName==='H3'&&el.textContent==='Najnowsze wydarzenia');
  const highlights=node('section',null,'highlights');
  if(latest){
   let entry=latest.nextElementSibling;
   highlights.append(latest);
   while(entry&&entry.tagName!=='H3'&&highlights.childElementCount<4){
    const next=entry.nextElementSibling;highlights.append(entry);entry=next;
   }
   if(entry&&entry.tagName!=='H3')entry.before(node('h3','Wcześniejsze wydarzenia'));
  }
  const overview=node('div',null,'overview');
  const peace=node('section',null,'peace');
  const calm=Array.isArray(r.wars)&&r.wars.length===0;
  peace.append(node('b',calm?'❦':'⚔'),node('h3',calm?'Pokój w królestwie':'Wojny kampanii'),node('p',Array.isArray(r.wars)?(calm?'W raporcie nie ma aktywnych wojen.':'Trwające wojny · '+r.wars.length):'Brak danych o wojnach.'));
  overview.append(peace,highlights);
  box.prepend(hero,counts,grid,overview);reportPanels(box,r);
 }
 if(id==='rody'){
  const dashboard=node('section',null,'balance');
  dashboard.innerHTML=renderBalance(stats,Array.isArray(r.wars)?r.wars.length:null);
  dashboard.classList.add('military');
  const ledger=domainLedger(r);
 const categories=node('div',null,'categories');
  let group='';
  const rows=[...box.children].map(el=>{
   if(el.tagName==='H3')group=el.textContent;
   const s=((group.includes(' · raport ')?'':group)+' '+el.textContent).toLowerCase();
   return [el,/wojn|bitw|bunt|bitew/.test(s)?'Wojsko':/dzieci|wnuk|małżeń|dziedzic|sukces/.test(s)?'Dynastia':/wiar|nawró|kultur|relig/.test(s)?'Społeczność':'Państwo'];
  });
  for(const name of ['Wszystkie','Wojsko','Dynastia','Państwo','Społeczność']){
   const tab=control(name,()=>{
    for(const b of categories.children)b.setAttribute('aria-pressed',String(tab===b));
    for(const [el,key] of rows)el.hidden=name!=='Wszystkie'&&name!==key;
    ledger.hidden=!['Wszystkie','Państwo'].includes(name);dashboard.hidden=!['Wszystkie','Wojsko'].includes(name);
   });
   tab.setAttribute('aria-label',name);categories.append(tab);
  }
  categories.firstChild.click();
  box.prepend(categories,dashboard,ledger);
 }
 if(id==='drzewo'){
  const canvas=box.querySelector('.tree-canvas');
  if(!canvas)return;
  const panel=canvas.closest('.family-panel'),scroll=canvas.parentElement;
  const bar=node('div',null,'navigator');
  const value=node('output');
  let zoom=1;
  function scale(n){
   zoom=Math.min(1.6,Math.max(.22,n));
   canvas.style.zoom=zoom;
   value.textContent=Math.round(zoom*100)+'%';
  }
  function fit(){
   scale(Math.min(1,(scroll.clientWidth-26)/parseFloat(canvas.style.width),(scroll.clientHeight-26)/parseFloat(canvas.style.height)));
  }
  const cards=[...canvas.querySelectorAll('li')];
  function focus(card){
   scale(.9);card.scrollIntoView({block:'center',inline:'center'});card.focus({preventScroll:true});
  }
  const ruler=cards.find(c=>c.querySelector('strong').textContent===p.name);
  bar.append(control('−',()=>scale(zoom-.1)),value,control('+',()=>scale(zoom+.1)),control('Cały ród',fit));
  if(ruler){ruler.classList.add('ruler');bar.append(control('♛ Władca',()=>focus(ruler)))}
  const choice=node('select');choice.setAttribute('aria-label','Przejdź do osoby');
  choice.append(new Option('Osoby w drzewie',''));
  cards.forEach((card,i)=>choice.append(new Option(card.querySelector('strong').textContent,String(i))));
  choice.onchange=()=>{if(choice.value)focus(cards[choice.value])};
  bar.append(choice,control('← Wróć do kampanii',()=>location.hash='home'));
  panel.prepend(bar);
  queueMicrotask(()=>familyNavigation(bar,cards,r,focus));const title=box.querySelector('h3');
  if(title){
   title.textContent='Ród '+p.house;
   title.classList.add('family-title');
   panel.before(title);
   if(p.crest){const emblem=node('img');emblem.src=p.crest;emblem.alt='';title.prepend(emblem)}
   title.after(node('div','━  Małżeństwo　┬  Potomstwo','family-legend'));
  }
  requestAnimationFrame(()=>{if(innerWidth<=850&&ruler)focus(ruler);else fit()});
 }
}

let readerAccount=null;
function bookmarkKey(){
 const slot='P'+slider.value;
 return JSON.stringify(['kd-book',readerAccount,reports[slot].campaignId,slot,book,book==='person'?selectedVolume.id:'house']);
}
const narrowReader=matchMedia('(max-width:760px)');
const stride=()=>narrowReader.matches?1:2;
let fontScale=100;
function openLeaf(n){
 offset=n-n%stride();draw();
}
narrowReader.addEventListener('change',()=>{if(dialog.open)openLeaf(offset)});
function readingTools(pages){
 const tools=document.querySelector('#reading-tools');
 tools.replaceChildren();
 const reset=control('Spis treści',()=>openLeaf(1));
 const scale=node('output',fontScale+'%');
 function resize(n){
  fontScale=Math.min(145,Math.max(85,fontScale+n));
  dialog.style.setProperty('--reading-size',fontScale+'%');dialog.style.setProperty('--scale',fontScale/100);
  scale.textContent=fontScale+'%';
 }
 const screen=control(document.fullscreenElement?'Wyjdź z pełnego ekranu':'Pełny ekran',async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen();
  }catch{screen.textContent='Tryb niedostępny'}
 });
 tools.append(reset,control('A−',()=>resize(-5)),scale,control('A+',()=>resize(5)),screen);
 if(!readerAccount)return;
 try{
  const key=bookmarkKey(), mark=key+'-pin';
  const saved=Number(localStorage.getItem(key));
  const pin=control('⚑ Zakładka',()=>{
   try{localStorage.setItem(mark,String(offset));readingTools(pages)}catch{pin.textContent='Błąd zapisu'}
  });
  tools.append(pin);
  const target=localStorage.getItem(mark);
  if(target!==null&&Number(target)<pages.length)tools.append(control('Wróć na str. '+(Number(target)+1),()=>openLeaf(Number(target))));
  if(offset>1)localStorage.setItem(key,String(offset));
  else if(Number.isInteger(saved)&&saved>1&&saved<pages.length)tools.append(control('Wznów · s. '+(saved+1),()=>openLeaf(saved)));
 }catch{}
}
document.addEventListener('fullscreenchange',()=>{
 const button=document.querySelector('#reading-tools button:nth-child(5)');
 if(button)button.textContent=document.fullscreenElement?'Wyjdź z pełnego ekranu':'Pełny ekran';
});
document.addEventListener('DOMContentLoaded',()=>{
 const reader=document.querySelector('dialog[aria-labelledby="book-title"]');
 reader.addEventListener('close',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})});
 reader.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight')document.querySelector('#next').click();
  if(e.key==='ArrowLeft')document.querySelector('#prev').click();
 });
});
function reportPanels(box,r){
 const estate=node('section',null,'estate');
 const register=node('section',null,'register');
 const archive=node('div',null,'archive layoutA');
 const lands=node('div',null,'lands');
 estate.append(node('h2','Domena władcy'),lands);
 for(const c of r.domain?.counties||[])lands.append(node('span',c.name));
 if(!lands.children.length)lands.textContent='Brak wykazu hrabstw w raporcie.';
 for(const h of box.querySelectorAll(':scope > h3')){
  if(!/^(Historia|Hrabstwa|Domena|Prawo sukcesyjne|Zakończone wojny|Aktualne wojny)/.test(h.textContent))continue;
  const section=node('details');
  const label=node('summary');
  label.append(node('strong',h.textContent));
  section.append(label);
  while(h.nextElementSibling&&!['H3','SECTION'].includes(h.nextElementSibling.tagName))section.append(h.nextElementSibling);
  if(section.childElementCount===1)continue;
  register.append(section);
  h.remove();
 }
 archive.append(estate,register);
 box.querySelector('.overview').after(archive);
 if(!r.previous)return;
 const changes=node('section',null,'change-log');
 changes.append(node('h3','Od ostatniego raportu'),node('p',String(r.previous)+' → '+r.report));
 const labels={wars_ended:'Zakończone wojny',wars_won:'Wygrane wojny',grandchildren_born:'Urodzone wnuczęta',children_born:'Urodzone dzieci',titles_gained:'Zdobyte tytuły',titles_created:'Utworzone tytuły',personal_counties:'Hrabstwa w domenie',realm_counties:'Hrabstwa w państwie',wars_lost:'Przegrane wojny',marriages:'Małżeństwa',faith_changes:'Zmiany wiary',culture_changes:'Zmiany kultury'};
 for(const [key,pair] of Object.entries(r.changes||{})){
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite))continue;
  const [before,after]=pair;
  if(before===after)continue;
  const line=node('p',labels[key]||'Inny wskaźnik raportu');
  const delta=after-before;
  line.append(node('b',before+' → '+after+' ('+(delta>0?'+':'')+delta+')'));
  changes.append(line);
 }
 if(changes.children.length===2)changes.append(node('p','Raport nie zawiera zestawienia zmian liczbowych.'));
 archive.after(changes);
}
function domainLedger(r){
 const root=node('section',null,'domain-ledger');
 root.append(node('h3','Historia domeny'));
 const controls=node('div'),chart=node('div',null,'domain-chart');
 const table=node('details');
 table.append(node('summary','Tabela danych'));
 const data=node('table');table.append(data);
 function show(slot){
  const report=reports[slot];
  const rows=report.domain?.history;
  chart.replaceChildren();data.replaceChildren();
  for(const b of controls.children)b.setAttribute('aria-pressed',String(b.dataset.slotKey===slot));
  const size=report.domain?.counties?.length;
  if(!Array.isArray(rows)||size==null){chart.textContent='Brak historii domeny w raporcie.';table.hidden=true;return}
  const ordered=[...rows].sort((a,b)=>a.day?.[0]-b.day?.[0]||a.day?.[1]-b.day?.[1]||a.day?.[2]-b.day?.[2]);
  const points=[];
  let count=size;
  for(const entry of ordered.reverse()){
   if(!['in','out'].includes(entry.direction))break;
   points.unshift([entry.date,entry.county?.name||'—',count]);
   count+=entry.direction==='in'?-1:1;
   if(count<0)break;
  }
  chart.append(node('p',labelFor(slot)+' · '+players[slot].name+' · '+size+' hrabstw'));
  table.hidden=!points.length;
  if(!points.length){chart.append(node('p','Brak datowanych zmian w tym raporcie.'));return}
  chart.append(node('small','Liczebność domeny po kolejnych zmianach, odtworzona z historii nadań i przejęć.'));
  const head=node('tr');
  for(const t of ['Data','Hrabstwo','Domena'])head.append(node('th',t));data.append(head);
  const bars=node('div',null,'bars');chart.append(bars);
  const max=Math.max(1,...points.map(row=>row[2]));
  for(const row of points){
   const tr=node('tr');for(const cell of row)tr.append(node('td',cell));data.append(tr);
   const bar=node('span',row[2]);bar.title=row.join(' · ');bar.style.height=(20+80*row[2]/max)+'%';bars.append(bar);
  }
 }
 for(const slot of Object.keys(players)){
  const b=control(labelFor(slot)+' · '+players[slot].name,()=>show(slot));b.dataset.slotKey=slot;controls.append(b);
  if(reports[slot]===r)root.dataset.selected=slot;
 }
 root.append(controls,chart,table);show(root.dataset.selected);return root;
}
function familyNavigation(bar,cards,r,focus){
 const byId=new Map(cards.map((card,i)=>[String(r.members[i].id),card]));
 const people=new Map(r.members.map(m=>[String(m.id),m]));
 const ancestry=new Set();
 function trace(id){
  id=String(id);if(ancestry.has(id))return;
  ancestry.add(id);
  for(const parent of people.get(id)?.parents||[])trace(parent);
 }
 trace(r.volumes.at(-1)?.id);
 const direct=control('Linia prosta',()=>{
  const active=direct.getAttribute('aria-pressed')!=='true';
  direct.setAttribute('aria-pressed',String(active));
  for(const [id,card] of byId)card.classList.toggle('distant',active&&!ancestry.has(id));
 });
 direct.setAttribute('aria-pressed','false');
 bar.insertBefore(direct,bar.children[3]);
 const recent=node('div',null,'family-list');
 recent.append(node('small','Najbliżsi'));
 const leader=String(r.volumes.at(-1)?.id??'');
 for(const [id,m] of people){
  if(id===leader||!byId.get(id))continue;
  const kin=people.get(leader);
  if(!kin||![...(kin.parents||[]),kin.spouse_id].map(String).includes(id)&&!(m.parents||[]).map(String).includes(leader))continue;
  const jump=control(m.name,()=>focus(byId.get(id)));
  const face=byId.get(id).querySelector('img');
  if(face)jump.prepend(face.cloneNode());
  recent.append(jump);
 }
 if(recent.childElementCount>1)bar.append(recent);
 for(const [id,card] of byId){
  const m=people.get(id);
  card.dataset.person=id;
  card.classList.toggle('departed',!!m.death);
  const open=card.onclick;
  card.onclick=()=>{
   open();
   const modal=document.querySelector('#family-card');
   const close=modal.querySelector('button');
   const years=[m.birth?'Ur. '+m.birth:'',m.death?'Zm. '+m.death:''].filter(Boolean).join(' · ');
   if(years)close.before(node('p',years));
   const links=node('div',null,'kin');
   close.before(node('h3','Najbliższa rodzina'));
   for(const [other,relative] of people){
    const type=(m.parents||[]).map(String).includes(other)?'Rodzic':(relative.parents||[]).map(String).includes(id)?'Dziecko':String(m.spouse_id)===other?'Małżonek':null;
    if(type)links.append(control(type+' · '+byId.get(other).querySelector('strong').textContent,()=>{modal.close();focus(byId.get(other));byId.get(other).click()}));
   }
   close.before(links);
   const volume=r.volumes.findIndex(v=>String(v.id)===id);
   if(volume>=0)close.before(control('Otwórz tom władcy',()=>{
    modal.close();
    window.addEventListener('hashchange',()=>document.querySelectorAll('#volumes .book')[volume]?.click(),{once:true});
    location.hash='kroniki';
   }));
  };
  card.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();card.click()}};
 }
}

function setDrawer(open){
 const btn=document.querySelector('#nav-toggle');
 btn.setAttribute('aria-expanded',String(open));
 document.body.classList.toggle('drawer-open',open);
 document.querySelector('main>div').inert=open;
 document.querySelector('header').inert=open;
 if(open)document.querySelector('#dismiss').focus();
}
document.addEventListener('DOMContentLoaded',()=>{
 const btn=document.querySelector('#nav-toggle');
 const aside=btn.closest('aside');
 const close=control('× Zamknij',()=>{setDrawer(false);btn.focus()});
 close.id='dismiss';aside.prepend(close);
 btn.onclick=()=>setDrawer(!document.body.classList.contains('drawer-open'));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('drawer-open'))close.click()});
 aside.querySelector('nav').addEventListener('click',()=>setDrawer(false));
 matchMedia('(max-width:850px)').addEventListener('change',()=>setDrawer(false));
});

// Template 4.2 accepts numbers only. Never interpolate campaign strings into its markup.
function renderBalance(stats,active){
 const design='B';
 const groups=[
['Wojskowość','M4 3l4 1 11 14-2 2L4 7zM14 19l6-6M18 19l3 3M20 3l-4 1-4 5m-2 5-5 6-2-2 5-6M4 13l6 6M6 19l-3 3',
'wars_started Wypowiedziane wojny|wars_won Wygrane wojny|wars_lost Przegrane wojny|white_peace Białe pokoje|wars_ended Zakończone wojny|civil_wars Wojny domowe|active_civil_wars Trwające wojny domowe|battles_total Bitwy|battles_won Wygrane bitwy|battles_lost Przegrane bitwy'],
['Władza','M2 6l5 5 5-8 5 8 5-5-3 11H5zM5 20h14M12 11v2',
'titles_created Utworzone tytuły|titles_gained Zdobyte tytuły|titles_lost Utracone tytuły|titles_revoked Odebrane tytuły|primary_title_changes Zmiany głównego tytułu|rank_promotions Awanse|rank_demotions Degradacje|legitimacy Prawowitość|dread Postrach|tyranny Tyrania'],
['Dynastia','M9 2h6v5H9zM12 7v5M4 16v-4h16v4M2 16h5v5H2zM17 16h5v5h-5zM12 12v8',
'children_born Narodziny dzieci|grandchildren_born Narodziny wnuków|successions Sukcesje|marriages Małżeństwa|children_married Śluby dzieci|spouse_deaths Zgony małżonków|child_deaths Zgony dzieci|grandchild_deaths Zgony wnuków|heir_deaths Zgony dziedziców'],
['Państwo','M3 21V4h3v3h3V4h2v6h2V4h2v3h3V4h3v17zM10 21v-5a2 2 0 0 1 4 0v5',
'realm_counties Hrabstwa w państwie|personal_counties Hrabstwa w domenie|titles_granted Nadane tytuły|granted_counties Nadane hrabstwa|granted_duchies Nadane księstwa|granted_kingdoms Nadane królestwa|council_appointments Powołania do rady|council_departures Odejścia z rady'],
['Społeczeństwo','M12 3a3 3 0 1 0 .1 0M6 21v-4a6 6 0 0 1 12 0v4zM5 6a3 3 0 0 0 0 6M19 6a3 3 0 0 1 0 6M2 20v-4l2-2M22 20v-4l-2-2',
'faith_changes Zmiany wiary|culture_changes Zmiany kultury|captives_current Obecni jeńcy|executions Egzekucje|imprisonments Uwięzienia|prison_releases Zwolnienia z więzienia|captives_taken Pojmani jeńcy|captives_released Uwolnieni jeńcy|active_captive_days Dni niewoli obecnych jeńców|captive_days Dni zakończonej niewoli|captive_days_range Zakres dni niewoli|release_opinion Opinia za uwolnienie|ransom_received Otrzymany okup|ransom_releases Zwolnienia za okup|ransom_paid Zapłacony okup']
];

 const data=Object.fromEntries(Object.entries(stats).filter(([,n])=>Number.isFinite(n)));
 return balance(data,active);
 function balance(data,active){
 const {wars_ended:n,wars_won:w,wars_lost:l,white_peace:p}=data;
 const valid=[n,w,l,p].every(x=>Number.isInteger(x)&&x>=0)&&n===w+l+p&&n>0;
 const share=valid?Math.round(100*w/n)+'%':'—';
 const chart=valid?'conic-gradient(#35634c 0 '+100*w/n+'%,#a98949 0 '+100*(w+p)/n+'%,#913329 0)':'#b9a98c';
 const results=[['Wygrane',w],['Białe pokoje',p],['Przegrane',l]].map(([label,val])=>'<div><i></i>'+label+'<b>'+(val??'—')+'</b></div>').join('');
 const feats=[['Wygrane wojny',w,0],['Zdobyte tytuły',data.titles_gained,1],['Utworzone tytuły',data.titles_created,3]].map(([label,val,index])=>
 '<div class="feat"><strong><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+groups[index][1]+'"/></svg></strong><b>'+(val??'—')+'</b><span>'+label+'</span></div>').join('');
 return '<div class="summary '+design+'"><div class="laurels"><h3>Osiągnięcia</h3>'+feats+'</div><div class="score"><h3>Bilans zakończonych wojen <b>· '+(n??'—')+'</b></h3><div class="breakdown"><div class="sealRate" style="--chart:'+chart+'"><div><b>'+share+'</b>zwycięstw</div></div><div class="outcomes">'+results+'</div></div><div class="ongoing">Trwające wojny kampanii <b>'+(active??'—')+'</b></div></div></div>';
}
}

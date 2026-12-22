const shelf=document.querySelector('#kampanie');
const items=shelf.querySelector('#books'), search=shelf.querySelector('input'),sort=shelf.querySelector('select');
const tabs=[...shelf.querySelectorAll('nav button')],toast=shelf.querySelector('.toast');
let tab=0;
function refresh(){
 const all=[...items.querySelectorAll('article')];
 const sets=[all.filter(c=>!c.archived),all.filter(c=>c.star&&!c.archived),all.filter(c=>c.archived)];
 tabs.forEach((b,i)=>{b.setAttribute('aria-pressed',String(tab===i));b.querySelector('b').textContent=sets[i].length});
 const list=sets[tab].filter(c=>c.textContent.toLocaleLowerCase('pl').includes(search.value.trim().toLocaleLowerCase('pl')));
 const value=c=>[c.opened,0,c.year,c.fresh,Number(c.star)][sort.selectedIndex];
 list.sort((a,b)=>sort.selectedIndex===1?a.titleText.localeCompare(b.titleText,'pl'):value(b)-value(a));
 all.forEach(c=>{c.hidden=!list.includes(c);c.style.order=list.indexOf(c)});
 const empty=shelf.querySelector('#empty');
 empty.hidden=!all.length||!!list.length;
 empty.textContent=search.value?'Nie znaleziono kampanii. Zmień wyszukiwaną nazwę.':['Biblioteka jest pusta.','Oznacz księgę gwiazdką, aby dodać ją do ulubionych.','Archiwum jest puste.'][tab];
}
tabs.forEach((b,i)=>b.onclick=()=>{tab=i;refresh()});
search.oninput=sort.onchange=refresh;
new MutationObserver(refresh).observe(items,{childList:true});
toast.lastElementChild.onclick=()=>toast.hidden=true;
const read=k=>{try{return Number(localStorage.getItem(k))||0}catch{return 0}};
const write=(k,n)=>{try{localStorage.setItem(k,String(n))}catch{}};
export function organizeCard(link,uid,id,data,archives=new Map()){
 const card=document.querySelector('#folio-shell').content.firstElementChild.cloneNode(true);
 const get=s=>card.querySelector(s);
 const players=Object.entries(data?.players||{}).filter(([,p])=>p?.profile?.character);
 const reports=players.map(([,p])=>Number(p.report_number)).filter(Number.isFinite);
 card.dataset.report=reports.length?Math.max(...reports):-1;
 card.titleText=link.querySelector('h3').textContent;

 get('.heading small').textContent=players.length>1?'Dwóch graczy':players.length?'Solo':'Brak raportu';
 players.forEach(([,p],i)=>{
  const row=link.querySelectorAll('div')[i],profile=p.profile;
  const person=document.querySelector('#person-shell').content.firstElementChild.cloneNode(true);
  const name=p.genealogy?.members?.find(m=>String(m.id)===String(profile.character_id))?.name;
  person.querySelector('strong').textContent=name||profile.character;
  person.querySelector('small').textContent=[row.textContent.trim().split(' · ')[0],profile.primary_title].filter(Boolean).join(' · ');
  person.querySelector('strong+span').textContent=name?profile.character.split(name)[0].trim():'';
  const face=person.querySelector('.face');
  if(row.querySelector('img'))face.src=row.querySelector('img').src;
  else face.replaceWith((name||profile.character)[0]);
  const arms=person.querySelector('.arms');arms.hidden=true;
  campaignCrest(p).then(src=>{if(src){arms.firstChild.src=src;arms.hidden=false}}).catch(()=>{});
  get('.people').append(person);
 });
 const target=document.createElement('a');target.href=link.href;
 const withTemplate=id==='10'||id==='e5101ed4706d4f109b91f02170d44a21'||(players.length===1&&data?.players?.P1?.house_crest?.design==='piast-eagle-red'&&(data.players.P1.volumes?.length||data.players.P1.hasVolumes));
 if(withTemplate&&/^(?:10|[a-f0-9]{32})$/.test(id))target.href='tom.html?kampania='+id+'#home';
 target.textContent=card.titleText;get('h2').append(target);
 const key=k=>JSON.stringify(['kd',uid,id,k]),seen=JSON.stringify(['kd-read',uid,id]);
 card.opened=read(key('time'));
 get('.last').textContent=players.map(([slot,p])=>[players.length>1?slot:'',p.report_date,'Raport '+String(p.report_number??'—').replace(/_plus$/,'+')].filter(Boolean).join(' · ')).join(' / ');
 let visited=false;
 function count(archive){
  const years=data?.summary?.years||[];
  let entries=data?.summary?.entries||0;
  if(!data?.summary)for(const [slot,p] of players){
   const volumes=p.volumes?.length?p.volumes:archive[slot]||[];
   const events=[...(p.events||[]),...volumes.flatMap(v=>v.events||[])].filter(e=>!e.is_test);
   entries+=new Set(events.map(e=>e.event_id||e)).size;
   for(const date of [p.report_date,...volumes.map(v=>v.first),...events.map(e=>e.date)]){
    const y=Number(String(date).match(/\b\d{3,4}\b/)?.[0]);if(y)years.push(y);
   }
  }
  card.year=years.length?Math.max(...years):0;
  const start=years.length?Math.min(...years):0;
  get('.timeline').hidden=!start;
  get('.timeline b').textContent=start;get('.timeline span').textContent=(card.year-start)+' lat kampanii';get('.timeline b:last-child').textContent=card.year;
  card.entries=entries;
  if(visited)write(seen,entries);
  card.fresh=Math.max(0,entries-read(seen));
  get('.entry-count').textContent=entries+' wpisów';
  get('.badge').classList.toggle('new',card.fresh>0);
  get('.badge').textContent=card.fresh?'✦ '+card.fresh+' nowych wpisów':'✓ Na bieżąco';
  if(card.isConnected)refresh();
 }
 const needsArchive=!data?.summary && players.some(([,p])=>!p.volumes?.length);
 if(!data || (needsArchive && /^(?:[0-9]+|[a-f0-9]{32})$/.test(id))){
  card.year=card.fresh=0;
  get('.timeline').hidden=true;
  get('.entry-count').textContent='…';
  get('.badge').textContent='Wczytywanie…';
  // Start known external archives when a card is assigned, even before its report arrives.
  const external=id==='10' || id==='e5101ed4706d4f109b91f02170d44a21';
  if(data || external){
   let request=archives.get(id);
   if(!request || (data && request.data && request.data!==data)){
    request={data,promise:fetch('data/kampanie/kd/'+id+'/ksiegi.json',{cache:'no-cache',signal:AbortSignal.timeout(12000)})
     .then(r=>{if(r.status===404 && !external)return {};if(!r.ok)throw Error();return r.json()})};
    archives.set(id,request);
   }
   if(data)request.data=data;
   request.promise.then(archive=>{if(data)count(archive)}).catch(()=>{
    if(archives.get(id)===request)archives.delete(id);
    get('.badge').textContent='Archiwum niedostępne';
    get('.entry-count').textContent='—';
   });
  }
 }else count({});
 card.markRead=()=>{
  visited=true;
  card.opened=Date.now();
  write(key('time'),card.opened);
  if(card.entries!==undefined){
   write(seen,card.entries);
   card.fresh=0;
   get('.badge').classList.remove('new');
   get('.badge').textContent='✓ Na bieżąco';
  }
  refresh();
 };
 target.onclick=()=>{visited=true;if(card.entries!==undefined)write(seen,card.entries);write(key('time'),Date.now())};
 get('.enter-book').onclick=()=>target.click();
 for(const [field,storage,selector] of [['star','star','.fav'],['archived','archive','.archive']]){
  const button=get(selector);
  function paint(){
   const on=card[field]=!!read(key(storage));
   button.textContent=field==='star'?(on?'★':'☆'):(on?'Przywróć':'Archiwizuj');
   button.setAttribute('aria-pressed',String(on));
   button.setAttribute('aria-label',(field==='star'?(on?'Usuń z ulubionych':'Dodaj do ulubionych'):button.textContent)+' · '+card.titleText);
  }
  paint();
  button.onclick=()=>{
   const before=Number(card[field]);
   write(key(storage),1-before);paint();refresh();
   if(field==='archived'){
    toast.hidden=false;toast.querySelector('span').textContent=card.titleText+(card.archived?' jest w archiwum.':' wróciła do biblioteki.');
    toast.querySelector('button').onclick=()=>{write(key(storage),before);paint();refresh();toast.hidden=true};
   }
  };
 }
 return card;
}

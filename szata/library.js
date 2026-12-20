export function organizeCard(card,uid,id,data){
 const group=document.createElement('section');
 group.className='folio';
 const players=Object.values(data?.players||{}).filter(player=>player?.profile?.character);
 const reports=players.map(player=>Number(player.report_number)).filter(Number.isFinite);
 group.dataset.report=reports.length?Math.max(...reports):-1;
 const mode=document.createElement('small');
 mode.textContent=players.length>1?'Wieloosobowa':players.length?'Solo':'Brak raportu';
 card.prepend(mode);
 const progress=document.createElement('p');
 progress.className='progress';
 progress.textContent=players.map(player=>[player.report_date,player.report_number!=null?'Raport '+String(player.report_number).replace(/_plus$/,'+'):''].filter(Boolean).join(' · ')).join(' / ');
 const timeline=document.createElement('div');
 timeline.className='timeline';
 const years=players.flatMap(p=>[p.report_date,...(p.volumes||[]).map(v=>v.first),...(p.events||[]).filter(e=>!e.is_test).map(e=>e.date)]).map(d=>Number(String(d).match(/\b\d{3,4}\b/)?.[0])).filter(Number.isFinite);
 if(years.length){
  const first=Math.min(...years),last=Math.max(...years);
  timeline.textContent=first+'  ─  '+(last-first)+' lat historii  ─  '+last;
  card.insertBefore(timeline,card.lastChild);
 }
 const entries=players.reduce((n,p)=>n+(p.events||[]).filter(e=>!e.is_test).length,0);
 const lastSeen=JSON.stringify(['kd-read',uid,id]);
 let seen=0;
 try{seen=Number(localStorage.getItem(lastSeen)||0)}catch{}
 const count=document.createElement('span');
 count.textContent=entries+' wpisów · '+(entries>seen?(entries-seen)+' nowych':'Na bieżąco');
 card.insertBefore(count,card.lastChild);
 card.addEventListener('click',()=>{try{localStorage.setItem(lastSeen,String(entries))}catch{}});
 card.insertBefore(progress,card.lastChild);
 group.append(card);
 for(let i=0;i<4;i++){
  const ornament=document.createElement('img');
  ornament.src='szata/corner.svg';ornament.alt='';ornament.className='corner';
  group.append(ornament);
 }
 for(const [key,label,done] of [['star','☆ Ulubione','★ Ulubione'],['archive','Archiwizuj','Przywróć']]){
  const storage=JSON.stringify(['kd',uid,id,key]);
  const button=document.createElement('button');
  let active=false;
  try{active=localStorage.getItem(storage)==='1'}catch{}
  function render(){
   group.classList.toggle(key,active);
   button.textContent=active?done:label;
   button.setAttribute('aria-pressed',String(active));
  }
  button.onclick=()=>{
   active=!active;
   try{localStorage.setItem(storage,active?'1':'0')}catch{button.title='Zmiana tylko w tej sesji'}
   render();group.dispatchEvent(new Event("reorder",{bubbles:true}));
  };
  render();group.append(button);
 }
 return group;
}

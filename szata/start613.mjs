const query=new URLSearchParams(location.search);

const slot=query.get("slot")==="P2"?"P2":"P1";
const id=query.get('kampania');
const at=s=>document.querySelector(s);
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
function portrait(img,p,key){
 const src=p.portraits?.[key];
 if(/^data:image\/(jpeg|png|webp);base64,/.test(src))img.src=src;
 else img.hidden=true;
}
function tree(p,people,profile){
 const root=at('.tree'),used=new Set();
 root.replaceChildren();
 const members=new Map(people.map(m=>[m.id,m]));
 function draw(m,parent){
  if(!m||used.has(m.id))return;
  const branch=el('div'),pair=el('div');
  parent.append(branch);branch.className='branch';branch.append(pair);pair.className='pair';
  const children=people.filter(c=>c.parents?.includes(m.id));
  const spouse=members.get(m.spouse_id||children.flatMap(c=>c.parents).find(i=>i!==m.id));
  for(const person of [m,spouse]){
   if(!person||used.has(person.id))continue;
   used.add(person.id);
   const item=el('span'),frame=el('figure'),img=el('img');
   item.dataset.id=person.id;
   item.className=person.id===profile.character_id?'king':person.id===profile.heir_id?'heir':person.death?'dead':'relative';
   portrait(img,p,person.id);frame.append(img.hidden?person.name[0]:img);
   const birth=person.birth?.split('.')[0]||'—';
   item.append(frame,el('b',person.name),el('sub',person.death?'† '+birth+'–'+person.death.split('.')[0]:'ur. '+birth));pair.append(item);
  }
  const group=el('div');group.className='children';
  children.forEach(child=>draw(child,group));if(group.childElementCount)branch.append(group);
 }
 for(const v of p.volumes){
  let person=members.get(v.id);const path=new Set();
  while(person&&!path.has(person.id)&&members.has(person.parents?.[0])){path.add(person.id);person=members.get(person.parents[0])}
  draw(person,root);
 }
 people.forEach(m=>draw(m,root));
 at('footer').textContent='† Zmarła osoba · Raport nr '+p.report_number;
 at('.viewport').ariaLabel='Drzewo rodu '+profile.house;
 at('header>a:last-child').href='../portal-5.4/kronika.html?kampania='+id+'&slot='+slot+'&v=6621#home';
}
function render(p,people,cfg){
 const profile=p.profile,domain=p.domain,stats=p.statistics;
 const badgeStyle=el('style');
 badgeStyle.textContent='.person img.family-badge{display:none}@media(max-width:900px){.person:has(.family-badge){position:relative}.person img.family-badge{display:block;position:absolute;right:5px;bottom:5px;width:28px;height:28px;object-fit:contain;clip-path:polygon(0 0,100% 0,95% 70%,50% 100%,5% 70%);border:0}}';
 document.head.append(badgeStyle);
 const name=i=>people.find(m=>m.id===i)?.name;
 const face=at('.face');portrait(face,p,profile.character_id);
 at('.name strong').textContent=cfg.name;at('.name').lastChild.textContent=cfg.title;
 const born=people.find(m=>m.id===profile.character_id)?.birth;
 const years=[born,p.volumes.at(-1).first];
 at('.years').replaceChildren(...years.map((v,i)=>{
  const item=el('span',i?'Na tronie od ':'Ur. ');item.title=v||'';item.append(el('b',v?.match(/\d{3,4}/)?.[0]||'—'));return item
 }));
 at('.hero h1').textContent=profile.primary_title;at('.hero time').textContent=p.report_date+' r.';
 at('.hero small').textContent=profile.character.split(' (')[0].replace(cfg.name,'').trim();
 at('.demoLine').textContent='Kronika rodu '+cfg.gen;
 const values=[domain.realm_count,!p.hasDomain?'—':domain.counties.length,cfg.active,stats.wars_won];
 document.querySelectorAll('.realm .stats b').forEach((b,i)=>b.textContent=values[i]??'—');
 for(const [i,key,label,title] of [[0,profile.character_id,profile.character_id===profile.dynasty_head_id?'Władca · Głowa dynastii':'Władca',cfg.title],[1,profile.heir_id,'Dziedzic',profile.heir]]){
  const card=document.querySelectorAll('.person')[i];
  portrait(card.querySelector('img'),p,key);
  if(i===0 && cfg.crest.startsWith('data:image/png;')){
   const badge=el('img');
   badge.alt='Herb rodu '+cfg.gen;
   badge.src=cfg.crest;
   badge.className='family-badge';
   card.append(badge);
  }
  const titleName=name(key)||title||'—';
  card.querySelector('div').replaceChildren(el('small',label),el('h2',titleName),title===titleName?'':title||'');
 }
 at('.war h2').textContent=cfg.active?'Aktywne wojny · '+cfg.active:'Pokój w państwie';
 if(!p.hasDomain)at('.war p')?.remove();else if(at('.war p'))at('.war p').textContent='Stan na '+p.report_date;
 const link=at('#tree a');
 if(link)link.textContent='Otwórz drzewo rodu '+profile.house+' →';
 if(link)link.href='../portal-2.4/drzewo.html?kampania='+id+'&slot='+slot+'&v=6621#drzewo';
 const recent=at('.events ol');recent.replaceChildren();
 for(const event of p.events.slice(0,5)){
  const li=el('li'),text=el('div');text.append(el('span',event.date),event.chronicle?.title||event.type_label);
  li.append(el('i','❧'),text);recent.append(li)
 }
 at('.lands').replaceChildren(...domain.counties.map(c=>el('div',c.name)));
 const reg=at('.register')||el('div');reg.replaceChildren();
 for(const [title,items] of [['Historia domeny',domain.history],['Historia wasali',domain.vassal_history],['Więźniowie',p.prison_history]]){
  if(!Array.isArray(items))continue;
  const details=el('details'),head=el('summary');head.append(el('em','♜'),el('strong',title),el('span',items.length));details.append(head);
  for(const item of items){
   const line=el('div');line.className='record';
   line.append(el('span',item.date||item.start_date||''),el('b',item.county?.name||item.name||item.title||''),el('div',item.other||item.text||item.kind||''));details.append(line)
  }
  reg.append(details);
 }
 if(!reg.childElementCount)reg.remove();
 const dl=el('dl');at('#all').replaceChildren(el('h2','Pełne dane kampanii'),dl);
 for(const [k,v] of Object.entries({'Raport':p.report_number,'Data':p.report_date,'Władca':profile.character,'Wiara':profile.faith,'Kultura':profile.culture,...stats})){dl.append(el('dt',k),el('dd',v??'—'))}
 at('#counts').textContent=JSON.stringify(stats);
 at('#report').textContent=JSON.stringify({...p,portraits:null,events:null,domain:null});
 at('#records').textContent=JSON.stringify(!p.hasDomain?[]:[[String(p.report_number),slot==='P1'?domain.counties.length:null,slot==='P2'?domain.counties.length:null,p.report_date]]);
}
async function start(){
 if(!/^(?:[0-9]+|[a-f0-9]{32})$/.test(id))throw Error('Nieprawidłowa kampania');
 const data=window.parent===window ? await (await fetch('../../data/kampanie/kd/'+id+'/campaign.json',{cache:'no-store'} )).json() : window.parent.currentCampaign;
 if(data.schema!==2||String(data.campaign.public_id??data.campaign.id)!==id)throw Error('Niezgodny raport');
 const p=structuredClone(data.players[slot]);
 if(!p?.profile?.character)throw Error('Brak raportu gracza '+slot);
 const profile=p.profile;
 profile.house=profile.house||profile.dynasty||data.campaign.name||'—';
 profile.primary_title ||= '—';
 profile.character_id=String(profile.character_id||slot);
 if(profile.heir_id)profile.heir_id=String(profile.heir_id);
 if(profile.dynasty_head_id)profile.dynasty_head_id=String(profile.dynasty_head_id);
 const people=(p.genealogy?.members||[]).map(m=>({...m,id:String(m.id),name:m.name||'—',
    parents:(m.parents||[]).map(String),spouse_id:m.spouse_id?String(m.spouse_id):null}));
 p.statistics??={};
 p.report_number??='—';
 p.hasDomain=Array.isArray(p.domain?.counties);
 p.domain={counties:[],realm_count:p.statistics.realm_counties??'—',...p.domain};
 p.domain.counties??=[];
 p.events=(p.events||[]).filter(e=>!e.is_test);
 p.portraits??={};
 if(!p.volumes?.length){
  // A new campaign can reach Firebase before the archive workflow runs.
  const archive=await (window.parent.volumeArchive ?? fetch('../../data/kampanie/kd/'+id+'/ksiegi.json',{cache:'no-cache',signal:AbortSignal.timeout(6000)})
    .then(r=>r.ok?r.json():null).catch(()=>null));
  const old=archive?.[slot]||[];
  const byId=new Map(p.events.map(e=>[e.event_id,e]));
  for(const v of old)for(const e of v.events||[])if(!e.is_test&&!byId.has(e.event_id))byId.set(e.event_id,e);
  p.events=[...byId.values()];
  p.volumes=old.map(v=>({...v,event_ids:(v.events||[]).filter(e=>!e.is_test).map(e=>e.event_id)}));
  if(!old.length||String(old.at(-1).id)!==profile.character_id)
    p.volumes.push({id:profile.character_id,profile,first:p.report_date,event_ids:[]});
  const assigned=new Set(p.volumes.flatMap(v=>v.event_ids));
  for(const e of p.events)if(!assigned.has(e.event_id))p.volumes.at(-1).event_ids.push(e.event_id);
  p.portraits={...data.players.P1?.portraits,...p.portraits};
 }
 for(const v of p.volumes){
  v.id=String(v.id);
  v.first ||= p.report_date;
  if(!people.some(m=>m.id===v.id))people.push({id:v.id,parents:[],name:v.profile?.character|| (v.id===profile.character_id?profile.character:'—')});
 }
 if(!people.some(m=>m.id===profile.character_id))people.push({id:profile.character_id,name:profile.character,parents:[]});
 const team=Object.values(data.players).filter(r=>r.profile?.character);
 const crests=new Map(await Promise.all(team.map(async player=>{
  const src=await campaignCrest(player,'../../');
  const url=src.startsWith('data:')?src:'../../'+(src||'logo-kronika-dynastii.png');
  return [player,url];
 })));
 const titleCrest=p.title_crest && await campaignCrest({...p,house_crest:p.title_crest},'../../');
 const heraldry=player=>crests.get(player===p?data.players[slot]:player);
 const name=people.find(m=>m.id===profile.character_id).name;
 const stats=p.statistics,year=Number(p.report_date.split(' ').pop());
 const cfg={name,year,solo:team.length===1,slot:slot==="P1"?0:1,players:team.map(t=>({name:t.genealogy?.members?.find(m=>m.id===t.profile.character_id)?.name||t.profile.character,crest:heraldry(t)})),live:true,gen:profile.house,house:profile.house,title:profile.character.split(' (')[0],crest:heraldry(p),active:data.campaign.active_wars?.length??Math.max(0,(stats.wars_started||0)-(stats.wars_ended||0)),stamp:'Raport nr '+p.report_number+'<br>'+p.report_date+' r.'};
 const volumes=Object.create(null),events=new Map(p.events.map(e=>[e.event_id,e]));
 for(const [index,v] of p.volumes.entries()){
  const entries=(v.event_ids||[]).map(key=>events.get(key)).filter(Boolean).map(e=>[e.date||p.report_date,e.chronicle?.title||e.type_label||'',e.chronicle?.text||e.type_label||'']);
  volumes[v.id]={index,number:['I','II','III'][index]||String(index+1),first:v.first,last:v.last||p.report_date,entries};
 }
 const branches=people.filter(m=>m.parents?.includes(p.volumes[0].id)).map(m=>m.id);
 const familyData={people,branches,volumes};
 if(/[<>]/.test(JSON.stringify([cfg.players,people,stats,profile,p.report_date,p.report_number,p.volumes.map(v=>[v.first,v.last]),p.events.map(e=>e.date)])))throw Error('Nieobsługiwany format tekstu');
 for(const img of document.querySelectorAll('img.seal,.arms img,.title img')){if(titleCrest && img.matches('.arms img')){img.src=titleCrest;img.alt='Herb tytułu · '+profile.primary_title;continue}
 img.src=cfg.crest;img.alt=cfg.crest.includes('logo-')?'Kronika Dynastii':'Herb rodu '+cfg.gen}
 for(const a of document.querySelectorAll('a[href="#home"]')){
  for(const field of ['title','aria-label'])if(a.hasAttribute(field))a.setAttribute(field,'Informacje o państwie');
  if(a.querySelector('span'))a.querySelector('span').textContent='Informacje o państwie';
 }
 if(at('.profile')){
  at('.profile').dataset.rank=/^Król/.test(profile.character)?'king':'chief';
  const label=at('.name small');
  const showName=names=>{label.textContent=names[slot]||'Gracz '+slot};
  showName({});
  import('../../nazwa-gracza.mjs?v=6620').then(({observePlayer})=>observePlayer(
   ()=>({campaignId:id,participants:data.profile_participants}),showName
  )).catch(()=>console.warn('Nie udało się potwierdzić nazwy gracza'));
 }
 if(at('.title h1'))at('.title h1').textContent='Ród '+profile.house;
 Object.assign(window,{cfg,campaignId:id,familyData});
 for(const a of document.querySelectorAll('header a[href*="index.html"]'))a.target='_top';
 document.title='Kronika rodu '+profile.house;
 if(at('.tree'))tree(p,people,profile);else render(p,people,cfg);
 document.body.hidden=false;
 // Fetch together, but retain document order for dependent classic scripts.
 const pending=[];
 for(const placeholder of document.querySelectorAll('script[data-file]')){
  const file=placeholder.dataset.file,base=file.split('/').pop().split('.')[0];
  if(base==='zmiany'&&!p.hasDomain){
   at('#zmiany')?.remove();
   placeholder.remove();
   continue;
  }
  const script=el('script');Object.assign(script.dataset,placeholder.dataset);
  script.src=['players','read','panel','karta','menu','balance','history'].includes(base)?'../../szata/'+base+'613.js?v=6618':file+'?v=6618';
  script.async=false;
  pending.push(new Promise((ok,fail)=>{
   script.onload=ok;
   script.onerror=()=>fail(Error('Nie udało się wczytać modułu '+base));
   placeholder.replaceWith(script);
  }));
 }
 await Promise.all(pending);
 document.body.dataset.ready=String(data.players[slot].report_number);
}
start().catch(e=>{document.body.hidden=false;document.body.replaceChildren(el('p',e.message));console.error(e)});

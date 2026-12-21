const query=new URLSearchParams(location.search);
const legacy=id=>id==='10'||id==='e5101ed4706d4f109b91f02170d44a21';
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
 at('header>a:last-child').href='../portal-5.4/kronika.html?kampania='+id+'&slot='+slot+'#home';
}
function render(p,people,cfg){
 const profile=p.profile,domain=p.domain,stats=p.statistics;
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
 const values=[domain.realm_count,legacy(id)?'—':domain.counties.length,cfg.active,stats.wars_won];
 document.querySelectorAll('.realm .stats b').forEach((b,i)=>b.textContent=values[i]??'—');
 for(const [i,key,label,title] of [[0,profile.character_id,profile.character_id===profile.dynasty_head_id?'Władca · Głowa dynastii':'Władca',cfg.title],[1,profile.heir_id,'Dziedzic',profile.heir]]){
  const card=document.querySelectorAll('.person')[i];
  portrait(card.querySelector('img'),p,key);
  const titleName=name(key)||title||'—';
  card.querySelector('div').replaceChildren(el('small',label),el('h2',titleName),title===titleName?'':title||'');
 }
 at('.war h2').textContent=cfg.active?'Aktywne wojny · '+cfg.active:'Pokój w królestwie';
 if(id==='10')at('.war p')?.remove();else if(at('.war p'))at('.war p').textContent='Stan na '+p.report_date;
 const link=at('#tree a');
 if(link)link.href='../portal-2.4/drzewo.html?kampania='+id+'&slot='+slot+'#drzewo';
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
 at('#records').textContent=JSON.stringify(legacy(id)?[]:[[String(p.report_number),domain.counties.length,null,p.report_date]]);
}
async function start(){
 if(!/^(?:10|[a-f0-9]{32})$/.test(id))throw Error('Nieprawidłowa kampania');
 const archive=legacy(id) ? window.parent.volumeArchive ?? fetch('../../data/kampanie/kd/'+id+'/ksiegi.json',{cache:'no-cache',signal:AbortSignal.timeout(12000)})
  .then(r=>r.ok?r.json():null).catch(()=>null) : null;
 const data=window.parent===window ? await (await fetch('../../data/kampanie/kd/'+id+'/campaign.json',{cache:'no-store'} )).json() : window.parent.currentCampaign;
 if(data.schema!==2||String(data.campaign.public_id??data.campaign.id)!==id)throw Error('Niezgodny raport');
 const p=structuredClone(data.players[slot]),profile=p.profile,people=p.genealogy.members;
 const team=Object.values(data.players).filter(r=>r.profile?.character);
 const heraldry=player=>player.profile.house==='Ślężan'?'../../heraldry/dynastia-slezanie.png':player.house_crest?.design==='piast-eagle-red'?'../portal-1.1/piast-eagle-red.png':'../../logo-kronika-dynastii.png';
 if(legacy(id)){
  const arch=await archive;
  if(!Array.isArray(arch?.[slot]))throw Error('Nie udało się odczytać ksiąg. Odśwież stronę.');
  p.events=arch[slot].flatMap(v=>v.events).reverse();
  p.volumes=arch[slot].map(v=>({...v,event_ids:v.events.map(e=>e.event_id)}));
  p.portraits={...data.players.P1.portraits,...p.portraits};
  p.domain??={counties:[],realm_count:p.statistics.realm_counties??'—'};
 }
 if(!legacy(id)&&p.house_crest?.design!=='piast-eagle-red')throw Error('Podgląd dotyczy Piastów P1');
 const name=people.find(m=>m.id===profile.character_id).name;
 const stats=p.statistics,year=Number(p.report_date.split(' ').pop());
 const cfg={name,year,solo:team.length===1,slot:slot==="P1"?0:1,players:team.map(t=>({name:t.genealogy.members.find(m=>m.id===t.profile.character_id)?.name||t.profile.character,crest:heraldry(t)})),piast:true,gen:profile.house,house:profile.house,title:profile.character.split(' (')[0],crest:heraldry(p),active:data.campaign.active_wars?.length??Math.max(0,(stats.wars_started||0)-(stats.wars_ended||0)),stamp:'Raport nr '+p.report_number+'<br>'+p.report_date+' r.'};
 const volumes={},events=new Map(p.events.map(e=>[e.event_id,e]));
 for(const [index,v] of p.volumes.entries()){
  const entries=v.event_ids.map(key=>events.get(key)).map(e=>[e.date,e.chronicle?.title||e.type_label,e.chronicle?.text||e.type_label]);
  volumes[v.id]={index,number:['I','II','III'][index]||String(index+1),first:v.first,last:v.last||p.report_date,entries};
 }
 const branches=people.filter(m=>m.parents?.includes(p.volumes[0].id)).map(m=>m.id);
 const familyData={people,branches,volumes};
 if(/[<>]/.test(JSON.stringify([people,stats,profile,p.report_date,p.report_number,cfg.players,p.volumes.map(v=>[v.first,v.last]),p.events.map(e=>e.date)])))throw Error('Nieobsługiwany format tekstu');
 for(const img of document.querySelectorAll('img.seal,.arms img,.title img')){img.src=cfg.crest;img.alt=cfg.crest.includes('logo-')?'Kronika Dynastii':'Herb rodu '+cfg.gen}
 if(at('.profile')){at('.profile').dataset.rank=/^Król/.test(profile.character)?'king':'chief';at('.name small').textContent='Gracz '+slot}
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
  if(base==='zmiany'&&legacy(id)){
   at('#zmiany')?.remove();
   placeholder.remove();
   continue;
  }
  const script=el('script');Object.assign(script.dataset,placeholder.dataset);
  script.src=['players','read','panel','karta','menu','balance','history'].includes(base)?'../../szata/'+base+'613.js':file;
  script.async=false;
  pending.push(new Promise((ok,fail)=>{
   script.onload=ok;
   script.onerror=()=>fail(Error('Nie udało się wczytać modułu '+base));
   placeholder.replaceWith(script);
  }));
 }
 await Promise.all(pending);
 document.body.dataset.ready=p.report_number;
}
start().catch(e=>{document.body.hidden=false;document.body.replaceChildren(el('p',e.message));console.error(e)});

function campaignSlots(data) {
  return Object.entries(data?.players || {}).filter(([,player]) => player?.profile?.character);
}

function campaignCard(campaign,data) {
  const link=document.createElement('a');
  link.className='campaign-card';
  link.href='ksiega.html?kampania='+encodeURIComponent(campaign.slug);
  const heading=document.createElement('h3');
  heading.textContent=campaign.title;
  link.append(heading);
  for(const [slot,player] of campaignSlots(data)){
    const row=document.createElement('div');
    const portrait=player.portraits?.[player.profile.character_id];
    if(portrait){
      const img=document.createElement('img');
      img.src=portrait; img.alt=''; img.width=56; img.height=68;
      img.style.objectFit='cover'; row.append(img);
    }
    row.append(' '+slot+' · '+player.profile.character);
    link.append(row);
  }
  link.append('Otwórz kronikę');
  return link;
}

async function loadBookCampaign(players,reports){
  const slug=new URLSearchParams(location.search).get('kampania');
  const campaign=(await loadCampaignCatalog()).find(entry=>entry.slug===slug);
  if(!campaign) throw Error('Brak kampanii');
  const version='?v='+Date.now();
  const response=await fetch(campaign.file+version,{cache:'no-store'});
  if(!response.ok) throw Error('Brak raportu');
  const data=await response.json();
  if(data.schema!==2 || campaignKey(data)!==String(campaign.id)) throw Error('Inna kampania');
  document.title=campaign.title+' · Kronika Dynastii';
  document.querySelector('.banner h1').textContent=campaign.title;
  document.querySelector('#full-report').href='kronika.html?kampania='+encodeURIComponent(slug);
  const archivePath=campaign.file.replace(/campaign\.json$/, 'ksiegi.json');
  const archiveUrl=location.hostname==='kronika-dynastii.github.io'
    ? 'https://raw.githubusercontent.com/kronika-dynastii/kronika-dynastii.github.io/main/'+new URL(archivePath,location.href).pathname.slice(1)
    : archivePath;
  let archiveResponse;
  try {
    archiveResponse=await fetch(archiveUrl+version,{cache:'no-store'});
    if(!archiveResponse.ok)throw Error('Archiwum niedostępne');
  }catch{
    archiveResponse=await fetch(archivePath+version,{cache:'no-store'});
  }
  if(!archiveResponse.ok && archiveResponse.status!==404)throw Error('Nie udało się odczytać półki');
  const archive=archiveResponse.ok?await archiveResponse.json():{};
  const campaignPortraits=Object.assign({},...campaignSlots(data).map(([,player])=>player.portraits||{}));
  for(const [slot,player] of campaignSlots(data)){
    const p=player.profile, pics={...campaignPortraits,...player.portraits};
    const member=player.genealogy?.members?.find(m=>String(m.id)===String(p.character_id));
    const knownCrest={'Ślężan':'slezanie','Wiślan':'wislanie','Łęczycy':'leczyca'}[p.house];
    players[slot]={name:member?.name || p.character,title:p.character,realm:p.primary_title,
      house:p.house||p.dynasty,faith:p.faith,culture:p.culture,date:player.report_date,
      portrait:pics[p.character_id],crest:knownCrest?'heraldry/dynastia-'+knownCrest+'.png':'',heir:p.heir||'Brak danych'};
    const sameHead=p.character_id && p.dynasty_head_id
      ? String(p.character_id)===String(p.dynasty_head_id)
      : Boolean(p.character && p.dynasty_head && p.character.trim()===p.dynasty_head.trim());
    const volumes=archive[slot]||[];
    const id=String(p.character_id||p.character);
    let current=volumes.at(-1);
    if(!current || current.id!==id){
      current={id,first:player.report_date,events:[]};volumes.push(current);
    }
    Object.assign(current,{profile:p,last:player.report_date});
    const seen=new Set(volumes.flatMap(v=>v.events.map(e=>e.event_id)));
    for(const e of player.events||[])if(!seen.has(e.event_id)){current.events.push(e);seen.add(e.event_id);}
    reports[slot]={volumes,sameHead,head:p.dynasty_head||'Brak danych',headPhoto:pics[p.dynasty_head_id],
      heirPhoto:pics[p.heir_id],events:volumes.flatMap(v=>v.events).filter(e=>!e.is_test),wars:player.active_wars ?? data.campaign.active_wars,
      portraits:pics,members:player.genealogy?.members||[],report:player.report_number,stats:player.statistics||{}};
  }
  const slots=Object.keys(players);
  if(!slots.length)throw Error('Brak raportu gracza');
  document.querySelector('.player-picker').hidden=slots.length<2;
  return slots[0].slice(1);
}


function campaignSlots(data) {
  return Object.entries(data?.players || {}).filter(([,player]) => player?.profile?.character);
}

function campaignCard(campaign,data,names={}) {
  const link=document.createElement('a');
  link.className='campaign-card';
  link.href='ksiega.html?kampania='+encodeURIComponent(campaign.slug);
  const heading=document.createElement('h3');
  heading.textContent=campaign.title;
  link.append(heading);
  for(const [slot,player] of campaignSlots(data)){
    const row=document.createElement('div');
    const id=player.profile.character_id;
    const portrait=id && (player.portraits?.[id] || campaignSlots(data).map(([,other])=>other.portraits?.[id]).find(Boolean));
    if(portrait){
      const img=document.createElement('img');
      img.src=portrait; img.alt=''; img.width=56; img.height=68;
      img.style.objectFit='cover'; row.append(img);
    }
    row.append(' '+(names[slot]||slot)+' · '+player.profile.character);
    link.append(row);
  }
  link.append('Otwórz kronikę');
  return link;
}

async function campaignCrest(player,base='') {
  const design = player.house_crest;
  if(typeof design?.png==='string' && design.png.length<100000 &&
      /^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(design.png))
    return 'data:image/png;base64,'+design.png;
  const house = player.profile.house || player.profile.dynasty;
  if (design?.design === 'piast-eagle-red') return 'heraldry/piast-eagle-red.png';
  if (design === 'rurikid-blue-yellow') return 'herb-rurykowicz.png';
  if (design == null) {
    const historic = new Map([['Ślężan','slezanie'],['Wiślan','wislanie'],['Łęczycy','leczyca']]);
    if (historic.has(house)) return 'heraldry/dynastia-'+historic.get(house)+'.png';
    if (['Rurykowicz','Rurikid'].includes(house)) return 'herb-rurykowicz.png';
    return '';
  }
  const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  if (!color(design.background)) return '';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (design.emblem) {
    const masks = ['ce_rurikid','ce_ordinary_chevron_3','ce_ordinary_cross_5',
                   'ce_ordinary_cross_4','ce_ordinary_bend_sinister_5'];
    if (!masks.includes(design.emblem) || !color(design.foreground)) return '';
    const img = new Image();
    img.src = base+'heraldry/'+design.emblem+'.png';
    try { await img.decode(); } catch { return ''; }
    ctx.drawImage(img, 0, 0, 256, 256);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = design.foreground;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'destination-over';
  }
  ctx.fillStyle = design.background;
  ctx.fillRect(0, 0, 256, 256);
  return canvas.toDataURL();
}

async function loadBookCampaign(players,reports,live){
  const slug=new URLSearchParams(location.search).get('kampania');
  const campaign=(live ? KD_LIBRARY : await loadCampaignCatalog()).find(entry=>entry.slug===slug);
  if(!campaign) throw Error('Brak kampanii');
  const version='?v='+Date.now();
  const data=live && recentReports.get(campaign.id)===live ? live : await loadCurrentReport(campaign);
  document.title=campaign.title+' · Kronika Dynastii';
  document.querySelector('.banner h1').textContent=campaign.title;
  document.querySelector('#full-report').href='kronika.html?kampania='+encodeURIComponent(slug);
  let archive={};
  if(campaignSlots(data).some(([,player])=>!player.volumes?.length)){
    const archivePath=campaign.file.replace(/campaign\.json$/, 'ksiegi.json');
    const archiveUrl=location.hostname==='kronika-dynastii.github.io'
      ? 'https://raw.githubusercontent.com/kronika-dynastii/kronika-dynastii.github.io/main/'+new URL(archivePath,location.href).pathname.slice(1)
      : archivePath;
    let archiveResponse;
    try {
      archiveResponse=await fetch(archiveUrl+version,{cache:'no-store',signal:AbortSignal.timeout(20000)});
      if(!archiveResponse.ok)throw Error('Archiwum niedostępne');
    }catch{
      archiveResponse=await fetch(archivePath+version,{cache:'no-store',signal:AbortSignal.timeout(20000)});
    }
    if(!archiveResponse.ok && archiveResponse.status!==404)throw Error('Nie udało się odczytać półki');
    archive=archiveResponse.ok?await archiveResponse.json():{};
  }
  const campaignPortraits=Object.assign({},...campaignSlots(data).map(([,player])=>player.portraits||{}));
  for(const [slot,player] of campaignSlots(data)){
    const p=player.profile, pics={...campaignPortraits,...player.portraits};
    const member=player.genealogy?.members?.find(m=>String(m.id)===String(p.character_id));
    const crest = await campaignCrest(player);
    players[slot]={name:member?.name || p.character,title:p.character,realm:p.primary_title,
      house:p.house||p.dynasty,faith:p.faith,culture:p.culture,date:player.report_date,
      portrait:pics[p.character_id],crest,heir:p.heir||'Brak danych'};
    const sameHead=p.character_id && p.dynasty_head_id
      ? String(p.character_id)===String(p.dynasty_head_id)
      : Boolean(p.character && p.dynasty_head && p.character.trim()===p.dynasty_head.trim());
    const index=new Map((player.events||[]).filter(e=>e.event_id).map(e=>[e.event_id,e]));
    const volumes=player.volumes?.length ? player.volumes.map(v=>({
      ...v,events:v.event_ids.map(key=>index.get(key)).filter(Boolean)
    })) : archive[slot]||[];
    const id=String(p.character_id||p.character);
    let current=volumes.at(-1);
    if(!current || current.id!==id){
      current={id,first:player.report_date,events:[]};volumes.push(current);
    }
    Object.assign(current,{profile:p,last:player.report_date});
    // Update corrected events in their original volume, including after succession.
    const fixes=new Map((player.events||[]).filter(e=>(e.war || e.marriage || e.birth || e.prison || e.grant || e.revocation || e.title_detail) && e.event_id && !e.is_test)
      .map(e=>[e.event_id,e]));
    for(const volume of volumes){
      volume.events=volume.events.map(event=>{
        const fix=fixes.get(event.event_id);
        return fix && event.type===fix.type && [fix.source_date,fix.date].includes(event.date)
          ? {...event,...fix} : event;
      });
    }
    const seen=new Set(volumes.flatMap(v=>v.events.map(e=>e.event_id)));
    for(const e of player.events||[])if(!seen.has(e.event_id)){current.events.push(e);seen.add(e.event_id);}
    reports[slot]={previous:player.previous_report_number,changes:player.changes,localOnly:!data.campaign.public_id && location.hostname==='127.0.0.1',campaignId:String(campaign.id),participants:data.profile_participants||[],law:player.succession_law,prison:player.prison_history,domain:player.domain?.holder===p.character_id?player.domain:null,volumes,sameHead,head:p.dynasty_head||'Brak danych',headPhoto:pics[p.dynasty_head_id],
      heirPhoto:pics[p.heir_id],events:volumes.flatMap(v=>v.events).filter(e=>!e.is_test),wars:player.active_wars ?? data.campaign.active_wars,
      portraits:pics,members:player.genealogy?.members||[],report:player.report_number,stats:player.statistics||{}};
  }
  const slots=Object.keys(players);
  if(!slots.length)throw Error('Brak raportu gracza');
  document.querySelector('.player-picker').hidden=slots.length<2;
  return slots[0].slice(1);
}


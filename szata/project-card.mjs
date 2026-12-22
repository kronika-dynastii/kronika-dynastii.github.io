export function projectCard(id,data,archive={}){
  const players={},years=[];
  let entries=0;
  for(const [slot,p] of Object.entries(data.players)){
    if(!p.profile?.character)continue;
    const {character,character_id,primary_title,house,dynasty}=p.profile;
    const {report_number,report_date,house_crest}=p;
    const name=p.genealogy?.members?.find(m=>String(m.id)===String(character_id))?.name;
    const portrait=Object.values(data.players).map(other=>other.portraits?.[character_id]).find(Boolean);
    const volumes=p.volumes?.length?p.volumes:archive[slot]||[];
    const events=[...(p.events||[]),...volumes.flatMap(v=>v.events||[])].filter(e=>!e.is_test);
    entries+=new Set(events.map(e=>e.event_id||e)).size;
    for(const date of [report_date,...volumes.map(v=>v.first),...events.map(e=>e.date)]){
      const year=Number(String(date).match(/\b\d{3,4}\b/)?.[0]);
      if(year)years.push(year);
    }
    players[slot]={report_number,report_date,house_crest,profile:{character,character_id,primary_title,house,dynasty},
      genealogy:{members:name?[{id:character_id,name}]:[]},portraits:portrait?{[character_id]:portrait}:{},
      hasVolumes:!!p.volumes?.length};
  }
  return {campaign:{id},players,summary:{entries,years:years.length?[Math.min(...years),Math.max(...years)]:[]},
    profile_participants:(data.profile_participants||[]).map(({slot,nonce,proof})=>({slot,nonce,proof}))};
}

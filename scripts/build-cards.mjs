import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const read = file=>JSON.parse(readFileSync(file,'utf8'));
const cards={};
for(const entry of read('data/katalog.json')){
  const {id,file}=entry;
  if(!/^(?:[0-9]+|[a-f0-9]{32})$/.test(id)||file!=='data/kampanie/kd/'+id+'/campaign.json') throw Error('Invalid path');
  const data=read(file);
  if(data.schema!==2||String(data.campaign.public_id??data.campaign.id)!==id) throw Error('Wrong campaign');
  const path=file.replace('campaign.json','ksiegi.json');
  const archive=existsSync(path)?read(path):{};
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
  cards[id]={campaign:{id},players,summary:{entries,years:years.length?[Math.min(...years),Math.max(...years)]:[]},
    profile_participants:(data.profile_participants||[]).map(({slot,nonce,proof})=>({slot,nonce,proof}))};
}
writeFileSync('data/karty.json',JSON.stringify({version:1,cards})+'\n');

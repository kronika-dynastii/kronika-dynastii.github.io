import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {projectCard} from '../szata/project-card.mjs';
const read = file=>JSON.parse(readFileSync(file,'utf8'));
const cards={};
for(const entry of read('data/katalog.json')){
  const {id,file}=entry;
  if(!/^(?:[0-9]+|[a-f0-9]{32})$/.test(id)||file!=='data/kampanie/kd/'+id+'/campaign.json') throw Error('Invalid path');
  const data=read(file);
  if(data.schema!==2||String(data.campaign.public_id??data.campaign.id)!==id) throw Error('Wrong campaign');
  const path=file.replace('campaign.json','ksiegi.json');
  const archive=existsSync(path)?read(path):{};
  cards[id]=projectCard(id,data,archive);
}
writeFileSync('data/karty.json',JSON.stringify({version:1,cards})+'\n');

import {readFile} from 'node:fs/promises';
import {pairingCode,matchesProfile} from '../profil-analyzera.mjs';
import {friendCode} from '../profil-gracza.mjs';

export async function resolveHost(id, report, uids) {
  if (report.schema !== 2 || String(report.campaign.public_id ?? report.campaign.id) !== String(id)) throw Error('Niezgodny raport');
  const entries = report.profile_participants ?? [];
  const hosts = entries.filter(row=>row.slot === 'P1');
  for (const uid of uids) {
    if (await matchesProfile(await pairingCode(uid),hosts)) {
      return {host:(await friendCode(uid)).slice(3).replaceAll('-','').toLowerCase(),available:!entries.some(row=>row.slot === 'P2')};
    }
  }
  return null;
}

if (process.argv[1]?.endsWith('sync-campaign-hosts.mjs')) {
  const project = 'kronika-dynastii';
  const headers = {Authorization:'Bearer '+process.env.GOOGLE_ACCESS_TOKEN,'Content-Type':'application/json'};
  async function api(url,options={}) {
    const res = await fetch(url,{headers,...options});
    if (res.status === 404 && options.method === 'DELETE') return;
    if (!res.ok) throw Error('Google API HTTP '+res.status);
    return res.status === 204 ? {} : res.json();
  }
  const uids=[];
  let page='';
  do {
    const url=new URL('https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/campaignHostProfiles');
    url.searchParams.set('pageSize','1000');
    if (page) url.searchParams.set('pageToken',page);
    const data=await api(url);
    uids.push(...(data.documents || []).map(doc=>doc.name.split('/').pop()));
    page=data.nextPageToken;
  } while(page);
  for (const c of JSON.parse(await readFile('data/katalog.json','utf8'))) {
    const report=JSON.parse(await readFile(c.file,'utf8'));
    const host=await resolveHost(c.id,report,uids);
    const url='https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/campaignHosts/'+encodeURIComponent(c.id);
    if (!host) await api(url,{method:'DELETE'});
    else await api(url,{method:'PATCH',body:JSON.stringify({fields:{host:{stringValue:host.host},available:{booleanValue:host.available}}})});
  }
}

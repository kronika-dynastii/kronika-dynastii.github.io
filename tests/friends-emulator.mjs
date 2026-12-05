import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { friendCode } from '../profil-gracza.mjs';

const project = 'demo-kronika';
const root = 'http://127.0.0.1:8397/v1/projects/' + project + '/databases/(default)/documents';
async function account(name) {
  const uid = randomUUID();
  const code = (await friendCode(uid)).slice(3).replaceAll('-','').toLowerCase();
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const now = Math.floor(Date.now()/1000);
  const claims = {sub:uid,user_id:uid,iat:now,exp:now+3600,aud:project,iss:'https://securetoken.google.com/'+project,firebase:{sign_in_provider:'password'}};
  const token = encode({alg:'none',typ:'JWT'})+'.'+encode(claims)+'.';
  return {name,code,token};
}
async function request(who,path,method,body,expected=200) {
  const res = await fetch(root+path,{method,headers:{Authorization:'Bearer '+who.token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data = await res.json();
  assert.equal(res.status,expected,JSON.stringify(data));
  return data;
}
const fields = obj => ({fields:Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,{stringValue:v}]))});
const a=await account('A'), b=await account('B'), outsider=await account('C');
for (const u of [a,b]) await request(u,'/friendDirectory/'+u.code,'PATCH',fields({name:u.name}));
const path='/friendships/'+[a.code,b.code].sort().join('_');
const invite={sender:a.code,recipient:b.code,senderName:a.name,recipientName:b.name,state:'pending'};
await request(a,path,'PATCH',fields(invite));
await request(a,path,'PATCH',fields({...invite,state:'accepted'}),403);
await request(outsider,path,'GET',undefined,403);
await request(b,path,'DELETE');
await request(a,path,'PATCH',fields(invite));
await request(b,path,'PATCH',fields({...invite,state:'accepted'}));
for(const [user,field,other] of [[a,'sender',b],[b,'recipient',a]]) {
  const rows=await request(user,':runQuery','POST',{structuredQuery:{from:[{collectionId:'friendships'}],where:{fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:{stringValue:user.code}}}}});
  const friends=rows.map(r=>r.document?.fields).filter(x=>x?.state.stringValue==='accepted');
  assert.equal(friends.length,1);
  assert.equal(friends[0][field==='sender'?'recipientName':'senderName'].stringValue,other.name);
}
console.log('PASS: odrzucenie, ponowne zaproszenie, akceptacja i dwie listy znajomych. Nadawca nie może sam zaakceptować; osoba trzecia nie ma dostępu.');

const campaign = randomUUID();
const hosts = '/campaignHosts/'+campaign, seat = '/campaignSeats/'+campaign;
const grant = {fields:{host:{stringValue:a.code},available:{booleanValue:true}}};
await request(a,hosts,'PATCH',grant,403);
await request({token:'owner'},hosts,'PATCH',grant);
const pending={sender:a.code,recipient:b.code,state:'pending'};
await request(b,seat,'PATCH',fields({...pending,sender:b.code,recipient:a.code}),403);
await request(a,seat,'PATCH',fields({...pending,recipient:outsider.code}),403);
await request(a,seat,'PATCH',fields(pending));
await request(a,seat,'PATCH',fields({...pending,state:'accepted'}),403);
await request(b,seat,'DELETE');
await request(a,seat,'PATCH',fields(pending));
await request(b,seat,'PATCH',fields({...pending,state:'accepted'}));
await request(outsider,seat,'GET',undefined,403);
for(const [player,group,field] of [[a,'campaignHosts','host'],[b,'campaignSeats','recipient']]) {
  const rows=await request(player,':runQuery','POST',{structuredQuery:{from:[{collectionId:group}],where:{fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:{stringValue:player.code}}}}});
  const entries=rows.filter(row=>row.document && (field==='host' || row.document.fields.state.stringValue==='accepted'));
  assert.deepEqual(entries.map(row=>row.document.name.split('/').pop()),[campaign]);
}
console.log('PASS: P1 i P2 widzą ten sam identyfikator kampanii; sprawdzono odrzucenie i ochronę miejsca P2.');

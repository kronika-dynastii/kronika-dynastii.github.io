import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validCard,remember,cached,fetchCards} from '../szata/cards.mjs';
const catalog=JSON.parse(readFileSync('data/katalog.json','utf8'));
const cards=JSON.parse(readFileSync('data/karty.json','utf8')).cards;
let bytes=0;
for(const c of catalog){
  const card=cards[c.id];
  assert.ok(validCard(card,c.id));
  assert.ok(!validCard(card,'invalid'));
  assert.ok(!validCard({...card,summary:{entries:-1,years:[]}},c.id));
  const source=readFileSync(c.file,'utf8');
  bytes+=source.length;
  const report=JSON.parse(source);
  for(const [slot,p] of Object.entries(card.players)){
    assert.equal(p.report_number,report.players[slot].report_number);
    assert.equal(p.profile.character,report.players[slot].profile.character);
    assert.ok(!p.events&&!p.volumes&&!p.prison_history);
  }
}
assert.ok(JSON.stringify(cards).length<bytes);
let stored=null;
globalThis.sessionStorage={getItem:()=>stored,setItem:(k,v)=>{stored=v},removeItem:()=>{stored=null}};
remember('A',catalog,cards);
assert.deepEqual(cached('A').cards,cards);
assert.equal(cached('B'),undefined);
stored=JSON.stringify({...JSON.parse(stored),time:Date.now()-301000});
assert.equal(cached('A'),undefined);
remember(null);
assert.equal(stored,null);
globalThis.location={hostname:'kronika-dynastii.github.io'};
let reads=0;
globalThis.fetch=async url=>{
  reads++;
  if(url.startsWith('https:')) throw Error('offline');
  return {ok:true,json:async()=>({version:1,cards})};
};
assert.equal(await fetchCards(true),cards);
assert.equal(reads,2);
globalThis.fetch=async()=>({ok:false});
assert.deepEqual(await fetchCards(),{});
console.log('PASS library: compact cards, account isolation, expiration, logout, fallback');

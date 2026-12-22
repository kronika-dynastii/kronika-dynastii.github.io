import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const window = new EventTarget(), document = new EventTarget(), reader = new EventTarget();
let tick, delay, calls = 0;
const watch = runInNewContext(readFileSync('biblioteka.js', 'utf8') + '\nwatchReports', {
  window, document, console,
  setTimeout(fn, ms) { tick = fn; delay = ms; return 1; },
  clearTimeout() { tick = null; }
});
const stop = watch(() => calls++, reader);
assert.equal(delay,10000);
await tick();
assert.equal(calls,1);
reader.open = true;
await tick();
assert.equal(calls,1);
reader.open = false;
document.hidden = true;
reader.dispatchEvent(new Event('close'));
await Promise.resolve();
assert.equal(delay,30000);
assert.equal(calls,2);
document.hidden = false;
document.dispatchEvent(new Event('visibilitychange'));
window.dispatchEvent(new Event('focus'));
await Promise.resolve();
assert.equal(calls,3);
stop();
window.dispatchEvent(new Event('focus'));
assert.equal(calls,3);
assert.equal(tick,null);

const campaign = {id:'13',file:'data/kampanie/kd/13/campaign.json'};
let callsTo = [], unavailable = false, number = 71;
const load = runInNewContext(readFileSync('biblioteka.js','utf8')+'\nloadCurrentReport', {
  performance, location:{hostname:'kronika-dynastii.github.io'}, AbortSignal,
  fetch: async url => {
    callsTo.push(url);
    const raw = url.startsWith('https://raw.githubusercontent.com/');
    if (raw && unavailable) throw Error('offline');
    return {ok:true,json:async()=>({schema:2,campaign:{id:13},players:{P1:{report_number:raw?72:number}}})};
  }
});
const report = async()=> (await load(campaign)).players.P1.report_number;
assert.equal(await report(),72);
assert.equal(callsTo.length,2);
assert.ok(callsTo.some(url=>url.startsWith('https://raw.githubusercontent.com/')));
unavailable = true;
assert.equal(await report(),72);
assert.ok(callsTo.at(-2).startsWith(campaign.file+'?'));
number = 73;
assert.equal(await report(),73);
await assert.rejects(load({...campaign,id:'14'}));
unavailable = false;
assert.equal(await report(),73);

number = 74;
assert.equal(await report(),74);
number = 71;
assert.equal(await report(),74);

const sync = runInNewContext(readFileSync('biblioteka.js','utf8')+'\n({acceptLive,loadCurrentReport})', {
  performance, location:{hostname:'localhost'}, AbortSignal,
  fetch:async()=>({ok:true,json:async()=>({schema:2,campaign:{id:13},players:{P1:{report_number:74}}})})
});
const live = (p1,p2)=>({schema:2,campaign:{id:13},players:{P1:{report_number:p1},P2:{report_number:p2}}});
assert.ok(sync.acceptLive('13',live(75,3)));
assert.equal(sync.acceptLive('13',live(76,2)),false);
assert.equal(sync.acceptLive('13',live(74,4)),false);
assert.equal((await sync.loadCurrentReport(campaign)).players.P1.report_number,75);

// CK3 used a capped counter for older multiplayer reports.
let legacyNumber='26_plus';
const legacy = runInNewContext(readFileSync('biblioteka.js','utf8')+'\n({acceptLive,loadCurrentReport})', {
  performance, location:{hostname:'localhost'}, AbortSignal,
  fetch:async()=>({ok:true,json:async()=>live(85,legacyNumber)})
});
assert.equal((await legacy.loadCurrentReport(campaign)).players.P2.report_number,'26_plus');
assert.equal(legacy.acceptLive('13',live(86,25)),false);
assert.equal(legacy.acceptLive('13',live(86,26)),false);
assert.equal(legacy.acceptLive('13',live(86,'26_bad')),false);
legacyNumber='26_bad';
assert.equal((await legacy.loadCurrentReport(campaign)).players.P2.report_number,'26_plus');
assert.ok(legacy.acceptLive('13',live(86,27)));
let offline=false;
const rescue=runInNewContext(readFileSync('biblioteka.js','utf8')+'\nloadCurrentReport',{
  performance, location:{hostname:'kronika-dynastii.github.io'}, AbortSignal,
  fetch:async url=>{
    if(offline || url!==campaign.file) throw Error('offline');
    return {ok:true,json:async()=>live(85,'26_plus')};
  }
});
assert.equal((await rescue(campaign)).players.P2.report_number,'26_plus');
offline=true;
assert.equal((await rescue(campaign)).players.P1.report_number,85);

// The preload must use the same path validation as refresh and never mask failures.
{
  let reads = 0;
  const entry = {id:'10',slug:'test',title:'Test',file:'data/kampanie/kd/10/campaign.json'};
  const response = item => ({ok:true,json:async()=>[item]});
  const catalog = runInNewContext(readFileSync('biblioteka.js','utf8')+'\nloadCampaignCatalog',{
    AbortSignal,fetch:async()=>{reads++;return response(entry);}
  });
  assert.equal((await catalog(Promise.resolve(response(entry))))[0].id,'10');
  assert.equal(reads,0);
  await assert.rejects(catalog(Promise.resolve(response({...entry,file:'wrong'}))),/katalog/);
  await catalog(Promise.resolve(null));
  await catalog(Promise.resolve({ok:false}));
  await catalog();
  assert.equal(reads,3);
}

// A slow mirror must not hold up the initial library, but can carry a newer report.
{
  for (const slowRaw of [true,false]) {
    let release,preview;
    const slow = new Promise(resolve=>{release=resolve;});
    const loader = runInNewContext(readFileSync('biblioteka.js','utf8')+'\nloadCurrentReport',{
      performance,AbortSignal,location:{hostname:'kronika-dynastii.github.io'},
      fetch:async url=>({ok:true,json:async()=>url.startsWith('https:')===slowRaw ? slow : live(85,'26_plus')})
    });
    const final=loader(campaign, data=>{preview=data;});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(preview?.players.P1.report_number,85);
    release(live(86,27));
    assert.equal((await final).players.P1.report_number,86);
  }
}
{
  const lib=runInNewContext(readFileSync('biblioteka.js','utf8')+'\n({loadCurrentReport,acceptLive})',{
    performance,AbortSignal,location:{hostname:'kronika-dynastii.github.io'},
    fetch:async url=>({ok:true,json:async()=>url.startsWith('https:')?live(85,'bad'):live(85,'26_plus')})
  });
  const result=await lib.loadCurrentReport(campaign, first=>{
    assert.equal(first.players.P2.report_number,'26_plus');
    assert.equal(lib.acceptLive('13',live(84,26)),false);
    assert.equal(lib.acceptLive('13',live(86,27)),true);
  });
  assert.equal(result.players.P1.report_number,86);
}

// A newly registered campaign can land on main before the Pages deployment.
{
 const item={id:'14',slug:'vienna',title:'Vienna',file:'data/kampanie/kd/14/campaign.json'};
 const calls=[];
 const load=runInNewContext(readFileSync('biblioteka.js','utf8')+'\nloadCampaignCatalog',{
  location:{hostname:'kronika-dynastii.github.io'},AbortSignal,
  fetch:async url=>{calls.push(url);return {ok:true,json:async()=>[item]}}
 });
 assert.equal((await load(null,true))[0].id,'14');
 assert.ok(calls[0].startsWith('https://raw.githubusercontent.com/kronika-dynastii/kronika-dynastii.github.io/main/data/katalog.json?'));
}

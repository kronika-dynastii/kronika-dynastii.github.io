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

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
assert.equal(delay,30000);
await tick();
assert.equal(calls,1);
reader.open = true;
await tick();
assert.equal(calls,1);
reader.open = false;
document.hidden = true;
reader.dispatchEvent(new Event('close'));
await Promise.resolve();
assert.equal(delay,60000);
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

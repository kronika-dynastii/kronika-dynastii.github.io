import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../drzewo.js',import.meta.url),'utf8');
const draw=runInNewContext(source+'\nfamilyTreeMarkup');
const members=[{id:'a',name:'Anna'},{id:'b',name:'Jan',parents:['a','missing']}];
const html=draw('P1',{members},false,()=>'', '',String);
assert.equal((html.match(/<li /g)||[]).length,2);
assert.equal((html.match(/<path /g)||[]).length,1);
assert.ok(html.includes('Pokolenie 2'));
members[0].parents=['b'];
assert.ok(draw('P1',{members},false,()=>'', '',String).includes('cykl'));

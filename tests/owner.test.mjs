import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../dist/server/index.js';
const source=new URL('../src/owner.js',import.meta.url);
test('the owner ledger sorts largest unpaid balances first and keeps archived accounts accessible',()=>{
 const context=vm.createContext({});
 vm.runInContext(readFileSync(source,'utf8'),context);
 const people=[{id:'1',name:'Amy'},{id:'2',name:'Zed'},{id:'3',name:'Bex',archived:true},{id:'4',name:'Cid'},{id:'5',name:'Dee',archived:true}];
 const balances={1:0,2:-300,3:-600,4:100,5:0};
 const groups=context.ownerLedgerGroups(people,id=>balances[id]);
 assert.deepEqual(Array.from(groups.unpaid,p=>p.id),['3','2']);
 assert.deepEqual(Array.from(groups.other,p=>p.id),['1','4']);
 assert.deepEqual(Array.from(groups.archived,p=>p.id),['5']);
});
test('the owner shell keeps existing URLs and replaces the floating payment shortcut',async()=>{
 const response=await worker.fetch(new Request('https://example.test/people'),{});
 const html=await response.text();
 assert.match(html,/id="settings-link"/);
 assert.doesNotMatch(html,/<button[^>]+class="payment-fab"/);
 assert.match(html,/id="nav" aria-label="Main navigation"/);
 assert.match(html,/href="\/settings"[^>]+id="settings-link"/);
 assert.match(html,/Paid now by QR/);
 assert.match(html,/selectName:'paymentMethod'/);
 assert.match(html,/Save pickup & payment/);
});


test('monthly export and month picker share a scoped, bottom-aligned toolbar and control height',async()=>{
 const response=await worker.fetch(new Request('https://example.test/reports'),{});
 const html=await response.text();
 assert.match(html,/class="reportbar report-month-toolbar"/);
 assert.match(html,/\.report-month-toolbar\{[^}]*align-items:flex-end/);
 assert.match(html,/\.report-month-toolbar\s+:is\(#month,\[data-act="monthlyStatement"\]\)\{[^}]*block-size:/);
});

test('the public build starts with an empty ledger and has no default payment QR',async()=>{
 const base='https://example.test';
 const {localDb}=await import('../scripts/local-db.mjs');
 const env={DB:localDb()};
 const state=await (await worker.fetch(new Request(base+'/api/ledger'),env)).json();
 assert.deepEqual(state.people,[]);
 assert.deepEqual(state.entries,[]);
 assert.deepEqual(state.brewGuides,[]);
 const home=await (await worker.fetch(new Request(base),env)).text();
 assert.match(home,/const paymentQrEnabled=false/);
 const icon=await worker.fetch(new Request(base+'/pwa/icon-192.png'),env);
 assert.equal(icon.headers.get('Content-Type'),'image/png');
});


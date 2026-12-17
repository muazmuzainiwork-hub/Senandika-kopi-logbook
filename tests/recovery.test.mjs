import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{update,validateBackup} from '../dist/server/index.js';
import {localDb} from '../scripts/local-db.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const blank=()=>({people:[{id:'p',name:'Test'}],menu:[{id:'c',name:'Coffee',price:700}],entries:[]});
const backup=s=>({format:'senandika-kopi-backup',version:1,ledger:{...s,deletedPickups:s.deletedPickups||[],audit:s.audit||[]}});
test('reversal preserves payment, offsets exactly once, validates reason and protects opening credit',()=>{
 const s=blank();s.entries.push({id:'pay',person:'p',date:'2026-12-01',amount:5000});
 assert.throws(()=>update(s,{type:'reversePayment',person:'p',id:'pay',reason:' '}));
 update(s,{type:'reversePayment',person:'p',id:'pay',reason:'Duplicate'});
 assert.equal(s.entries[0].amount,5000);assert.equal(s.entries[1].amount,-5000);assert.equal(s.entries[1].date,'2026-12-01');assert.ok(s.entries[1].createdAt);assert.equal(s.audit[0].reason,'Duplicate');
 assert.throws(()=>update(s,{type:'reversePayment',person:'p',id:'pay',reason:'Again'}));
 s.entries.push({id:'credit',person:'p',date:'2026-12-01',amount:3400,confirmed:true});
 assert.throws(()=>update(s,{type:'reversePayment',person:'p',id:'credit',reason:'No'}));
 assert.equal(validateBackup(backup(s)).entries.length,3);
});
test('pickup recovery retains historical price, accounted flag and audit; payments cannot be deleted',()=>{
 const s=blank();s.entries.push({id:'pick',person:'p',date:'2026-11-01',items:[{coffee:'Old coffee',qty:2,price:500}],accounted:true});
 update(s,{type:'deletePickup',person:'p',id:'pick'});assert.equal(s.entries.length,0);assert.ok(s.deletedPickups[0].deletedAt);
 assert.equal(validateBackup(backup(s)).deletedPickups.length,1);
 update(s,{type:'restorePickup',person:'p',id:'pick'});assert.equal(s.entries[0].items[0].price,500);assert.equal(s.entries[0].accounted,true);assert.equal(s.deletedPickups.length,0);assert.equal(s.audit.length,2);
 assert.throws(()=>update(s,{type:'restorePickup',person:'p',id:'pick'}));
 s.entries.push({id:'pay',person:'p',date:'2026-11-01',amount:100});assert.throws(()=>update(s,{type:'deletePickup',person:'p',id:'pay'}));
});
test('a QR-paid pickup atomically creates an equal payment record',()=>{
 const s=blank();
 update(s,{type:'pickup',person:'p',date:'2026-12-17',items:[{id:'c',price:700,qty:2}],paidNow:true,paymentMethod:'rhb'});
 assert.equal(s.entries.length,2);
 assert.deepEqual(s.entries[0].items,[{coffee:'Coffee',qty:2,price:700}]);
 assert.equal(s.entries[1].amount,1400);
 assert.equal(s.entries[1].paymentMethod,'rhb');
 assert.equal(s.entries[1].person,'p');
 assert.equal(s.entries[1].date,'2026-12-17');
 assert.equal(validateBackup(backup(s)).entries[1].paymentMethod,'rhb');

 const invalid=blank();
 assert.throws(()=>update(invalid,{type:'pickup',person:'p',date:'2026-12-17',items:[{id:'c',price:700,qty:1}],paidNow:true,paymentMethod:'cash'}));
 assert.equal(invalid.entries.length,0);
});
test('malformed backups reject orphan records, duplicate IDs, bad dates and forged reversals',()=>{
 for(const change of [s=>s.people.push({...s.people[0]}),s=>s.entries.push({id:'x',person:'missing',date:'2026-01-01',amount:100}),s=>s.entries.push({id:'x',person:'p',date:'2026-02-30',amount:100}),s=>s.entries.push({id:'x',person:'p',date:'2026-01-01',amount:-100,reversalOf:'missing',reason:'Fake',createdAt:new Date().toISOString()})]){
  const s=blank();change(s);assert.throws(()=>validateBackup(backup(s)));
 }
 const s=blank();assert.throws(()=>update(s,{type:'restoreBackup',confirm:'yes',backup:backup(s)}));
});
test('dashboard nets reversals and excludes deleted cups, restores original monthly charges',()=>{
 const s=blank();s.entries.push({id:'pay',person:'p',date:'2026-12-01',amount:5000},{id:'pick',person:'p',date:'2026-12-01',items:[{coffee:'Coffee',qty:2,price:700}]});
 const context=vm.createContext({value:e=>e.accounted?0:e.amount??-e.items.reduce((a,i)=>a+i.qty*i.price,0),sum:(rows,f)=>rows.reduce((n,e)=>n+f(e),0)});
 vm.runInContext(readFileSync(new URL('../src/dashboard.js',import.meta.url),'utf8'),context);
 update(s,{type:'reversePayment',person:'p',id:'pay',reason:'Wrong payment'});update(s,{type:'deletePickup',person:'p',id:'pick'});
 let d=context.dashboardData(s,'2026-12');assert.equal(d.current.payments,0);assert.equal(d.current.cups,0);assert.equal(d.balances[0].balance,0);
 update(s,{type:'restorePickup',person:'p',id:'pick'});d=context.dashboardData(s,'2026-12');assert.equal(d.current.charges,1400);assert.equal(d.current.cups,2);assert.equal(d.balances[0].balance,-1400);
});
test('API restore is atomic, preserves pre-restore snapshot and rejects stale/invalid restores',async()=>{
 const env={DB:localDb()},origin='https://example.test';
 const get=async(path='/api/ledger')=>{const r=await worker.fetch(new Request(origin+path),env);return {status:r.status,data:await r.json()};};
 const post=async(a)=>{const r=await worker.fetch(new Request(origin+'/api/ledger',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(a)}),env);return {status:r.status,data:await r.json()};};
 const initial=await get();const full=await get('/api/backup');assert.equal(full.status,200);validateBackup(full.data);
 assert.equal((await get('/api/backup/previous')).status,404);
 assert.equal((await post({type:'restoreBackup',revision:initial.data.revision,confirm:'RESTORE',backup:{}})).status,400);
 const restored=await post({type:'restoreBackup',revision:initial.data.revision,confirm:'RESTORE',backup:backup(blank())});assert.equal(restored.status,200);assert.equal(restored.data.people[0].name,'Test');
 const previous=await get('/api/backup/previous');assert.deepEqual(previous.data.ledger.people,full.data.ledger.people);assert.deepEqual(previous.data.ledger.entries,full.data.ledger.entries);
 assert.equal((await post({type:'restoreBackup',revision:initial.data.revision,confirm:'RESTORE',backup:full.data})).status,409);
 assert.deepEqual((await get('/api/backup/previous')).data.ledger,previous.data.ledger);
 const undo=await post({type:'restoreBackup',revision:restored.data.revision,confirm:'RESTORE',backup:previous.data});assert.equal(undo.status,200);assert.deepEqual(undo.data.entries,initial.data.entries);
});


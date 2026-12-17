const json=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}});
const iso=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function menuFor(state) {
 return state.menu ??= [
  {id:'americano',name:'Americano',price:700},
  {id:'latte',name:'Latte',price:900}
 ];
}
function editCoffee(menu, action) {
 const name = typeof action.name === 'string' ? action.name.trim() : '';
 if (!name || name.length > 60) throw Error('Enter a coffee name of up to 60 characters.');
 if (!Number.isInteger(action.price) || action.price < 0 || action.price > 1000000) throw Error('Enter a valid price per cup.');
 if (menu.some(c => c.id !== action.id && c.name.toLowerCase() === name.toLowerCase())) throw Error('This coffee name already exists.');
 if (!action.id) {
  menu.push({id:crypto.randomUUID(), name, price:action.price});
  return;
 }
 const coffee = menu.find(c => c.id === action.id);
 if (!coffee) throw Error('Coffee no longer exists.');
 Object.assign(coffee, {name, price:action.price, archived:action.archived === true});
}
function brewFields(input) {
 const name=typeof input.name==='string'?input.name.trim():'';
 const grind=typeof input.grind==='string'?input.grind.trim():'';
 const number=value=>typeof value==='number'?value:typeof value==='string'&&/^\d*\.?\d+$/.test(value.trim())?Number(value):NaN;
 const dose=number(input.dose),yieldWeight=number(input.yield),timeFrom=number(input.timeFrom),timeTo=number(input.timeTo);
 if(!name||name.length>80)throw Error('Enter a bean name of up to 80 characters.');
 if(![dose,yieldWeight].every(n=>n>=.01&&n<=10000))throw Error('Enter weights from 0.01 to 10,000 g.');
 if(![timeFrom,timeTo].every(n=>Number.isInteger(n)&&n>=1&&n<=3600)||timeTo<timeFrom)throw Error('Enter a target time in seconds with the upper limit at or above the lower limit.');
 if(!grind||grind.length>32)throw Error('Enter a grind size of up to 32 characters.');
 const brand=optionalBrewText(input.brand,80,'brand');
 const beanType=brewChoice(input.beanType,['Arabica','Robusta','Liberica','Excelsa'],'bean type');
 const roastLevel=brewChoice(input.roastLevel,['Light','Medium','Medium-dark','Dark'],'roast level');
 const beanSource=brewChoice(input.beanSource,['Single origin espresso','Mix blend'],'bean source');
 const tasteNotes=readBrewNotes(input.tasteNotes);
 return {name,dose,yield:yieldWeight,timeFrom,timeTo,grind,...(brand?{brand}:{}),...(beanType?{beanType}:{}),...(roastLevel?{roastLevel}:{}),...(beanSource?{beanSource}:{}),...(tasteNotes.length?{tasteNotes}:{})};
}
function optionalBrewText(value,max,label){
 if(value===undefined)return '';
 if(typeof value!=='string'||value.trim().length>max)throw Error('Enter a valid '+label+' of up to '+max+' characters.');
 return value.trim();
}
function brewChoice(value,allowed,label){
 if(value===undefined||value==='')return '';
 if(!allowed.includes(value))throw Error('Choose a valid '+label+'.');
 return value;
}
function readBrewNotes(value){
 if(value===undefined)return [];
 const invalid=()=>{throw Error('Enter up to 20 taste notes, each no longer than 48 characters.');};
 let notes;
 try{notes=typeof value==='string'?JSON.parse(value):value;}catch{invalid();}
 if(!Array.isArray(notes)||notes.length>20)invalid();
 return notes.map(note=>{
  const text=typeof note?.text==='string'?note.text.trim():'';
  if(!text||text.length>48||!Number.isInteger(note.color)||note.color<0||note.color>5)invalid();
  return {text,color:note.color};
 });
}
function updateBrewGuide(state,action) {
 const guides=state.brewGuides??=[];
 if(action.type==='brewGuide'&&!action.id){
  if(guides.length>=500)throw Error('The brew guide list is full.');
  guides.push({id:crypto.randomUUID(),...brewFields(action)});
  return;
 }
 const index=guides.findIndex(guide=>guide.id===action.id);
 if(index<0)throw Error('Brew guide not found.');
 if(action.type==='deleteBrewGuide'){
  if(action.confirm!=='DELETE')throw Error('Confirm deletion to remove this brew guide.');
  guides.splice(index,1);
 }else guides[index]={id:guides[index].id,...brewFields(action)};
}
function pickupItem(menu, item) {
 const coffee = menu.find(c => c.id === item.id && !c.archived);
 if (!coffee) throw Error('Choose an available coffee from the current menu.');
 if (item.price !== coffee.price) throw Error('The menu price changed. Reopen the pickup to use the current price.');
 if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 999) throw Error('Enter a quantity between 1 and 999.');
 return {coffee:coffee.name, qty:item.qty, price:coffee.price};
}
const backupFormat='senandika-kopi-backup';
const maxBackupBytes=1500000;
const stamp=()=>new Date().toISOString();
const snapshot=s=>({format:backupFormat,version:1,exportedAt:stamp(),ledger:{people:s.people,menu:menuFor(s),entries:s.entries,deletedPickups:s.deletedPickups||[],audit:s.audit||[],brewGuides:s.brewGuides||[]}});
export function validateBackup(file){
 const fail=()=>{throw Error('Invalid or unsupported Senandika Kopi backup. No records were changed.');};
 if(!file||file.format!==backupFormat||file.version!==1||!file.ledger)fail();
 if(new TextEncoder().encode(JSON.stringify(file)).length>maxBackupBytes)throw Error('Backup is too large (maximum 1.5 MB).');
 const s=structuredClone(file.ledger),text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
 const timestamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
 if(!Array.isArray(s.people)||!Array.isArray(s.menu)||!Array.isArray(s.entries)||!Array.isArray(s.deletedPickups)||!Array.isArray(s.audit))fail();
 const unique=rows=>new Set(rows.map(x=>x?.id)).size===rows.length;
 if(!unique(s.people)||!unique(s.menu)||!unique([...s.entries,...s.deletedPickups]))fail();
 const ids=new Set();
 for(const p of s.people){if(!p||!text(p.id,100)||!text(p.name,80)||(p.archived!==undefined&&typeof p.archived!=='boolean'))fail();ids.add(p.id);}
 for(const c of s.menu)if(!c||!text(c.id,100)||!text(c.name,60)||!Number.isSafeInteger(c.price)||c.price<0||c.price>1000000||(c.archived!==undefined&&typeof c.archived!=='boolean'))fail();
 const reversals=new Set();
 for(const e of [...s.entries,...s.deletedPickups]){
  if(!e||!text(e.id,100)||!ids.has(e.person)||!iso(e.date)||(e.end&&(!iso(e.end)||e.end<e.date)))fail();
  for(const flag of ['accounted','opening','confirmed'])if(e[flag]!==undefined&&typeof e[flag]!=='boolean')fail();
  if(e.items){
   if(!Array.isArray(e.items)||!e.items.length||e.items.length>30||Object.hasOwn(e,'amount')||e.reversalOf||e.opening||e.confirmed)fail();
   for(const i of e.items)if(!i||!text(i.coffee,60)||!Number.isSafeInteger(i.qty)||i.qty<1||i.qty>999||!Number.isSafeInteger(i.price)||i.price<0||i.price>1000000)fail();
  }else{
   if(!Number.isSafeInteger(e.amount)||Math.abs(e.amount)>100000000||e.accounted)fail();
   if(e.paymentMethod!==undefined&&!['tng','rhb'].includes(e.paymentMethod))fail();
   if(e.reversalOf){
    const original=s.entries.find(x=>x.id===e.reversalOf);
    if(!original||original.items||original.opening||original.confirmed||original.reversalOf||original.amount<=0||e.person!==original.person||e.amount!==-original.amount||e.date!==original.date||!text(e.reason,500)||!timestamp(e.createdAt)||reversals.has(e.reversalOf)||e.opening||e.confirmed)fail();
    reversals.add(e.reversalOf);
   }else if(e.amount<0||(!e.opening&&!e.confirmed&&e.amount===0))fail();
  }
 }
 for(const e of s.deletedPickups)if(!e.items||!timestamp(e.deletedAt))fail();
 for(const e of s.entries)if(e.deletedAt)fail();
 for(const a of s.audit)if(!a||!text(a.id,100)||!text(a.action,80)||!timestamp(a.at)||(a.entryId!==undefined&&!text(a.entryId,100))||(a.reason!==undefined&&!text(a.reason,500)))fail();
 let brewGuides;
 if(Object.hasOwn(s,'brewGuides')){
  if(!Array.isArray(s.brewGuides)||s.brewGuides.length>500||!unique(s.brewGuides))fail();
  try{brewGuides=s.brewGuides.map(guide=>{
   if(!guide||!text(guide.id,100))fail();
   return {id:guide.id,...brewFields(guide)};
  });}catch{fail();}
 }
 return {people:s.people,menu:s.menu,entries:s.entries,deletedPickups:s.deletedPickups,audit:s.audit,...(brewGuides?{brewGuides}:{})};
}
function audit(s,action,entryId,reason){(s.audit??=[]).push({id:crypto.randomUUID(),action,at:stamp(),...(entryId?{entryId}:{}),...(reason?{reason}:{})});}
export function update(s,a){
 if(a.type==='restoreBackup'){
  if(a.confirm!=='RESTORE')throw Error('Type RESTORE to confirm replacement.');
  const restored=validateBackup(a.backup);
  Object.assign(s,restored);audit(s,'restoreBackup');return;
 }
 if (a.type==='brewGuide'||a.type==='deleteBrewGuide')return updateBrewGuide(s,a);
 if (a.type === 'menu') return editCoffee(menuFor(s), a);
 if(a.type==='person'){let name=String(a.name||'').trim().slice(0,80);if(!name||s.people.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a unique name.');s.people.push({id:crypto.randomUUID(),name});return}
 let p=s.people.find(p=>p.id===a.person);if(!p)throw Error('Choose a person.');
 if(a.type==='deletePickup'){
  const index=s.entries.findIndex(e=>e.id===a.id&&e.person===p.id);
  const entry=s.entries[index];
  if(!entry||!Array.isArray(entry.items)||Object.hasOwn(entry,'amount'))throw Error('Pickup not found.');
  s.entries.splice(index,1);
  (s.deletedPickups??=[]).push({...entry,deletedAt:stamp()});
  audit(s,'deletePickup',entry.id);
  return;
 }
 if(a.type==='restorePickup'){
  const index=(s.deletedPickups||[]).findIndex(e=>e.id===a.id&&e.person===p.id);
  if(index<0)throw Error('Deleted pickup not found.');
  const [entry]=s.deletedPickups.splice(index,1);delete entry.deletedAt;
  s.entries.push(entry);audit(s,'restorePickup',entry.id);return;
 }
 if(a.type==='reversePayment'){
  const original=s.entries.find(e=>e.id===a.id&&e.person===p.id);
  if(!original||original.items||original.opening||original.confirmed||original.reversalOf||!(original.amount>0))throw Error('Only a payment received can be reversed.');
  if(s.entries.some(e=>e.reversalOf===original.id))throw Error('This payment has already been reversed.');
  const reason=typeof a.reason==='string'?a.reason.trim():'';
  if(!reason||reason.length>500)throw Error('Enter a reason of up to 500 characters.');
  s.entries.push({id:crypto.randomUUID(),person:p.id,date:original.date,amount:-original.amount,reversalOf:original.id,reason,createdAt:stamp()});
  audit(s,'reversePayment',original.id,reason);return;
 }
 if(a.type==='archive'){p.archived=!p.archived;return}
 if(p.archived||!iso(a.date))throw Error('Choose an active person and a valid date.');
 let e={id:crypto.randomUUID(),person:p.id,date:a.date};
 if(a.type==='payment'&&Number.isSafeInteger(a.amount)&&a.amount>0&&a.amount<=100000000)e.amount=a.amount;
 else if(a.type==='pickup' && Array.isArray(a.items) && a.items.length && a.items.length<=30){
  e.items=a.items.map(item=>pickupItem(menuFor(s),item));
  if(a.paidNow===true){
   if(!['tng','rhb'].includes(a.paymentMethod))throw Error('Choose Touch ’n Go or RHB for the QR payment.');
   const amount=e.items.reduce((total,item)=>total+item.price*item.qty,0);
   if(!Number.isSafeInteger(amount)||amount<=0||amount>100000000)throw Error('Check the pickup total.');
   s.entries.push(e,{id:crypto.randomUUID(),person:p.id,date:a.date,amount,paymentMethod:a.paymentMethod});
   return;
  }
 }else throw Error('Check the quantity and amount.');s.entries.push(e)
}
export default {async fetch(req,env){const path=new URL(req.url).pathname;
 if(Object.hasOwn(ASSETS,path)){
  const [contentType,data]=ASSETS[path];
  return new Response(Uint8Array.from(atob(data),byte=>byte.charCodeAt(0)),{
   headers:{'content-type':contentType,'cache-control':'no-cache'}
  });
 }
 if(!['/api/ledger','/api/backup','/api/backup/previous'].includes(path))return new Response(PAGE,{headers:{'content-type':'text/html;charset=utf-8'}});
 try{const db=env.DB;await db.prepare('CREATE TABLE IF NOT EXISTS coffee_ledger (id INTEGER PRIMARY KEY, revision INTEGER, data TEXT)').run();
 let row=await db.prepare('SELECT revision,data FROM coffee_ledger WHERE id=1').first();if(!row){await db.prepare('INSERT OR IGNORE INTO coffee_ledger VALUES(1,0,?)').bind(JSON.stringify(seed())).run();row=await db.prepare('SELECT revision,data FROM coffee_ledger WHERE id=1').first()}
 let state=JSON.parse(row.data);
 menuFor(state);
 state.brewGuides??=[];
 if(path!='/api/ledger'){
  if(req.method!=='GET')return json({error:'Method not allowed.'},405);
  if(path==='/api/backup/previous'){
   const previous=await db.prepare('SELECT data FROM coffee_ledger WHERE id=2').first();
   return previous?json(snapshot(JSON.parse(previous.data))):json({error:'No pre-restore backup is available yet.'},404);
  }
  return json(snapshot(state));
 }
 if(req.method==='GET')return json({...state,revision:row.revision});
 if(req.method!=='POST'||req.headers.get('Origin')!==new URL(req.url).origin)return json({error:'Request unavailable.'},403);
 const raw=await req.text();if(new TextEncoder().encode(raw).length>maxBackupBytes+10000)return json({error:'Request is too large.'},413);
 const a=JSON.parse(raw);if(a.revision!==row.revision)return json({error:'Ledger changed. Refresh and review your entry.'},409);
 try{update(state,a)}catch(e){return json({error:e.message},400)}
 const write=db.prepare('UPDATE coffee_ledger SET data=?, revision=revision+1 WHERE id=1 AND revision=?').bind(JSON.stringify(state),row.revision);
 const result=a.type==='restoreBackup'?(await db.batch([
  db.prepare('INSERT OR REPLACE INTO coffee_ledger (id,revision,data) SELECT 2,revision,data FROM coffee_ledger WHERE id=1 AND revision=?').bind(row.revision),write
 ]))[1]:await write.run();
 return result.meta.changes===1?json({...state,revision:row.revision+1}):json({error:'Ledger changed. Refresh and try again.'},409)
 }catch{return json({error:'The ledger could not be loaded. Please retry.'},503)}}};


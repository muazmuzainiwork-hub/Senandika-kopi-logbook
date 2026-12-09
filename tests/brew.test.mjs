import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{update,validateBackup} from '../dist/server/index.js';
import {localDb} from '../scripts/local-db.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const recipe={type:'brewGuide',name:'Test Colombia',dose:'18',yield:'36',timeFrom:'25',timeTo:'30',grind:'3.0'};
test('brew recipes persist, validate and delete independently of ledger records',async()=>{
 const env={DB:localDb()},origin='https://example.test';
 const call=async(path,body)=>{const r=await worker.fetch(new Request(origin+path,body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),env);return {status:r.status,data:await r.json()};};
 const get=()=>call('/api/ledger');
 const initial=(await get()).data;
 assert.deepEqual(initial.brewGuides,[]);
 const post=(body,revision)=>call('/api/ledger',{...body,revision});
 for(const fields of [{dose:'0'},{yield:''},{timeFrom:'31'},{grind:' '},{name:' '}])assert.equal((await post({...recipe,...fields},initial.revision)).status,400);
 let response=await post(recipe,initial.revision);
 assert.equal(response.status,200);
 const created=response.data.brewGuides[0];
 assert.deepEqual(created,{id:created.id,name:'Test Colombia',dose:18,yield:36,timeFrom:25,timeTo:30,grind:'3.0'});
 assert.deepEqual((await get()).data.brewGuides,[created]);
 assert.equal((await post({...recipe,id:created.id,yield:'42'},initial.revision)).status,409);
 response=await post({...recipe,id:created.id,yield:'42'},response.data.revision);
 assert.equal(response.data.brewGuides[0].yield,42);
 const full=(await call('/api/backup')).data;
 assert.equal(full.ledger.brewGuides[0].yield,42);
 const legacy=structuredClone(full);delete legacy.ledger.brewGuides;
 response=await post({type:'restoreBackup',confirm:'RESTORE',backup:legacy},response.data.revision);
 assert.equal(response.data.brewGuides[0].yield,42);
 assert.equal((await post({type:'deleteBrewGuide',id:created.id},response.data.revision)).status,400);
 response=await post({type:'deleteBrewGuide',id:created.id,confirm:'DELETE'},response.data.revision);
 assert.deepEqual(response.data.brewGuides,[]);
 assert.deepEqual((await get()).data.entries,initial.entries);
 assert.deepEqual(response.data.menu,initial.menu);
 assert.deepEqual(response.data.people,initial.people);
 response=await post({type:'restoreBackup',confirm:'RESTORE',backup:full},response.data.revision);
 assert.equal(response.data.brewGuides[0].yield,42);
});

test('brew ratio is numeric, rounded cleanly, and blank until both weights are valid',()=>{
 const context=vm.createContext({document:{addEventListener(){}}});
 const file=new URL('../src/brew.js', import.meta.url);
 assert.doesNotThrow(()=>vm.runInContext(readFileSync(file,'utf8'),context));
 assert.equal(context.brewRatio(18,36),'1:2');
 assert.equal(context.brewRatio(18,42),'1:2.33');
 assert.equal(context.brewRatio('',36),'');
 assert.equal(context.brewRatio(0,36),'');
});

test('bean details are optional on older recipes and round-trip through backups',()=>{
 const state={people:[],menu:[],entries:[]};
 const details={brand:'Cloud Roasters',beanType:'Arabica',roastLevel:'Medium-dark',beanSource:'Single origin espresso',tasteNotes:JSON.stringify([{text:'Dark chocolate',color:2},{text:'Peach',color:4}])};
 update(state,{...recipe,...details});
 const g=state.brewGuides[0];
 assert.equal(g.brand,details.brand);
 assert.equal(g.beanType,details.beanType);
 assert.equal(g.roastLevel,details.roastLevel);
 assert.equal(g.beanSource,details.beanSource);
 assert.deepEqual(g.tasteNotes,JSON.parse(details.tasteNotes));
 assert.throws(()=>update(state,{...recipe,beanType:'Other'}),/bean type/i);
 assert.throws(()=>update(state,{...recipe,tasteNotes:'invalid'}),/taste notes/i);
 assert.throws(()=>update(state,{...recipe,tasteNotes:'[{"text":"Peach","color":99}]'}),/taste notes/i);
 const file={format:'senandika-kopi-backup',version:1,ledger:{...state,deletedPickups:[],audit:[]}};
 assert.deepEqual(validateBackup(file).brewGuides,[g]);
 update(state,{...recipe,id:g.id,brand:'',beanType:'',roastLevel:'',beanSource:'',tasteNotes:'[]'});
 assert.equal(state.brewGuides[0].brand,undefined);
 assert.equal(state.brewGuides[0].tasteNotes,undefined);
});
test('three quick taps on the same tag are required for removal',()=>{
 const context=vm.createContext({document:{addEventListener(){}}});
 vm.runInContext(readFileSync(new URL('../src/brew.js',import.meta.url),'utf8'),context);
 const result=vm.runInContext(`(()=>{const a={},b={};return [
  countBrewTagTap(a,100),countBrewTagTap(a,190),countBrewTagTap(a,310),
  countBrewTagTap(a,500),countBrewTagTap(b,550),countBrewTagTap(a,600),
  countBrewTagTap(a,1600),countBrewTagTap(a,1690),countBrewTagTap(a,1760)
 ];})()`,context);
 assert.deepEqual(Array.from(result),[false,false,true,false,false,false,false,false,true]);
});

test('brew filters combine profile and taste notes without hiding untagged recipes by default',()=>{
 const context=vm.createContext({document:{addEventListener(){}},
  esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
  panel:(title,action,body)=>'<section><h2>'+title+'</h2>'+action+body+'</section>',
  btn:label=>'<button>'+label+'</button>',empty:message=>'<p>'+message+'</p>'});
 vm.runInContext(readFileSync(new URL('../src/brew.js',import.meta.url),'utf8'),context);
 const rows=[
  {name:'Moon',brand:'Roast & Co',beanType:'Arabica',roastLevel:'Light',beanSource:'Single origin espresso',tasteNotes:[{text:'Peach',color:1},{text:'Jasmine',color:2}]},
  {name:'Sun',brand:'ROAST & CO',beanType:'Arabica',roastLevel:'Dark',beanSource:'Mix blend',tasteNotes:[{text:'peach',color:0}]},
  {name:'Star',beanType:'Robusta',roastLevel:'Light',tasteNotes:[{text:'Cocoa',color:0}]},
  {name:'Old'}
 ];
 const names=(f,query)=>Array.from(context.filterBrewGuides(rows,f,query),x=>x.name);
 assert.deepEqual(names({},' ROAST & '),['Moon','Sun']);
 assert.deepEqual(names({},'ol'),['Old']);
 assert.deepEqual(names({roastLevel:'dark'},'roast'),['Sun']);
 assert.deepEqual(names({},'missing'),[]);
 assert.deepEqual(names({}),['Moon','Sun','Star','Old']);
 assert.deepEqual(names({brand:'roast & co',beanType:'arabica',roastLevel:'light',beanSource:'single origin espresso',tasteNote:'peach'}),['Moon']);
 assert.deepEqual(names({roastLevel:'dark',tasteNote:'cocoa'}),[]);
 assert.deepEqual(names({tasteNote:'peach'}),['Moon','Sun']);
 assert.deepEqual(Array.from(context.brewFilterOptions(rows,'tasteNote'),x=>x.label),['Cocoa','Jasmine','Peach']);
 assert.deepEqual(Array.from(context.brewFilterOptions(rows,'brand'),x=>x.label),['Roast & Co']);
 const page=context.renderBrewGuides(rows);
 assert.match(page,/Filter brew guides/);
 assert.match(page,/Roast &amp; Co/);
 assert.match(page,/4 of 4 recipes/);
});

test('brew filters render as a closed disclosure and still show active filters while closed',()=>{
 const context=vm.createContext({document:{addEventListener(){}},esc:String});
 vm.runInContext(readFileSync(new URL('../src/brew.js',import.meta.url),'utf8'),context);
 const guides=[{brand:'Roaster',beanType:'Arabica'}];
 const initial=context.renderBrewFilterCard(guides,1);
 assert.match(initial,/<details[^>]+id="brew-filter-card"[^>]*><summary/);
 assert.doesNotMatch(initial,/<details[^>]+ open/);
 assert.match(initial,/1 of 1 recipe/);
 vm.runInContext("brewFilters={brand:'roaster',beanType:'arabica'}",context);
 const active=context.renderBrewFilterCard(guides,1);
 assert.match(active,/2 active/);
 assert.match(active,/value="roaster" selected/);
 vm.runInContext("brewFilterOpen=true",context);
 assert.match(context.renderBrewFilterCard(guides,1),/<details[^>]+ open/);
});

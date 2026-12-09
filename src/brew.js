let brewManage=false, brewTap={};
const brewChoices={
 beanType:['Arabica','Robusta','Liberica','Excelsa'],
 roastLevel:['Light','Medium','Medium-dark','Dark'],
 beanSource:['Single origin espresso','Mix blend']
};
function countBrewTagTap(node,time){
 brewTap=brewTap.node===node&&time-brewTap.start<=750
  ?{...brewTap,count:brewTap.count+1}:{node,start:time,count:1};
 if(brewTap.count!==3)return false;
 brewTap={};
 return true;
}
function brewNoteTags(notes,editable=false){
 return notes.map((note,index)=>{
  const chip='brew-tag brew-tone-'+note.color;
  return editable?'<button type="button" class="'+chip+'" data-brew-note="'+index+'" aria-label="'+esc('Remove taste note: '+note.text)+'">'+esc(note.text)+'</button>':'<span class="'+chip+'">'+esc(note.text)+'</span>';
 }).join('');
}
function brewRatio(dose,yieldWeight){
 const input=Number(dose),output=Number(yieldWeight);
 if(!Number.isFinite(input)||!Number.isFinite(output)||input<=0||output<=0)return '';
 return '1:'+new Intl.NumberFormat('en-MY',{maximumFractionDigits:2,useGrouping:false}).format(output/input);
}
let brewFilters={},brewFilterOpen=false,brewSearch='';
const brewFilterFields=[
 ['brand','Brand','All brands'],
 ['beanType','Bean type','All bean types'],
 ['roastLevel','Roast level','All roast levels'],
 ['beanSource','Bean source','All bean sources'],
 ['tasteNote','Taste note','All taste notes']
];
function brewKey(value){return value.trim().toLocaleLowerCase('en');}
function brewFilterValues(guide,field){
 return field==='tasteNote'?(guide.tasteNotes||[]).map(note=>note.text):[guide[field]||''];
}
function brewFilterOptions(guides,field){
 const choices=new Map();
 for(const guide of guides)for(const label of brewFilterValues(guide,field)){
  const key=brewKey(label);
  if(key&&!choices.has(key))choices.set(key,label.trim());
 }
 return [...choices].map(([key,label])=>({key,label})).sort((a,b)=>a.label.localeCompare(b.label,'en',{sensitivity:'base'}));
}
function filterBrewGuides(guides,filters,search=''){
 const query=brewKey(search);
 return guides.filter(guide=>
  (!query||[guide.name,guide.brand||''].some(value=>brewKey(value).includes(query)))&&
  brewFilterFields.every(([field])=>
   !filters[field]||brewFilterValues(guide,field).some(value=>brewKey(value)===filters[field])
  )
 );
}
function renderBrewFilterCard(guides,visibleCount){
 const controls=brewFilterFields.map(([field,label,allLabel])=>{
  const options=brewFilterOptions(guides,field);
  const selected=brewFilters[field]||'';
  return '<label>'+label+'<select data-brew-filter="'+field+'" aria-controls="brew-filter-results"'+(options.length?'':' disabled')+'>'+
   '<option value="">'+allLabel+'</option>'+options.map(o=>'<option value="'+esc(o.key)+'"'+(o.key===selected?' selected':'')+'>'+esc(o.label)+'</option>').join('')+
   '</select></label>';
 }).join('');
 const reset='<button type="button" class="btn" data-act="brewClearFilters"'+(guides.length?'':' disabled')+'>Clear filters</button>';
 const active=activeBrewFilterCount();
 return '<details class="panel brew-filter-panel" id="brew-filter-card"'+(brewFilterOpen?' open':'')+'><summary class="brew-filter-summary">'+
  '<span><strong class="brew-filter-title">Filter brew guides</strong><span class="brew-filter-count" id="brew-filter-count" role="status">'+brewFilterCount(visibleCount,guides.length)+'</span></span>'+
  '<span class="brew-filter-meta"><span class="brew-filter-badge" id="brew-filter-active"'+(active?'':' hidden')+'>'+active+' active</span><span class="brew-filter-chevron" aria-hidden="true"></span></span>'+
  '</summary><div class="brew-filter-body"><div class="brew-filter-fields">'+controls+'</div><div class="brew-filter-actions">'+reset+'</div></div></details>';
}
function activeBrewFilterCount(){return brewFilterFields.filter(([field])=>!!brewFilters[field]).length;}
function brewFilterCount(visible,total){return visible+' of '+total+(total===1?' recipe':' recipes');}
function renderBrewResults(guides,visible){
 if(!guides.length)return empty('No brew guides yet. Add a bean to save its recipe.');
 if(!visible.length)return empty(brewKey(brewSearch)?'No recipes match your search. Try another brand or bean name, or adjust your filters.':'No recipes match these filters. Try a different selection or clear the filters.');
 return '<ul class="brew-list">'+renderBrewRows(visible)+'</ul>';
}
function updateBrewFilterResults(){
 const guides=s.brewGuides||[],visible=filterBrewGuides(guides,brewFilters,brewSearch);
 $('#brew-filter-results').innerHTML=renderBrewResults(guides,visible);
 $('#brew-filter-count').textContent=brewFilterCount(visible.length,guides.length);
 const active=activeBrewFilterCount(),badge=$('#brew-filter-active');
 badge.textContent=active+' active';
 badge.hidden=!active;
}
function renderBrewGuides(guides){
 for(const [field] of brewFilterFields){
  if(brewFilters[field]&&!brewFilterOptions(guides,field).some(option=>option.key===brewFilters[field]))delete brewFilters[field];
 }
 const visible=filterBrewGuides(guides,brewFilters,brewSearch);
 const manage=guides.length?'<button type="button" class="btn" data-act="brewManage" aria-pressed="'+brewManage+'">'+(brewManage?'Done':'Manage')+'</button>':'';
 return '<div class="brew-toolbar">'+manage+btn('Add brew guide','brewAdd','btn dark','plus')+'</div>'+
  renderBrewFilterCard(guides,visible.length)+
  panel('Bean recipes','','<label class="brew-search">Search by brand or bean name<input id="brew-search" type="search" aria-controls="brew-filter-results" value="'+esc(brewSearch)+'"></label><div id="brew-filter-results">'+renderBrewResults(guides,visible)+'</div>');
}
function renderBrewRows(guides){
 return [...guides].sort((a,b)=>a.name.localeCompare(b.name)).map(guide=>{
  const time=guide.timeFrom===guide.timeTo?guide.timeFrom:guide.timeFrom+'–'+guide.timeTo;
  const specs=[['Grams in',guide.dose+' g'],['Yield',guide.yield+' g'],['Ratio',brewRatio(guide.dose,guide.yield)],['Target time',time+' sec'],['Grind size',guide.grind]];
  const controls=brewManage?'<div class="brew-actions">'+
   '<button type="button" class="btn" data-brew-edit="'+esc(guide.id)+'" aria-label="'+esc('Edit '+guide.name)+'">Edit</button>'+
   '<button type="button" class="btn red" data-brew-delete="'+esc(guide.id)+'" aria-label="'+esc('Delete '+guide.name)+'">Delete</button></div>':'';
  const profile=[guide.brand,guide.beanType,guide.roastLevel&&guide.roastLevel+' roast',guide.beanSource].filter(Boolean);
  return '<li class="brew-row"><div class="brew-row-head"><h3>'+esc(guide.name)+'</h3>'+controls+'</div>'+
   (profile.length?'<p class="brew-profile">'+profile.map(esc).join(' · ')+'</p>':'')+
   '<dl class="brew-specs">'+specs.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'+
   (guide.tasteNotes?.length?'<div class="brew-tastes" aria-label="Taste notes">'+brewNoteTags(guide.tasteNotes)+'</div>':'')+'</li>';
 }).join('');
}
function brewForm(guide){
 const field=(label,name,options='',required=true)=>'<label>'+label+'<input name="'+name+'" '+options+(required?' required':'')+' value="'+esc(guide?.[name]??'')+'"></label>';
 const choice=(label,name)=>'<label>'+label+'<select name="'+name+'"><option value="">Not specified</option>'+brewChoices[name].map(value=>'<option'+(guide?.[name]===value?' selected':'')+'>'+value+'</option>').join('')+'</select></label>';
 modal(guide?'Edit brew guide':'Add brew guide','<form data-type="brewGuide"><input type="hidden" name="id" value="'+esc(guide?.id??'')+'">'+
  field('Bean name','name','maxlength="80"')+
  field('Brand','brand','maxlength="80"',false)+'<div class="brew-fields">'+choice('Bean type','beanType')+choice('Roast level','roastLevel')+'</div>'+
  choice('Bean source','beanSource')+'<div class="brew-fields">'+
  field('Grams in (g)','dose','type="number" min=".01" max="10000" step="any" placeholder="18"')+
  field('Yield (g)','yield','type="number" min=".01" max="10000" step="any" placeholder="36"')+
  '</div><p class="brew-ratio">Ratio <output for="brew-dose brew-yield" id="brew-ratio">'+(guide?brewRatio(guide.dose,guide.yield):'Not calculated yet')+'</output></p>'+
  '<fieldset class="brew-time"><legend>Target time (seconds)</legend><div class="brew-fields">'+
  field('From','timeFrom','type="number" min="1" max="3600" step="1" placeholder="25"')+
  field('To','timeTo','type="number" min="1" max="3600" step="1" placeholder="30"')+
  '</div></fieldset>'+field('Grind size','grind','maxlength="32" placeholder="3.0"')+
  '<label>Taste notes<input name="tasteNoteDraft" maxlength="48" placeholder="e.g. Dark chocolate" aria-describedby="brew-notes-help"></label>'+
  '<p class="brew-notes-help" id="brew-notes-help">Press Enter to add a tag. Triple-tap a tag to remove it.</p>'+
  '<div class="brew-tastes" data-brew-tags></div><div class="brew-notes-help" data-brew-note-status role="status"></div>'+
  '<input type="hidden" name="tasteNotes" value="'+esc(JSON.stringify(guide?.tasteNotes||[]))+'">'+
  '<div class="error" role="alert"></div><div class="foot"><button type="button" data-act="close" class="btn">Cancel</button><button type="submit" class="btn dark">Save brew guide</button></div></form>');
 dlg.querySelector('[name=dose]').id='brew-dose';
 dlg.querySelector('[name=yield]').id='brew-yield';
 refreshBrewTags(dlg.querySelector('form'),guide?.tasteNotes||[]);
}
function confirmBrewDeletion(guide){
 modal('Delete brew guide?','<p class="notice">Delete the recipe for <strong>'+esc(guide.name)+'</strong>? This won’t change your coffee menu or ledger.</p>'+
  '<form data-type="deleteBrewGuide"><input type="hidden" name="id" value="'+esc(guide.id)+'"><input type="hidden" name="confirm" value="DELETE">'+
  '<div class="error" role="alert"></div><div class="foot"><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn dark">Delete brew guide</button></div></form>');
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button)return;
 if(button.dataset.act==='brewAdd'){brewForm();return;}
 if(button.dataset.act==='brewClearFilters'){
  brewFilters={};
  document.querySelectorAll('[data-brew-filter]').forEach(select=>select.value='');
  updateBrewFilterResults();return;
 }
 if(button.dataset.act==='brewManage'){brewManage=!brewManage;render();$('[data-act=brewManage]')?.focus();return;}
 if(button.hasAttribute('data-brew-note')){
  if((event.detail===0&&!event.pointerType)||countBrewTagTap(button,performance.now()))removeBrewTag(button);
  return;
 }
 const id=button.dataset.brewEdit||button.dataset.brewDelete;
 if(!id)return;
 const guide=(s.brewGuides||[]).find(recipe=>recipe.id===id);
 if(guide)(button.dataset.brewEdit?brewForm:confirmBrewDeletion)(guide);
});
document.addEventListener('input',event=>{
 if(event.target.id==='brew-search'){
  brewSearch=event.target.value;
  updateBrewFilterResults();
  return;
 }
 const form=event.target.closest('form[data-type="brewGuide"]');
 if(form&&['dose','yield'].includes(event.target.name)){
  form.querySelector('output').textContent=brewRatio(form.elements.dose.value,form.elements.yield.value)||'Not calculated yet';
 }
});

function refreshBrewTags(form,notes){
 form.elements.tasteNotes.value=JSON.stringify(notes);
 form.querySelector('[data-brew-tags]').innerHTML=brewNoteTags(notes,true);
}
function addBrewTag(form){
 const input=form.elements.tasteNoteDraft,text=input.value.trim();
 const status=form.querySelector('[data-brew-note-status]');
 if(!text)return true;
 const notes=JSON.parse(form.elements.tasteNotes.value);
 if(notes.some(note=>note.text.toLowerCase()===text.toLowerCase())){
  input.value='';status.textContent='That taste note is already added.';return true;
 }
 if(notes.length>=20){status.textContent='You can add up to 20 taste notes.';return false;}
 const colors=[0,1,2,3,4,5].filter(color=>color!==notes.at(-1)?.color);
 notes.push({text,color:colors[Math.floor(Math.random()*colors.length)]});
 input.value='';
 refreshBrewTags(form,notes);
 status.textContent=text+' added.';
 return true;
}
function removeBrewTag(button){
 const form=button.closest('form');
 const notes=JSON.parse(form.elements.tasteNotes.value);
 const index=Number(button.dataset.brewNote),[removed]=notes.splice(index,1);
 refreshBrewTags(form,notes);
 form.querySelector('[data-brew-note-status]').textContent=removed.text+' removed.';
 (form.querySelector('[data-brew-note="'+Math.min(index,notes.length-1)+'"]')||form.elements.tasteNoteDraft).focus();
}
document.addEventListener('keydown',event=>{
 if(event.isComposing)return;
 if(event.target.name==='tasteNoteDraft'&&event.key==='Enter'){
  event.preventDefault();addBrewTag(event.target.form);
 }else if(event.target.hasAttribute('data-brew-note')&&['Backspace','Delete'].includes(event.key)){
  event.preventDefault();removeBrewTag(event.target);
 }
});
document.addEventListener('submit',event=>{
 if(event.target.dataset.type==='brewGuide'&&!addBrewTag(event.target)){
  event.preventDefault();event.stopImmediatePropagation();event.target.elements.tasteNoteDraft.focus();
 }
},true);

document.addEventListener('change',event=>{
 const field=event.target.dataset.brewFilter;
 if(!field)return;
 brewFilters[field]=event.target.value;
 updateBrewFilterResults();
});

document.addEventListener('toggle',event=>{
 if(event.target.id==='brew-filter-card'&&event.target.isConnected)brewFilterOpen=event.target.open;
},true);

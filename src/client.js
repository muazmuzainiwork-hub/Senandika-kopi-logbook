const $=s=>document.querySelector(s),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={home:'M3 10l9-7 9 7v10H3z M9 20v-6h6v6',chart:'M4 20h16 M7 16v-5m5 5V5m5 11v-8',gear:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',cup:'M3 8h13v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M16 9h2a3 3 0 0 1 0 6h-2 M6 4l1 2m3-3 1 2m3-2 1 2',person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21v-2a8 7 0 0 1 16 0v2',wallet:'M4 6h15v14H4z M4 6l12-3v3 M14 11h7v5h-7z',book:'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15',plus:'M12 4v16M4 12h16',date:'M4 6h16v15H4z M4 10h16 M8 3v5m8-5v5',cash:'M2 6h20v12H2z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',down:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4'};
const ic=k=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
$('#settings-link').innerHTML=ic('gear');
const tabPaths={Overview:'/',People:'/people',Reports:'/reports',Admin:'/admin',Settings:'/settings'};
let s,view='Overview',selected='',month,working=false,reportView='monthly',adminView='menu';
const personPath=id=>tabPaths.People+'/'+encodeURIComponent(id);
function renderRoute(focusHeading=false){
 const path=location.pathname.replace(/\/$/,'')||'/';
 selected=s.people.find(p=>personPath(p.id)===path)?.id||'';
 reportView=path==='/reports/dashboard'?'dashboard':'monthly';
 adminView=path==='/admin/brew-guide'?'brew':'menu';
 if(adminView!=='brew'){brewManage=false;brewFilters={};brewFilterOpen=false;brewSearch='';}
 view=adminView==='brew'?'Admin':path==='/reports/dashboard'?'Reports':path.startsWith('/people/')?'People':Object.keys(tabPaths).find(tab=>tabPaths[tab]===path)||'Overview';
 historyPage=1;
 render();
 if(focusHeading)$('#app h1')?.focus();
}
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());month=today.slice(0,7);
const fmt=(d,opt={day:'numeric',month:'short',year:'numeric'})=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',opt);
const rm=n=>(n<0?'−':'')+'RM '+(Math.abs(n)/100).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
const value=e=>e.accounted?0:e.amount??-e.items.reduce((a,i)=>a+i.qty*i.price,0),sum=(v,f)=>v.reduce((a,b)=>a+f(b),0),bal=(id,end='9999')=>sum(s.entries.filter(e=>e.person===id&&e.date<=end),value);
const name=id=>s.people.find(p=>p.id===id).name,dates=e=>e.end?fmt(e.date,{day:'numeric'})+'–'+fmt(e.end):fmt(e.date);
const desc=e=>e.items?e.items.map(i=>i.coffee+' × '+i.qty).join(', ')+(e.accounted?' (already accounted for)':''):e.reversalOf?'Payment reversal · '+e.reason+' · recorded '+new Date(e.createdAt).toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur'}):e.confirmed?'Confirmed remaining credit':e.opening?'Opening credit':'Payment received'+(e.paymentMethod?' via '+(e.paymentMethod==='rhb'?'RHB':'TNG'):'')+(s.entries.some(r=>r.reversalOf===e.id)?' (reversed)':'');
const ordered=entries=>[...entries].reverse().sort((a,b)=>(b.end||b.date).localeCompare(a.end||a.date));
const btn=(label,act,cls='btn',icon='')=>'<button class="'+cls+'" data-act="'+act+'">'+(icon?ic(icon):'')+label+'</button>';
const routeLink=(label,path,cls,active=false)=>'<a class="'+cls+'" href="'+path+'" data-route'+(active?' aria-current="page"':'')+'>'+label+'</a>';
const empty=message=>'<p class="empty">'+message+'</p>';
const stats=(end,rows)=>{let balances=s.people.map(p=>bal(p.id,end));return '<div class="stats">'+[[ic('wallet'),'Credit remaining',rm(sum(balances,n=>Math.max(0,n))),''],[ic('book'),'Unpaid balance',rm(sum(balances,n=>Math.max(0,-n))),'peach'],[ic('cup'),'Coffees taken',sum(rows,e=>sum(e.items||[],i=>i.qty)),'yellow']].map(([i,k,v,c])=>'<div class="stat"><span class="iconbox '+c+'">'+i+'</span><div><div class="meta">'+k+'</div><div class="number">'+v+'</div></div></div>').join('')+'</div>'};
const isPickup=e=>Array.isArray(e.items)&&!Object.hasOwn(e,'amount');
const deletePickupButton=e=>isPickup(e)?'<button type="button" class="btn" data-delete-pickup="'+esc(e.id)+'" aria-label="'+esc('Delete pickup on '+dates(e)+': '+desc(e))+'">Delete</button>':'';
const activity=e=>'<div class="item"><span class="iconbox '+(e.items?'yellow':'')+'">'+ic(e.items?'cup':'cash')+'</span><div><strong>'+esc(name(e.person))+'</strong><small>'+esc(desc(e))+'</small></div><div class="push"><span class="money">'+rm(value(e))+'</span><small>'+dates(e)+'</small></div>'+deletePickupButton(e)+'</div>';
const person=p=>routeLink('<span class="round '+(p.id==='k'?'tone':'')+'">'+esc(p.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())+'</span><div><strong>'+esc(p.name)+'</strong><small>'+(p.archived?'Archived':bal(p.id)<0?'Unpaid':bal(p.id)>0?'In credit':'Settled')+'</small></div><b class="push '+(bal(p.id)<0?'red':'green')+'">'+rm(bal(p.id))+'</b>',personPath(p.id),'item person');
const pickupHistory=rows=>rows.map(activity).join('')||empty('No pickups recorded yet. Use Log pickup to record the first one.');
const panel=(title,link,body)=>'<section class="panel"><div class="sidehead"><h2>'+title+'</h2>'+link+'</div>'+body+'</section>';
const historyHeaders=['Date','Entry','Change','Balance'];
const pageSize=10;
let historyPage=1;
let statementRange=null;
const personEntries=id=>s.entries.filter(entry=>entry.person===id).sort((a,b)=>a.date.localeCompare(b.date));
const inRange=(entry,range)=>!range||(entry.date>=range.start&&entry.date<=range.end);
const rangeLabel=range=>fmt(range.start)+' – '+fmt(range.end);
const openingBalance=(entries,range)=>range?sum(entries.filter(entry=>entry.date<range.start),value):0;
function accountRows(id){
 let balance=0;
 return personEntries(id)
  .map(entry=>{
   const change=value(entry);
   balance+=change;
   return {entry,cells:[dates(entry),desc(entry),rm(change),rm(balance)]};
  }).reverse();
}
function historyTable(id){
 const rows=accountRows(id);
 if(!rows.length)return empty('No pickups or payments have been recorded for this account.');
 const pages=Math.max(1,Math.ceil(rows.length/pageSize));
 historyPage=Math.min(pages,Math.max(1,historyPage));
 const start=(historyPage-1)*pageSize;
 const page=rows.slice(start,start+pageSize);
 const result=table([...historyHeaders,'Action'],page.map(row=>row.cells),index=>entryActions(page[index].entry));
 if(pages===1)return result;
 return result+'<div class="history-pages"><span aria-live="polite">Page '+historyPage+' of '+pages+' · '+rows.length+' entries</span><div class="actions"><button class="btn" data-act="previous" '+(historyPage===1?'disabled':'')+'>Previous</button><button class="btn" data-act="next" '+(historyPage===pages?'disabled':'')+'>Next</button></div></div>';
}
function exportPerson(){
 const customer=name(selected);
 const filename=customer.replace(/[^\p{L}\p{N}_-]+/gu,'-')||'Person';
 const range=statementRange;
 const header=[['Account history',customer]];
 if(range)header.push(['Period',rangeLabel(range)],['Opening balance',rm(openingBalance(personEntries(selected),range))]);
 header.push([range?'Closing balance':'Current balance',rm(bal(selected,range?.end))]);
 const rows=accountRows(selected).filter(row=>inRange(row.entry,range)).map(row=>row.cells);
 const suffix=range?'-'+range.start+'-to-'+range.end:'';
 downloadCsv([...header,[],historyHeaders,...rows],'Senandika-Kopi-'+filename+'-history'+suffix+'.csv');
}
function reportSummary(items){
 return '<dl class="sheet-summary">'+items.map(([label,amount])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(amount)+'</dd></div>').join('')+'</dl>';
}
function personalStatement(){
 const range=statementRange;
 const allEntries=personEntries(selected);
 const entries=allEntries.filter(entry=>inRange(entry,range));
 const rows=[];
 const opening=openingBalance(allEntries,range);
 let balance=opening;
 for(const e of entries){
  if(e.items){
   for(const i of e.items){
    const charge=e.accounted?0:i.qty*i.price;
    balance-=charge;
    rows.push([dates(e),i.coffee+(e.accounted?' · Previously accounted for':''),i.qty,rm(i.price),'—',rm(charge),rm(balance)]);
   }
  }else{
   balance+=value(e);
   rows.push([dates(e),desc(e),'—','—',rm(value(e)),'—',rm(balance)]);
  }
 }
 const period=range?rangeLabel(range):entries.length?fmt(entries[0].date)+' – '+fmt(entries.reduce((last,e)=>[last,e.end||e.date].sort()[1],entries[0].date)):'No transactions';
 const totals=[['Coffees taken',sum(entries,e=>sum(e.items||[],i=>i.qty))],['Payments received (net)',rm(sum(entries.filter(e=>!e.opening&&!e.confirmed&&!e.items),value))]];
 if(range)totals.push(['Opening balance',rm(opening)],['Closing balance',rm(balance)]);
 else totals.push([balance<0?'Amount due':'Credit remaining',rm(Math.abs(balance))]);
 const summary=reportSummary(totals);
 return {title:'Account statement',subject:name(selected),period,summary,details:'<h2>Transaction details</h2>'+table(['Date','Description','Qty','Unit price','Credit','Charge','Balance'],rows)};
}
function monthlyStatement(){
 const r=report(),balances=s.people.map(p=>bal(p.id,r.end));
 return {title:'Monthly ledger report',subject:fmt(month+'-01',{month:'long',year:'numeric'}),period:'All customer accounts',summary:reportSummary([['Coffees taken',sum(r.entries,e=>sum(e.items||[],i=>i.qty))],['Credit remaining',rm(sum(balances,n=>Math.max(0,n)))],['Amount due',rm(sum(balances,n=>Math.max(0,-n)))]]),details:'<h2>Month-end balances</h2>'+table(r.balanceHead,r.balances)+'<h2>Itemised activity</h2>'+table(r.head,r.rows)};
}
function showReport(personal){
 const r=personal?personalStatement():monthlyStatement();
 document.title='Senandika Kopi · '+r.title+' · '+r.subject;
 $('#app').innerHTML='<div class="report-tools">'+btn(personal?'Back to account':'Back to reports','returnReport')+'<div class="actions">'+(personal?btn('Change dates','changeStatementDates'):'')+btn('CSV',personal?'exportPerson':'export')+btn('Print / Save PDF','printReport','btn dark')+'</div></div><article class="report-sheet"><div class="sheet-brand"><img class="mark" src="/pwa/icon.svg" width="36" height="36" alt=""> Senandika Kopi</div><div class="sheet-heading"><div><p>'+esc(r.title)+'</p><h1 tabindex="-1">'+esc(r.subject)+'</h1><span>'+esc(r.period)+'</span></div><div class="issued">Issued<br><strong>'+fmt(today)+'</strong></div></div>'+r.summary+r.details+'<footer>Senandika Kopi &nbsp;·&nbsp; All amounts in Malaysian ringgit (MYR)</footer></article>';
 $('#app h1').focus();
 window.scrollTo(0,0);
}

function render(){
 document.title='Senandika Kopi · Coffee Ledger';
 renderOwnerNav();
 const titles={Overview:'Home',People:selected?name(selected):'Ledger',Reports:'Reports',Admin:adminView==='brew'?'Brew Guide & Specs':'Coffee menu',Settings:'Settings'};
 const head='<div class="title"><div><h1 tabindex="-1">'+esc(titles[view])+'</h1></div><span class="date">'+ic('date')+' '+fmt(today,{weekday:'short',day:'numeric',month:'short',year:'numeric'})+'</span></div>';
 let body='';
 if(view==='Overview')body=renderOwnerHome();
 if(view==='People')body=renderOwnerLedger();
 if(view==='Reports'){
  const tabs='<nav class="report-tabs" aria-label="Report views">'+routeLink('Monthly report','/reports','report-tab',reportView==='monthly')+routeLink('Dashboard','/reports/dashboard','report-tab',reportView==='dashboard')+'</nav>';
  const filter='<div class="reportbar report-month-toolbar"><label>Report month <input type="month" id="month" value="'+month+'"></label>';
  body=tabs+filter+(reportView==='monthly'?btn('Export report','monthlyStatement','btn dark','down'):'')+
   '</div><div id="report-results">'+renderReportResults()+'</div>';
 }
 if(view==='Settings'){
  const options=['system','light','dark'].map(mode=>'<label><input type="radio" name="appearance" value="'+mode+'" '+(themePreference===mode?'checked':'')+'>'+mode[0].toUpperCase()+mode.slice(1)+'</label>').join('');
  body=panel('Coffee menu',routeLink('Manage menu','/admin','btn'),'<p class="sub">Set prices and choose which drinks appear when you log a pickup.</p>')+'<div class="owner-settings-gap"></div>'+panel('Appearance','','<fieldset class="theme-choices"><legend>Theme for this browser</legend>'+options+'</fieldset>')+recoverySettings();
 }
 if(view==='Admin'){
  const rows=s.menu.map(c=>'<div class="item"><span class="iconbox yellow">'+ic('cup')+'</span><div><strong>'+esc(c.name)+'</strong><small>'+rm(c.price)+' per cup'+(c.archived?' · Hidden from pickups':'')+'</small></div><button class="btn push" data-edit-coffee="'+esc(c.id)+'" aria-label="Edit '+esc(c.name)+'">Edit</button></div>').join('');
  const tabs='<nav class="report-tabs" aria-label="Admin views">'+routeLink('Coffee menu','/admin','report-tab',adminView==='menu')+routeLink('Brew Guide &amp; Specs','/admin/brew-guide','report-tab',adminView==='brew')+'</nav>';
  body=tabs+(adminView==='brew'?renderBrewGuides(s.brewGuides||[]):panel('Menu items',btn('Add coffee','addcoffee','btn dark','plus'),rows||empty('No coffees on the menu yet. Select Add coffee to set a name and price.')));
 }
 $('#app').innerHTML=head+body
}
function renderReportResults(){
 if(reportView==='dashboard')return renderDashboard(s,month);
 const r=report();
 return stats(r.end,r.entries)+'<div class="reportblock">'+panel('Month-end balances','',table(r.balanceHead,r.balances))+'</div>'+
  panel('Monthly activity','',table(r.head,r.rows));
}
function table(head,rows,action){return '<div class="tablewrap"><table><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,index)=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+(action?'<td>'+action(index)+'</td>':'')+'</tr>').join('')+'</tbody></table></div>'+(!rows.length?'<p class="empty">No entries for this period.</p>':'')}
function report(){const end=month+'-31',entries=s.entries.filter(e=>e.date.startsWith(month)),head=['Date','Person','Entry','Unit price','Quantity','Change'],rows=ordered(entries).flatMap(e=>e.items?e.items.map(i=>[dates(e),name(e.person),i.coffee+(e.accounted?' (already accounted for)':''),rm(i.price),i.qty,rm(e.accounted?0:-i.qty*i.price)]):[[dates(e),name(e.person),desc(e),'','',rm(e.amount)]]);return {end,entries,head,rows,balanceHead:['Person','Credit left','Unpaid'],balances:s.people.map(p=>[p.name,rm(Math.max(0,bal(p.id,end))),rm(Math.max(0,-bal(p.id,end)))])}}
function csv(){let r=report(),lines=[['Coffee ledger',month],r.balanceHead,...r.balances,['Total',rm(sum(s.people,p=>Math.max(0,bal(p.id,r.end)))),rm(sum(s.people,p=>Math.max(0,-bal(p.id,r.end))))],[],r.head,...r.rows];downloadCsv(lines,'Senandika-Kopi-'+month+'.csv')}
function downloadCsv(lines,filename){let u=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(row=>row.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));let a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
const dlg=$('#dlg');
function sizeDialogToViewport(){
 const viewport=window.visualViewport;
 const fit=viewport&&Math.abs(viewport.scale-1)<.01;
 dlg.style.setProperty('--dialog-top',fit?viewport.offsetTop+'px':'0px');
 dlg.style.setProperty('--dialog-bottom',fit?Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px':'0px');
 dlg.style.setProperty('--dialog-height',fit?viewport.height+'px':'100dvh');
}
function updateDialogViewport(event){
 if(!dlg.open)return;
 sizeDialogToViewport();
 const field=document.activeElement;
 if(event.type!=='resize'||!field?.matches('input,select,textarea')||!dlg.contains(field))return;
 const body=dlg.querySelector('.dialog-body');
 const visible=body.getBoundingClientRect(),control=field.getBoundingClientRect();
 if(control.bottom>visible.bottom-12)body.scrollTop+=control.bottom-visible.bottom+12;
 else if(control.top<visible.top+12)body.scrollTop+=control.top-visible.top-12;
}
window.visualViewport?.addEventListener('resize',updateDialogViewport);
window.visualViewport?.addEventListener('scroll',updateDialogViewport);
dlg.addEventListener('cancel',event=>{if(working)event.preventDefault();});
function modal(title,body){
 dlg.innerHTML='<div class="between dialog-header"><h2 id="dialog-title" tabindex="-1" autofocus>'+esc(title)+'</h2>'+
  '<button type="button" class="x" aria-label="Close" data-act="close">×</button></div>'+
  '<div class="dialog-body">'+body+'</div>';
 sizeDialogToViewport();
 if(!dlg.open)dlg.showModal();
 dlg.querySelector('#dialog-title').focus({preventScroll:true});
}
function showDialogError(message){
 const error=dlg.querySelector('.error');
 if(!dlg.open||!error)return;
 error.textContent=message;
 error.scrollIntoView({block:'nearest'});
}
function statementDateFields(mode,range){
 if(mode==='month')return '<label>Month<input type="month" name="month" pattern="[0-9]{4}-[0-9]{2}" placeholder="YYYY-MM" required value="'+(range?.start||today).slice(0,7)+'"></label>';
 if(mode==='week')return '<label>Any date in the week<input type="date" name="week" required value="'+(range?.start||today)+'"></label><p class="sub statement-date-help">Weeks run Monday to Sunday.</p>';
 if(mode==='custom')return '<label>Start date<input type="date" name="start" required value="'+(range?.start||today)+'"></label><label>End date<input type="date" name="end" required value="'+(range?.end||today)+'"></label>';
 return '';
}
function chooseStatementDates(range){
 const mode=range?.mode||'all';
 const options=[['all','All time'],['month','Month'],['week','Week'],['custom','Custom dates']];
 modal('Export statement','<form data-type="statementRange"><label>Date range<select id="statement-mode" name="mode">'+options.map(([key,label])=>'<option value="'+key+'"'+(key===mode?' selected':'')+'>'+label+'</option>').join('')+'</select></label><div id="statement-dates">'+statementDateFields(mode,range)+'</div><div class="error" role="alert"></div><div class="foot"><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn dark">Preview statement</button></div></form>');
}
const isoDate=date=>date.toISOString().slice(0,10);
function validDate(value){
 return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&isoDate(new Date(value))===value;
}
function resolveStatementRange(fields){
 const {mode,month,week,start,end}=fields;
 if(mode==='all')return null;
 if(mode==='custom'){
  if(!validDate(start)||!validDate(end)||end<start)throw Error('Enter a start date and an end date on or after it.');
  return {mode,start,end};
 }
 if(mode==='month'&&validDate(month+'-01')){
  const first=month+'-01';
  const last=new Date(first);
  last.setUTCMonth(last.getUTCMonth()+1,0);
  return {mode,start:first,end:isoDate(last)};
 }
 if(mode==='week'&&validDate(week)){
  const date=new Date(week);
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  const monday=isoDate(date);
  date.setUTCDate(date.getUTCDate()+6);
  const sunday=isoDate(date);
  if(validDate(monday)&&validDate(sunday))return {mode,start:monday,end:sunday};
 }
 throw Error('Choose a valid date for the statement.');
}
function confirmPickupDeletion(id){
 const pickup=s.entries.find(e=>e.id===id&&isPickup(e));
 if(!pickup)return;
 modal('Delete pickup?','<p class="notice">'+esc(name(pickup.person)+' · '+dates(pickup)+' · '+desc(pickup))+'</p><p>This pickup will be removed from balances and reports. You can restore it later in Settings → Deleted pickups.</p><form data-type="deletePickup"><input type="hidden" name="person" value="'+esc(pickup.person)+'"><input type="hidden" name="id" value="'+esc(pickup.id)+'"><div class="error" role="alert"></div><div class="foot"><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn dark">Delete pickup</button></div></form>');
}
function coffeeForm(c){
 const visibility=c?'<label>Pickup availability<select name="availability"><option value="active">Available</option><option value="hidden" '+(c.archived?'selected':'')+'>Hidden</option></select></label>':'';
 modal(c?'Edit coffee':'Add coffee','<form data-type="menu"><input type="hidden" name="id" value="'+esc(c?.id||'')+'"><label>Coffee name<input name="name" maxlength="60" required value="'+esc(c?.name||'')+'"></label><label>Price per cup (RM)<input type="number" name="price" min="0" max="10000" step=".01" required value="'+(c?(c.price/100).toFixed(2):'')+'"></label>'+visibility+'<div class="error" role="alert"></div><div class="foot">'+btn('Cancel','close')+'<button class="btn dark">Save coffee</button></div></form>');
}
function line(){
 const options=s.menu.filter(c=>!c.archived).map(c=>'<option value="'+esc(c.id)+'" data-price="'+c.price+'">'+esc(c.name)+' · '+rm(c.price)+'</option>').join('');
 return '<div class="fields pickup-line"><label>Coffee<select class="coffee" required>'+options+'</select></label><label>Qty<input class="qty" type="number" min="1" max="999" required value="1"></label><button type="button" class="x" aria-label="Remove drink" data-act="remove">×</button></div>';
}
function entry(type){let active=s.people.filter(p=>!p.archived);
 if(type==='pickup'&&!s.menu.some(c=>!c.archived)){modal('No coffees available',routeLink('Manage coffee menu',tabPaths.Admin,'btn dark'));return}
 if(type!=='person'&&!active.length){modal('Add a person first',btn('Add person','addperson')+(type==='payment'?ownerPaymentQr():''));return}
 const pickupPayment='<fieldset class="pickup-payment"><legend>Payment</legend><label class="pickup-paid-toggle"><input type="checkbox" name="paidNow" value="true"><span><strong>Paid now by QR</strong><small>Create a payment record for this pickup total.</small></span></label><div class="pickup-payment-details"><div class="pickup-payment-total"><span>Amount to receive</span><strong id="paid-amount">RM 0.00</strong></div>'+ownerPaymentQr({open:true,selectName:'paymentMethod'})+'</div></fieldset>';
 let body=type==='person'?'<label>Person’s name<input name="name" maxlength="80" required></label>':'<label>Date<input type="date" name="date" value="'+today+'" required></label><label>Person<select name="person" required><option value="">Select a person</option>'+active.map(p=>'<option value="'+p.id+'" '+(selected===p.id?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>'+(type==='payment'?'<label>Amount received (RM)<input type="number" name="amount" min=".01" max="1000000" step=".01" required placeholder="0.00"></label>'+ownerPaymentQr():'<div id="lines">'+line()+'</div>'+btn('Add another coffee','more','link')+'<div class="notice" id="total"></div>'+pickupPayment);
 modal({person:'Add person',payment:'Record payment received',pickup:'Log a pickup'}[type],'<form id="entry" data-type="'+type+'">'+body+'<div role="alert" class="error"></div><div class="foot"><button type="button" data-act="close" class="btn">Cancel</button><button class="btn dark" data-submit-label>Save '+type+'</button></div></form>');total()}
function total(){
 const output=$('#total');
 if(!output)return;
 const lines=[...dlg.querySelectorAll('.pickup-line')];
 for(const line of lines)line.querySelector('[data-act=remove]').disabled=lines.length===1;
 const amount=sum(lines,line=>Number(line.querySelector('.coffee').selectedOptions[0].dataset.price)*Number(line.querySelector('.qty').value));
 output.textContent='Pickup total · '+rm(amount);
 const paid=dlg.querySelector('[name=paidNow]')?.checked;
 const paidAmount=$('#paid-amount');
 if(paidAmount)paidAmount.textContent=rm(amount);
 const submit=dlg.querySelector('[data-submit-label]');
 if(submit)submit.textContent=paid?'Save pickup & payment':'Save pickup';
}
async function save(action){
 if(working)return;
 working=true;
 const buttons=Array.from(dlg.querySelectorAll('button:enabled'));
 for(const button of buttons)button.disabled=true;
 try{
  const res=await fetch('/api/ledger',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...action,revision:s.revision})});
  const data=await res.json();
  if(!res.ok){
   if(res.status===409){
    await load();
    dlg.querySelector('button[type=submit],button.btn.dark')?.setAttribute('data-stale','true');
   }
   throw Error(data.error||'Could not save.');
  }
  s=data;
  dlg.close();
  render();
  $('#app h1')?.focus({preventScroll:true});
 }catch(error){
  showDialogError(error.message);
 }finally{
  working=false;
  for(const button of buttons)button.disabled=button.dataset.stale==='true';
 }
}
window.addEventListener('popstate',()=>{
 if(dlg.open)dlg.close();
 if(s)renderRoute(true);
});
document.addEventListener('click',ev=>{
 const link=ev.target.closest('a[data-route]');
 if(link){
  if(ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
  ev.preventDefault();
  if(dlg.open)dlg.close();
  const path=link.getAttribute('href');
  if(path!==location.pathname)history.pushState(null,'',path);
  renderRoute(true);
  window.scrollTo(0,0);
  return;
 }
 const b=ev.target.closest('button');if(!b)return;if(b.dataset.deletePickup){confirmPickupDeletion(b.dataset.deletePickup);return}if(b.dataset.editCoffee){coffeeForm(s.menu.find(c=>c.id===b.dataset.editCoffee));return}const a=b.dataset.act;if(!a)return;ev.preventDefault();
 if(a==='addcoffee')coffeeForm();else if(a==='retry')load();else if(a==='close'&&!working)dlg.close();else if(a==='addperson')entry('person');else if(['pickup','payment'].includes(a))entry(a);else if(a==='statement'||a==='changeStatementDates')chooseStatementDates(a==='statement'?null:statementRange);else if(a==='monthlyStatement')showReport(false);else if(a==='returnReport')render();else if(a==='printReport')window.print();else if(a==='exportPerson')exportPerson();else if(a==='previous'||a==='next'){historyPage+=a==='next'?1:-1;render()}else if(a==='export')csv();else if(a==='all')modal('Pickup history',pickupHistory(ordered(s.entries.filter(e=>e.items))));else if(a==='more'){
  const lines=$('#lines');
  lines.insertAdjacentHTML('beforeend',line());
  total();
  lines.lastElementChild.querySelector('.coffee').focus();
 }else if(a==='remove'){
  const row=b.closest('.pickup-line');
  const neighbor=row.nextElementSibling||row.previousElementSibling;
  if(neighbor){row.remove();total();neighbor.querySelector('.coffee').focus();}
 }else if(a==='archive'){let p=s.people.find(p=>p.id===selected);modal(p.archived?'Restore person?':'Archive person?','<p class="notice">'+esc(p.name)+(p.archived?' will appear in the pickup list.':' will be removed from the pickup list. Their balance and history will be kept.')+'</p><div class="error" role="alert"></div><div class="foot"><button type="button" class="btn" data-act="close">Cancel</button>'+btn(p.archived?'Restore person':'Archive person','confirmarchive','btn dark')+'</div>')}else if(a==='confirmarchive')save({type:'archive',person:selected})});
document.addEventListener('change',ev=>{
 if(ev.target.id==='month'){
  if(/^\d{4}-\d{2}$/.test(ev.target.value)&&validDate(ev.target.value+'-01')){
   month=ev.target.value;
   $('#report-results').innerHTML=renderReportResults();
  }
  return;
 }
 if(ev.target.id==='statement-mode'){
  const mode=ev.target.value;
  $('#statement-dates').innerHTML=statementDateFields(mode,statementRange?.mode===mode?statementRange:null);
  dlg.querySelector('.error').textContent='';
  return;
 }
 if(ev.target.name==='appearance'){
 const theme=ev.target.value;applyTheme(theme);
 try{localStorage.setItem(themeKey,theme)}catch{}
 return;
}if(ev.target.matches('.coffee'))total()});
document.addEventListener('input',total);document.addEventListener('submit',ev=>{ev.preventDefault();let f=ev.target,a={type:f.dataset.type,...Object.fromEntries(new FormData(f))};if(a.type==='statementRange'){
 try{statementRange=resolveStatementRange(a)}catch(error){
  showDialogError(error.message);
  return;
 }
 dlg.close();
 showReport(true);
 return;
}if(a.type==='restoreBackup')a.backup=pendingBackup;if(a.type==='payment')a.amount=Math.round(Number(a.amount)*100);if(a.type==='menu'){a.price=Math.round(Number(a.price)*100);a.archived=a.availability==='hidden'}if(a.type==='pickup'){a.items=[...f.querySelectorAll('.fields')].map(l=>({id:l.querySelector('.coffee').value,price:Number(l.querySelector('.coffee').selectedOptions[0].dataset.price),qty:Number(l.querySelector('.qty').value)}));a.paidNow=a.paidNow==='true'}save(a)});
const ledgerLoading=$('#ledger-loading');
async function load(){
 const app=$('#app');
 if(!s&&!ledgerLoading.isConnected)app.replaceChildren(ledgerLoading);
 try{
  const response=await fetch('/api/ledger');
  if(!response.ok)throw Error();
  s=await response.json();
  renderRoute();
 }catch{
  app.innerHTML='<div class="empty">Could not load the ledger. '+btn('Retry','retry')+'</div>';
 }
}
load();

if('serviceWorker' in navigator){
 navigator.serviceWorker.register('/service-worker.js').catch(error=>{
  console.warn('Could not register the app service worker.',error);
 });
}


const ownerTabs=[
 ['Home','/','home','Overview'],
 ['Ledger','/people','book','People'],
 ['Brew Guides','/admin/brew-guide','cup','Admin'],
 ['Reports','/reports','chart','Reports']
];
function ownerLedgerGroups(people,balance){
 const unpaid=[],other=[],archived=[];
 const balances=new Map(people.map(person=>[person.id,balance(person.id)]));
 for(const person of people){
  (balances.get(person.id)<0?unpaid:person.archived?archived:other).push(person);
 }
 const byName=(a,b)=>a.name.localeCompare(b.name);
 unpaid.sort((a,b)=>balances.get(a.id)-balances.get(b.id)||byName(a,b));
 return {unpaid,other:other.sort(byName),archived:archived.sort(byName)};
}
function renderOwnerNav(){
 $('#nav').innerHTML=ownerTabs.map(([label,path,icon,section])=>{
  const active=view===section&&(section!=='Admin'||adminView==='brew');
  return routeLink(ic(icon)+'<span>'+label+'</span>',path,'nav'+(active?' on':''),active);
 }).join('');
 const settings=$('#settings-link');
 if(view==='Settings'||(view==='Admin'&&adminView!=='brew'))settings.setAttribute('aria-current','true');
 else settings.removeAttribute('aria-current');
}
function renderOwnerHome(){
 const groups=ownerLedgerGroups(s.people,bal);
 const owed=sum(groups.unpaid,p=>-bal(p.id));
 const credit=sum(s.people,p=>Math.max(0,bal(p.id)));
 const cups=sum(s.entries,e=>sum(e.items||[],i=>i.qty));
 const metrics=[['Total unpaid',rm(owed),'',groups.unpaid.length?(groups.unpaid.length+' '+(groups.unpaid.length===1?'account':'accounts')):'Nothing outstanding'],['Credit remaining',rm(credit),'','Across all accounts'],['Cups picked up',String(cups),'','All recorded pickups']];
 const summary='<section class="owner-summary" aria-label="Ledger totals"><dl>'+metrics.map(([label,value,cls,note])=>
  '<div class="'+cls+'"><dt>'+label+'</dt><dd>'+value+'</dd><small>'+note+'</small></div>').join('')+'</dl></section>';
 const actions='<div class="owner-actions">'+btn('Log pickup','pickup','btn dark','plus')+btn('Record payment','payment','btn','wallet')+'</div>';
 const open=groups.unpaid.length?groups.unpaid.slice(0,4).map(ownerAccountRow).join(''):empty('No unpaid balances.');
 const recent=ordered(s.entries.filter(e=>!e.opening&&!e.confirmed)).slice(0,5).map(ownerActivityRow).join('')||empty('No pickups or payments recorded yet.');
 return actions+summary+'<div class="owner-home-grid">'+panel('Unpaid accounts',routeLink('Open ledger','/people','link'),open)+panel('Recent activity','',recent)+'</div>';
}
function ownerActivityRow(entry){
 const customer=entry.person;
 return routeLink('<span class="iconbox '+(entry.items?'yellow':'')+'">'+ic(entry.items?'cup':'cash')+'</span><div class="owner-row-main"><strong>'+esc(name(customer))+'</strong><small>'+esc(desc(entry))+'</small></div><div class="owner-row-value"><b>'+rm(value(entry))+'</b><small>'+dates(entry)+'</small></div>',personPath(customer),'item person owner-account-row');
}
function ownerAccountRow(person){
 const amount=bal(person.id);
 const status=(amount<0?'Unpaid':amount>0?'In credit':'Settled')+(person.archived?' · Archived':'');
 const initials=person.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]||'').join('').toUpperCase();
 return routeLink('<span class="round" aria-hidden="true">'+esc(initials)+'</span><div class="owner-row-main"><strong>'+esc(person.name)+'</strong><small>'+status+'</small></div><b class="owner-row-value '+(amount<0?'red':amount>0?'green':'')+'">'+rm(Math.abs(amount))+'</b>',personPath(person.id),'item person owner-account-row');
}
function renderOwnerLedger(){
 if(selected){
  const person=s.people.find(p=>p.id===selected),amount=bal(person.id);
  const status=amount<0?'Unpaid balance':amount>0?'Credit remaining':'Balance settled';
  const intro='<div class="owner-account-summary"><div><span>'+status+'</span><strong class="'+(amount<0?'red':amount>0?'green':'')+'">'+rm(Math.abs(amount))+'</strong></div>'+routeLink('All accounts','/people','btn')+'</div>';
  const actions='<div class="owner-account-actions">'+(!person.archived?btn('Log pickup','pickup','btn dark','plus')+btn('Record payment','payment','btn','wallet'):'')+
   btn('Export statement','statement','btn','down')+btn(person.archived?'Restore person':'Archive person','archive','btn')+'</div>';
  return intro+actions+panel('Account history','',historyTable(person.id));
 }
 const groups=ownerLedgerGroups(s.people,bal);
 const section=(title,people,blank='')=>panel(title,people.length?'<span class="owner-list-count">'+people.length+'</span>':'',
  people.length?people.map(ownerAccountRow).join(''):empty(blank));
 return '<div class="owner-ledger-toolbar">'+btn('Add person','addperson','btn dark','plus')+'</div>'+
  '<div class="owner-ledger-groups">'+section('Unpaid accounts',groups.unpaid,'No unpaid balances.')+
  section('Other accounts',groups.other,'No other active accounts.')+
  (groups.archived.length?section('Archived accounts',groups.archived):'')+'</div>';
}
function ownerPaymentQr({open=false,selectName=''}={}){
 if(!paymentQrEnabled&&!rhbQrEnabled)return '<p>QR images are not configured for this deployment.</p>';
 return `<details class="owner-payment-info"${open?' open':''}>
  <summary>Show DuitNow QR</summary>
  <label>Receive payment via
   <span class="qr-choice"><select${selectName?' name="'+selectName+'"':''}>
    ${paymentQrEnabled?'<option value="tng">Touch ’n Go eWallet (TNG)</option>':''}
    ${rhbQrEnabled?'<option value="rhb">RHB Bank</option>':''}
   </select></span>
  </label>
  <div aria-live="polite" class="qr-cards">
   <figure class="qr-tng"><div><img src="/duitnow-payment.jpeg" loading="lazy" alt="Touch ’n Go DuitNow QR"></div><figcaption>Senandika Kopi</figcaption></figure>
   <figure class="qr-rhb"><div><img src="/rhb-payment.jpeg" loading="lazy" alt="RHB DuitNow QR"></div><figcaption>RHB Bank</figcaption></figure>
  </div>
  <p>Save the payment only after you receive it.</p>
 </details>`;
}


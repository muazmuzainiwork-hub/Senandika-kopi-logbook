function dashboardData(ledger,selectedMonth){
 const lastDay=new Date(selectedMonth+'-01T00:00:00Z');
 lastDay.setUTCMonth(lastDay.getUTCMonth()+1,0);
 const end=lastDay.toISOString().slice(0,10);
 const months=[];
 for(let offset=5;offset>=0;offset--){
  const date=new Date(selectedMonth+'-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth()-offset);
  months.push({month:date.toISOString().slice(0,7),cups:0,charges:0,payments:0});
 }
 const buckets=new Map(months.map(bucket=>[bucket.month,bucket]));
 const mix=new Map();
 const customers=new Set();
 const balances=new Map(ledger.people.map(person=>[person.id,0]));
 let grouped=false;
 let accounted=false;
 let adjustments=0;
 for(const entry of ledger.entries){
  const entryMonth=entry.date.slice(0,7);
  const bucket=buckets.get(entryMonth);
  const selected=entryMonth===selectedMonth;
  if(entry.date<=end&&balances.has(entry.person)){
   balances.set(entry.person,balances.get(entry.person)+value(entry));
  }
  if(entry.items){
   let cups=0;
   for(const item of entry.items){
    cups+=item.qty;
    if(selected)mix.set(item.coffee,(mix.get(item.coffee)||0)+item.qty);
   }
   if(bucket){
    bucket.cups+=cups;
    bucket.charges+=entry.accounted?0:sum(entry.items,item=>item.qty*item.price);
    grouped=grouped||Boolean(entry.end&&entry.end!==entry.date);
    accounted=accounted||Boolean(entry.accounted);
   }
   if(selected&&cups>0)customers.add(entry.person);
  }else if(entry.opening||entry.confirmed){
   if(selected)adjustments+=value(entry);
  }else if(bucket){
   bucket.payments+=value(entry);
  }
 }
 return {
  end,months,current:months[months.length-1],customers:customers.size,
  mix:[...mix].map(([name,cups])=>({name,cups})).sort((a,b)=>b.cups-a.cups||a.name.localeCompare(b.name)),
  balances:ledger.people.map(person=>({...person,balance:balances.get(person.id)}))
   .sort((a,b)=>a.balance-b.balance||a.name.localeCompare(b.name)),
  grouped,accounted,adjustments
 };
}

function dashboardBar(amount,maximum,tone=''){
 const width=maximum>0?Math.min(100,Math.max(0,amount/maximum*100)):0;
 return '<div class="chart-track" aria-hidden="true"><span class="chart-fill '+tone+'" style="width:'+width+'%"></span></div>';
}

function dashboardCard(title,description,content){
 return '<section class="panel dashboard-card"><div class="dashboard-heading"><h2>'+title+'</h2><p>'+description+'</p></div>'+content+'</section>';
}

function monthlyCupsChart(data){
 const maximum=Math.max(...data.months.map(bucket=>bucket.cups));
 if(!maximum)return empty('No pickups recorded in these six months.');
 const bars=data.months.map(bucket=>{
  const label=fmt(bucket.month+'-01',{month:'short',year:'numeric'});
  const current=bucket===data.current?' current-month':'';
  return '<li class="chart-row'+current+'"><div class="chart-row-heading"><span>'+label+'</span><strong>'+bucket.cups.toLocaleString('en-MY')+' cups</strong></div>'+dashboardBar(bucket.cups,maximum)+'</li>';
 }).join('');
 return '<ol class="chart-list">'+bars+'</ol>';
}

function monthlyMoneyChart(data){
 const maximum=Math.max(...data.months.flatMap(bucket=>[bucket.payments,bucket.charges]));
 if(!maximum)return empty('No payments or coffee charges recorded in these six months.');
 const bars=data.months.map(bucket=>{
  const label=fmt(bucket.month+'-01',{month:'short',year:'numeric'});
  const current=bucket===data.current?' current-month':'';
  return '<li class="chart-row'+current+'"><h3>'+label+'</h3><div class="chart-row-heading"><span>Payments received</span><strong>'+rm(bucket.payments)+'</strong></div>'+dashboardBar(bucket.payments,maximum)+'<div class="chart-row-heading"><span>Coffee charges</span><strong>'+rm(bucket.charges)+'</strong></div>'+dashboardBar(bucket.charges,maximum,'charge-fill')+'</li>';
 }).join('');
 return '<ol class="chart-list money-chart">'+bars+'</ol>';
}

function coffeeMixChart(data){
 if(!data.mix.length)return empty('No pickups in this month. Choose another report month to see the coffee mix.');
 const maximum=Math.max(...data.mix.map(item=>item.cups));
 const bars=data.mix.map(item=>{
  const share=data.current.cups?Math.round(item.cups/data.current.cups*100):0;
  return '<li class="chart-row"><div class="chart-row-heading"><span>'+esc(item.name)+'</span><strong>'+item.cups.toLocaleString('en-MY')+' cups · '+share+'%</strong></div>'+dashboardBar(item.cups,maximum)+'</li>';
 }).join('');
 return '<ul class="chart-list">'+bars+'</ul>';
}

function customerBalanceChart(data){
 if(!data.balances.length)return empty('No customer accounts yet.');
 const maximum=Math.max(...data.balances.map(person=>Math.abs(person.balance)));
 const bars=data.balances.map(person=>{
  const status=person.balance<0?'Amount due':person.balance>0?'Credit remaining':'Settled';
  const label=esc(person.name)+(person.archived?' <span class="muted">(archived)</span>':'');
  return '<li class="chart-row"><div class="chart-row-heading">'+routeLink(label,personPath(person.id),'dashboard-person')+'<strong>'+rm(Math.abs(person.balance))+'</strong></div><p class="balance-status">'+status+'</p>'+dashboardBar(Math.abs(person.balance),maximum,person.balance<0?'charge-fill':'')+'</li>';
 }).join('');
 return '<ul class="chart-list">'+bars+'</ul>';
}

function renderDashboard(ledger,selectedMonth){
 const data=dashboardData(ledger,selectedMonth);
 const period=fmt(selectedMonth+'-01',{month:'long',year:'numeric'});
 const history=fmt(data.months[0].month+'-01',{month:'short',year:'numeric'})+' – '+fmt(selectedMonth+'-01',{month:'short',year:'numeric'});
 const metrics=[
  ['Coffees taken',data.current.cups.toLocaleString('en-MY')],
  ['Coffee charges',rm(data.current.charges)],
  ['Payments received (net)',rm(data.current.payments)],
  ['Customers with pickups',data.customers]
 ];
 const summary='<section class="dashboard-summary" aria-label="'+esc('Summary for '+period)+'"><h2>'+period+'</h2><dl class="dashboard-metrics">'+metrics.map(([label,amount])=>'<div><dt>'+label+'</dt><dd>'+amount+'</dd></div>').join('')+'</dl></section>';
 const notes=['Charges use the price saved with each pickup. Opening and confirmed credits count toward customer balances. Payments received exclude those credits and are net of reversals. Reversals correct the original payment month. Deleted pickups are excluded until restored.'];
 if(data.adjustments)notes.push('Opening and confirmed credits recorded this month total '+rm(data.adjustments)+'.');
 if(data.grouped)notes.push('Pickups recorded as a date range are counted in their start month.');
 if(data.accounted)notes.push('Previously accounted-for pickups contribute to cup counts with no new charge.');
 return summary+'<div class="dashboard-grid">'+
  dashboardCard('Coffees taken',history+' · cups per month',monthlyCupsChart(data))+
  dashboardCard('Coffee mix',period+' · cups and share of pickups',coffeeMixChart(data))+
  dashboardCard('Payments & coffee charges',history+' · Malaysian ringgit',monthlyMoneyChart(data))+
  dashboardCard('Customer balances','As of '+fmt(data.end)+' · select a name to open the account',customerBalanceChart(data))+
  '</div><details class="dashboard-notes"><summary>How these figures are calculated</summary>'+notes.map(note=>'<p>'+esc(note)+'</p>').join('')+'</details>';
}

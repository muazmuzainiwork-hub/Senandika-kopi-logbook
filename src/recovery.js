let pendingBackup=null;
function entryActions(e){
 if(isPickup(e))return deletePickupButton(e);
 if(e.opening||e.confirmed||e.reversalOf||s.entries.some(r=>r.reversalOf===e.id))return '';
 return '<button type="button" class="btn" data-reverse-payment="'+esc(e.id)+'">Reverse payment</button>';
}
function recoverySettings(){
 const deleted=s.deletedPickups||[];
 const rows=deleted.map(e=>[name(e.person),dates(e),desc(e),rm(-value(e)),new Date(e.deletedAt).toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur'})]);
 const restore=(index)=>'<button class="btn" type="button" data-restore-pickup="'+esc(deleted[index].id)+'">Restore pickup</button>';
 return '<div class="reportblock"></div>'+panel('Backup & restore','',
  '<div class="recovery-content"><p>Download a complete copy of customers, coffee menu, transactions, deleted pickups and correction history.</p><div class="actions recovery-actions">'+btn('Download backup','backup','btn dark')+btn('Restore from file','restoreBackup')+btn('Download pre-restore backup','previousBackup')+'</div><p class="muted">Restoring replaces the ledger with the selected backup. A pre-restore copy is saved automatically and kept until your next restore. CSV and PDF statements cannot be restored.</p></div>')+
  '<div class="reportblock"></div>'+panel('Deleted pickups', '<span>'+deleted.length+' records</span>',deleted.length?table(['Person','Pickup date','Coffee','Charge','Deleted (Malaysia time)','Action'],rows,restore):empty('No deleted pickups. Pickups deleted from now on can be restored here.'));
}
function correctionForm(type,e,body,button){
 return body+'<form data-type="'+type+'"><input type="hidden" name="person" value="'+esc(e.person)+'"><input type="hidden" name="id" value="'+esc(e.id)+'">'+(type==='reversePayment'?'<label>Reason<input name="reason" required maxlength="500" placeholder="For example, duplicate payment" autocomplete="off"></label>':'')+'<div class="error" role="alert"></div><div class="foot"><button class="btn" type="button" data-act="close" autofocus>Cancel</button><button class="btn dark" type="submit">'+button+'</button></div></form>';
}
function reversePayment(id){
 const e=s.entries.find(e=>e.id===id);if(!e)return;
 modal('Reverse payment?',correctionForm('reversePayment',e,'<p class="notice">'+esc(name(e.person)+' · '+dates(e)+' · '+rm(e.amount))+'</p><p>The original stays visible. An offsetting entry will correct the balance and reports on the original payment date. The reason and time of this correction will be recorded. Add the correct payment separately if needed.</p>','Reverse payment'));
}
function restorePickup(id){
 const e=(s.deletedPickups||[]).find(e=>e.id===id);if(!e)return;
 modal('Restore pickup?',correctionForm('restorePickup',e,'<p class="notice">'+esc(name(e.person)+' · '+dates(e)+' · '+desc(e))+'</p><p>This restores the original pickup and its saved price. Balances and reports will be recalculated.</p>','Restore pickup'));
}
function downloadJson(data,label){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='Senandika-Kopi-'+label+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function downloadBackup(previous=false){
 modal('Download backup','<p class="notice" role="status">Preparing your backup…</p>');
 try{
  const res=await fetch(previous?'/api/backup/previous':'/api/backup');const data=await res.json();
  if(!res.ok)throw Error(data.error||'Could not download the backup.');
  downloadJson(data,previous?'pre-restore':'backup');
  modal('Backup ready','<p class="notice">The download has started. Keep this file somewhere safe; it contains your customer and payment records.</p>'+btn('Close','close'));
 }catch(e){modal('Backup unavailable','<p class="notice" role="alert">'+esc(e.message)+'</p>'+btn('Close','close'));}
}
function chooseBackup(){
 pendingBackup=null;
 modal('Restore from backup','<p class="notice">Choose a Senandika Kopi JSON backup to preview it. Nothing is changed until you confirm.</p><label>Backup file<input type="file" id="backup-file" accept=".json,application/json"></label><div class="error" role="alert"></div>'+btn('Cancel','close'));
}
async function previewBackup(file){
 if(!file)return;
 try{
  if(file.size>3000000)throw Error('This file is too large. Choose a Senandika Kopi backup.');
  const backup=JSON.parse(await file.text());
  if(backup.format!=='senandika-kopi-backup'||backup.version!==1||!backup.ledger||!['people','menu','entries','deletedPickups','audit'].every(k=>Array.isArray(backup.ledger[k])))throw Error('Choose a valid Senandika Kopi JSON backup.');
  pendingBackup=backup;
  const l=backup.ledger;
  modal('Replace ledger with backup?','<p class="notice">This replaces all current ledger records. Records added after the backup will no longer be in the active ledger.</p>'+table(['Records','Current','Backup'],[['Customers',s.people.length,l.people.length],['Coffee menu',s.menu.length,l.menu.length],['Transactions',s.entries.length,l.entries.length],['Deleted pickups',(s.deletedPickups||[]).length,l.deletedPickups.length]])+'<p class="notice">A copy of the current ledger is saved automatically before replacement. Download it later using “Download pre-restore backup”.</p><form data-type="restoreBackup"><label>Type RESTORE to confirm<input name="confirm" required pattern="RESTORE" autocomplete="off"></label><div class="error" role="alert"></div><div class="foot"><button class="btn" type="button" data-act="close" autofocus>Cancel</button><button class="btn dark" type="submit">Replace ledger</button></div></form>');
 }catch(e){pendingBackup=null;dlg.querySelector('.error').textContent=e instanceof SyntaxError?'This file is not valid JSON.':e.message;}
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b||working)return;
 if(b.dataset.reversePayment)reversePayment(b.dataset.reversePayment);
 else if(b.dataset.restorePickup)restorePickup(b.dataset.restorePickup);
 else if(b.dataset.act==='backup')downloadBackup();
 else if(b.dataset.act==='previousBackup')downloadBackup(true);
 else if(b.dataset.act==='restoreBackup')chooseBackup();
});
document.addEventListener('change',ev=>{if(ev.target.id==='backup-file')previewBackup(ev.target.files[0]);});

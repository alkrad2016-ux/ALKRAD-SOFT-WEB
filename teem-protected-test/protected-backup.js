/* Isolated PWA rehearsal backup, bound to edition. No legacy plaintext imports. */
'use strict';
(()=>{
 const MAX_FILE=24*1024*1024,FORMAT='ALKRAD-PWA-BACKUP-1';
 function passwordDialog(create){
  return new Promise(resolve=>{
   const d=document.createElement('dialog');d.dir='rtl';
   d.innerHTML='<form><h2 id="backup-title"></h2><p>احتفظ بكلمة مرور النسخة في مكان آمن.</p><label>كلمة المرور <input id="backup-password" type="password" required minlength="12" maxlength="256" autocomplete="new-password"></label><label id="backup-confirm-label">تأكيد كلمة المرور <input id="backup-confirm" type="password" minlength="12" maxlength="256" autocomplete="new-password"></label><label id="backup-replace-label"><input id="backup-replace" type="checkbox"> أوافق على استبدال الدفتر الحالي بعد التحقق من الملف</label><p id="backup-message" role="status"></p><button id="backup-submit">متابعة</button><button id="backup-cancel" type="button">إلغاء</button></form>';
   const $=id=>d.querySelector('#'+id),p=$('backup-password'),c=$('backup-confirm'),ack=$('backup-replace');
   $('backup-title').textContent=create?'تصدير نسخة مشفرة':'استعادة نسخة مشفرة';
   c.required=create;$('backup-confirm-label').hidden=!create;ack.required=!create;$('backup-replace-label').hidden=create;
   let closed=false;function finish(value){if(closed)return;closed=true;p.value=c.value='';d.close();d.remove();resolve(value);}
   d.addEventListener('cancel',e=>{e.preventDefault();finish(null)});
   $('backup-cancel').onclick=()=>finish(null);
   d.querySelector('form').onsubmit=e=>{e.preventDefault();if(create&&p.value!==c.value){$('backup-message').textContent='كلمتا المرور غير متطابقتين';return;}finish(p.value)};
   document.body.append(d);d.showModal();
  });
 }
 async function encode(edition,snapshot,password){
  const vault=AlkradProtectedVault,salt=crypto.getRandomValues(new Uint8Array(16)),key=await vault.derive(password,salt);
  // Inner authenticated payload marks a backup rather than a live record.
  const record=await vault.seal(key,salt,edition,snapshot.revision,{format:FORMAT,state:snapshot.state});
  const raw=JSON.stringify({format:FORMAT,record});
  if(raw.length>MAX_FILE)throw Error('حجم النسخة كبير جداً');return raw;
 }
 async function decode(edition,raw,password){
  if(typeof raw!=='string'||raw.length>MAX_FILE)throw Error('Invalid backup size');
  const x=JSON.parse(raw);
  if(!x||Object.keys(x).sort().join(',')!=='format,record'||x.format!==FORMAT)throw Error('Invalid backup format');
  const vault=AlkradProtectedVault,info=vault.validate(x.record,edition),key=await vault.derive(password,info.salt),clear=await vault.unseal(key,x.record,edition);
  if(!clear||Object.keys(clear).sort().join(',')!=='format,state'||clear.format!==FORMAT)throw Error('Invalid backup content');
  return clear.state;
 }
 function download(edition,raw){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.href=url;a.download='ALKRAD-'+edition+'-encrypted-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function install(edition,host){
  const exportButton=document.getElementById('secureBackup'),input=document.getElementById('secureRestore');
  exportButton.onclick=()=>host.exclusive(async()=>{
    const snapshot=host.snapshot(),password=await passwordDialog(true);
    if(password===null)return;
    download(edition,await encode(edition,snapshot,password));host.message('تم تجهيز النسخة المشفرة للتنزيل');
  });
  input.onchange=async()=>{const file=input.files[0];input.value='';if(!file)return;await host.exclusive(async()=>{
   if(file.size>MAX_FILE)throw Error('حجم النسخة كبير جداً');
   const password=await passwordDialog(false);if(password===null)return;
   const next=host.validate(await decode(edition,await file.text(),password));
   // Preview first, then ask for final confirmation before replacing the current book.
   if(!confirm('تم التحقق من النسخة المشفرة. هل تريد استبدال الدفتر الحالي؟'))return;
   await host.replace(next);host.message('تمت استعادة النسخة المشفرة');
  });};
 }
 globalThis.AlkradProtectedBackup=Object.freeze({install,encode,decode});
})();

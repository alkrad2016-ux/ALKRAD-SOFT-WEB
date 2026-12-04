/* Password-protected experimental browser vault. Not production licensing.
 * Separate DB, no migration or deletion of existing preview records.
 * Browser code, same-origin scripts and unlocked sessions remain trusted.
 */
'use strict';
(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
 const FORMAT='ALKRAD-PWA-VAULT-1',MAX=16*1024*1024,ITER=600000;
 const editions=new Set(['teem','pro','plus','basic']);
 const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
 const bytes=(s,max)=>{if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||!s.length)throw Error('Invalid encoded data');const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));if(b.length>max||b64(b)!==s)throw Error('Invalid encoding');return b};
 const random=n=>crypto.getRandomValues(new Uint8Array(n));
 const validRev=n=>Number.isSafeInteger(n)&&n>=1;
 function validEdition(e){if(!editions.has(e))throw Error('Invalid edition');}
 function passwordCheck(p){if(typeof p!=='string'||p.length<12||p.length>256)throw Error('كلمة المرور يجب أن تكون بين 12 و256 محرفاً');}
 async function derive(password,salt){passwordCheck(password);if(salt.length!==16)throw Error('Invalid salt');const input=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},input,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
 function validate(record,edition){
  validEdition(edition);
  if(!record||Object.keys(record).sort().join(',')!=='body,edition,format,iv,revision,salt'||record.format!==FORMAT||record.edition!==edition||!validRev(record.revision))throw Error('Invalid vault record');
  const salt=bytes(record.salt,16),iv=bytes(record.iv,12),body=bytes(record.body,MAX+16);
  if(salt.length!==16||iv.length!==12||body.length<16)throw Error('Invalid vault sizes');
  return {salt,iv,body};
 }
 const aad=(edition,revision,salt)=>enc.encode(FORMAT+'|'+edition+'|'+revision+'|'+salt);
 async function seal(key,salt,edition,revision,state){
  validEdition(edition);if(!validRev(revision)||salt.length!==16)throw Error('Invalid revision or salt');
  const data=enc.encode(JSON.stringify(state));if(data.length>MAX)throw Error('حجم البيانات يتجاوز حد النسخة التجريبية');
  const iv=random(12),saltText=b64(salt);
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(edition,revision,saltText)},key,data);
  return {format:FORMAT,edition,revision,salt:saltText,iv:b64(iv),body:b64(new Uint8Array(encrypted))};
 }
 async function unseal(key,record,edition){
  const {iv,body}=validate(record,edition);
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(edition,record.revision,record.salt)},key,body);
  return JSON.parse(dec.decode(clear));
 }
 function open(edition){validEdition(edition);return new Promise((resolve,reject)=>{const req=indexedDB.open('alkrad-pwa-protected-test-v1-'+edition,1);req.onupgradeneeded=()=>req.result.createObjectStore('vault');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Database blocked'));});}
 function read(db){return new Promise((resolve,reject)=>{const tx=db.transaction('vault'),req=tx.objectStore('vault').get('current');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error||Error('Read aborted'));});}
 function compareWrite(db,expected,next){return new Promise((resolve,reject)=>{
  const tx=db.transaction('vault','readwrite'),store=tx.objectStore('vault'),r=store.get('current');
  r.onsuccess=()=>{const actual=r.result;
   if(expected===undefined?actual!==undefined:!actual||actual.revision!==expected.revision||actual.body!==expected.body||actual.iv!==expected.iv||actual.salt!==expected.salt||actual.edition!==expected.edition||actual.format!==expected.format){tx.abort();return;}
   store.put(next,'current');
  };
  tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(Error('تعذر الحفظ أو تغير الدفتر في نافذة أخرى؛ أعد فتح التطبيق'));
 });}
 async function unlock(db,edition,password,initialState){
  const before=await read(db);let salt,key,record,state;
  if(before!==undefined){salt=validate(before,edition).salt;key=await derive(password,salt);state=await unseal(key,before,edition);record=before;}
  else{salt=random(16);key=await derive(password,salt);state=initialState;record=await seal(key,salt,edition,1,state);await compareWrite(db,undefined,record);}
  let writing=false;
  return Object.freeze({
   read:()=>({revision:record.revision,state:structuredClone(state)}),
   write:async(next,revision)=>{if(writing||revision!==record.revision||!validRev(revision+1))throw Error('Revision conflict');writing=true;try{const snapshot=structuredClone(next),candidate=await seal(key,salt,edition,revision+1,snapshot);await compareWrite(db,record,candidate);record=candidate;state=snapshot;return record.revision;}finally{writing=false;}}
  });
 }
 globalThis.AlkradProtectedVault=Object.freeze({open,read,unlock,derive,seal,unseal,validate,compareWrite});
})();

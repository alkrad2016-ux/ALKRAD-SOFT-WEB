/* Idle lock for the private encrypted browser rehearsal. No commercial approval.
 * Reload discards the unlocked JS session and unsaved form input. IndexedDB
 * transactions remain atomic. Browser throttling is checked again on resume.
 */
'use strict';
(()=>{
 const IDLE_MS=5*60*1000;
 function install(button){
  let last=Date.now(),timer,locked=false;
  function lock(){
   if(locked)return;locked=true;clearTimeout(timer);
   document.querySelector('main').inert=true;
   // No waiting on dialogs or busy UI: do not leave a forgotten unlocked session.
   document.body.hidden=true;
   location.reload();
  }
  function expired(){const now=Date.now();return now<last||now-last>=IDLE_MS;}
  function check(){
   if(locked)return;
   if(expired()){lock();return;}
   clearTimeout(timer);timer=setTimeout(check,Math.max(1,IDLE_MS-(Date.now()-last)));
  }
  function activity(e){
   if(locked||!e.isTrusted||document.visibilityState!=='visible')return;
   if(expired()){lock();return;}
   last=Date.now();check();
  }
  for(const event of ['pointerdown','keydown','input','touchstart'])document.addEventListener(event,activity,{capture:true,passive:true});
  document.addEventListener('visibilitychange',check);
  window.addEventListener('focus',check);
  window.addEventListener('pageshow',e=>{if(e.persisted)lock();else check();});
  window.addEventListener('pagehide',e=>{if(e.persisted){document.querySelector('main').inert=true;document.body.hidden=true;}});
  button.onclick=lock;
  check();
 }
 globalThis.AlkradSessionLock=Object.freeze({install});
})();

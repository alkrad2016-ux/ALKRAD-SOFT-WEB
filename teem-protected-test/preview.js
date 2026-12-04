(async()=>{
 if(document.readyState==='loading')await new Promise(ok=>document.addEventListener('DOMContentLoaded',ok,{once:true}));
 document.body.insertAdjacentHTML('afterbegin',"<aside id=\"alkrad-preview-banner\" dir=\"rtl\" style=\"position:sticky;top:0;z-index:9999;background:#14213d;color:white;padding:10px;font:14px system-ui;text-align:center\"><strong>معرض تيم — تجربة الدفتر المشفر فقط (بلا تفعيل تجاري)</strong><div>بيانات وهمية فقط؛ التخزين بالمتصفح قابل للمسح. لا تدخل بيانات حقيقية أو تراخيص.</div><div id=\"preview-offline-state\" role=\"status\">جارٍ تجهيز التشغيل دون اتصال</div></aside>");
 const status=document.getElementById('preview-offline-state');
 try{
  if(!isSecureContext||!('serviceWorker'in navigator))throw Error('secure context required');
  if(!navigator.serviceWorker.controller)await navigator.serviceWorker.register('./sw.js',{scope:'./'});
  await navigator.serviceWorker.ready;
  if(!navigator.serviceWorker.controller)await new Promise((ok,no)=>{
   const stop=setTimeout(()=>no(Error('not controlled')),12000);
   navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(stop);ok();},{once:true});
   if(navigator.serviceWorker.controller){clearTimeout(stop);ok();}
  });
  status.textContent='جاهز للتجربة دون اتصال — يمكن إضافة الأيقونة من قائمة المتصفح';
  status.dataset.ready='yes';
 }catch(e){status.textContent='التشغيل دون اتصال غير مؤكد؛ استخدم HTTPS ومتصفحاً مدعوماً';}
})();
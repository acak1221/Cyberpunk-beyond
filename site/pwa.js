/* Installable, offline-capable app shell. Only built copies (with data-build) register the worker. */
(function(global){
'use strict';
const doc=global.document;
let deferredPrompt=null,waiting=null,updateRequested=false;
const ru=()=>(doc.documentElement.lang||'ru')!=='en';

function hideToast(){
 const box=doc.querySelector('#pwa-toast');
 if(box){box.inert=true;box.classList.remove('visible')}
}
function toast(text,actionLabel,onAction){
 let box=doc.querySelector('#pwa-toast');
 if(!box){box=doc.createElement('div');box.id='pwa-toast';box.className='pwa-toast';box.setAttribute('role','status');doc.body.appendChild(box)}
 box.innerHTML='';
 const span=doc.createElement('span');span.textContent=text;box.appendChild(span);
 if(actionLabel){const b=doc.createElement('button');b.type='button';b.className='btn primary';b.textContent=actionLabel;b.addEventListener('click',onAction);box.appendChild(b)}
 const close=doc.createElement('button');close.type='button';close.className='pwa-toast-close';close.setAttribute('aria-label',ru()?'Закрыть':'Close');close.textContent='×';close.addEventListener('click',()=>{hideToast();if(waiting&&!updateRequested)chip()});box.appendChild(close);
 box.inert=false;
 box.classList.add('visible');
}
// If another tab has already applied this update, the new version is active and a reload is enough.
function applyUpdate(){
 if(!waiting||updateRequested)return;
 updateRequested=true;
 if(waiting.state!=='installed')global.location.reload();
 else try{waiting.postMessage('skip-waiting')}catch{updateRequested=false}
}
// After the notice is dismissed a small chip stays until the update is applied.
function chip(){
 let b=doc.querySelector('#pwa-chip');
 if(!b){b=doc.createElement('button');b.id='pwa-chip';b.type='button';b.className='pwa-chip';b.addEventListener('click',applyUpdate);doc.body.appendChild(b)}
 b.textContent=ru()?'↻ Обновить':'↻ Update';b.title=ru()?'Доступна новая версия':'A new version is available';
}
function offerUpdate(worker){
 if(waiting===worker)return;
 waiting=worker;
 doc.querySelector('#pwa-chip')?.remove?.();
 toast(ru()?'Новая версия':'Update available',ru()?'Обновить':'Update',applyUpdate);
}
function register(){
 if(!('serviceWorker' in navigator)||!doc.documentElement.dataset.build)return;
 const sw=navigator.serviceWorker;
 let reg=null,checking=false,watched=null,reloading=false,warning=false,retry=false;
 function interrupted(){
  // A failed update leaves an older offline installation working. Only flag a missing first copy.
  if(sw.controller||reg?.active||waiting||warning)return;
  warning=true;
  toast(ru()?'Нет офлайн-копии':'No offline copy',ru()?'Повторить':'Retry',check);
 }
 function watch(){
  const worker=reg?.installing;
  if(!worker||watched===worker)return;
  // WebKit can deliver the first installed notification after clients.claim().
  // Only a worker replacing the controller we had when installation started is an update.
  const replacing=sw.controller&&sw.controller!==worker;
  watched=worker;
  const changed=()=>{
   if(worker!==watched)return;
   if(worker.state==='installed'){retry=false;if(replacing&&sw.controller!==worker)offerUpdate(worker)}
   if(worker.state==='redundant'){interrupted();retryIfNeeded()}
  };
  worker.addEventListener('statechange',changed);
  changed();
 }
 async function check(){
  if(checking)return;
  checking=true;
  try{
   if(reg?.installing?.state==='installing'){watch();return}
   if(reg?.active)await reg.update();
   else{
    // After an aborted first install the registration may have been discarded entirely.
    const next=await sw.register('sw.js');
    if(!next)return;
    if(next!==reg){reg=next;reg.addEventListener('updatefound',watch)}
   }
   // updatefound can have fired while register() was still resolving.
   watch();
   if(reg.waiting&&sw.controller&&reg.waiting!==sw.controller)offerUpdate(reg.waiting);
  }catch{interrupted()}finally{checking=false;retryIfNeeded()}
 }
 // The online event can precede the rejection of the request that went offline.
 // Remember only one retry; no timer or background retry loop.
 function retryIfNeeded(){
  if(!retry||checking||reg?.installing?.state==='installing')return;
  retry=false;
  if(navigator.onLine!==false)check();
 }
 // The very first install also fires controllerchange (clients.claim); reload only when the user asked to update.
 sw.addEventListener('controllerchange',()=>{
  if(warning&&sw.controller){warning=false;if(!waiting)hideToast()}
  if(reloading||!updateRequested)return;
  reloading=true;global.location.reload();
 });
 global.addEventListener('online',()=>{
  if(checking||reg?.installing?.state==='installing'){retry=true;return}
  return check();
 });
 doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible'&&navigator.onLine!==false)check()});
 check();
}
global.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();deferredPrompt=e;
 doc.documentElement.classList.add('pwa-installable');
 global.dispatchEvent(new CustomEvent('pwa-installable'));
});
global.addEventListener('appinstalled',()=>{deferredPrompt=null;doc.documentElement.classList.remove('pwa-installable')});
global.PWA={
 canInstall:()=>!!deferredPrompt,
 async install(){if(!deferredPrompt)return false;const e=deferredPrompt;deferredPrompt=null;doc.documentElement.classList.remove('pwa-installable');try{await e.prompt();const r=await e.userChoice;return r?.outcome==='accepted'}catch{return false}},
 isStandalone:()=>global.matchMedia?.('(display-mode: standalone)').matches||global.navigator.standalone===true,
 // iPadOS reports itself as a Mac; touch support tells them apart. Used for the Home Screen storage hint.
 isIOS:()=>/iPad|iPhone|iPod/.test(global.navigator.userAgent||'')||global.navigator.platform==='MacIntel'&&global.navigator.maxTouchPoints>1,
};
if(doc.readyState==='complete')register();else global.addEventListener('load',register);
})(window);

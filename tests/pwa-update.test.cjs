// The update notice: «Обновить» activates the waiting worker, or only reloads when another tab already did.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','site','pwa.js'),'utf8');

function el(tag){const e={tag,children:[],listeners:{},className:'',textContent:'',classList:{add(){},remove(){}},setAttribute(){},appendChild:c=>{e.children.push(c);return c},addEventListener:(t,f)=>{e.listeners[t]=f}};Object.defineProperty(e,'innerHTML',{set(){e.children=[]}});return e}
async function start(state){
 const posted=[],reloads=[],swListeners={},byId={};
 const worker={state,postMessage:m=>posted.push(m)};
 const reg={waiting:worker,addEventListener(){},update:async()=>{}};
 const body=el('body');body.appendChild=c=>{if(c.id)byId[c.id]=c;return c};
 const document={readyState:'complete',documentElement:{lang:'ru',dataset:{build:'abc123'},classList:{add(){},remove(){}}},body,createElement:el,querySelector:s=>byId[s.slice(1)]||null,addEventListener(){}};
 const navigator={serviceWorker:{controller:{},addEventListener:(t,f)=>{swListeners[t]=f},register:async()=>reg}};
 const ctx={document,navigator,location:{reload:()=>reloads.push(1)},addEventListener(){},dispatchEvent(){},CustomEvent:class{},matchMedia:()=>({matches:false})};ctx.window=ctx;
 vm.runInNewContext(source,ctx);
 for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
 const toast=byId['pwa-toast'];assert.ok(toast,'the update notice is shown');
 return {posted,reloads,swListeners,worker,button:toast.children.find(c=>c.className==='btn primary'),close:toast.children.find(c=>c.className==='pwa-toast-close'),chip:()=>byId['pwa-chip']};
}

test('«Обновить» activates the waiting version, and the page reloads once it takes over',async()=>{
 const s=await start('installed');assert.equal(s.button.textContent,'Обновить');
 s.button.listeners.click();assert.deepEqual(s.posted,['skip-waiting']);assert.equal(s.reloads.length,0);
 s.swListeners.controllerchange();assert.equal(s.reloads.length,1);
});

test('when another tab has already applied the update, the button and the chip just reload',async()=>{
 const s=await start('installed');
 s.worker.state='activated';s.swListeners.controllerchange();assert.equal(s.reloads.length,0,'no reload the user did not ask for');
 s.button.listeners.click();assert.deepEqual(s.posted,[]);assert.equal(s.reloads.length,1);
 const t=await start('installed');t.close.listeners.click();assert.equal(t.chip().textContent,'↻ Обновить');
 t.worker.state='activating';t.chip().listeners.click();assert.deepEqual(t.posted,[]);assert.equal(t.reloads.length,1);
});

// First visit interrupted before registration settles, or while the new worker is still installing.
function interrupted({controller=null,lang='en'}={}){
 const globalEvents={},docEvents={},swEvents={},regEvents={},byId={},calls=[],posted=[],reloads=[];
 const reg={active:controller,installing:null,waiting:null,addEventListener:(t,f)=>{regEvents[t]=f},async update(){calls.push('update')}};
 const body=el('body');body.appendChild=c=>{if(c.id)byId[c.id]=c;return c};
 const document={readyState:'complete',visibilityState:'visible',documentElement:{lang,dataset:{build:'abc123'},classList:{add(){},remove(){}}},body,createElement:el,querySelector:s=>byId[s.slice(1)]||null,addEventListener:(t,f)=>{docEvents[t]=f}};
 const sw={controller,addEventListener:(t,f)=>{swEvents[t]=f},async register(){calls.push('register');if(sw.fail)throw Error('disconnected');return reg}};
 const ctx={window:null,document,navigator:{serviceWorker:sw,onLine:true},location:{reload:()=>reloads.push(1)},addEventListener:(t,f)=>{globalEvents[t]=f},dispatchEvent(){},CustomEvent:class{},matchMedia:()=>({matches:false})};
 ctx.window=ctx;
 function worker(){
  const events={};
  const w={state:'installing',postMessage:m=>posted.push(m),addEventListener:(t,f)=>{events[t]=f},move(s){w.state=s;reg.installing=null;events.statechange?.()}};
  return w;
 }
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 return {sw,reg,calls,globalEvents,docEvents,swEvents,regEvents,worker,reloads,posted,flush,ctx,
  boot(){vm.runInNewContext(source,ctx);return flush()},
  toast:()=>byId['pwa-toast'],action:()=>byId['pwa-toast']?.children.find(c=>c.className==='btn primary')};
}

test('a failed first registration retries on reconnect without reloading the open page',async()=>{
 const s=interrupted();s.sw.fail=true;
 await s.boot();
 assert.match(s.toast().children[0].textContent,/offline/i);
 assert.equal(s.action().textContent,'Retry');
 s.sw.fail=false;s.globalEvents.online();s.docEvents.visibilitychange();
 await s.flush();assert.deepEqual(s.calls,['register','register'],'coalesces two events');
 s.reg.active=s.sw.controller=s.worker();s.swEvents.controllerchange();
 assert.equal(s.toast().inert,true);
 assert.deepEqual(s.reloads,[]);
 await s.globalEvents.online();assert.equal(s.calls.at(-1),'update');
});

test('the registration can already be installing when register resolves; retry after an interrupted install',async()=>{
 const s=interrupted({lang:'ru'}),w=s.worker();
 s.reg.installing=w;await s.boot();w.move('redundant');
 assert.match(s.toast().children[0].textContent,/офлайн/);
 assert.equal(s.action().textContent,'Повторить');
 await s.action().listeners.click();await s.flush();
 assert.deepEqual(s.calls,['register','register']);
 assert.deepEqual(s.reloads,[]);
});

test('a mid-install update is offered once, and a failed update never hides a working offline copy',async()=>{
 const s=interrupted({controller:{}}),w=s.worker();
 s.reg.installing=w;await s.boot();w.move('redundant');
 assert.equal(s.toast(),undefined);
 const second=s.worker();s.reg.installing=second;s.regEvents.updatefound();
 second.move('installed');s.reg.waiting=second;
 assert.equal(s.action().textContent,'Update');
 s.action().listeners.click();s.action().listeners.click();
 assert.deepEqual(s.posted,['skip-waiting']);
 s.swEvents.controllerchange();s.swEvents.controllerchange();
 assert.deepEqual(s.reloads,[1]);
});

test('a cancelled or rejected browser install prompt never rejects the app action',async()=>{
 const s=interrupted();await s.boot();
 for(const prompt of [()=>{throw Error('blocked')},()=>Promise.reject(Error('dismissed'))]){
  s.globalEvents.beforeinstallprompt({preventDefault(){},prompt,userChoice:Promise.resolve({outcome:'dismissed'})});
  assert.equal(await s.ctx.PWA.install(),false);
  assert.equal(s.ctx.PWA.canInstall(),false);
 }
});

test('a reconnect racing the final failed download triggers one retry after the installation settles',async()=>{
 const s=interrupted(),w=s.worker();s.reg.installing=w;
 await s.boot();
 s.globalEvents.online();s.globalEvents.online();
 assert.deepEqual(s.calls,['register']);
 w.move('redundant');await s.flush();
 assert.deepEqual(s.calls,['register','register']);
 assert.deepEqual(s.reloads,[]);
});

test('WebKit can expose the first controller before its installed notification without a second version',async()=>{
 const s=interrupted(),first=s.worker();
 s.reg.installing=first;await s.boot();
 s.sw.controller=s.reg.active=first;first.move('installed');s.swEvents.controllerchange();
 assert.equal(s.toast(),undefined,'the initial install is not an update');
 const next=s.worker();s.reg.installing=next;s.regEvents.updatefound();next.move('installed');
 assert.equal(s.action().textContent,'Update');
});

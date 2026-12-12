// The built service worker, run in node:vm against an in-memory Cache Storage and a fake network.
const {test,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),vm=require('node:vm');

const out=fs.mkdtempSync(path.join(os.tmpdir(),'ncred-sw-'));
execFileSync(process.execPath,[path.join(__dirname,'..','scripts','build.mjs'),out],{stdio:'pipe'});
after(()=>fs.rmSync(out,{recursive:true,force:true}));
const source=fs.readFileSync(path.join(out,'sw.js'),'utf8');
const VERSION=JSON.parse(source.match(/const VERSION = (".*?");/)[1]),PRECACHE=JSON.parse(source.match(/const PRECACHE = (\[.*\]);/)[1]),PDFJS=JSON.parse(source.match(/const PDFJS = (\{.*\});/)[1]);
const SCOPE='https://me.github.io/Cyberpunk-beyond/';
const appName=(v=VERSION)=>'nc-red-app-'+v+':'+new URL(SCOPE).pathname;
const pdfName='nc-red-pdfjs-'+PDFJS.version+':'+new URL(SCOPE).pathname;

// Serves the build like a static host; mode 'offline' rejects, 'hang' never answers.
function host(){
 const net={mode:'online',requests:[],page:null};
 net.fetch=async(input,init)=>{
  const req=typeof input==='string'||input instanceof URL?new Request(input,init):input;net.requests.push({url:req.url,cache:req.cache});
  if(net.mode==='offline')throw new TypeError('Failed to fetch');if(net.mode==='hang')return new Promise(()=>{});
  const url=new URL(req.url);let rel=url.pathname.slice(new URL(SCOPE).pathname.length);if(rel===''||rel.endsWith('/'))rel+='index.html';
  const file=path.join(out,rel);
  if(!fs.existsSync(file)||!fs.statSync(file).isFile())return new Response(fs.readFileSync(path.join(out,'404.html')),{status:404,headers:{'content-type':'text/html'}});
  if(net.stale?.[rel])return new Response(net.stale[rel],{status:200});
  return new Response(rel==='index.html'&&net.page!=null?net.page:fs.readFileSync(file),{status:200});
 };
 return net;
}
// A minimal Cache Storage: entries keyed by absolute URL, matched exactly unless ignoreSearch.
function cacheStorage(){
 const store=new Map(),key=r=>new URL(typeof r==='string'?r:r.url,SCOPE).href;
 const find=(name,r,o={})=>{const m=store.get(name);if(!m)return;const k=key(r);for(const [u,res] of m)if(u===k||(o.ignoreSearch&&u.split('?')[0]===k.split('?')[0]))return res.clone()};
 const cache=name=>({match:async(r,o)=>find(name,r,o),put:async(r,res)=>{await res.clone().arrayBuffer();store.get(name).set(key(r),res)},delete:async r=>store.get(name).delete(key(r)),keys:async()=>[...store.get(name).keys()]});
 return {store,open:async n=>{if(!store.has(n))store.set(n,new Map());return cache(n)},match:async(r,o={})=>o.cacheName?find(o.cacheName,r,o):[...store.keys()].map(n=>find(n,r,o)).find(Boolean),keys:async()=>[...store.keys()],delete:async n=>store.delete(n),has:async n=>store.has(n)};
}
// windows: the open pages (URLs) this worker controls once it has claimed them; navigate() records where each goes.
// state: with it the worker has self.serviceWorker (install() and activate() move it on); null leaves that API out.
function worker(windows=[],{state='installing'}={}){
 const net=host(),caches=cacheStorage(),handlers={},navigated=[],client=url=>({url:new URL(url,SCOPE).href,navigate:async to=>{if(!self.claimed)throw new TypeError('not the active worker');navigated.push(to);return null}});
 const self={registration:{scope:SCOPE,installing:{},waiting:null,active:null},...(state?{serviceWorker:{state}}:{}),addEventListener:(t,f)=>{handlers[t]=f},skipWaiting(){self.skipped=true},clients:{claim:async()=>{self.claimed=true},matchAll:async o=>o?.type==='window'&&(self.claimed||o.includeUncontrolled)?windows.map(client):[]}};
 const move=(to,slot)=>{if(self.serviceWorker)self.serviceWorker.state=to;Object.assign(self.registration,{installing:null,waiting:null,active:self.registration.active},{[slot]:{}})};
 vm.runInNewContext(source,{self,caches,fetch:(...a)=>net.fetch(...a),Request,Response,URL,crypto:globalThis.crypto});
 const extendable=(type,props)=>{const waits=[];handlers[type]({...props,waitUntil:p=>waits.push(p)});return Promise.all(waits)};
 const request=(url,mode='no-cors')=>({url:new URL(url,SCOPE).href,method:'GET',mode});
 // Resolves with the worker's response, or null when it leaves the request to the browser.
 async function get(url,mode){let responded=null;const waits=[];handlers.fetch({request:request(url,mode),respondWith:p=>{responded=Promise.resolve(p)},waitUntil:p=>waits.push(p)});const response=responded&&await responded;await Promise.all(waits);return response}
 return {net,caches,self,navigated,client,install:async()=>{await extendable('install');move('installed','waiting')},activate:async()=>{move('activating','active');await extendable('activate');move('activated','active')},message:(data,source=null)=>extendable('message',{data,source}),get,navigate:url=>get(url,'navigate')};
}
const within=(promise,ms=500)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error('timed out')),ms))]);

test('install stores the URLs the page loads and reuses the HTTP cache only for versioned bundles',async()=>{
 const sw=worker();await sw.install();
 const app=sw.caches.store.get(appName());
 assert.deepEqual([...app.keys()].sort(),PRECACHE.map(u=>new URL(u,SCOPE).href).sort());
 const modes=Object.fromEntries(sw.net.requests.map(r=>[r.url.slice(SCOPE.length),r.cache]));
 assert.equal(modes[`nc-red.js?v=${VERSION}`],'force-cache');assert.equal(modes[`nc-red.css?v=${VERSION}`],'force-cache');
 assert.equal(modes[''],'no-cache');assert.equal(modes['manifest.webmanifest'],'no-cache');
 assert.equal(sw.net.requests.length,PRECACHE.length,'each file is downloaded once');
 assert.ok(!sw.net.requests.some(r=>/index\.html|nc-red\.js$|pdfjs/.test(r.url)));
});

test('install refuses a page from another build and leaves no half-filled cache',async()=>{
 const sw=worker();sw.net.page=fs.readFileSync(path.join(out,'index.html'),'utf8').replace(`data-build="${VERSION}"`,'data-build="0123456789ab"');
 await assert.rejects(sw.install(),/precache failed: \.\//);
 assert.ok(!sw.caches.store.has(appName()));
});

test('a bundle with another ?v= is never answered with this version, and the page never waits for the network',async()=>{
 const sw=worker();await sw.install();await sw.activate();sw.net.requests.length=0;sw.net.mode='hang';
 const js=await within(sw.get(`nc-red.js?v=${VERSION}`));assert.match(await js.text(),/bundled by scripts\/build\.mjs/);
 assert.equal(await sw.get('nc-red.js?v=0123456789ab'),null,'left to the network');
 assert.equal(await sw.get('nc-red.js'),null);
 for(const url of ['', 'index.html', 'index.html?x=1', '?share=1']){
  const page=await within(sw.navigate(url));assert.equal(page.status,200,url);assert.match(await page.text(),new RegExp(`data-build="${VERSION}"`),url);
 }
 assert.equal(sw.net.requests.length,0);
});

test('nested paths open the matching hash route; other pages fall back to the app offline',async()=>{
 const sw=worker();await sw.install();await sw.activate();sw.net.mode='offline';
 const location=async url=>{const r=await sw.navigate(url);assert.equal(r.status,302,url);return r.headers.get('location')};
 assert.equal(await location('sheet/abc'),SCOPE+'#/sheet/abc');
 assert.equal(await location('sheet/abc/'),SCOPE+'#/sheet/abc');
 assert.equal(await location('room/K7RQ-M2XA-PZ9E'),SCOPE+'#/room/K7RQ-M2XA-PZ9E');
 assert.equal(await location('rules?x=2'),SCOPE+'?x=2#/rules');
 assert.equal(await location('missing/page'),SCOPE);
 assert.equal((await sw.navigate('icons/icon-192.png')).status,200);
 sw.net.mode='online';assert.equal((await sw.navigate('missing/page')).status,404,'online: the host answers (404.html)');
 assert.equal(await sw.get('missing.js'),null);
});

test('activate keeps the PDF reader across app updates and drops other versions',async()=>{
 const sw=worker();
 for(const name of ['nc-red-app-old','nc-red-runtime-old','nc-red-pdfjs-old',pdfName,'nc-red-fonts-v1','someone-else'])await sw.caches.open(name);
 await sw.install();await sw.activate();
 assert.deepEqual((await sw.caches.keys()).sort(),[appName(),pdfName,'someone-else'].sort());
 assert.ok(sw.self.claimed);
});

test('«Обновить» lets a waiting worker take over; the page reloads itself',async()=>{
 for(const state of ['installing',null]){
  const sw=worker(['#/dice'],{state});await sw.install();assert.ok(!sw.self.skipped,'waits by default');
  await sw.message('skip-waiting',sw.client('#/dice'));assert.ok(sw.self.skipped);assert.deepEqual(sw.navigated,[]);
 }
});

test('the PDF reader is stored on first use or in the background and found without a retry query',async()=>{
 const files=Object.keys(PDFJS.files);assert.deepEqual(files,['vendor/pdfjs/pdf.min.mjs','vendor/pdfjs/pdf.worker.min.mjs']);
 const sw=worker();await sw.install();await sw.activate();sw.net.requests.length=0;
 const first=await sw.get('vendor/pdfjs/pdf.min.mjs?retry=2','cors');assert.equal(first.status,200);
 const pdf=sw.caches.store.get(pdfName);assert.deepEqual([...pdf.keys()],[SCOPE+'vendor/pdfjs/pdf.min.mjs']);
 await sw.message('cache-pdf');assert.deepEqual(sw.net.requests.map(r=>r.url.slice(SCOPE.length)),['vendor/pdfjs/pdf.min.mjs?retry=2','vendor/pdfjs/pdf.worker.min.mjs'],'only the missing file');
 await sw.message('cache-pdf');assert.equal(sw.net.requests.length,2);
 sw.net.mode='offline';
 for(const file of files)assert.equal((await sw.get(file,'cors')).status,200,file);
 // an app update reuses the stored reader
 const next=worker();next.caches.store.set(pdfName,pdf);await next.install();await next.activate();next.net.mode='offline';next.net.requests.length=0;
 await next.message('cache-pdf');assert.equal(next.net.requests.length,0);assert.equal((await next.get(files[1],'cors')).status,200);
});

test('the first update from the per-version runtime cache carries a matching pdf.js over',async()=>{
 const sw=worker(),old=await sw.caches.open('nc-red-runtime-0123456789ab');
 await old.put(SCOPE+'vendor/pdfjs/pdf.min.mjs',new Response(fs.readFileSync(path.join(out,'vendor/pdfjs/pdf.min.mjs'))));
 await old.put(SCOPE+'vendor/pdfjs/pdf.worker.min.mjs',new Response('/* another pdf.js version */'));
 await sw.install();sw.net.mode='offline';await sw.activate();
 assert.ok(!sw.caches.store.has('nc-red-runtime-0123456789ab'));
 assert.deepEqual([...sw.caches.store.get(pdfName).keys()],[SCOPE+'vendor/pdfjs/pdf.min.mjs']);
});

test('a pdf.js file of another version (a stale HTTP or CDN copy) is passed through but never stored',async()=>{
 const sw=worker();await sw.install();await sw.activate();sw.net.stale={'vendor/pdfjs/pdf.worker.min.mjs':'/* pdf.js 4.0 worker */'};
 assert.equal(await (await sw.get('vendor/pdfjs/pdf.worker.min.mjs','same-origin')).text(),'/* pdf.js 4.0 worker */');
 await sw.message('cache-pdf');
 assert.deepEqual([...sw.caches.store.get(pdfName).keys()],[SCOPE+'vendor/pdfjs/pdf.min.mjs']);
 sw.net.stale=null;await sw.message('cache-pdf');assert.equal(sw.caches.store.get(pdfName).size,2);
});

test('a failed background download is harmless and retried next time',async()=>{
 const sw=worker();await sw.install();await sw.activate();sw.net.mode='offline';
 await sw.message('cache-pdf');assert.equal(sw.caches.store.get(pdfName).size,0);
 sw.net.mode='online';await sw.message('cache-pdf');assert.equal(sw.caches.store.get(pdfName).size,2);
});

test('a worker from before this scheme (index.html in its cache) is replaced at once; open pages reload only on «Обновить»',async()=>{
 // The old worker answers nc-red.js?v=NEW with its own copy, so new tabs and offline starts mix versions until it is gone.
 for(const state of ['installing',null]){
  const sw=worker(['#/dice','index.html#/sheet','sheet/abc'],{state}),old=await sw.caches.open('nc-red-app-556a6019a9bf');
  for(const url of ['','index.html','nc-red.js','nc-red.css'])await old.put(SCOPE+url,new Response('old'));
  await sw.install();assert.ok(sw.self.skipped,'no waiting for «Обновить»');assert.deepEqual(sw.navigated,[]);
  await sw.activate();assert.ok(!sw.caches.store.has('nc-red-app-556a6019a9bf'));assert.ok(sw.self.claimed);
  assert.deepEqual(sw.navigated,[],'a page that may hold unsent text is never reloaded on its own');
  // The old page's «Обновить» only posts skip-waiting and waits for a change of control that has already happened.
  // A URL that differs only after # would not reload the page, so the path changes as well.
  await sw.message('skip-waiting',sw.client('#/dice'));assert.deepEqual(sw.navigated,[SCOPE+'index.html#/dice']);
  await sw.message('skip-waiting',sw.client('index.html#/sheet'));await sw.message('skip-waiting',sw.client('sheet/abc?x=1'));
  assert.deepEqual(sw.navigated.slice(1),[SCOPE+'#/sheet',SCOPE+'?x=1']);
  await assert.doesNotReject(sw.message('skip-waiting',null),'a message without a page');
  await assert.doesNotReject(sw.message('skip-waiting',{url:'about:blank'}),'not a window');
  await sw.message('cache-pdf',sw.client('#/dice'));assert.equal(sw.navigated.length,3,'other messages reload nothing');
  sw.net.mode='offline';const page=await sw.navigate('index.html#/dice');assert.match(await page.text(),new RegExp(`data-build="${VERSION}"`));
 }
});

test('an update from a worker of this scheme waits for «Обновить» and reloads nothing',async()=>{
 const first=worker(['#/dice']);await first.install();await first.activate();
 const next=worker(['#/dice']);for(const [name,entries] of first.caches.store)next.caches.store.set(name.replace(VERSION,'0123456789ab'),entries);
 await next.install();assert.ok(!next.self.skipped);await next.activate();assert.deepEqual(next.navigated,[]);
});

test('a stale CDN script, stylesheet or 200 HTML fallback cannot poison the offline copy',async()=>{
 for(const file of ['nc-red.js','nc-red.css','nc-book.js']){
  const sw=worker();
  sw.net.stale={[file]:'<!doctype html>wrong build'};
  await assert.rejects(sw.install(),/precache failed: nc-/);
  assert.equal((await sw.caches.keys()).length,0);
  // A transient old HTTP cache response gets one fresh attempt.
  const fetch=sw.net.fetch;
  sw.net.fetch=(input,opts)=>{if(input.cache==='reload')sw.net.stale=null;return fetch(input,opts)};
  await sw.install();
  const requests=sw.net.requests.filter(r=>r.url.startsWith(SCOPE+file+'?'));
  assert.equal(requests.at(-1).cache,'reload');
 }
});

test('a failed update leaves the installed build intact and a successful one reuses unchanged verified files',async()=>{
 const sw=worker(['#/overview']),v='baad11223344',previous=await sw.caches.open(appName(v));
 await previous.put(SCOPE,new Response('<html data-build="'+v+'">'));
 const before='nc-book.js?v='+v;
 await previous.put(SCOPE+before,new Response('/* old reader */'));
 await previous.put(SCOPE+'nc-shop.js?v='+v,new Response(fs.readFileSync(path.join(out,'nc-shop.js'))));
 await previous.put(SCOPE+'nc-builder.js?v=000000000000',new Response('/* two updates ago */'));
 sw.net.stale={'nc-book.js':'/* partial deployment */'};
 await assert.rejects(sw.install(),/precache failed: nc-book/);
 assert.equal(await (await previous.match(SCOPE+before)).text(),'/* old reader */');
 sw.net.stale=null;sw.net.requests.length=0;
 await sw.install();
 assert.equal(sw.net.requests.some(r=>r.url.startsWith(SCOPE+'nc-shop.js?')),false,'the byte-identical file was not downloaded again');
 assert.ok(sw.net.requests.some(r=>r.url.startsWith(SCOPE+'nc-book.js?')),'the changed file is fetched');
 await sw.activate();
 assert.equal(await sw.caches.has(appName(v)),false);
 sw.net.mode='offline';
 assert.equal(await (await sw.get(before)).text(),'/* old reader */','another tab can still open its own reader');
 assert.match(await (await sw.get('nc-book.js?v='+VERSION)).text(),/chunk book/);
 assert.equal(await sw.caches.match(SCOPE+'nc-builder.js?v=000000000000'),undefined,'no accumulation across releases');
 assert.deepEqual(sw.navigated,[]);
});

test('losing a local asset is repaired by the next online use but a stale response is not installed',async()=>{
 const sw=worker();await sw.install();await sw.activate();
 const cache=await sw.caches.open(appName()),file='nc-book.js?v='+VERSION;
 await cache.delete(SCOPE+file);
 sw.net.stale={'nc-book.js':'/* wrong */'};
 await assert.rejects(sw.get(file));
 assert.equal(await cache.match(SCOPE+file),undefined);
 sw.net.stale=null;
 assert.match(await (await sw.get(file)).text(),/chunk book/);
 sw.net.mode='offline';
 assert.match(await (await sw.get(file)).text(),/chunk book/);
});

test('an update cannot evict another deployment on the same GitHub Pages origin',async()=>{
 const sw=worker(),foreign=new URL('../another/',SCOPE).href;
 const caches=['nc-red-app-0123456789ab:/another/','nc-red-app-abcdefabcdef','nc-red-pdfjs-abcdefabcdef:/another/','nc-red-other-app'];
 for(const name of caches)await (await sw.caches.open(name)).put(foreign,new Response('unrelated'));
 await sw.install();await sw.activate();
 for(const name of caches)assert.equal(await (await sw.caches.match(foreign,{cacheName:name})).text(),'unrelated');
});

test('the first scoped cache adopts the existing PDF reader without a download',async()=>{
 const sw=worker(),old=await sw.caches.open('nc-red-pdfjs-'+PDFJS.version);
 for(const file of Object.keys(PDFJS.files))await old.put(SCOPE+file,new Response(fs.readFileSync(path.join(out,file))));
 await sw.install();sw.net.mode='offline';await sw.activate();
 for(const file of Object.keys(PDFJS.files))assert.equal((await sw.get(file)).status,200);
 assert.equal(await sw.caches.has('nc-red-pdfjs-'+PDFJS.version),false);
});

test('migration from release 14 recognises the real QR library, keeps the previous book and splits a shared PDF cache',async()=>{
 // All 24 entries of bdbe62e as built on GitHub Pages. Keep this independent of today's PRECACHE.
 const v='bb7933e143cc',urls=[
  './','favicon.svg','fonts/OFL.txt','fonts/rajdhani-600.woff2','fonts/rajdhani-700.woff2','fonts/tomorrow-400.woff2',
  'fonts/tomorrow-500.woff2','fonts/tomorrow-700.woff2','icons/apple-touch-icon.png','icons/icon-192.png','icons/icon-512.png',
  'icons/icon.svg','icons/maskable-512.png','icons/maskable.svg','manifest.webmanifest','nc-book.js?v='+v,'nc-builder.js?v='+v,
  'nc-combat-calc.js?v='+v,'nc-red.css?v='+v,'nc-red.js?v='+v,'nc-shop.js?v='+v,'nc-workshop.js?v='+v,
  'vendor/qrcode/LICENSE.txt','vendor/qrcode/qrcode.js'
 ];
 const sw=worker(['#/sheet/v1']),old=await sw.caches.open('nc-red-app-'+v);
 for(const url of urls)await old.put(new URL(url,SCOPE).href,new Response('release 14: '+url));
 const shared=await sw.caches.open('nc-red-pdfjs-'+PDFJS.version);
 const sibling=new URL('../other/vendor/pdfjs/pdf.min.mjs',SCOPE).href;
 await shared.put(sibling,new Response('other site'));
 for(const file of Object.keys(PDFJS.files))await shared.put(SCOPE+file,new Response(fs.readFileSync(path.join(out,file))));
 await sw.install();sw.net.mode='offline';sw.net.requests.length=0;await sw.activate();
 const reader='nc-book.js?v='+v;
 assert.equal(await (await sw.get(reader)).text(),'release 14: '+reader);
 assert.equal(await sw.caches.has('nc-red-app-'+v),false);
 await sw.message('cache-pdf');
 for(const file of Object.keys(PDFJS.files))assert.equal((await sw.get(file)).status,200);
 assert.deepEqual(sw.net.requests,[]);
 assert.deepEqual(await shared.keys(),[sibling]);
 assert.equal(await (await shared.match(sibling)).text(),'other site');
});

test('a second update arriving before the first was accepted retains the active screens, not the superseded waiting worker',async()=>{
 const sw=worker(['#/dice']),active='aa0011223344',waiting='bb0011223344';
 for(const version of [active,waiting]){
  const previous=await sw.caches.open(appName(version));
  await previous.put(SCOPE,new Response('old shell'));
  await previous.put(SCOPE+'nc-book.js?v='+version,new Response(version));
 }
 await sw.install();await sw.activate();sw.net.mode='offline';
 assert.equal(await (await sw.get('nc-book.js?v='+active)).text(),active);
 assert.equal(await sw.caches.match(SCOPE+'nc-book.js?v='+waiting),undefined);
});

test('a missing shell recovers online, without persisting query strings or a different build',async()=>{
 const sw=worker();await sw.install();await sw.activate();
 const cache=await sw.caches.open(appName());
 await cache.delete(SCOPE);
 sw.net.page='a different build';
 await sw.navigate('index.html?x=1');
 assert.equal(await cache.match(SCOPE),undefined);
 sw.net.page=null;sw.net.requests.length=0;
 await sw.navigate('?private=1');
 assert.equal(sw.net.requests[0].url,SCOPE);
 sw.net.mode='offline';
 assert.match(await (await sw.navigate('')).text(),new RegExp('data-build="'+VERSION+'"'));
});

test('when browser storage is temporarily unavailable online, the app and reader still open',async()=>{
 const sw=worker();await sw.install();await sw.activate();
 sw.caches.open=sw.caches.match=async()=>{throw Error('storage unavailable')};
 assert.equal((await sw.navigate('index.html')).status,200);
 assert.equal((await sw.get('nc-book.js?v='+VERSION)).status,200);
 assert.equal((await sw.get('vendor/pdfjs/pdf.min.mjs')).status,200);
});

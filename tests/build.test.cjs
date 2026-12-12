const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),vm=require('node:vm');

function build(){
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'ncred-build-'));
 execFileSync(process.execPath,[path.join(__dirname,'..','scripts','build.mjs'),out],{stdio:'pipe'});
 return out;
}

test('build output cannot replace the project, its parents, source trees or links to them',async()=>{
 const {assertBuildOutput}=await import('../scripts/build-output.mjs');
 // Exercise the guard only. Never run a destructive build against any of these paths.
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'ncred-safe-'));
 const root=path.join(fixture,'project'),site=path.join(root,'site'),dist=path.join(root,'dist');
 try{
  fs.mkdirSync(path.join(site,'icons'),{recursive:true});
  fs.mkdirSync(dist);
  fs.writeFileSync(path.join(root,'README.md'),'keep');
  fs.writeFileSync(path.join(site,'index.html'),'keep');
  const link=(target,name)=>fs.symlinkSync(target,path.join(fixture,name),process.platform==='win32'?'junction':'dir');
  link(root,'project-link');link(site,'site-link');link(dist,'output-link');
  const external=path.join(fixture,'linked-sources','manual');
  fs.mkdirSync(external,{recursive:true});
  link(external,'project/docs');
  for(const target of [
   root,fixture,site,path.join(site,'index.html'),path.join(site,'icons'),path.join(site,'missing','nested'),
   path.join(root,'README.md'),path.join(root,'scripts'),path.join(root,'.github','workflows'),
   path.join(root,'.git','objects'),path.join(root,'tests','new'),path.join(root,'docs'),
   path.join(fixture,'site-link'),path.join(fixture,'site-link','icons'),path.join(fixture,'site-link','missing','nested'),
   path.join(fixture,'project-link','site'),path.join(fixture,'output-link'),
   external,path.dirname(external),path.join(external,'nested'),
  ])await assert.rejects(assertBuildOutput(root,target),/Unsafe build output/,target);
  for(const target of [dist,path.join(root,'site-preview'),path.join(fixture,'separate','preview')]){
   await assertBuildOutput(root,target);
  }
  assert.equal(fs.readFileSync(path.join(site,'index.html'),'utf8'),'keep');
 }finally{fs.rmSync(fixture,{recursive:true,force:true})}
});

test('a nonempty output must be a previous Night City build, including when it is named dist',async()=>{
 const {assertBuildOutput}=await import('../scripts/build-output.mjs');
 const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'ncred-owned-'));
 const root=path.join(fixture,'project'),out=path.join(fixture,'dist');
 const put=(file,text='')=>fs.writeFileSync(path.join(out,file),text);
 const reject=()=>assert.rejects(assertBuildOutput(root,out),/Unsafe build output/);
 try{
  fs.mkdirSync(root);
  await assertBuildOutput(root,out); // not created yet
  fs.mkdirSync(out);
  await assertBuildOutput(root,out); // empty temp folder
  put('.nojekyll');await reject();
  put('index.html','<h1>Another project</h1>');await reject();
  put('manifest.webmanifest','{}');put('sw.js','');put('nc-red.js','');put('nc-red.css','');await reject();
  // Older main also emitted this header in both bundles. Its worker has no BUNDLE_HASHES.
  const header='/* Night City // RED — bundled by scripts/build.mjs; sources in site/. */\n';
  put('nc-red.js',header);await reject();
  put('nc-red.css',header);
  put('index.html','<html lang="ru" data-build="123456789abc">');
  put('sw.js','const VERSION = "123456789abc";\nconst PRECACHE = ["./","nc-red.js?v=123456789abc","nc-red.css?v=123456789abc","icons/old.svg"];');
  fs.mkdirSync(path.join(out,'icons'));put('icons/old.svg');
  await assertBuildOutput(root,out);
  for(const filename of ['notes.txt','.env','icons/notes.txt']){
   put(filename,'keep');await reject();
   assert.equal(fs.readFileSync(path.join(out,filename),'utf8'),'keep');
   fs.unlinkSync(path.join(out,filename));
  }
  fs.mkdirSync(path.join(root,'site','icons'),{recursive:true});
  fs.writeFileSync(path.join(root,'site','icons','old.svg'),'');
  put('sw.js','const PRECACHE = __PRECACHE__;'); // stopped at the size check
  put('nc-book.js','/* Night City // RED — chunk book, loaded by lazy-chunks.js; sources in site/. */\n');
  await assertBuildOutput(root,out);
  put('nc-notes.js','keep');await reject();
  fs.unlinkSync(path.join(out,'nc-notes.js'));
  fs.mkdirSync(path.join(out,'.git'));await reject();
 }finally{fs.rmSync(fixture,{recursive:true,force:true})}
});

test('the source checker parses classic browser scripts without executing them or accepting module-only syntax',()=>{
 const copy=fs.mkdtempSync(path.join(os.tmpdir(),'ncred-check-'));
 try{
  const scripts=path.join(copy,'scripts'),site=path.join(copy,'site');
  fs.mkdirSync(scripts);fs.mkdirSync(site);
  fs.copyFileSync(path.join(__dirname,'..','scripts','check.mjs'),path.join(scripts,'check.mjs'));
  fs.writeFileSync(path.join(copy,'package.json'),'{"type":"module"}');
  const run=()=>require('node:child_process').spawnSync(process.execPath,[path.join(scripts,'check.mjs')],{encoding:'utf8'});
  fs.writeFileSync(path.join(site,'index.html'),'<script src="app.js"></script>');
  fs.writeFileSync(path.join(site,'app.js'),'throw new Error("should never run")');
  assert.equal(run().status,0);
  fs.writeFileSync(path.join(site,'bad.js'),'export const bad = true;');
  fs.writeFileSync(path.join(site,'broken.js'),'const bad = ;');
  const broken=run();
  assert.equal(broken.status,1);
  assert.match(broken.stderr,/bad\.js/);
  assert.match(broken.stderr,/broken\.js/);
  assert.match(broken.stderr,/SyntaxError/);
 }finally{fs.rmSync(copy,{recursive:true,force:true})}
});

test('the build bundles every script and stylesheet and precaches the bundles',()=>{
 const out=build();
 try{
  const index=fs.readFileSync(path.join(out,'index.html'),'utf8');
  // the script is deferred and the stylesheet is applied without holding the first paint back (the page has a skeleton)
  assert.match(index,/<script src="nc-red\.js\?v=[0-9a-f]{12}" defer><\/script>/);
  assert.match(index,/<link rel="preload" as="style" href="nc-red\.css\?v=[0-9a-f]{12}"/);
  assert.match(index,/<noscript><link rel="stylesheet" href="nc-red\.css\?v=[0-9a-f]{12}"><\/noscript>/);
  assert.ok(!/<link rel="stylesheet" href="(?!nc-red\.css)/.test(index));
  assert.equal((index.match(/<script src=/g)||[]).length,1);
  assert.ok(index.includes('id="nc-boot-css"')&&index.includes('class="nc-skel"'),'the skeleton is in the page');
  new vm.Script(fs.readFileSync(path.join(out,'nc-red.js'),'utf8')); // parses as one classic script
  assert.ok(!/@import/.test(fs.readFileSync(path.join(out,'nc-red.css'),'utf8')));
  const sw=fs.readFileSync(path.join(out,'sw.js'),'utf8');
  const precache=JSON.parse(sw.match(/const PRECACHE = (\[.*\]);/)[1]),version=index.match(/data-build="([0-9a-f]{12})"/)[1];
  // exactly the URLs the page loads, so the first install does not download the bundles a second time
  for(const f of ['./',`nc-red.js?v=${version}`,`nc-red.css?v=${version}`,'manifest.webmanifest'])assert.ok(precache.includes(f),f);
  // the lazy chunks are stored for offline use, under the very URLs the loader asks for
  const chunks=JSON.parse(index.match(/window\.NC_CHUNKS=(\{.*?\})<\/script>/)[1]);
  assert.ok(Object.keys(chunks).length>=4);
  for(const c of Object.values(chunks))assert.ok(precache.includes(c.u)&&fs.existsSync(path.join(out,c.u.split('?')[0])),c.u);
  const hashes=JSON.parse(sw.match(/const BUNDLE_HASHES = (\{.*\});/)[1]);
  const bundles=precache.filter(u=>u.startsWith('nc-')).map(u=>u.split('?')[0]);
  assert.deepEqual(Object.keys(hashes).sort(),bundles.sort());
  for(const f of bundles){
   const digest=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(out,f))).digest('hex');
   assert.equal(hashes[f],digest,f);
  }
  for(const c of Object.values(chunks))assert.equal(c.i,'sha256-'+Buffer.from(hashes[c.u.split('?')[0]],'hex').toString('base64'),c.u);
  const hint=[...index.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('Object.values(window.NC_CHUNKS)'))[1];
  const preloaded=hash=>{
   const links=[];
   vm.runInNewContext(hint,{location:{hash},window:{NC_CHUNKS:chunks},document:{createElement:()=>({}),head:{appendChild:l=>links.push({...l})}}});
   return links;
  };
  for(const hash of ['','#/overview','#/sheet/v1','#/not-a-page/book','#/room/secret','#share/book'])assert.deepEqual(preloaded(hash),[]);
  for(const [name,c] of Object.entries(chunks)){
   const expected=Object.values(chunks).filter(x=>x.v.includes(c.v[0])).map(x=>({rel:'preload',as:'script',href:x.u,integrity:x.i}));
   assert.deepEqual(preloaded('#/'+c.v[0]+'/any'),expected,name);
  }
  for(const f of ['index.html','nc-red.js','nc-red.css','nc-book.js','vendor/pdfjs/pdf.min.mjs'])assert.ok(!precache.includes(f),f);
  const loaded=[...index.matchAll(/<(?:script|link|img)\b[^>]*?\s(?:src|href)="(?![a-z]+:|#|\/)([^"]+)"/g)].map(m=>m[1]);
  assert.ok(loaded.length>=5&&loaded.includes(`nc-red.js?v=${version}`),loaded.join());
  for(const url of loaded)assert.ok(precache.includes(url),url);
  assert.equal(JSON.parse(sw.match(/const VERSION = (".*?");/)[1]),version);
  assert.ok(JSON.parse(sw.match(/const VIEWS = (\[.*\]);/)[1]).includes('sheet'));
  assert.ok(!precache.includes('app.js')&&!fs.existsSync(path.join(out,'app.js')));
  const notFound=fs.readFileSync(path.join(out,'404.html'),'utf8');
  assert.match(notFound,/"sheet"/);assert.ok(!notFound.includes('nc-red.js'));
 }finally{fs.rmSync(out,{recursive:true,force:true})}
});

test('the 404 page turns a deep path into the matching hash route under the same base',()=>{
 const out=build();
 try{
  const script=fs.readFileSync(path.join(out,'404.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
  const go=(hostname,pathname,search='',hash='')=>{let to=null;const a={href:''};vm.runInNewContext(script,{location:{hostname,pathname,search,hash,replace:u=>{to=u}},document:{querySelector:()=>a}});return to};
  assert.equal(go('me.github.io','/Cyberpunk-beyond/sheet/abc'),'/Cyberpunk-beyond/#/sheet/abc');
  assert.equal(go('me.github.io','/Cyberpunk-beyond/room/K7RQ-M2XA-PZ9E'),'/Cyberpunk-beyond/#/room/K7RQ-M2XA-PZ9E');
  assert.equal(go('example.app','/rules','?x=1'),'/?x=1#/rules');
  assert.equal(go('me.github.io','/Cyberpunk-beyond/missing.png'),'/Cyberpunk-beyond/');
  assert.equal(go('mygithubXio','/missing.png'),'/');
  assert.equal(go('me.github.io','/Cyberpunk-beyond/%zz'),'/Cyberpunk-beyond/');
  assert.equal(go('me.github.io','/Cyberpunk-beyond/gm/market','?visit=1'),'/Cyberpunk-beyond/?visit=1#/gm/market');
 }finally{fs.rmSync(out,{recursive:true,force:true})}
});

test('every module in the bundle is isolated, so one that throws while loading stops neither the others nor app.js',async()=>{
 const {stripJs}=await import('../scripts/strip.mjs');
 const out=build();
 try{
  const scripts=[...fs.readFileSync(path.join(__dirname,'..','site','index.html'),'utf8').matchAll(/<script src="([^":?]+\.js)"><\/script>/g)].map(m=>m[1]);
  const chunks=JSON.parse(fs.readFileSync(path.join(out,'index.html'),'utf8').match(/window\.NC_CHUNKS=(\{.*?\})<\/script>/)[1]);
  const lazy=new Map();for(const [name,c] of Object.entries(chunks))lazy.set(name,fs.readFileSync(path.join(out,c.u.split('?')[0]),'utf8'));
  const bundle=fs.readFileSync(path.join(out,'nc-red.js'),'utf8'),all=[bundle,...lazy.values()].join('\n');
  for(const f of scripts)assert.ok(all.includes(`/* ${f} */\n`+(f==='app.js'?';':'try{\n')),f);
  // each script is in exactly one file, and the lazy ones are not in the core file
  for(const f of scripts)assert.equal(all.split(`/* ${f} */\n`).length-1,1,f);
  for(const f of ['book.js','shop-cart.js','hazard-tools.js','repair-tools.js','combat-dock.js','night-market.js','net-editor.js'])assert.ok(!bundle.includes(`/* ${f} */`),f);
  // app.js runs last, and is the app.js of the sources apart from the comments, indentation and blank lines the build removes
  assert.ok(bundle.trimEnd().endsWith(stripJs(fs.readFileSync(path.join(__dirname,'..','site','app.js'),'utf8')).trimEnd()),'app.js runs last');
  for(const [name,js] of lazy)new vm.Script(js,{filename:'nc-'+name+'.js'}); // each chunk parses as a classic script
 }finally{fs.rmSync(out,{recursive:true,force:true})}
});

test('the PDF reader cache is named after pdf.js alone, so app updates keep it',()=>{
 const copy=fs.mkdtempSync(path.join(os.tmpdir(),'ncred-src-')),outs=[];
 try{
  for(const dir of ['site','scripts'])fs.cpSync(path.join(__dirname,'..',dir),path.join(copy,dir),{recursive:true});
  const stamp=()=>{const out=fs.mkdtempSync(path.join(os.tmpdir(),'ncred-build-'));outs.push(out);execFileSync(process.execPath,[path.join(copy,'scripts','build.mjs'),out],{stdio:'pipe'});const sw=fs.readFileSync(path.join(out,'sw.js'),'utf8');return {app:JSON.parse(sw.match(/const VERSION = (".*?");/)[1]),pdf:JSON.parse(sw.match(/const PDFJS = (\{.*\});/)[1])}};
  const before=stamp();assert.deepEqual(Object.keys(before.pdf.files),['vendor/pdfjs/pdf.min.mjs','vendor/pdfjs/pdf.worker.min.mjs']);
  assert.equal(before.pdf.files['vendor/pdfjs/pdf.min.mjs'],require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(copy,'site','vendor','pdfjs','pdf.min.mjs'))).digest('hex'));
  const index=path.join(copy,'site','index.html');fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="x" content="v2">'));
  const update=stamp();assert.notEqual(update.app,before.app);assert.equal(update.pdf.version,before.pdf.version);
  fs.appendFileSync(path.join(copy,'site','vendor','pdfjs','pdf.worker.min.mjs'),'\n');
  assert.notEqual(stamp().pdf.version,before.pdf.version);
 }finally{for(const dir of [copy,...outs])fs.rmSync(dir,{recursive:true,force:true})}
});

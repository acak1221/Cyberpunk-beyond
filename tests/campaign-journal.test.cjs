// Private session journal: filtering, recall, drafts and downloads must not share anything with the room.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const src = name => fs.readFileSync(__dirname + '/../site/' + name, 'utf8');
const entry = (id, text, day = 14, auto = false) => ({id, text, at: new Date(2026, 8, day, 12, 20).getTime(), auto});
function setup(journal = []) {
  const c = { id:'a', name:'Job', roster:[], journal, journalShared:['shared'] };
  const other = { id:'b', name:'Other', roster:[], journal:[entry('b', 'Beta')] };
  const box = { value:'', focus(){}, setSelectionRange(){} };
  let undo, saves = 0, id = 0, notices = [], downloads = [];
  const doc = {querySelector:s=>s==='#campaign-journal-text'?box:null,createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}};
  const scope = {window:{App:{notifyAction(msg,label,fn){undo=fn;}}},globalThis:{crypto:{randomUUID:()=> 'fresh-'+ ++id}},document:doc,Date,
    Blob, URL:{createObjectURL:blob=>{downloads.push(blob);return 'blob:journal'},revokeObjectURL(){}},setTimeout: f=>f()};
  vm.createContext(scope);
  for (const file of ['campaigns.js','room-journal.js']) vm.runInContext(src(file), scope);
  const {Campaigns:C, RoomJournal} = scope.window;
  C.setScope('local'); C.select('a');
  const ctx = {lang:'en', scope:'local', campaigns:[c, other], characters:[], isCurrent:x=>ctx.campaigns.includes(x), save:()=>saves++, render(){}, notify:m=>notices.push(m)};
  const click = (action,d={})=>C.handle({type:'click',target:{closest:q=>q==='[data-campaign-action]'?{dataset:{campaignAction:action,...d}}:null}},ctx);
  const field = (name,value,owner=C.selectedId())=>C.handle({type:name==='search'?'input':'change',target:{id:'campaign-journal-'+name,value,dataset:{},closest:q=>q==='[data-campaign-view]'?{dataset:{campaignView:owner}}:null}},ctx);
  const html = ()=>C.render(ctx.campaigns,[],ctx.lang);
  const rows = ()=>Array.from(html().matchAll(/data-campaign-action="journal-del" data-id="([^"]+)"/g), m=>m[1]);
  return {c, C, ctx, box, click, field, html, rows, downloads, notices, undo:()=>undo(), saves:()=>saves, shared:()=>JSON.stringify(RoomJournal.payload(c))};
}

test('journal search combines words, local dates and sources without writing or sharing a query', ()=>{
  const h=setup([entry('auto','Round 3 started',14,true), entry('one','Ёжик ждёт на рынке'), entry('two','Рынка нет',13),entry('shared','Ёжик на рынке',13)]);
  const before=JSON.stringify(h.c), room=h.shared();
  assert.equal(h.field('search',' РЫНКЕ   ежик '),true); assert.deepEqual(h.rows(),['one','shared']);
  h.field('date','2026-09-13'); assert.deepEqual(h.rows(),['shared']);
  h.field('kind','auto'); assert.deepEqual(h.rows(),[]); assert.match(h.html(),/No matching entries/);
  h.click('journal-clear'); assert.deepEqual(h.rows(),['auto','one','two','shared']);
  h.field('kind','manual'); assert.deepEqual(h.rows(),['one','two','shared']);
  h.field('search','2026-09-14'); assert.deepEqual(h.rows(),['one']);
  h.field('search','<script>"'); assert.doesNotMatch(h.html(),/<script>/);
  assert.equal(h.saves(),0); assert.equal(JSON.stringify(h.c),before); assert.equal(h.shared(),room);
});

test('filters and paging stay local to the campaign and are cleared on scope change', ()=>{
  const h=setup(Array.from({length:45},(_,i)=>entry(String(i),'Line '+i)));
  const n=h.rows().length; assert.ok(n>0 && n<45);
  h.click('journal-more'); assert.ok(h.rows().length>n);
  h.field('search','Line 44'); assert.deepEqual(h.rows(),['44']);
  h.C.select('b'); h.field('search','obsolete','a'); assert.deepEqual(h.rows(),['b']);
  h.C.select('a'); assert.deepEqual(h.rows(),['44']);
  h.C.setScope('other'); assert.equal(h.rows().length,n);
});

test('session recap turns an existing draft into an editable template exactly once, never autosaves it as a note', ()=>{
  const h=setup([entry('shared','Public')]), room=h.shared();
  h.box.value='One clue <private> & unresolved';
  h.click('journal-template');
  const draft=h.box.value;
  assert.match(draft,/^Session recap\n/); assert.match(draft,/One clue <private>/); assert.match(draft,/Next session/);
  assert.match(h.html(),/One clue &lt;private&gt;/);
  h.ctx.lang='ru'; h.click('journal-template'); assert.equal(h.box.value,draft);
  assert.equal(h.saves(),0); assert.equal(h.c.journal.length,1);
  h.field('search','no match'); h.click('journal-add');
  assert.equal(h.c.journal.length,2); assert.equal(h.c.journal[0].text,draft.trim());
  assert.equal(h.rows().length,2); assert.equal(h.shared(),room);
  h.box.value='я'.repeat(2000); h.click('journal-template'); assert.equal(h.box.value,'я'.repeat(2000));assert.ok(h.notices.length);
});

test('latest recap finds only explicit summaries in both languages and leaves ordinary entries alone', ()=>{
  const h=setup([entry('n','Итоги сессии\nСобытия\nПришёл заказ'),entry('a','Session recap',14,true),entry('x','Plans for a session recap'),entry('z','Session recap\nA clue',12)]);
  assert.match(h.html(),/data-campaign-action="journal-latest"/);
  h.field('search','plans'); h.click('journal-latest');
  assert.deepEqual(h.rows(),['n','z']);
  h.ctx.lang='ru'; assert.match(h.html(),/Последние итоги/);
  h.click('journal-clear'); assert.equal(h.rows().length,4);
});

test('filtered Markdown downloads include every matching page, in order, and omit nonmatching private notes', async ()=>{
  const h=setup([entry('secret','GM only')].concat(Array.from({length:35},(_,i)=>entry('id'+i,'Chosen ('+i+')'))));
  h.field('search','chosen'); h.click('journal-export-filtered');
  const md=await h.downloads[0].text();
  assert.doesNotMatch(md,/GM only/);assert.equal((md.match(/Chosen/g)||[]).length,35);
  assert.ok(md.indexOf('Chosen (34)')<md.indexOf('Chosen (0)'));
  h.click('journal-export'); assert.match(await h.downloads[1].text(),/GM only/);
  h.field('search','none'); h.click('journal-export-filtered'); assert.equal(h.downloads.length,2);
  assert.equal(h.saves(),0);
});

test('journal deletion can be undone once without overwriting later entries or changing shared notes', ()=>{
  const h=setup([entry('a1','A'),entry('b1','B'),entry('shared','Public')]), room=h.shared();
  h.click('journal-del',{id:'b1'}); assert.deepEqual(h.rows(),['a1','shared']); assert.equal(h.saves(),1);
  h.undo(); h.undo(); assert.deepEqual(h.rows(),['a1','b1','shared']);assert.equal(h.saves(),2);
  h.click('journal-del',{id:'a1'}); h.C.journalAdd(h.c,'Later',false,20,'new'); h.undo();
  assert.deepEqual(h.rows(),['new','b1','shared']); assert.equal(h.shared(),room);
  h.ctx.isCurrent=()=>false; h.click('journal-del',{id:'b1'}); assert.deepEqual(h.rows(),['new','b1','shared']);
});

test('stale controls, duplicate ids and late undo never change an unrelated campaign', ()=>{
  const h=setup([entry('a1','A'),entry('x','One'),entry('x','Two')]);
  h.click('journal-del',{id:'x'}); assert.equal(h.c.journal.length,3);
  h.click('journal-del',{id:'a1'}); h.C.select('b'); h.undo();
  assert.equal(h.c.journal.length,2); assert.deepEqual(h.rows(),['b']);
  h.C.select('a');h.ctx.isCurrent=()=>false;h.box.value='Private';h.click('journal-add'); assert.equal(h.c.journal.length,2);
  h.click('journal-export');assert.equal(h.downloads.length,0);
});

test('undoing the removal of a published entry requires a fresh choice to share it again', ()=>{
  const h=setup([entry('shared','Story'),entry('private','Surprise')]);
  assert.match(h.shared(),/Story/);
  h.click('journal-del',{id:'shared'});h.undo();
  assert.deepEqual(h.rows(),['shared','private']);
  assert.doesNotMatch(h.shared(),/Story|Surprise/);
});

test('an old journal editor cannot replace the new draft after a scope change', ()=>{
  const h=setup();
  h.C.setScope('new');
  h.C.handle({type:'input',target:{id:'campaign-journal-text',value:'Earlier user',dataset:{},closest:q=>({
    '[data-campaign-view]':{dataset:{campaignView:'a'}},'[data-campaign-journal]':{dataset:{jrEpoch:'1'}}
  })[q]||null}},h.ctx);
  assert.doesNotMatch(h.html(),/Earlier user/);
});

test('recap paragraphs survive export and a missing date is not shown as an epoch timestamp', ()=>{
  const h=setup([{id:'p',text:'Session recap\n\nNew paragraph'}]);
  const md=h.C.journalMarkdown(h.c,'en');
  assert.match(md,/Session recap\n  \n  New paragraph/);
  assert.doesNotMatch(md,/1970-|1969-|\*\*\*\*/);
});

test('GM shortcuts wait for the requested screen, select the correct tab and do not steal focus if the user left', ()=>{
  const h=setup(), calls=[];
  let queued,view='gm';
  // Exercise the same sequence with the real campaign handler in an isolated window.
  const window={App:{setView:v=>v==='gm',getState:()=>({view})},GmHub:{goTool:id=>calls.push(id)},NCLazy:{afterView:(v,fn)=>{assert.equal(v,'gm');queued=fn}}};
  vm.runInNewContext(src('campaigns.js'),{window,document:{querySelector:()=>({})}});
  const jump=section=>window.Campaigns.handle({type:'click',target:{closest:q=>q==='[data-campaign-action]'?{dataset:{campaignAction:'goto-gm',section}}:null}},h.ctx);
  jump('npcs');assert.deepEqual(calls,[]);queued();assert.deepEqual(calls,['library']);
  jump('tables');queued();assert.deepEqual(calls,['library','random']);
  jump('market');view='overview';queued();assert.deepEqual(calls,['library','random']);
});

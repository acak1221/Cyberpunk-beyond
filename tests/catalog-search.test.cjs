// Everyday words in catalog search (site/catalog-search.js).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={};
for(const f of ['catalog.js','catalog-search.js'])vm.runInNewContext(fs.readFileSync(__dirname+'/../site/'+f,'utf8'),{window});
const find=(q,c='all')=>window.catalogMatches(q,c).map(x=>x.id);
test('ammunition words',()=>{
 for(const q of ['патрон','патроны','Патронов','ammo','боеприпасы','пули','обойма'])assert.ok(find(q).includes('ammo-basic-ammunition'),q);
});
test('armor words',()=>{
 for(const q of ['броня','бронежилет','бронекуртка','бронекостюм','armor'])assert.ok(find(q).includes('armor-kevlar'),q);
 assert.ok(find('куртка').includes('armor-leathers'));
});
test('knife, grenade, guns, medkit, implants',()=>{
 assert.ok(find('нож').includes('weapon-light-melee-weapon'));assert.ok(find('knife').includes('weapon-light-melee-weapon'));
 assert.ok(find('граната').includes('weapon-grenade-launcher'));assert.ok(find('grenades').includes('weapon-grenade-launcher'));
 assert.ok(find('пистолет').includes('weapon-heavy-pistol'));
 assert.ok(find('винтовка').includes('weapon-assault-rifle'));
 assert.ok(find('дробовик').includes('weapon-shotgun'));
 assert.ok(find('аптечка').includes('gear-medtech-bag'));
 assert.ok(find('имплант').includes('cyberware-cyberarm'));assert.ok(find('кибер').includes('cyberware-cyberarm'));
});
test('category filter still applies, exact names and junk still work',()=>{
 assert.equal(find('патроны','armor').length,0);
 assert.ok(find('Kevlar').includes('armor-kevlar'));
 assert.equal(find('zzzz qqq').length,0);
 assert.equal(find('').length,window.CATALOG.length);
});
test('a full English or Russian name wins over aliases on the first page, without crossing a category',()=>{
 const original=window.CATALOG.slice();
 for(const query of ['  CYBERLEG ', 'кибернога']){
  const names=find(query);
  if(query.includes('CYBERLEG'))assert.ok(names.length>48,'the English alias normally fills a page');
  assert.equal(names[0],'cyberware-cyberleg');
  assert.equal(find(query,'cyberware')[0],'cyberware-cyberleg');
  assert.equal(find(query,'armor').length,0);
  const page=window.renderCatalog('en',query,'all',1);
  assert.match(page,/class="btn ghost catalog-add"[^>]+data-id="cyberware-cyberleg"/);
 }
 assert.deepEqual(window.CATALOG,original,'display order never mutates the catalog');
});
test('exact names keep ties stable, and the letter ё is optional',()=>{
 const catalog=window.CATALOG;
 const entry=(id,name)=>({id,category:'gear',name:{ru:name,en:'Item'},details:{ru:'Ёж',en:'Item'}});
 try {
  window.CATALOG=[entry('m','Метка'),entry('x','Ёж'),entry('y','Еж'),entry('z','Ёжик')];
  assert.equal(find(' еж ').join(','),'x,y,m,z');
  assert.equal(find('ёж').join(','),'x,y,m,z');
  assert.equal(find('').join(','),'m,x,y,z');
 } finally {window.CATALOG=catalog}
});
test('one matcher can be reused across the palette without retaining a previous query',()=>{
 const S=window.CatalogSearch,first=S.matcher('  аптечка '),second=S.matcher('меДкит');
 const item=window.CATALOG.find(i=>i.id==='gear-medtech-bag');
 assert.equal(first(item),true);
 assert.equal(first(null),false);
 assert.equal(second(item),false);
 for(const q of ['','Патронов','shoe','medkit','first aid','ла','zzzz']) {
  const match=S.matcher(q);
  assert.deepEqual(window.CATALOG.filter(match).map(i=>i.id),window.CATALOG.filter(i=>S.matches(q,i)).map(i=>i.id));
 }
});

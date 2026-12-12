// Integration of the non-spending budget preview, calendar, living form, hustle and wallet.
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
function load() {
  const window = {}, ctx = vm.createContext({ window });
  for (const file of ['wallet', 'hustle-tools', 'lifestyle-tools', 'downtime', 'game-calendar']) {
    vm.runInContext(fs.readFileSync(__dirname + '/../site/' + file + '.js', 'utf8'), ctx);
  }
  return window;
}
const { LifestyleTools: L, GameCalendar: G, Downtime: D, HustleTools: H } = load();
const person = cash => ({ id: 'pc', role: 'solo', rank: 4, extra: { cash, gearBudget: 1000, fashionBudget: 800 } });
const plain = val => JSON.parse(JSON.stringify(val));
const pay = (c, period, type, choice) => assert.equal(L.pay(c, L.quote(c, period, type, choice)).ok, true);

test('the calendar keeps the earliest unpaid month after a later month was paid, and warns on the first unpaid lifestyle', () => {
  const c = person(3000);
  c.extra.calendar = G.start('2044-12-30');
  c.extra.calendar = G.setDate(c.extra.calendar, '2045-04-08', c);
  L.remember(c, { life: 'generic', home: 'cube', period: '2045-04' });
  pay(c, '2045-01', 'life', 'kibble');
  pay(c, '2045-02', 'home', 'cargo');
  pay(c, '2045-03', 'home', 'cube');
  pay(c, '2045-03', 'life', 'generic');
  pay(c, '2045-04', 'life', 'good');
  const before = JSON.stringify(c);
  const row = G.due(c).find(r => r.key === 'living');
  assert.equal(row.period, '2045-01');
  assert.equal(row.months, 3);
  assert.equal(row.total, 500);
  assert.equal(G.due(c).some(r => r.key === 'living-grace'), true);
  const b = D.budget(c);
  assert.deepEqual([b.period, b.first, b.months, b.lifeCount, b.homeCount], ['2045-04','2045-01',3,1,2]);
  assert.deepEqual([b.cash,b.total,b.balance,b.short],[500,1300,-800,800]);
  assert.equal(JSON.stringify(c), before);
  G.skip(c,'living');
  assert.equal(G.due(c).some(r => r.key === 'living'), false);
  assert.deepEqual(plain(D.budget(c)), plain(b), 'snoozing a reminder does not remove a bill');
});

test('start is settled, prepayment reduces the next month, reversing an entry changes the preview only once', () => {
  const c = person(1700);
  c.extra.calendar = G.start('2045-12-31');
  L.remember(c, { life: 'generic', home: 'cube' });
  let b = D.budget(c);
  assert.deepEqual([b.period,b.total,b.balance,b.nextPeriod,b.nextTotal], ['2045-12',0,1700,'2046-01',800]);
  pay(c, '2046-01', 'life', 'good');
  b = D.budget(c);
  assert.deepEqual([b.cash,b.total,b.nextTotal], [1100,0,500]);
  c.extra.calendar = G.advance(c.extra.calendar, 'month', c);
  b = D.budget(c);
  assert.deepEqual([b.total,b.balance,b.short], [500,600,0]);
  assert.match(G.due(c,{lang:'en'}).find(x=>x.key==='living').text,/^Housing/);
  assert.ok(L.undo(c, 0, JSON.stringify(c.extra.living.log[0])).ok);
  b = D.budget(c);
  assert.deepEqual([b.cash,b.total,b.balance], [1700,800,900]);
  pay(c, '2046-01', 'life', 'generic');
  pay(c, '2046-01', 'home', 'free');
  b = D.budget(c);
  assert.deepEqual([b.months,b.first,b.total,b.balance], [0,'',0,1400]);
  assert.equal(G.due(c).some(r => r.key === 'living'), false);
});

test('the first calendar sync starts settled even with older manual payments or a past month in the form', () => {
  const c = person(10000);
  pay(c, '2045-01', 'life', 'generic');
  pay(c, '2045-01', 'home', 'cube');
  const ledger = JSON.stringify(c.extra.living.log);
  assert.equal(G.catchUp(c, '2045-08-12'), true);
  assert.equal(L.view(c).period, '2045-02');
  for (const period of ['2045-02', '2040-01', '2045-08']) {
    if (period !== '2045-02') L.remember(c, { period });
    const b = D.budget(c);
    assert.deepEqual([b.period, b.first, b.total, b.nextTotal], ['2045-08', '', 0, 800]);
    assert.equal(G.due(c).some(r => r.key.startsWith('living')), false);
    assert.equal(L.view(c).period, period);
  }
  L.remember(c, { period: '2040-01' });
  c.extra.calendar = G.advance(c.extra.calendar, 'month', c);
  const b = D.budget(c);
  assert.deepEqual([b.first, b.months, b.total, b.cash], ['2045-09', 1, 800, 9200]);
  assert.equal(G.due(c).find(r => r.key === 'living').period, b.first);
  assert.equal(L.view(c).period, '2040-01');
  assert.equal(L.quote(c, '2040-01', 'life', 'generic').ok, true);
  assert.equal(JSON.stringify(c.extra.living.log), ledger);
});

test('legacy calendars with no living mark keep the original month on campaign sync and sheet advances', () => {
  const c = person(1000);
  const old = { version: 1, date: '2045-01-13' };
  c.extra.calendar = old;
  assert.equal(D.budget(c).total, 0);
  assert.equal(G.catchUp(c, '2045-04-24'), true);
  assert.equal(c.extra.calendar.marks.living, '2045-01');
  let b = D.budget(c);
  assert.deepEqual([b.first, b.months, b.total], ['2045-02', 3, 300]);
  c.extra.calendar = G.advance(c.extra.calendar, 'month', c);
  b = D.budget(c);
  assert.deepEqual([b.first, b.months, b.total], ['2045-02', 4, 400]);
  assert.equal(G.due(c).find(r => r.key === 'living').months, b.months);
  const partial = { ...old, marks: { livingSnooze: '2045-01' } };
  c.extra.calendar = G.advance(partial, 'month', c);
  assert.equal(c.extra.calendar.marks.living, '2045-01');
  assert.equal(D.budget(c).total, 100);
  assert.deepEqual(partial.marks, { livingSnooze: '2045-01' });
  assert.deepEqual(old, { version: 1, date: '2045-01-13' });
  assert.equal(c.extra.cash, 1000);
});

test('the date and planner distinguish a free housing confirmation from a missing charge', () => {
  const c=person(200);
  c.extra.calendar={version:1,date:'2045-08-10',marks:{living:'2045-07'}};
  pay(c,'2045-08','life','kibble');
  const b=D.budget(c),items=G.due(c,{lang:'ru'});
  assert.equal(b.total,0);
  assert.equal(b.first,'2045-08');
  assert.match(items.find(x=>x.key==='living').text,/Отметьте жильё/);
  assert.equal(items.some(x=>x.key==='living-grace'),false);
  pay(c,'2045-08','home','free');
  assert.equal(G.due(c).some(x=>x.key==='living'),false);
});

test('without a date the month is a preview, and a chosen month is priced without starting a calendar', () => {
  const c = person(90), before = JSON.stringify(c);
  const b = D.budget(c);
  assert.deepEqual([b.period,b.total,b.short,b.nextPeriod],['',100,10,'']);
  assert.equal(JSON.stringify(c), before);
  L.remember(c, {period:'2045-06',home:'cube'});
  assert.deepEqual([D.budget(c).period,D.budget(c).short], ['2045-06',510]);
  assert.equal(c.extra.calendar, undefined);
});

test('a pending hustle is not available cash, and a cancelled or credited one is never counted twice', () => {
  const c = person(30);
  H.start(c,'solo',() => 0.99);
  const amount = c.extra.hustle.pending.amount;
  assert.ok(amount > 0);
  const b = D.budget(c);
  assert.deepEqual([b.pending,b.cash,b.short],[amount,30,70]);
  assert.ok(H.cancel(c,JSON.stringify(c.extra.hustle.pending)).ok);
  assert.equal(D.budget(c).pending,0);
  H.start(c,'solo',() => 0.99);
  assert.ok(H.credit(c,JSON.stringify(c.extra.hustle.pending)).ok);
  const after = D.budget(c);
  assert.deepEqual([after.pending,after.cash,after.balance], [0,30+amount,amount-70]);
});

test('an invalid calendar, cash value or living ledger gives no estimate and leaves the sheet intact', () => {
  for (const c of [null,person(-5),person(null),person('90'),person(1e9),
    {extra:{cash:9,calendar:{version:2}}}, {extra:{cash:9,living:{version:1,log:[null]}}}]) {
    const before = JSON.stringify(c);
    assert.equal(D.budget(c),null);
    assert.equal(JSON.stringify(c),before);
  }
  const c = person(100); c.extra.calendar = G.start('9999-12-30');
  assert.deepEqual([D.budget(c).total,D.budget(c).nextPeriod], [0,'']);
});

test('a long jump counts months arithmetically and the last month has no extra forecast', () => {
  const c = person(0);
  c.extra.calendar = { version:1,date:'9999-12-31',marks:{living:'1900-01'} };
  L.remember(c,{home:'penthouse',life:'fresh'});
  const b = D.budget(c);
  assert.equal(b.months,8100*12-1);
  assert.equal(b.total,b.months*16500);
  assert.equal(b.nextPeriod,'');
});

test('the one-off trial and both translations never change a sheet or put untrusted HTML in the panel', () => {
  const c = person(1300);
  c.id = '"><img src=x onerror=1>';
  L.remember(c,{period:'2045-05',life:'generic',home:'cube'});
  const before = JSON.stringify(c), b = D.budget(c);
  assert.equal(D.checkCost(b, '1 500', 'ru'),'Не хватает 1 000 eb');
  assert.equal(D.checkCost(b, '500', 'en'),'Left over 0 eb');
  for (const val of ['-2','123.2','1e4','1000000000','word']) assert.match(D.checkCost(b,val,'en'),/whole amount/);
  for (const lang of ['ru','en']) {
    const html = D.jumpNav(c,lang);
    assert.match(html,/data-dt-budget=/); assert.match(html,/data-dt-cost/);
    assert.doesNotMatch(html,/<img|undefined|NaN/);
    if (lang === 'en') assert.doesNotMatch(html,/[а-яё]/i);
    const out = {};
    const target = { dataset:{dtCost:''}, value:'1100', closest:()=>({dataset:{dtBudget:c.id},querySelector:()=>out}) };
    for (const type of ['input','change']) assert.deepEqual(plain(L.handle({type,target},c,lang)),{handled:true});
    assert.match(out.textContent,/600 eb/);
  }
  assert.equal(JSON.stringify(c),before);
});

test('the budget shortcut selects the oldest open month without paying and rejects stale actions', () => {
  const c = person(1300);
  c.extra.calendar = {version:1,date:'2045-04-08',marks:{living:'2045-02'}};
  L.remember(c,{period:'2045-05',life:'generic',home:'cube'});
  const btn = { dataset:{dt:'bill',id:c.id,period:'2045-03'}, isConnected:true };
  const click = { type:'click',target:{closest:()=>btn} };
  const ctx = { view:'sheet',lang:'en',active:c,isCurrent:who=>who===c };
  assert.equal(D.handle(click,{...ctx,isCurrent:()=>false}).dirty,undefined);
  assert.equal(L.view(c).period,'2045-05');
  assert.equal(D.handle(click,ctx).dirty,true);
  assert.equal(L.view(c).period,'2045-03');
  assert.equal(c.extra.cash,1300); assert.equal(c.extra.walletLog,undefined);
  pay(c, '2045-03', 'life','generic'); pay(c,'2045-03','home','cube');
  const after=JSON.stringify(c);
  assert.equal(D.handle(click,ctx).dirty,undefined);
  assert.equal(JSON.stringify(c),after);
});

test('editing the month to one already paid keeps the invoice and the form in agreement', () => {
  const c=person(1000);
  pay(c,'2045-01','life','generic'); pay(c,'2045-01','home','cube');
  const box = {}, pick = { value:'2045-01',hasAttribute:k=>k==='data-living-period',closest:()=>area };
  const area = { querySelector:selector=>selector==='[data-living-period]'?pick:box };
  const event = {type:'change',target:{closest:sel=>sel.includes('data-living-period')?pick:null}};
  L.handle(event,c,'en',{isCurrent:()=>true});
  assert.match(box.innerHTML,/2045-01/); assert.doesNotMatch(box.innerHTML,/2045-02/);
  assert.match(box.innerHTML,/data-living-pay="month" disabled/);
});

test('a failed second charge cannot leave the first expense paid or create a partial wallet entry', () => {
  const w=load(),c=person(1250),before=JSON.stringify(c);
  const values={'[data-living-period]':'2045-05','[data-living-life]':'generic','[data-living-home]':'cube'};
  const area={isConnected:true,querySelector:s=>({value:values[s]})};
  const b={dataset:{livingPay:'month'},closest:()=>area};
  const event={type:'click',target:{closest:s=>s.includes('data-living-pay')?b:null}};
  const change=w.Wallet.change;
  w.Wallet.change=(who,amount,note)=>amount===-500?{ok:false}:change(who,amount,note);
  const r=w.LifestyleTools.handle(event,c,'en',{isCurrent:()=>true});
  assert.notEqual(r.dirty,true);
  assert.equal(JSON.stringify(c),before);
});

test('partial, cancelled and prepaid months match a direct month-by-month count', () => {
  // Exhaust all 256 payment patterns over three game months and one future month.
  const periods=['2045-12','2046-01','2046-02','2046-03'];
  for(let mask=0;mask<256;mask++){
    const c=person(900);
    c.extra.calendar={version:1,date:'2046-02-28',marks:{living:'2045-11'}};
    L.remember(c,{period:'2046-03',life:'generic',home:'cube'});
    const due=periods.map((period,i)=>{
      const life=!!(mask & (1 << (2*i))), home=!!(mask & (2 << (2*i)));
      c.extra.living.log.push({type:'life',period,choice:'good',amount:600,void:!life});
      c.extra.living.log.push({type:'home',period,choice:'cargo',amount:1000,void:!home});
      return (life?0:300)+(home?0:500);
    });
    const current=due.slice(0,3),first=current.findIndex(v=>v>0),b=D.budget(c);
    assert.deepEqual([b.total,b.nextTotal,b.first,b.firstTotal,b.months],[
      current.reduce((n,v)=>n+v,0),due[3],periods[first]||'',current[first]||0,current.filter(Boolean).length
    ], 'payment pattern '+mask);
  }
});

/* Monthly lifestyle and housing costs, Corebook pp. 377–378. */
(function(){
'use strict';
const LIFE={kibble:{price:100,ru:'Киббл',en:'Kibble'},generic:{price:300,ru:'Generic Prepak',en:'Generic Prepak'},good:{price:600,ru:'Good Prepak',en:'Good Prepak'},fresh:{price:1500,ru:'Свежая еда',en:'Fresh Food'}};
const HOME={street:{price:0,ru:'Улица / автомобиль',en:'Street / vehicle'},cube:{price:500,ru:'Куб-отель',en:'Cube Hotel'},cargo:{price:1000,ru:'Грузовой контейнер',en:'Cargo Container'},studio:{price:1500,ru:'Квартира-студия',en:'Studio Apartment'},two:{price:2500,ru:'Квартира с двумя спальнями',en:'Two-Bedroom Apartment'},upscale:{price:7500,ru:'Upscale Conapt',en:'Upscale Conapt'},penthouse:{price:15000,ru:'Роскошный пентхаус',en:'Luxury Penthouse'},free:{price:0,ru:'Собственное или предоставленное жильё',en:'Owned or provided housing'}};
const T={ru:{title:'ЖИЛЬЁ И ОБРАЗ ЖИЗНИ',intro:'В начале каждого игрового месяца оплачиваются жильё и образ жизни. Выберите образ жизни и жильё один раз, затем каждый месяц нажимайте «Оплатить месяц целиком»: следующий неоплаченный месяц подставится сам. Расходы сверх выбранного уровня ведутся вручную.',period:'Игровой месяц (ГГГГ-ММ)',life:'Образ жизни',home:'Жильё / месячная аренда',payLife:'Оплатить образ жизни',payHome:'Оплатить жильё',history:'Учтённые месяцы',empty:'Платежей пока нет.',bad:'Проверьте месяц, платёж и данные персонажа.',duplicate:'Этот вид расходов уже отмечен за выбранный месяц.',cash:'Недостаточно денег или сумма денег недействительна.',full:'История заполнена; новые записи не добавлены.',stale:'Данные изменились. Повторите действие.',confirm:'Подтвердить платёж',done:'Платёж учтён.',source:'Книга, стр. 377–378',note:'Неоплаченный образ жизни: после одной недели отсрочки в начале каждого дня требуется Death Save. Менее 6 часов сна в сутки даёт накопительный −2 за каждый день без полного сна; неудобный сон добавляет −2 от усталости. На улице Endurance DV15 может предотвратить усталость. Условия и исключения проверяйте по книге.'},en:{title:'LIFESTYLE & HOUSING',intro:'Lifestyle and housing are due at the start of each game month. Choose the lifestyle and housing once, then press «Pay the whole month» each month: the next unpaid month is filled in for you. Track expenses above your chosen lifestyle manually.',period:'Game month (YYYY-MM)',life:'Lifestyle',home:'Housing / monthly rent',payLife:'Pay lifestyle',payHome:'Pay housing',history:'Recorded months',empty:'No payments recorded.',bad:'Check the month, payment, and character data.',duplicate:'That expense is already recorded for this month.',cash:'Insufficient cash or invalid cash amount.',full:'The history is full; no new entry was added.',stale:'Data changed. Try again.',confirm:'Confirm payment',done:'Payment recorded.',source:'Corebook pp. 377–378',note:'Unpaid lifestyle: after one week of grace, make a Death Save at the start of each day. Fewer than 6 hours of sleep a day gives a cumulative −2 for each day without a full sleep; uncomfortable sleep adds −2 from fatigue. On the street an Endurance DV15 check can prevent fatigue. Check conditions and exceptions in the book.'}};
Object.assign(T.ru,{undo:'Отменить платёж',undoConfirm:'Отменить этот платёж и вернуть деньги персонажу?',undone:'Платёж отменён.',void:'отменено'});
Object.assign(T.en,{undo:'Reverse payment',undoConfirm:'Reverse this payment and return the money to the character?',undone:'Payment reversed.',void:'reversed'});
Object.assign(T.ru,{sleepTitle:'СОН И УСТАЛОСТЬ',sleepIntro:'Укажите число дней без полных 6 часов сна и условия последнего сна. Расчёт показывает штраф, но не меняет лист и не применяет его к броскам.',sleepDays:'Дней с последнего полного сна',sleepPlace:'Условия сна',sleepComfort:'Комфортное место или кровать в машине',sleepCrowded:'Переполненное или иное неудобное жильё',sleepStreet:'На улице',sleepVehicle:'В машине без кровати',sleepWild:'В дикой местности',sleepCheck:'Итог проверки против DV 15',sleepMode:'Источник проверки',sleepManual:'Ввести итог вручную',sleepAuto:'Бросок с листа',sleepModifier:'Модификатор проверки',sleepRoll:'Бросить проверку с листа',sleepCalculate:'Рассчитать штраф',sleepShort:'Недосып',sleepFatigue:'Усталость от условий',sleepTotal:'Общий штраф',sleepInvalid:'Проверьте дни, условия и результат проверки. Для броска с листа сначала выполните актуальную проверку.',sleepStale:'Параметры или лист изменились. Бросьте проверку заново или выберите ручной ввод.',sleepHelp:'Для улицы и машины без кровати нужна WILL + Endurance; для дикой местности — INT + Wilderness Survival. В дикой местности другой персонаж может сделать проверку за спящего: введите его итог вручную. Результат должен превысить DV 15. Модификатор включает ранения, LUCK и прочие условия; LUCK не расходуется автоматически.',sleepCrowdHelp:'Жильё переполнено, если людей больше 1 + число спален; спящие в криостазе и умершие не считаются. В куб-отеле больше одного человека означает неудобный сон.',sleepRollResult:'Проверка сна',sleepYes:'Есть',sleepNo:'Нет'});
Object.assign(T.en,{sleepTitle:'SLEEP & FATIGUE',sleepIntro:'Enter the days since a full six-hour sleep and the most recent sleeping conditions. This calculation shows the penalty; it does not change the sheet or apply it to rolls.',sleepDays:'Days since a full sleep',sleepPlace:'Sleeping conditions',sleepComfort:'Comfortable place or a bed in a vehicle',sleepCrowded:'Crowded or otherwise uncomfortable housing',sleepStreet:'On the street',sleepVehicle:'In a vehicle without a bed',sleepWild:'In the wilderness',sleepCheck:'Check total against DV 15',sleepMode:'Check source',sleepManual:'Enter total manually',sleepAuto:'Roll from sheet',sleepModifier:'Check modifier',sleepRoll:'Roll check from sheet',sleepCalculate:'Calculate penalty',sleepShort:'Lack of sleep',sleepFatigue:'Fatigue from conditions',sleepTotal:'Total penalty',sleepInvalid:'Check days, conditions and check result. For a sheet roll, make a current check first.',sleepStale:'Inputs or the sheet changed. Roll again or choose manual entry.',sleepHelp:'On the street or in a vehicle without a bed use WILL + Endurance; in the wilderness use INT + Wilderness Survival. Another character may roll the wilderness check for the sleeper: enter their total manually. The result must beat DV 15. Include wound penalties, LUCK and other effects in the modifier; LUCK is not spent automatically.',sleepCrowdHelp:'Housing is crowded when occupants exceed 1 + the number of bedrooms; people in cryostasis and corpses do not count. In a Cube Hotel, more than one person makes the sleep uncomfortable.',sleepRollResult:'Sleep check',sleepYes:'Yes',sleepNo:'No'});
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x), safe=x=>Number.isSafeInteger(x)&&x>=0&&x<=999999999;
const sleepRolls=new WeakMap(),sleepConditions=Object.freeze({comfort:'none',crowded:'always',street:'endurance',vehicle:'endurance',wild:'wilderness'});
const sleepInt=(v,min,max)=>{if(typeof v==='string'&&!/^-?\d+$/.test(v.trim()))return null;if(typeof v!=='string'&&typeof v!=='number')return null;const n=Number(v);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:null};
function sleepQuote(days,condition,total){days=sleepInt(days,0,365);if(days===null||!Object.hasOwn(sleepConditions,condition))return null;const kind=sleepConditions[condition];if(['endurance','wilderness'].includes(kind)){total=sleepInt(total,-999,999);if(total===null)return null}const tired=kind==='always'||(['endurance','wilderness'].includes(kind)&&total<=15),lack=-2*days,fatigue=tired?-2:0;return {days,condition,tired,lack,fatigue,total:lack+fatigue};}
function sleepHTML(t){return `<details class="living-sleep"><summary>${esc(t.sleepTitle)}</summary><p>${esc(t.sleepIntro)}</p><div class="form-grid"><label class="field">${esc(t.sleepDays)}<input type="number" min="0" max="365" step="1" value="0" data-sleep-field="days"></label><label class="field">${esc(t.sleepPlace)}<select data-sleep-field="condition"><option value="comfort">${esc(t.sleepComfort)}</option><option value="crowded">${esc(t.sleepCrowded)}</option><option value="street">${esc(t.sleepStreet)}</option><option value="vehicle">${esc(t.sleepVehicle)}</option><option value="wild">${esc(t.sleepWild)}</option></select></label><label class="field">${esc(t.sleepMode)}<select data-sleep-field="mode"><option value="manual">${esc(t.sleepManual)}</option><option value="auto">${esc(t.sleepAuto)}</option></select></label><label class="field">${esc(t.sleepCheck)}<input type="number" min="-999" max="999" step="1" data-sleep-field="check"></label><label class="field">${esc(t.sleepModifier)}<input type="number" min="-100" max="100" step="1" value="0" data-sleep-field="modifier"></label></div><p>${esc(t.sleepHelp)}</p><p>${esc(t.sleepCrowdHelp)}</p><div class="living-actions"><button type="button" class="btn ghost" data-sleep-action="roll">⬡ ${esc(t.sleepRoll)}</button><button type="button" class="btn ghost" data-sleep-action="calculate">${esc(t.sleepCalculate)}</button></div><p data-sleep-roll-result role="status"></p><p data-sleep-result role="status"></p></details>`}
function sleepHandler(event,c,t,options){const el=event?.target,area=el?.closest?.('.living-sleep');if(!area)return {handled:false};const root=area.closest?.('[data-living]'),current=()=>{try{return root?.isConnected===true&&area.isConnected===true&&typeof options.isCurrent==='function'&&options.isCurrent(c)===true}catch{return false}},get=k=>area.querySelector?.(`[data-sleep-field="${k}"]`),out=area.querySelector?.('[data-sleep-result]'),rollOut=area.querySelector?.('[data-sleep-roll-result]');
 if((event.type==='input'||event.type==='change')&&el.dataset?.sleepField){if(!current()||el.isConnected!==true)return {handled:true,notify:t.stale};sleepRolls.delete(area);if(out)out.textContent='';if(rollOut)rollOut.textContent='';return {handled:true}}
 const b=event.type==='click'?el.closest?.('[data-sleep-action]'):null;if(!b)return {handled:false};if(!current()||b.isConnected!==true||b.closest?.('.living-sleep')!==area)return {handled:true,notify:t.stale};const condition=get('condition')?.value,kind=sleepConditions[condition];
 if(b.dataset.sleepAction==='roll'){
  if(!['endurance','wilderness'].includes(kind)){if(rollOut)rollOut.textContent=t.sleepInvalid;return {handled:true}}
  const stat=kind==='endurance'?'WILL':'INT',skill=kind==='endurance'?'Endurance':'Wilderness Survival',base=sleepInt(c?.stats?.[stat],0,20),level=sleepInt(c?.skills?.[skill]??0,0,10),modifier=sleepInt(get('modifier')?.value,-100,100);if(base===null||level===null||modifier===null||!Number.isSafeInteger(options.scopeEpoch)||options.scopeEpoch<0){sleepRolls.delete(area);if(rollOut)rollOut.textContent=t.sleepInvalid;return {handled:true}}
  const first=1+Math.floor(Math.random()*10),extra=first===1||first===10?1+Math.floor(Math.random()*10):0;if(!Number.isInteger(first)||first<1||first>10||(extra&&(!Number.isInteger(extra)||extra<1||extra>10))){sleepRolls.delete(area);if(rollOut)rollOut.textContent=t.sleepInvalid;return {handled:true}}
  const total=base+level+modifier+first+(first===10?extra:first===1?-extra:0),check=get('check'),mode=get('mode');if(!check||!mode)return {handled:true,notify:t.sleepInvalid};window.Rolls?.check(language==='en'?'Sleep deprivation check':'Проверка от недосыпа',{first,extra,total,dv:15},language==='en'?'en':'ru');check.value=String(total);mode.value='auto';sleepRolls.set(area,{condition,stat,skill,base,level,modifier,total,character:c,epoch:options.scopeEpoch});if(out)out.textContent='';if(rollOut)rollOut.textContent=`${t.sleepRollResult}: ${stat} ${base} + ${skill} ${level} ${modifier<0?'−':'+'} ${Math.abs(modifier)} + 1d10 ${first}${extra?(first===10?' + ':' − ')+extra:''} = ${total} ${total>15?'>':'≤'} DV 15`;return {handled:true};
 }
 if(b.dataset.sleepAction==='calculate'){
  const mode=get('mode')?.value,check=get('check')?.value;if(['endurance','wilderness'].includes(kind)&&mode==='auto'){const record=sleepRolls.get(area);if(!record||record.epoch!==options.scopeEpoch||record.character!==c||record.condition!==condition||String(record.total)!==check||sleepInt(c?.stats?.[record.stat],0,20)!==record.base||sleepInt(c?.skills?.[record.skill]??0,0,10)!==record.level||sleepInt(get('modifier')?.value,-100,100)!==record.modifier){if(out)out.textContent=t.sleepStale;return {handled:true}}}else if(['endurance','wilderness'].includes(kind)&&mode!=='manual'){if(out)out.textContent=t.sleepInvalid;return {handled:true}}
  const q=sleepQuote(get('days')?.value,condition,check);if(out)out.textContent=q?`${t.sleepShort}: ${q.lack} · ${t.sleepFatigue}: ${q.tired?t.sleepYes:t.sleepNo} (${q.fatigue}) · ${t.sleepTotal}: ${q.total}`:t.sleepInvalid;return {handled:true};
 }
 return {handled:false};
}
Object.assign(T.ru,{cashNow:'На счету',paid:'оплачено',unpaid:'не оплачено',payMonth:'Оплатить месяц целиком',markMonth:'Отметить месяц',needMonth:'Сначала укажите игровой месяц.',monthPaid:'Этот месяц уже оплачен. Показан следующий.',short:'Не хватает',need:'нужно',have:'на счету',monthDone:'Оплачено за',undoHint:'Отменить платёж можно в списке «Учтённые месяцы».',noteLife:'Образ жизни',noteHome:'Жильё',noteUndo:'Возврат',remembered:'Выбор и месяц сохраняются на листе.'});
Object.assign(T.en,{cashNow:'Cash',paid:'paid',unpaid:'not paid',payMonth:'Pay the whole month',markMonth:'Mark the month',needMonth:'Enter the game month first.',monthPaid:'That month is already paid. The next one is shown.',short:'Short by',need:'needed',have:'cash',monthDone:'Paid for',undoHint:'A payment can be reversed in the «Recorded months» list.',noteLife:'Lifestyle',noteHome:'Housing',noteUndo:'Refund',remembered:'The choice and the month are kept on the sheet.'});
const fmt=n=>window.Wallet?.format?window.Wallet.format(n):String(n);
const payNote=(t,l,q)=>`${q.type==='life'?t.noteLife:t.noteHome} ${q.period}: ${(q.type==='life'?LIFE:HOME)[q.choice][l]}`;
const periodOK=x=>typeof x==='string'&&/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(x);
/* Money goes through Wallet (wallet.js), so every payment is in the ledger. A zero amount (the street, owned housing) moves nothing. */
function move(c,delta,note){if(!delta)return true;const W=window.Wallet;if(!W){c.extra.cash+=delta;return true}const r=W.change(c,delta,note);if(!r.ok)return false;c.extra=r.extra;return true}
function state(c){let x=c?.extra?.living;if(x===undefined)return {kind:'new'};if(!obj(x)||x.version!==1||!Array.isArray(x.log)||x.log.length>1000)return {kind:'invalid'};const seen=new Set();for(const p of x.log){if(!obj(p)||!periodOK(p.period)||!['life','home'].includes(p.type)||typeof p.choice!=='string'||!Object.hasOwn(p.type==='life'?LIFE:HOME,p.choice)||!safe(p.amount)||p.amount!==(p.type==='life'?LIFE:HOME)[p.choice].price)return {kind:'invalid'};if(p.void!==undefined&&typeof p.void!=='boolean')return {kind:'invalid'};const k=p.period+':'+p.type;if(!p.void&&seen.has(k))return {kind:'invalid'};if(!p.void)seen.add(k)}return {kind:'ok',value:x}}
function nextPeriod(p){if(!periodOK(p))return '';let y=Number(p.slice(0,4)),m=Number(p.slice(5))+1;if(m>12){m=1;y++}return y>9999?p:String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')}
/* What to show in the form: the remembered choice (extra.living.current), else the last payments; the month is the first one not fully paid. */
function billingInfo(c) {
 const saved=state(c), current=obj(saved.value?.current)?saved.value.current:{};
 const paid={life:new Set(),home:new Set()}, last={};
 let latest='';
 for(const p of saved.value?.log||[]){
  if(p.void)continue;
  paid[p.type].add(p.period);
  last[p.type]=p.choice;
  if(p.period>latest)latest=p.period;
 }
 const choice=(table,key,fallback)=>typeof current[key]==='string'&&Object.hasOwn(table,current[key])?current[key]:last[key]||fallback;
 const calendar=window.GameCalendar?.read?.(c);
 const start=calendar?.kind==='ok'?calendar.value.marks?.living||window.GameCalendar.month(calendar.value.date):'';
 const first=start==='9999-12'?'':nextPeriod(start);
 let period=periodOK(current.period)?current.period:latest||first;
 while(period&&paid.life.has(period)&&paid.home.has(period)){
  const next=nextPeriod(period);
  if(next===period)break;
  period=next;
 }
 return {invalid:saved.kind==='invalid'||calendar?.kind==='invalid', calendar, first, paid, period,
  life:choice(LIFE,'life','kibble'),home:choice(HOME,'home','street')};
}
function view(c,selected) {
 const info=billingInfo(c),{paid,life,home}=info;
 const period=selected===undefined?info.period:periodOK(selected)?selected:'';
 const due=period?['life','home'].filter(type=>!paid[type].has(period)):[];
 const total=due.reduce((a,type)=>a+(type==='life'?LIFE[life]:HOME[home]).price,0);
 const cash=safe(c?.extra?.cash)?c.extra.cash:0;
 return {period,life,home,paidLife:paid.life.has(period),paidHome:paid.home.has(period),due,total,cash,short:Math.max(0,total-cash)};
}

// The form can point ahead (for a prepayment) while an earlier month is still open.
// Only a live payment settles an expense. The price of an unpaid one is today's choice.
function monthlyPlan(c) {
 const v=billingInfo(c);
 if(v.invalid)return null;
 const {calendar,paid}=v, dated=calendar?.kind==='ok', period=dated?window.GameCalendar.month(calendar.value.date):v.period;
 const lifePrice=LIFE[v.life].price, homePrice=HOME[v.home].price;
 const next=p=>p==='9999-12'?'':nextPeriod(p);
 const nextMonth=next(period);
 // Older months remain payable in the form, but only the calendar defines when arrears start.
 const start=dated?v.first:v.period;
 // Count the span in constant time, even for a calendar jump of thousands of years.
 // The only walks below are bounded by the length of the (validated) ledger.
 const index=p=>Number(p.slice(0,4))*12+Number(p.slice(5));
 const span=!period?1:start&&start<=period?index(period)-index(start)+1:0;
 let months=span,lifeCount=span,homeCount=span;
 for(const p of paid.life)if(span&&p>=start&&p<=period){lifeCount--;if(paid.home.has(p))months--}
 for(const p of paid.home)if(span&&p>=start&&p<=period)homeCount--;
 const firstUnpaid=records=>{
  let p=start;
  while(p&&p<=period&&records.has(p))p=next(p);
  return p&&p<=period?p:'';
 };
 const firstLife=firstUnpaid(paid.life),firstHome=firstUnpaid(paid.home);
 const first=firstLife&&firstHome?(firstLife<firstHome?firstLife:firstHome):firstLife||firstHome;
 const unpaid=p=>!p?0:(paid.life.has(p)?0:lifePrice)+(paid.home.has(p)?0:homePrice);
 return {period,dated,months,first,firstLife,firstTotal:unpaid(first),lifePrice,homePrice,lifeCount,homeCount,
  total:lifeCount*lifePrice+homeCount*homePrice,nextPeriod:nextMonth,nextTotal:unpaid(nextMonth)};
}
function remember(c,patch){const s=state(c);if(!obj(c?.extra)||s.kind==='invalid'||!obj(patch))return false;const next={...(obj(s.value?.current)?s.value.current:{})};if(patch.period!==undefined){if(periodOK(patch.period))next.period=patch.period;else delete next.period}if(Object.hasOwn(LIFE,patch.life))next.life=patch.life;if(Object.hasOwn(HOME,patch.home))next.home=patch.home;if(s.kind==='new')c.extra.living={version:1,log:[]};c.extra.living.current=next;return true}
function summary(c,l,selected){const t=T[l==='en'?'en':'ru'],v=view(c,selected),mark=(label,done)=>`<span class="living-mark${done?' done':''}">${esc(label)}: ${esc(done?t.paid+' ✓':t.unpaid)}</span>`;
 return `<p class="living-status"><span>${esc(t.cashNow)}: <b>${fmt(v.cash)} eb</b></span>${v.period?`<span>${esc(v.period)}</span>${mark(t.life,v.paidLife)}${mark(t.home,v.paidHome)}`:`<span>${esc(t.needMonth)}</span>`}</p><div class="living-actions"><button type="button" class="btn primary" data-living-pay="month"${!v.due.length||v.short>0?' disabled':''}>${esc(v.period&&!v.due.length?t.paid:v.total>0||!v.period?t.payMonth:t.markMonth)}${v.period?` · ${fmt(v.total)} eb`:''}</button>${v.short>0?`<span class="living-short" role="status">${esc(t.short)} ${fmt(v.short)} eb</span>`:''}</div><p class="living-hint">${esc(t.remembered)}</p>`}
function quote(c,period,type,choice){const s=state(c),table=type==='life'?LIFE:type==='home'?HOME:null;if(!obj(c?.extra)||s.kind==='invalid'||!periodOK(period)||!table||!Object.hasOwn(table,choice))return {ok:false,reason:'bad'};if(s.value?.log.length>=1000)return {ok:false,reason:'full'};if(s.value?.log.some(x=>!x.void&&x.period===period&&x.type===type))return {ok:false,reason:'duplicate'};const amount=table[choice].price;if(!safe(c.extra.cash)||c.extra.cash<amount)return {ok:false,reason:'cash'};return {ok:true,period,type,choice,amount,cash:c.extra.cash};}
function pay(c,q,note){const n=quote(c,q.period,q.type,q.choice);if(!n.ok)return n;if(JSON.stringify(n)!==JSON.stringify(q))return {ok:false,reason:'stale'};const record={period:q.period,type:q.type,choice:q.choice,amount:q.amount};if(c.extra.living===undefined)c.extra.living={version:1,log:[]};if(!move(c,-q.amount,note||`${q.type==='life'?LIFE[q.choice].en:HOME[q.choice].en} ${q.period}`))return {ok:false,reason:'cash'};c.extra.living.log.push(record);return {ok:true,record};}
function undo(c,index,expected,note){const s=state(c),p=s.value?.log[index];if(s.kind!=='ok'||!p||p.void||JSON.stringify(p)!==expected)return {ok:false,reason:'stale'};if(!safe(c.extra.cash)||c.extra.cash+p.amount>999999999)return {ok:false,reason:'cash'};if(!move(c,p.amount,note||`Reversed: ${p.period}`))return {ok:false,reason:'cash'};p.void=true;return {ok:true}}
function render(c,language){const l=language==='en'?'en':'ru',t=T[l],s=state(c);let out=`<section class="card lifestyle-tools" id="sheet-living" tabindex="-1" data-living><div class="card-heading"><span>${esc(t.title)}</span><span data-page-ref>377–378</span></div><p>${esc(t.intro)}</p>`;if(s.kind==='invalid')return out+`<p>${esc(t.bad)}</p></section>`;const v=view(c),opts=(table,now)=>Object.entries(table).map(([id,x])=>`<option value="${id}"${id===now?' selected':''}>${esc(x[l])} · ${x.price} eb</option>`).join('');out+=`<div class="form-grid"><label class="field">${esc(t.period)}<input data-living-period type="month" min="0001-01" max="9999-12" value="${esc(v.period)}"></label><label class="field">${esc(t.life)}<select data-living-life>${opts(LIFE,v.life)}</select></label><label class="field">${esc(t.home)}<select data-living-home>${opts(HOME,v.home)}</select></label></div><div class="living-summary" data-living-summary>${summary(c,l)}</div><div class="living-actions"><button type="button" class="btn ghost" data-living-pay="life">${esc(t.payLife)}</button><button type="button" class="btn ghost" data-living-pay="home">${esc(t.payHome)}</button></div><details><summary>${esc(t.history)} (${s.value?.log.length||0})</summary>${s.value?.log.length?s.value.log.map((p,index)=>({p,index})).reverse().map(({p,index})=>`<p>${esc(p.period)} · ${esc(p.type==='life'?t.life:t.home)} · ${esc((p.type==='life'?LIFE:HOME)[p.choice][l])} · ${p.amount} eb ${p.void?esc(t.void):`<button type="button" class="btn ghost" data-living-undo="${index}">${esc(t.undo)}</button>`}</p>`).join(''):`<p>${esc(t.empty)}</p>`}</details><p>${esc(t.note)}</p>${sleepHTML(t)}<button type="button" class="rule-source" data-action="book-page" data-page="377">${esc(t.source)} ↗</button></section>`;return out;}
// A single press covers every unpaid part or none. Only the new history array
// and wallet need staging: pay() appends records, leaving older entries alone.
function payMonth(c,root,l) {
 const t=T[l], fail=notify=>({handled:true,notify}), saved=state(c);
 if(!obj(c?.extra)||saved.kind==='invalid')return fail(t.bad);
 const read=selector=>root.querySelector(selector)?.value, period=read('[data-living-period]');
 const choices={life:read('[data-living-life]'),home:read('[data-living-home]')};
 if(!periodOK(period))return fail(t.needMonth);
 if(!Object.hasOwn(LIFE,choices.life)||!Object.hasOwn(HOME,choices.home))return fail(t.bad);
 const stage={extra:{...c.extra}};
 if(saved.value)stage.extra.living={...saved.value,log:saved.value.log.slice()};
 if(!remember(stage,{period,...choices}))return fail(t.bad);
 const now=view(stage,period);
 if(!now.due.length)return {handled:true,rerender:true,notify:t.monthPaid};
 if(stage.extra.living.log.length+now.due.length>1000)return fail(t.full);
 if(now.short>0)return fail(`${t.short} ${fmt(now.short)} eb: ${t.need} ${fmt(now.total)} eb, ${t.have} ${fmt(now.cash)} eb.`);
 const names=[];
 for(const type of now.due){
  const q=quote(stage,period,type,choices[type]);
  if(!q.ok)return fail(t[q.reason]);
  const r=pay(stage,q,payNote(t,l,q));
  if(!r.ok)return fail(t[r.reason]);
  names.push((type==='life'?LIFE:HOME)[choices[type]][l]);
 }
 c.extra=stage.extra;
 return {handled:true,dirty:true,rerender:true,notify:`${t.monthDone} ${period}: ${names.join(' + ')} · −${fmt(now.total)} eb. ${t.undoHint}`};
}
function handle(event,c,language,options={}){const l=language==='en'?'en':'ru',t=T[l],sleep=sleepHandler(event,c,t,options);if(sleep.handled)return sleep;const current=()=>{try{return typeof options.isCurrent==='function'&&options.isCurrent(c)===true}catch{return false}};
 // A budget trial is a local preview. Consume it here before the generic sheet
 // handler can save the character and replace the field while it is in use.
 if((event.type==='input'||event.type==='change')&&event.target?.dataset?.dtCost!==undefined){
  const box=event.target.closest?.('[data-dt-budget]'),D=window.Downtime;
  if(box&&box.dataset.dtBudget===c.id&&D)box.querySelector('[data-dt-out]').textContent=D.checkCost(D.budget(c),event.target.value,l);
  return {handled:true};
 }
 // The choice is kept as soon as it is made, so the month and both selects are still there after a payment or a reload.
 const pick=event.type==='change'?event.target?.closest?.('[data-living-period], [data-living-life], [data-living-home]'):null;
 if(pick){const area=pick.closest('[data-living]');if(!area||!current())return {handled:true,notify:t.stale};const key=pick.hasAttribute('data-living-period')?'period':pick.hasAttribute('data-living-life')?'life':'home';if(!remember(c,{[key]:pick.value}))return {handled:true};const box=area.querySelector('[data-living-summary]');if(box)box.innerHTML=summary(c,l,area.querySelector('[data-living-period]')?.value);return {handled:true,dirty:true}}
 const b=event.type==='click'?event.target?.closest?.('[data-living-pay], [data-living-undo]'):null;if(!b)return {handled:false};const root=b.closest('[data-living]');if(!root||!current())return {handled:true,notify:t.stale};
 if(b.dataset.livingPay==='month'){
  if(Number(event.detail)>1)return {handled:true};
  if(root.isConnected===false)return {handled:true,notify:t.stale};
  return payMonth(c,root,l);
 }
 if(b.dataset.livingUndo!==undefined){const index=Number(b.dataset.livingUndo),s=state(c),p=s.value?.log[index];if(!Number.isSafeInteger(index)||!p||p.void)return {handled:true,notify:t.bad};const before=JSON.stringify(s),expected=JSON.stringify(p),cash=c.extra.cash;if(!window.confirm(t.undoConfirm))return {handled:true};if(!current()||!root.isConnected||JSON.stringify(state(c))!==before||c.extra.cash!==cash)return {handled:true,notify:t.stale};const result=undo(c,index,expected,`${t.noteUndo}: ${payNote(t,l,p)}`);return {handled:true,dirty:result.ok,rerender:result.ok,notify:result.ok?t.undone:t[result.reason]};}const type=b.dataset.livingPay,get=selector=>root.querySelector(selector)?.value,period=get('[data-living-period]'),choice=get(type==='life'?'[data-living-life]':'[data-living-home]'),q=quote(c,period,type,choice);if(!q.ok)return {handled:true,notify:t[q.reason]};const before=JSON.stringify(state(c));if(!window.confirm(`${t.confirm}: ${period} · ${(type==='life'?LIFE:HOME)[choice][l]} · ${q.amount} eb?`))return {handled:true};if(!current()||!root.isConnected||JSON.stringify(state(c))!==before||get('[data-living-period]')!==period||get(type==='life'?'[data-living-life]':'[data-living-home]')!==choice)return {handled:true,notify:t.stale};const result=pay(c,q,payNote(t,l,q));if(result.ok)remember(c,{period,[type]:choice});return {handled:true,dirty:result.ok,rerender:result.ok,notify:result.ok?t.done:t[result.reason]};}
window.LifestyleTools={LIFE,HOME,state,quote,pay,undo,sleepQuote,render,handle,view,remember,nextPeriod,summary,monthlyPlan};
})();

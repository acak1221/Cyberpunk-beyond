/* Quick dice. The six ordinary dice and the d10 check use Rolls. Named rolls replay through the same app engine
   as history. A saved roll is a snapshot of its numbers on this device, never a link to a live character sheet. */
(function(global){
'use strict';
const doc=global.document;
const T={
 ru:{
  launch:'Быстрые кубики и сохранённые броски',saved:'Мои броски',custom:'Свой бросок',save:'Сохранить',saveAs:'Сохранить бросок',rollNow:'Бросить',undo:'Отменить',cancel:'Отмена',remove:'Удалить',
  name:'Название броска',n:'Кубики',sides:'Грани',bonus:'Модификатор',dv:'Сложность DV (необязательно)',checkName:'Внимательность',diceName:'Ночной поезд',
  hint:'Сохраняется на этом устройстве. Числа не меняются вместе с листом. При броске в комнате игроки могут увидеть название и результат.',
  needName:'Укажите название броска.',duplicate:'Бросок с таким названием уже есть.',full:'Можно сохранить до восьми бросков. Измените или удалите один из них.',
  limits:(a,b)=>`Введите целое число от ${a} до ${b}.`,rollName:(name,value)=>`Бросить ${name}, ${value}`,editName:name=>`Изменить ${name}`,
  stored:'Бросок сохранён.',removed:'Бросок удалён.',restored:'Бросок восстановлен.',stale:'Броски изменились в другой вкладке. Повторите действие.',
  failed:'Не удалось сохранить изменения.',temporary:'Изменения сохранятся только до перезагрузки страницы.',
  fab:'Быстрые кубики',title:'Быстрые кубики',close:'Закрыть',check:'Проверка d10',stat:'Характеристика',skill:'Навык',mod:'Модификатор',roll:'Бросить d10',
  plain:'Простые кубики',last:'Последние броски',none:'Бросков пока нет.',again:'Повторить',showFab:'Показывать плавающую кнопку',side:'Кнопка слева, а не справа',
  range:(a,b)=>`Итог от ${a} до ${b}`,odds:p=>`Шанс успеха ${p}%`,total:n=>`Итог ${n}`
 },
 en:{
  launch:'Quick dice and saved rolls',saved:'My rolls',custom:'Custom roll',save:'Save',saveAs:'Save preset',rollNow:'Roll',undo:'Undo',cancel:'Cancel',remove:'Remove',
  name:'Roll name',n:'Dice',sides:'Sides',bonus:'Modifier',dv:'DV (optional)',checkName:'Perception',diceName:'Night train',
  hint:'Saved on this device. Numbers stay fixed when your sheet changes. If you roll in a room, others can see the name and result.',
  needName:'Name this roll first.',duplicate:'You already have a roll with that name.',full:'You can save up to eight rolls. Edit one or remove it to make space.',
  limits:(a,b)=>`Enter a whole number from ${a} to ${b}.`,rollName:(name,value)=>`Roll ${name}, ${value}`,editName:name=>`Edit ${name}`,
  stored:'Roll saved.',removed:'Roll removed.',restored:'Roll restored.',stale:'Saved rolls changed in another tab. Please try again.',
  failed:'Could not save this change.',temporary:'This change only lasts until you reload the page.',
  fab:'Quick dice',title:'Quick dice',close:'Close',check:'d10 check',stat:'Stat',skill:'Skill',mod:'Modifier',roll:'Roll d10',
  plain:'Plain dice',last:'Last rolls',none:'No rolls yet.',again:'Roll again',showFab:'Show the floating button',side:'Button on the left, not the right',
  range:(a,b)=>`Total from ${a} to ${b}`,odds:p=>`Chance of success ${p}%`,total:n=>`Total ${n}`
 }
};
const L=lang=>lang==='en'?'en':'ru';
const t=(lang,key)=>T[L(lang)][key];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HIDDEN_VIEWS=['dice'];
const DICE=[[1,6],[2,6],[3,6],[4,6],[1,10],[1,100]];
const MEM='quick-dice',OFF='quick-dice-off',FOCUSABLE='button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])';
const int=(v,lo,hi,fallback)=>{const n=Number(v);return v!==''&&v!==null&&Number.isFinite(n)?Math.max(lo,Math.min(hi,Math.trunc(n))):fallback};

// Whether the floating button is shown: pure, for the tests.
function visible({view,modal=false,printing=false,enabled=true}={}){return enabled&&!modal&&!printing&&!HIDDEN_VIEWS.includes(view)}
// The remembered numbers of the check; anything else is ignored.
function cleanMemory(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 return {stat:int(v.stat,0,20,0),skill:int(v.skill,0,20,0),mod:int(v.mod,-100,100,0)};
}
const lang=()=>{try{return global.App?.lang?.()==='en'?'en':'ru'}catch{return 'ru'}};
function mem(){
 let v=null;try{v=global.UIMemory?.get(MEM,null,cleanMemory)}catch{}
 if(v)return v;
 try{const d=global.App?.getState?.().diceValues;if(d)return {stat:int(d.stat,0,20,0),skill:int(d.skill,0,20,0),mod:int(d.modifier,-100,100,0)}}catch{}
 return {stat:0,skill:0,mod:0};
}
const SIDE='quick-dice-left';
const onLeft=()=>{try{return global.UIMemory?.get(SIDE,false,v=>v===true)===true}catch{return false}};
const enabled=()=>{try{return global.UIMemory?.get(OFF,false,v=>v===true)!==true}catch{return true}};

// Saved recipes are fixed numbers. Neither character IDs nor roll results belong in these device preferences.
// Eight short labels keep the JSON below UIMemory's 2,000-character limit, even with quotes and backslashes.
const PRESETS='quick-dice-presets',LIMIT=8,NAME_MAX=32;
const valid=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const normal=s=>typeof s==='string'?s.replace(/\s+/g,' ').trim():'';
const key=s=>normal(s).normalize('NFKC').toLowerCase();
const signed=n=>n?(n<0?' − ':' + ')+Math.abs(n):'';
function formula(r){
 return r.kind==='check'?`1d10${signed(r.stat+r.skill+r.mod)}${r.dv?' · DV '+r.dv:''}`:`${r.n}d${r.sides}${signed(r.bonus)}`;
}
function outlook(l,r){
 if(r.kind==='dice')return t(l,'range')(r.n+r.bonus,r.n*r.sides+r.bonus);
 const base=r.stat+r.skill+r.mod;
 // Fumble Recovery changes the outcome on a 1. The standard chance table does not include that option.
 if(r.dv&&!r.ignoreFumble&&global.SkillReference?.chance)return t(l,'odds')(Math.round(100*global.SkillReference.chance(base,r.dv)));
 return t(l,'range')(base+(r.ignoreFumble?1:-9),base+20);
}
function cleanPreset(r){
 const label=normal(r?.label);
 if(!label||label.length>NAME_MAX||/[\u0000-\u001f\u007f]/.test(label))return null;
 if(r.kind==='dice'&&valid(r.n,1,50)&&valid(r.sides,2,100)&&(r.bonus===undefined||valid(r.bonus,-100,100))){
  return {kind:'dice',n:r.n,sides:r.sides,bonus:r.bonus??0,label};
 }
 if(r.kind==='check'&&valid(r.stat,0,20)&&valid(r.skill,0,20)&&valid(r.mod,-100,100)&&(r.dv===undefined||valid(r.dv,0,99))){
  return {kind:'check',stat:r.stat,skill:r.skill,mod:r.mod,dv:r.dv??0,ignoreFumble:r.ignoreFumble===true,label};
 }
 return null;
}
function canSave(r){return !!r&&!!cleanPreset({...r,label:'_'})}
function cleanList(raw){
 const out=[],seen=new Set();
 if(Array.isArray(raw))for(const entry of raw){
  const r=cleanPreset(entry);
  if(!r||seen.has(key(r.label)))continue;
  seen.add(key(r.label));out.push(r);
  if(out.length===LIMIT)break;
 }
 return out;
}
function presets(){
 try{return global.UIMemory?.get(PRESETS,[],cleanList)||[]}catch{return []}
}
function launcher(l){
 return `<button type="button" class="btn ghost qd-launch" aria-haspopup="dialog" data-quick-dice-open><span aria-hidden="true">${global.Icons?.dice||'⬡'}</span>${esc(t(l,'launch'))}</button>`;
}
function shelf(l,list){
 if(!list.length)return '';
 const buttons=list.map((r,i)=>{
  const title=formula(r),label=esc(r.label);
  return `<div class="qd-pair"><button type="button" class="qd-use" data-qd-use="${i}" aria-label="${esc(t(l,'rollName')(r.label,title))}"><b>${label}</b><small>${esc(title)}</small></button><button type="button" class="qd-edit" data-qd-edit="${i}" aria-label="${esc(t(l,'editName')(r.label))}">•••</button></div>`;
 }).join('');
 return `<h3>${esc(t(l,'saved'))}</h3><div class="qd-shelf">${buttons}</div>`;
}
function field(l,k,value,lo,hi,edit=false){
 const data=edit?'data-qd-value':'data-qd-field',mode=lo<0?'text':'numeric';
 return `<label class="qd-field"><span>${esc(t(l,k))}</span><input type="number" inputmode="${mode}" ${data}="${k}" step="1" min="${lo}" max="${hi}" value="${value}"${k==='dv'?' placeholder="—"':''}></label>`;
}
function checkFields(l,r,edit){
 return field(l,'stat',r.stat,0,20,edit)+field(l,'skill',r.skill,0,20,edit)+field(l,'mod',r.mod,-100,100,edit);
}
function editorHTML(l,r,existing){
 const check=r.kind==='check';
 const fields=check?checkFields(l,r,true):field(l,'n',r.n,1,50,true)+field(l,'sides',r.sides,2,100,true)+field(l,'bonus',r.bonus,-100,100,true);
 return `<h3 id="qd-editor-title" tabindex="-1">${esc(t(l,check?'check':'custom'))}</h3>
  <label class="qd-field"><span>${esc(t(l,'name'))}</span><input type="text" autocomplete="off" data-qd-name maxlength="${NAME_MAX}" value="${esc(r.label)}" placeholder="${esc(t(l,check?'checkName':'diceName'))}"></label>
  <div class="qd-fields">${fields}</div>
  ${check?field(l,'dv',r.dv||'',0,99,true):''}
  ${r.ignoreFumble?'<p class="qd-hint">Fumble Recovery</p>':''}
  <p class="qd-preview" aria-live="polite"><span data-qd-preview>${esc(formula(r))}</span><small data-qd-outlook>${esc(outlook(l,r))}</small></p>
  <p class="qd-hint">${esc(t(l,'hint'))}</p>
  <p role="alert" class="qd-error" data-qd-error></p>
  <div class="qd-buttons"><button type="button" class="btn primary" data-qd-save>${esc(t(l,'save'))}</button>
   <button type="button" class="btn ghost" data-qd-test>${esc(t(l,'rollNow'))}</button></div>
  <div class="qd-buttons"><button type="button" class="btn ghost" data-qd-cancel>${esc(t(l,'cancel'))}</button>
   ${existing?`<button type="button" class="btn ghost" data-qd-remove>${esc(t(l,'remove'))}</button>`:''}</div>`;
}

let shown=[],editor=null,undo=null;
const find=sel=>sheet?.querySelector?.(sel);
function announce(message,allowUndo=false){
 const box=find('#qd-feedback');
 if(box)box.innerHTML=esc(message)+(allowUndo?` <button type="button" class="text-link" data-qd-undo>${esc(t(lang(),'undo'))}</button>`:'');
}
function showEditor(r,index,trigger,external=false){
 editor={r,index,trigger,external};
 const panel=find('#qd-editor'),body=find('#qd-main');
 if(!panel||!body)return;
 panel.innerHTML=editorHTML(lang(),r,index!==null);
 body.hidden=true;panel.hidden=false;sheet.scrollTop=0;
 // Opening does not summon a phone keyboard until the person taps the name.
 find('#qd-editor-title')?.focus?.();
}
function finishEdit(restore=true){
 const prior=editor;
 editor=null;
 const panel=find('#qd-editor'),body=find('#qd-main');
 if(panel){panel.hidden=true;panel.innerHTML=''}
 if(body)body.hidden=false;
 if(restore){
  if(prior?.external){close();return}
  prior?.trigger?.focus?.();
 }
}
function fromHistory(trigger,r){
 if(!canSave(r)||!open(trigger))return false;
 const value=cleanPreset({...r,label:'_'});
 value.label=normal(r.label).slice(0,NAME_MAX);
 showEditor(value,null,trigger,true);
 return true;
}
function draft(){
 if(!editor)return null;
 const r={...editor.r,label:normal(find('[data-qd-name]')?.value)};
 for(const input of sheet.querySelectorAll('[data-qd-value]')){
  const k=input.dataset.qdValue;
  r[k]=k==='dv'&&!input.value&&!input.validity?.badInput?0:input.valueAsNumber;
 }
 return r;
}
function error(message,field){
 const box=find('[data-qd-error]');
 if(box)box.textContent=message;
 field?.focus?.();
}
function preview(){
 const r=draft(),ok=canSave(r),box=find('[data-qd-preview]'),summary=find('[data-qd-outlook]');
 if(box)box.textContent=ok?formula(r):'—';
 if(summary)summary.textContent=ok?outlook(lang(),r):'';
}
function startCustom(trigger){
 showEditor({kind:'dice',label:'',n:2,sides:6,bonus:0},null,trigger);
}
function storeList(next,message,index,allowUndo=false){
 // A different tab may have replaced the same row. Do not overwrite it or undo somebody else's change.
 const stale=JSON.stringify(presets())!==JSON.stringify(shown);
 let saved=false;
 if(!stale){try{saved=global.UIMemory?.set(PRESETS,next)===true}catch{}}
 shown=presets();
 const applied=!stale&&JSON.stringify(next)===JSON.stringify(shown);
 if(!allowUndo||!applied)undo=null;
 finishEdit(false);
 const shelfBox=find('#qd-saved');if(shelfBox)shelfBox.innerHTML=shelf(lang(),shown);
 announce(stale?t(lang(),'stale'):!applied?t(lang(),'failed'):saved?message:t(lang(),'temporary'),!!undo);
 const target=(undo&&find('[data-qd-undo]'))||find(`[data-qd-use="${index}"]`)||find('[data-qd-check]');
 target?.focus?.();
}
function submit(roll){
 const r=draft();if(!r)return;
 const l=lang(),name=find('[data-qd-name]');
 if(!canSave(r)){
  const bad=[...sheet.querySelectorAll('[data-qd-value]')].find(x=>!x.validity.valid||(!x.value&&x.dataset.qdValue!=='dv'));
  return error(t(l,'limits')(bad?.min,bad?.max),bad);
 }
 if(roll){
  if(!r.label)r.label=r.kind==='check'?t(l,'check'):'';
  if(global.RollHistory?.replay?.(r))afterRoll();
  return;
 }
 const next=cleanPreset(r),index=editor.index;
 if(!next)return error(t(l,'needName'),name);
 if(shown.some((item,i)=>i!==index&&key(item.label)===key(next.label)))return error(t(l,'duplicate'),name);
 if(index===null&&shown.length>=LIMIT)return error(t(l,'full'));
 const list=shown.slice(),at=index??0;
 if(index===null)list.unshift(next);
 else{undo={list:shown,index};list[index]=next}
 storeList(list,t(l,'stored'),at,index!==null);
}
function removePreset(){
 if(!editor||editor.index===null)return;
 const index=editor.index,list=shown.slice();
 undo={list:shown,index};
 list.splice(index,1);
 storeList(list,t(lang(),'removed'),Math.min(index,list.length-1),true);
}
function restorePreset(){
 if(undo)storeList(undo.list,t(lang(),'restored'),undo.index);
}

function lastRolls(){try{return (global.RollHistory?.all?.()||[]).slice(0,5)}catch{return []}}
function rowsHTML(l){
 const rolls=lastRolls();
 if(!rolls.length)return `<p class="qd-none">${esc(t(l,'none'))}</p>`;
 return `<ul class="qd-rows">${rolls.map((r,i)=>`<li><span class="qd-row-text"><strong>${esc(r.label)}</strong><small>${esc(r.detail)}</small></span><b class="qd-row-total">${esc(r.total)}</b>${r.replay?`<button type="button" class="btn small ghost" data-qd-again="${i}" aria-label="${esc(t(l,'again')+': '+r.label)}">${esc(t(l,'again'))}</button>`:''}</li>`).join('')}</ul>`;
}
function sheetHTML(l,list=presets()){
 const m=mem();
 return `<div class="qd-head"><h2 id="qd-title">${esc(t(l,'title'))}</h2><button type="button" class="qd-close" data-qd-close aria-label="${esc(t(l,'close'))}">✕</button></div>
 <div id="qd-main">
  <section class="qd-sec" id="qd-saved">${shelf(l,list)}</section>
  <div id="qd-feedback" role="status"></div>
  <section class="qd-sec" aria-labelledby="qd-check-h">
   <h3 id="qd-check-h">${esc(t(l,'check'))}</h3>
   <div class="qd-fields">${checkFields(l,m,false)}</div>
   <div class="qd-buttons">
    <button type="button" class="btn primary qd-roll" data-qd-check>${esc(t(l,'roll'))}<span data-qd-mod>${signed(m.stat+m.skill+m.mod)}</span></button>
    <button type="button" class="btn ghost" data-qd-pin>${esc(t(l,'save'))}</button>
   </div>
  </section>
  <section class="qd-sec" aria-labelledby="qd-plain-h">
   <div class="qd-line"><h3 id="qd-plain-h">${esc(t(l,'plain'))}</h3><button type="button" class="text-link" data-qd-custom>${esc(t(l,'custom'))}</button></div>
   <div class="qd-dice">${DICE.map(([n,f])=>`<button type="button" class="btn ghost qd-die" data-qd-dice="${n}d${f}">${n===1&&f===100?'d100':`${n}d${f}`}</button>`).join('')}</div>
  </section>
  <section class="qd-sec" aria-labelledby="qd-last-h"><h3 id="qd-last-h">${esc(t(l,'last'))}</h3><div id="qd-last">${rowsHTML(l)}</div></section>
  <div>
   <label class="qd-switch"><input type="checkbox" data-qd-fab${enabled()?' checked':''}> <span>${esc(t(l,'showFab'))}</span></label>
   <label class="qd-switch"><input type="checkbox" data-qd-side${onLeft()?' checked':''}> <span>${esc(t(l,'side'))}</span></label>
  </div>
 </div>
 <section class="qd-sec" id="qd-editor" aria-labelledby="qd-editor-title" hidden></section>`;
}

let fab=null,sheet=null,backdrop=null,opener=null,appEl=null,viewNow='overview';
function modalOpen(){
 try{
  const open=doc.querySelector('dialog[open],[aria-modal="true"]');
  if(open&&open!==sheet)return true;
  return doc.documentElement.classList.contains('nav-open');
 }catch{return false}
}
function ensureFab(){
 if(fab||!doc?.body||typeof doc.createElement!=='function')return fab;
 fab=doc.createElement('button');fab.type='button';fab.className='qd-fab';fab.setAttribute('data-quick-dice-open','');fab.setAttribute('aria-haspopup','dialog');
 fab.innerHTML=`<span aria-hidden="true">${global.Icons?.dice||'⬡'}</span>`;
 doc.body.appendChild(fab);
 return fab;
}
function sync(view){
 if(typeof view==='string')viewNow=view;
 const b=ensureFab();if(!b)return false;
 const l=lang();
 b.setAttribute('aria-label',t(l,'fab'));b.setAttribute('title',t(l,'fab'));
 // While the sheet itself is open it is the dialog; the button is hidden behind it anyway.
 b.classList.toggle('qd-left',onLeft());
 b.hidden=!visible({view:viewNow,modal:modalOpen()||!!sheet,enabled:enabled()});
 return !b.hidden;
}
function open(trigger){
 if(sheet||!doc?.body)return false;
 try{global.MoreSheet?.close?.({restore:false});global.CommandPalette?.close?.({restore:false})}catch{}
 const l=lang(),a=trigger&&trigger.nodeType===1?trigger:doc.activeElement;opener=a&&a!==doc.body?a:null;
 backdrop=doc.createElement('div');backdrop.className='qd-backdrop';backdrop.setAttribute('data-qd-close','');
 sheet=doc.createElement('div');sheet.className='qd-sheet';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','qd-title');
 shown=presets();sheet.innerHTML=sheetHTML(l,shown);
 doc.body.append(backdrop,sheet);
 appEl=doc.querySelector('#app');if(appEl)appEl.inert=true;
 sync();
 (find('[data-qd-use]')||find('[data-qd-check]'))?.focus?.({preventScroll:true});
 return true;
}
function close({restore=true}={}){
 if(!sheet)return false;
 shown=[];editor=null;undo=null;
 const s=sheet,b=backdrop,back=opener,app=appEl;sheet=null;backdrop=null;opener=null;appEl=null;
 try{s.remove();b?.remove()}catch{}
 try{if(app)app.inert=false}catch{}
 sync();
 if(restore){try{const target=back&&!back.hidden&&back.isConnected!==false&&back!==doc.body?back:fab&&!fab.hidden?fab:doc.querySelector('#main-content');target?.focus?.({preventScroll:true})}catch{}}
 return true;
}
function readCheck(){
 const v=k=>sheet?.querySelector?.(`[data-qd-field="${k}"]`)?.value;
 return {stat:int(v('stat'),0,20,0),skill:int(v('skill'),0,20,0),mod:int(v('mod'),-100,100,0)};
}
function rollCheck(){
 const m=readCheck();
 try{global.UIMemory?.set(MEM,m)}catch{}
 const total=global.Rolls?.quickCheck?.({...m});
 afterRoll();return total;
}
function rollDice(spec){
 const m=/^(\d{1,2})d(\d{1,3})$/.exec(String(spec||''));if(!m)return null;
 const total=global.Rolls?.quickDice?.(Number(m[1]),Number(m[2]));
 afterRoll();return total;
}
// Also called for a repeat on the result chip: keep the displayed row numbers in sync with the list they index.
function afterRoll(){
 if(!sheet)return;
 const box=sheet.querySelector('#qd-last');if(!box)return;
 const html=rowsHTML(lang());if(box.innerHTML===html)return;
 const refocus=doc.activeElement?.hasAttribute?.('data-qd-again');
 box.innerHTML=html;
 if(refocus)box.querySelector?.('[data-qd-again="0"]')?.focus?.({preventScroll:true});
}
function trap(e){
 if(!sheet)return false;
 if(e.key==='Escape'){e.preventDefault?.();if(editor)finishEdit();else close();return true}
 if(e.key!=='Tab')return false;
 const items=[...sheet.querySelectorAll(FOCUSABLE)].filter(b=>b.getClientRects().length);if(!items.length)return false;
 const first=items[0],last=items[items.length-1],cur=doc.activeElement;
 if(!sheet.contains(cur)||(e.shiftKey&&cur===first)){e.preventDefault?.();(e.shiftKey?last:first).focus();return true}
 if(!e.shiftKey&&cur===last){e.preventDefault?.();first.focus({preventScroll:true});return true}
 return false;
}
if(doc?.addEventListener){
 doc.addEventListener('keydown',e=>{
  trap(e);
  // Enter in a number field rolls the check.
  if(sheet&&e.key==='Enter'&&!e.isComposing&&editor&&e.target?.tagName==='INPUT'){e.preventDefault?.();submit(false);return}
  if(sheet&&e.key==='Enter'&&!e.isComposing&&e.target?.dataset?.qdField!==undefined){e.preventDefault?.();rollCheck()}
 },true);
 doc.addEventListener('input',e=>{
  if(!sheet)return;
  if(e.target?.dataset?.qdField!==undefined){
   const m=readCheck(),b=find('[data-qd-mod]');
   if(b)b.textContent=signed(m.stat+m.skill+m.mod);
  }
  if(editor){error('');preview()}
 });
 doc.addEventListener('click',e=>{
  const o=e.target?.closest?.('[data-quick-dice-open]');
  if(o&&!sheet){e.preventDefault?.();open(o);return}
  if(!sheet)return;
  if(e.target?.closest?.('[data-qd-close]')){close();return}
  const use=e.target?.closest?.('[data-qd-use]');
  if(use){const r=shown[Number(use.dataset.qdUse)];if(r&&global.RollHistory?.replay?.(r))afterRoll();return}
  const edit=e.target?.closest?.('[data-qd-edit]');
  if(edit){const i=Number(edit.dataset.qdEdit);if(shown[i])showEditor(shown[i],i,edit);return}
  const pin=e.target?.closest?.('[data-qd-pin]');
  if(pin){showEditor({kind:'check',...readCheck(),dv:0,label:''},null,pin);return}
  const custom=e.target?.closest?.('[data-qd-custom]');if(custom){startCustom(custom);return}
  if(e.target?.closest?.('[data-qd-cancel]')){finishEdit();return}
  if(e.target?.closest?.('[data-qd-save]')){submit(false);return}
  if(e.target?.closest?.('[data-qd-test]')){submit(true);return}
  if(e.target?.closest?.('[data-qd-remove]')){removePreset();return}
  if(e.target?.closest?.('[data-qd-undo]')){restorePreset();return}
  if(e.target?.closest?.('[data-qd-check]')){rollCheck();return}
  const die=e.target?.closest?.('[data-qd-dice]');if(die){rollDice(die.dataset.qdDice);return}
  const again=e.target?.closest?.('[data-qd-again]');
  if(again){const r=lastRolls()[Number(again.dataset.qdAgain)];if(r?.replay)global.RollHistory?.replay?.(r.replay);afterRoll()}
 });
 doc.addEventListener('change',e=>{
  if(e.target?.matches?.('[data-qd-side]')){try{global.UIMemory?.set(SIDE,e.target.checked===true)}catch{}sync()}
  if(e.target?.matches?.('[data-qd-fab]')){try{global.UIMemory?.set(OFF,!e.target.checked)}catch{}sync()}
 });
 try{
  if(typeof global.MutationObserver==='function'){
   const mo=new global.MutationObserver(()=>{if(fab)sync()});
   mo.observe(doc.documentElement,{attributes:true,attributeFilter:['class']});
   mo.observe(doc.body||doc.documentElement,{childList:true});
  }
 }catch{}
}
global.QuickDice={launcher,cleanPreset,formula,outlook,presets,canSave,fromHistory,afterRoll,onLeft,visible,cleanMemory,open,close,sync,rollCheck,rollDice,sheetHTML,rowsHTML,HIDDEN_VIEWS,DICE,t};
})(typeof window!=='undefined'?window:globalThis);

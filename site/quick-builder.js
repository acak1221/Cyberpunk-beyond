/* Quick character creation using user-supplied Corebook v1.22 templates. */
(function(){
'use strict';
const previousRolls=new WeakMap(),autosaveFailures=new WeakSet();
const sessions=new Map();let currentKey=null,state=null;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S=(a,v)=>window.WizardSteps.sel(a,v);
const lang=ctx=>ctx?.lang==='en'?'en':'ru';
const text=(ctx,ru,en)=>lang(ctx)==='en'?en:ru;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const num=x=>typeof x==='string'&&x.trim()===''?NaN:Number(x);
const methodOf=ctx=>ctx?.method==='edgerunner'?'edgerunner':'streetrat';
function template(role){try{return window.Archetypes.getTemplate(role)}catch{return null}}
// Every option of a kit that has a choice starts on its first variant, so a player who has no opinion confirms the kit once and goes on.
function defaultChoices(t){const out={gear:{},outfit:{},cyberware:{}};for(const k of ['gear','outfit','cyberware'])(t?.[k]||[]).forEach((a,i)=>{if(a?.type==='choice'&&Array.isArray(a.options)&&a.options.length)out[k][i]=0});return out}
const sameChoices=(a,b)=>['gear','outfit','cyberware'].every(k=>{const x=a?.[k]||{},y=b?.[k]||{},ks=Object.keys(x);return ks.length===Object.keys(y).length&&ks.every(i=>x[i]===y[i])});
function initial(ctx,role='solo'){const method=methodOf(ctx),t=template(role);return {method,layout:3,step:0,name:'',role,native:'',rolls:Array(method==='streetrat'?1:10).fill(null),levels:Object.fromEntries((t?.streetratSkills||[]).map(s=>[s.name,s.level])),specialty:{},choices:defaultChoices(t),confirmGear:false,confirmCyber:false,createdId:''}}
const STEP_FOCUS='[data-quick-progress] [aria-current="step"]';const DONE=3;// 0 role, name and rolls; 1 kit; 2 review; 3 the character is added
function init(ctx){const key=String(ctx?.scopeId??'unbound')+'\u0000'+methodOf(ctx);if(currentKey!==key){if(currentKey!==null&&state)sessions.set(currentKey,state);state=sessions.get(key)||autosaved(ctx)||initial(ctx);currentKey=key}if(!state)state=autosaved(ctx)||initial(ctx);return state}
function changed(b,ctx){let t=template('solo');return !!(b.step>0||b.name.trim()||b.native.trim()||b.role!=='solo'||b.rolls.some(v=>v!==null)||Object.keys(b.specialty).some(k=>String(b.specialty[k]||'').trim())||!sameChoices(b.choices,defaultChoices(template(b.role)))||b.confirmGear||b.confirmCyber||(t?.streetratSkills||[]).some(s=>num(b.levels[s.name])!==s.level))}
function startNew(ctx){
 const b=init(ctx);
 // A phone may discard the tab before the first input event. Remember the
 // method as soon as it is chosen, independently of the contents of the draft.
 if(currentContext(ctx))window.WizardAutosave?.rememberQuick?.(b.method);
 if(b.step===DONE&&b.createdId){state=initial(ctx);return {started:true,resumed:false}}
 const resumed=changed(b,ctx);
 return {started:!resumed,resumed};
}
const draftObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const currentContext=ctx=>{try{return typeof ctx?.isCurrent!=='function'||ctx.isCurrent()===true}catch{return false}};
function validDraft(record,method){if(!draftObject(record)||record.version!==1||record.method!==method||!draftObject(record.data))return false;const d=record.data;if(d.method!==undefined&&d.method!==method)return false;if(typeof d.role!=='string'||!template(d.role))return false;if(['name','native'].some(k=>d[k]!==undefined&&typeof d[k]!=='string'))return false;if(['levels','specialty','choices'].some(k=>d[k]!==undefined&&!draftObject(d[k])))return false;if(d.choices&&['gear','outfit','cyberware'].some(k=>d.choices[k]!==undefined&&!draftObject(d.choices[k])))return false;const n=method==='streetrat'?1:10;if(d.rolls!==undefined&&(!Array.isArray(d.rolls)||d.rolls.length>n||d.rolls.some(v=>v!==null&&(!Number.isInteger(v)||v<1||v>10))))return false;if(d.step!==undefined&&(!['number','string'].includes(typeof d.step)||String(d.step).trim()===''||!Number.isInteger(Number(d.step))||Number(d.step)<0||Number(d.step)>4))return false;if(['confirmGear','confirmCyber'].some(k=>d[k]!==undefined&&typeof d[k]!=='boolean'))return false;if(d.createdId!==undefined&&d.createdId!=='')return false;return true}
function draftRecord(ctx){if(typeof ctx?.readDraft!=='function')return {kind:'unavailable'};try{const r=ctx.readDraft(methodOf(ctx));if(r===undefined||r===null)return {kind:'empty'};return validDraft(r,methodOf(ctx))?{kind:'valid',value:r}:{kind:'unsupported'}}catch{return {kind:'unavailable'}}}
function draftRead(ctx){const r=draftRecord(ctx);return r.kind==='valid'?r.value.data:null}
function draftSave(ctx){try{if(typeof ctx?.saveDraft!=='function'||!state)return false;const r=draftRecord(ctx);if(r.kind==='unsupported'||r.kind==='unavailable')return false;let rec=JSON.parse(JSON.stringify({...r.value,version:1,method:methodOf(ctx),data:state}));return ctx.saveDraft(methodOf(ctx),rec)===true}catch{return false}}
// Drafts written by the five-step wizard keep their meaning: identity, STATs and skills now share the first screen, the package is the second, the review the third.
const OLD_STEP=[0,0,0,1,2];
function draftState(ctx,d){
 const method=methodOf(ctx),b=initial(ctx,d.role),rolls=d.rolls?[...d.rolls]:[...b.rolls];
 while(rolls.length<b.rolls.length)rolls.push(null);
 const choices={...d.choices};
 for(const k of ['gear','outfit','cyberware']){
  choices[k]={...d.choices?.[k]};
  if(!Object.keys(choices[k]).length)choices[k]=b.choices[k];
 }
 const savedStep=Number(d.step??0);
 const step=window.WizardAutosave?.quickStep?.(d)??(d.layout===3?Math.min(2,savedStep):OLD_STEP[savedStep]);
 return {...b,...d,method,layout:3,step,createdId:'',name:d.name??'',native:d.native??'',role:d.role,rolls,
  levels:{...b.levels,...d.levels},specialty:{...d.specialty},choices,
  confirmGear:d.confirmGear??false,confirmCyber:d.confirmCyber??false};
}
function draftLoad(ctx){init(ctx);let d=draftRead(ctx);if(!d)return false;state=draftState(ctx,d);return true}
// Autosave (wizard-autosave.js): every handled event writes the wizard to this device, and a wizard that opens with nothing in memory
// (a reload, a tab the phone unloaded) starts from that copy. The «Save / Load draft» buttons and their record are separate and unchanged.
const autoScope=ctx=>String(ctx?.scopeId??'unbound');
function autosaved(ctx){try{const method=methodOf(ctx),d=window.WizardAutosave?.read(autoScope(ctx),method);if(!d||!validDraft({version:1,method,data:{...d,createdId:''}},method))return null;return draftState(ctx,JSON.parse(JSON.stringify(d)))}catch{return null}}
function autosave(ctx){
 const A=window.WizardAutosave;
 if(!A||!state||!currentContext(ctx))return;
 const method=methodOf(ctx);
 try{
  if((state.step===DONE&&state.createdId)||!changed(state,ctx)){
   A.clear(autoScope(ctx),method);
   autosaveFailures.delete(state);
  }else{
   if(A.write(autoScope(ctx),method,{...state,createdId:''})===false)autosaveFailures.add(state);
   else autosaveFailures.delete(state);
   A.rememberQuick?.(method);
  }
 }catch{autosaveFailures.add(state)}
}
function saveNote(ctx,b){
 return autosaveFailures.has(b)
  ?text(ctx,'Автосохранение не удалось. Сохраните черновик через меню «Ещё» до выхода.','Autosave failed. Save a draft in the More menu before leaving.')
  :window.WizardAutosave.note(lang(ctx));
}
function choiceData(b,t,section,i){let entry=t[section][i];if(entry.type!=='choice')return entry;let v=b.choices[section]?.[i];return Number.isInteger(v)&&v>=0&&v<entry.options.length?entry.options[v]:null}
function selectionErrors(b,t){let issues=[];for(const k of ['gear','outfit','cyberware'])t[k].forEach((a,i)=>{if(a.type==='choice'&&!choiceData(b,t,k,i))issues.push({step:1,ru:'Выберите все варианты стартового набора.',en:'Choose every starter-package option.',field:`[data-quick-choice-section="${k}"][data-quick-choice-index="${i}"]`})});let c=b.choices.gear;
 const mismatch=i=>issues.push({step:1,ru:'Выберите боеприпасы, подходящие выбранному оружию.',en:'Choose ammunition matching the selected weapon.',field:`[data-quick-choice-section="gear"][data-quick-choice-index="${i}"]`});
 if(['tech','medtech'].includes(b.role)&&c[0]!=null&&c[1]!=null&&(c[0]!==c[1]||(b.role==='medtech'&&c[2]!=null&&c[0]!==c[2])))mismatch(b.role==='medtech'&&c[0]===c[1]?2:1);
 if(['media','nomad'].includes(b.role)&&c[0]!=null&&c[1]!=null&&c[0]!==c[1])mismatch(1);
 if(b.role==='lawman'&&c[0]!=null&&c[2]!=null&&((c[0]===0&&c[2]!==0)||(c[0]===1&&c[2]===0)))mismatch(2);
 if(b.role==='fixer'&&c[0]!=null&&c[1]!=null&&c[3]!=null&&c[3]!==c[0]&&c[3]!==c[1])mismatch(3);
 return issues}
function analyze(ctx){let b=init(ctx),t=template(b.role),errors=[],stats=null;if(!t)return {errors:[{step:0,ru:'Выберите доступную роль.',en:'Choose an available Role.',field:S('data-quick-role')}],template:null};
 // The native language and the specializations are asked for later, in the checklist on the new sheet: they never block «Далее».
 if(!String(b.name||'').trim())errors.push({step:0,ru:'Введите позывной.',en:'Enter a handle.',field:S('data-quick-field','name')});
 try{stats=window.Archetypes.fromRolls(b.role,b.method,b.rolls).stats}catch{errors.push({step:0,ru:'Бросьте кубики или выберите все результаты характеристик.',en:'Roll the dice or choose every STAT result.',field:S('data-quick-action','roll')})}
 const skills=t.streetratSkills;
 let points=skills.reduce((n,s)=>n+s.level*s.costMultiplier,0);
 if(b.method==='edgerunner'){
  const v=window.Archetypes.validateEdgerunner(b.role,b.levels);
  points=v.points;
  if(!v.ok){
   const bad=(v.errors||[]).find(x=>String(x).startsWith('level:'));
   const skill=bad?String(bad).slice(6):'';
   if(skill)errors.push({step:0,ru:`Навык «${window.SKILL_LABELS?.[skill]?.ru||skill}» должен иметь целый уровень от 2 до 6.`,en:`${skill} needs a whole level from 2 to 6.`,field:S('data-quick-skill',skill)});
   else errors.push({step:0,ru:`Распределите ровно 86 очков между 20 навыками. Сейчас потрачено ${points}.`,en:`Spend exactly 86 points on the 20 skills. You have spent ${points}.`,field:S('data-quick-meter')});
  }
 }
 errors.push(...selectionErrors(b,t));if(!(b.confirmGear&&b.confirmCyber))errors.push({step:1,ru:'Подтвердите стартовый набор: снаряжение, одежду и импланты (с разовой потерей Humanity).',en:'Confirm the starter kit: gear, clothing and cyberware (with the one-time Humanity loss).',field:S('data-quick-confirm','confirmAll')});
 const hp=stats?10+5*Math.ceil((stats.BODY+stats.WILL)/2):null,humanity=stats?stats.EMP*10-t.startingHumanityLoss:null;
 return {errors,template:t,stats,hp,humanity,points};
}
function resolveItems(b,t,k){return t[k].map((v,i)=>choiceData(b,t,k,i)).filter(Boolean)}
// A kit line is written the way the player reads it, the catalog by its own names. Without a link to the catalog the item is only a note: the
// NETRUN tab looks for a deck by catalog id, so "Cyberdeck (7 slots)" has to be the standard deck and "Program: Sword" the program Sword.
const KIT_ALIAS={'Cyberdeck (7 slots)':'gear-cyberdeck-standard-quality'};
function kitCatalogId(name,section){const en=String(name?.en??'');if(KIT_ALIAS[en])return KIT_ALIAS[en];const m=/^Program: (.+)$/.exec(en);if(m)return 'extra-program-'+m[1].trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');return null}
/* Characters made before the kit was linked keep «Cyberdeck (7 slots)» as a plain note, so the NETRUN tab saw no deck. This gives such a line its
   catalog id once, on load; a line that already has an id, or that was not made from the kit, is left alone. -> number of lines linked */
function repairKit(c){
 const items=c?.extra?.items;if(!Array.isArray(items)||!c.extra.startingPack)return 0;const list=Array.isArray(window.CATALOG)?window.CATALOG:[];let n=0;
 for(const it of items){
  if(!it||typeof it!=='object'||it.startingPackItem!==true||it.catalogId||it.category==='cyberware')continue;
  const id=kitCatalogId(it.localizedName||{en:it.name});if(id&&list.some(x=>x?.id===id)){it.catalogId=id;n++}
 }
 return n;
}
function kitCatalogEntry(item,section){const list=Array.isArray(window.CATALOG)?window.CATALOG:[],id=section==='cyberware'?null:kitCatalogId(item.name,section);if(id){const hit=list.find(c=>c?.id===id);if(hit)return hit}return list.find(c=>c.name?.en===item.name.en&&(section!=='cyberware'||c.category==='cyberware'))}
function skillCatalog(ctx){return Array.isArray(ctx?.skills)?ctx.skills:[]}
// The source package has two separate SP 11 Light Armorjack pieces (p. 98).
const starterArmorLocation=item=>item?.name?.en==='Light Armorjack Head Armor, SP 11'?'head':item?.name?.en==='Light Armorjack Body Armor, SP 11'?'body':null;
function starterArmorCatalog(b,t){
 const gear=resolveItems(b,t,'gear'),head=gear.filter(x=>starterArmorLocation(x)==='head'),body=gear.filter(x=>starterArmorLocation(x)==='body'),catalog=Array.isArray(window.CATALOG)?window.CATALOG.filter(x=>x?.id==='armor-light-armorjack'):[];
 if(head.length!==1||body.length!==1||head[0].quantity!==1||body[0].quantity!==1||catalog.length!==1)return null;
 const item=catalog[0];return item.category==='armor'&&item.name?.en==='Light Armorjack'&&item.price===100&&item.stats?.sp===11&&item.stats?.penalty===0?item:null;
}
function toCharacter(ctx){let b=init(ctx),a=analyze(ctx),t=a.template;if(a.errors.length)return {ok:false,errors:a.errors};const starterArmor=starterArmorCatalog(b,t);if(!starterArmor)return {ok:false,errors:[{step:1,ru:'Стартовая броня или её запись в каталоге недоступна. Обновите страницу и проверьте набор.',en:'Starter armor or its catalog entry is unavailable. Reload and review the package.'}]};let l=lang(ctx),skills=Object.fromEntries(skillCatalog(ctx).map(s=>[s[0],0])),specializations=[];
 for(const s of t.streetratSkills){let level=b.method==='streetrat'?s.level:num(b.levels[s.name]);if(s.needsSpecialty){let def=skillCatalog(ctx).find(x=>x[0]===s.name);const spec=String(b.specialty?.[s.name]||'').trim();specializations.push({id:uid(),name:spec?`${s.name} (${spec})`:s.name,stat:def?.[2]||'INT',level,cost:s.costMultiplier})}else skills[s.name]=level}
 let items=[],weapons=[],armorSlots={};for(const section of ['gear','outfit','cyberware'])for(let i=0;i<t[section].length;i++){const item=choiceData(b,t,section,i);if(!item)continue;
  const name=item.name[l]||item.name.en,loc=section==='gear'?starterArmorLocation(item):null,cat=loc?starterArmor:kitCatalogEntry(item,section),isWeapon=section==='gear'&&cat?.category==='weapon'&&cat.stats?.damage&&cat.stats?.skill;
  if(isWeapon){let d=cat.stats,skill=String(d.skill);weapons.push({id:uid(),catalogId:cat.id,name,skill,stat:['Melee Weapon','Brawling','Martial Arts'].includes(skill)?'DEX':'REF',modifier:0,damage:d.damage,rof:d.rof??1,capacity:d.magazine??0,ammo:0,ammoCost:['Melee Weapon','Brawling','Martial Arts'].includes(skill)?0:1,usesAmmo:!!d.ammo,notes:text(ctx,'Стартовый набор; зарядить оружие и учесть патроны вручную. Стр. 98.','Starter package; load the weapon and track ammunition manually. p. 98.')})}
  else{let isArmor=section==='gear'&&item.name.en.includes('Armorjack'),note=section==='cyberware'?text(ctx,'Стартовый имплант уже установлен; общая потеря Humanity набора уже учтена. Стр. 117.','Starter cyberware is already installed; the package Humanity loss has already been applied. p. 117.'):text(ctx,`Стартовый набор, стр. ${section==='outfit'?103:98}.`,`Starter package, p. ${section==='outfit'?103:98}.`);if(item.style)note += ' '+text(ctx,'Стиль: ','Style: ')+item.style+'.';let starter=section==='gear'?window.Archetypes.getStarterAmmo(b.role,i,b.choices.gear):null;const recordId=uid();items.push({id:recordId,name,localizedName:{...item.name},startingPackItem:true,humanityLossIncluded:section==='cyberware',category:section==='cyberware'?'cyberware':isArmor?'armor':'equipment',quantity:item.quantity||1,notes:note,...(loc?{starterArmor:{version:1,location:loc}}:{}),...(cat?{catalogId:cat.id}:{}),...(starter?{catalogId:starter.catalogId,ammoType:starter.ammoType,starterAmmo:starter.starterAmmo}:{})});if(loc)armorSlots[loc]={recordId,piece:0,catalogId:starterArmor.id}}
 }
 let note=text(ctx,`Стартовый набор ${b.method}: импланты уже учтены, Humanity −${t.startingHumanityLoss}; повторно не вычитайте. ${t.lifestyle.ru}`,`Starting ${b.method} package: cyberware already accounted for, Humanity −${t.startingHumanityLoss}; do not subtract again. ${t.lifestyle.en}`);
 const characterId=uid(),ids=[characterId,...items.map(x=>x.id),...weapons.map(x=>x.id),...specializations.map(x=>x.id)];if(ids.some(x=>typeof x!=='string'||!x||x.length>160)||new Set(ids).size!==ids.length)return {ok:false,errors:[{step:1,ru:'Не удалось создать уникальные записи набора. Повторите попытку.',en:'Could not create unique package records. Please try again.'}]};
 const character={id:characterId,name:b.name.trim(),role:b.role,rank:4,stats:{...a.stats},skills,hp:a.hp,humanity:a.humanity,head:11,bodyArmor:11,native:String(b.native||'').trim(),gear:'',cyberware:'',notes:note,extra:{cash:500,gearBudget:0,fashionBudget:0,nativeLevel:4,specializations,items,weapons,equipment:{armor:armorSlots,armorHistory:[],installs:[]},startingPack:{method:b.method,role:b.role,startingHumanityLoss:t.startingHumanityLoss,humanityLossApplied:true,confirmed:true,sourcePages:[98,103,117],statRolls:[...b.rolls],choices:JSON.parse(JSON.stringify(b.choices))}}};
  // Creation bookkeeping (p. 98): every starter gun gets one magazine out of its own starter rounds; no rounds appear from nowhere.
  let loaded=[];try{loaded=window.ReloadTools?.loadStarterMagazines?.(character)||[]}catch{}
  for(const w of character.extra.weapons){if(!w.usesAmmo){w.notes=text(ctx,'Стартовый набор, стр. 98.','Starter package, p. 98.');continue}w.notes=loaded.some(x=>x.weaponId===w.id)?text(ctx,'Стартовый набор: заряжено одним магазином из стартовых патронов. Стр. 98.','Starter package: loaded with one magazine of starter ammunition. p. 98.'):text(ctx,'Стартовый набор, стр. 98. Подходящих стартовых патронов нет.','Starter package, p. 98. No matching starter ammunition.')}
  return {ok:true,character};
}
const stages={ru:['Роль и имя','Набор','Проверка'],en:['Role and name','Kit','Review']};
const STEPS=3;
function roleName(ctx,r){return (Array.isArray(ctx?.roles)?ctx.roles:window.ROLES||[]).find(x=>x.id===r)?.name?.[lang(ctx)]||r}
// Messages of a step appear only after the player has pressed «Далее» on it once (or come back to it); the review lists them as links to their steps.
const triedSteps=new WeakMap();const tried=b=>{let s=triedSteps.get(b);if(!s){s=new Set();triedSteps.set(b,s)}return s};
function progressHtml(ctx,b,a){const l=lang(ctx),st=window.WizardSteps.progress(a.errors,STEPS).states,T=tried(b),txt={done:text(ctx,'этап завершён','step finished'),todo:text(ctx,'этап не завершён','step unfinished'),locked:text(ctx,'сначала завершите предыдущие этапы','finish the earlier steps first')};return `<div class="quick-progress" data-quick-progress>${stages[l].map((v,i)=>{const state=st[i],status=txt[state]||'';return `<button type="button" data-quick-action="step" data-quick-step="${i}" class="wz-step wz-${state}${b.step===i?' active':''}"${b.step===i?' aria-current="step"':''}${state==='locked'?' aria-disabled="true"':''}><span>${i+1}</span>${E(v)}<i aria-hidden="true">${state==='done'?'✓':state==='todo'&&T.has(i)?'!':''}</i>${status?`<span class="sr-only">${status}</span>`:''}</button>`}).join('')}</div>`}
function top(ctx,b,a){let title=b.method==='streetrat'?'STREETRAT':'EDGERUNNER',draft=!!draftRead(ctx);return `<div class="quick-top"><div><div class="overline">COREBOOK / ${title}</div><h1 class="quick-title">${text(ctx,'Новый персонаж','New character')}</h1></div><details class="quick-more"><summary aria-label="${text(ctx,'Ещё: черновик и сброс','More: draft and reset')}">⋯</summary><div class="quick-more-panel"><button class="btn ghost" data-quick-action="save">${text(ctx,'Сохранить черновик','Save draft')}</button>${draft?`<button class="btn ghost" data-quick-action="load">${text(ctx,'Загрузить черновик','Load draft')}</button>`:''}<button class="btn ghost" data-quick-action="reset">${text(ctx,'Начать заново','Start over')}</button></div></details></div>${progressHtml(ctx,b,a)}`}
function statsGrid(ctx,b,a){
 const cells=window.Archetypes.ORDER.map((k,i)=>{
  // An Edgerunner can enter individual rolls in any order. The partial row is
  // for display only; analyze() still needs the complete set to validate.
  const value=a.stats?.[k]??(b.method==='edgerunner'?a.template.statRows?.[b.rolls[i]-1]?.[i]:null);
  return `<span>${k}<strong>${value??'—'}</strong></span>`;
 });
 return `<div class="quick-stat-result" data-quick-stat-result>${cells.join('')}</div>`;
}
function vitals(ctx,a,review=false){
 const loss=a.template.startingHumanityLoss,base=a.stats?.EMP;
 return `<dl class="quick-vitals">
  <div><dt>HP</dt><dd>${a.hp??'—'}</dd></div>
  <div><dt>Humanity</dt><dd><strong>${a.humanity??'—'}</strong>${base==null?'':` <small>(${base*10} −${loss})</small>`}</dd></div>
  ${review?`<div><dt>${text(ctx,'Деньги','Cash')}</dt><dd>${a.template.extraCash} eb</dd></div>`:''}
 </dl>`;
}
function statsBlock(ctx,b,a){
 const A=window.Archetypes,one=b.method==='streetrat',rows=one?1:A.ORDER.length;
 const rolls=b.rolls.filter(n=>n!=null).length;
 const summary=one?(rolls?`d10 → ${b.rolls[0]}`:''):`${rolls} / ${rows}`;
 const undo=previousRolls.has(b)?`<button type="button" class="btn ghost" data-quick-action="undo-roll">${text(ctx,'Вернуть прошлый бросок','Undo roll')}</button>`:'';
 return `<div class="quick-stats">
  <div class="quick-stats-head"><h3>${text(ctx,'Характеристики','STATs')}</h3><button class="btn" type="button" data-quick-action="roll" aria-describedby="quick-roll-help">⬡ ${text(ctx,'Бросить всё','Roll everything')}</button></div>
  <p class="quick-help" id="quick-roll-help">${one?text(ctx,'Один d10 определит все 10 характеристик.','One d10 sets all 10 STATs.'):text(ctx,'По одному d10 на каждую характеристику.','One d10 for each STAT.')}</p>
  ${statsGrid(ctx,b,a)}${vitals(ctx,a)}${undo}
  <details class="quick-fold">
   <summary><span>${text(ctx,'Выбрать броски вручную','Pick the rolls by hand')}</span>${summary?`<b>${summary}</b>`:''}</summary>
   <div class="quick-roll-grid">${Array.from({length:rows},(_,i)=>`<label class="field">${one?text(ctx,'Строка d10','d10 row'):A.ORDER[i]}<select data-quick-roll="${i}"><option value="">${text(ctx,'Не выбрано','Not selected')}</option>${Array.from({length:10},(_,j)=>`<option value="${j+1}" ${b.rolls[i]===j+1?'selected':''}>${j+1}</option>`).join('')}</select></label>`).join('')}</div>
  </details>
 </div>`;
}
function roleIntro(ctx,b,a,list){
 const role=list.find(r=>r.id===b.role),l=lang(ctx);
 const ability=r=>window.RoleTools?.data?.roles?.[r?.id]?.[l==='en'?0:1]||r?.ability?.[l]||text(ctx,'Способность роли','Role Ability');
 // Inspect the options without changing the actual role or dropping any work.
 return `<details class="quick-role-info">
  <summary>
   <span id="quick-role-info"><strong>${E(ability(role))}</strong> · ${text(ctx,'ранг','rank')} ${a.template.roleRank}</span>
   <span class="quick-role-compare">${text(ctx,'Сравнить роли','Compare Roles')}</span>
   <span id="quick-role-purpose">${E(role?.description?.[l])}</span>
  </summary>
  <div class="quick-role-options">${list.map(r=>`<button type="button" data-quick-action="choose-role" data-quick-role-id="${E(r.id)}" aria-pressed="${r.id===b.role}">
    <strong>${E(r.name?.[l]||r.id)}</strong> · ${E(ability(r))}
    <span>${E(r.description?.[l])}</span>
   </button>`).join('')}</div>
 </details>`;
}
function identity(ctx,b,a){
 const list=Array.isArray(ctx?.roles)?ctx.roles:window.ROLES||[];
 return `<section class="card quick-panel">
  <div class="card-heading"><span>${text(ctx,'РОЛЬ И ИМЯ','ROLE AND NAME')}</span><span>01 / 03 · ${text(ctx,'СТР.','P.')} ${a.template.pages.stats}</span></div>
  <div class="quick-identity">
   ${window.NameGen?.open?.()||''}<label class="field">${text(ctx,'Позывной','Handle')}<input data-quick-field="name" maxlength="80" value="${E(b.name)}" required autocomplete="off"></label>${window.NameGen?.close?.('handle',lang(ctx))||''}
   <label class="field">${text(ctx,'Роль','Role')}<select data-quick-role aria-describedby="quick-role-info quick-role-purpose">${list.map(r=>`<option value="${E(r.id)}" ${r.id===b.role?'selected':''}>${E(r.name?.[lang(ctx)]||r.id)}</option>`).join('')}</select></label>
  </div>
  ${roleIntro(ctx,b,a,list)}${statsBlock(ctx,b,a)}${skillsBlock(ctx,b,a)}
  <details class="quick-fold">
   <summary>${text(ctx,'Родной язык (можно позже)','Native language (can wait)')}</summary>
   <label class="field">${text(ctx,'Родной язык','Native language')}<input data-quick-field="native" maxlength="100" value="${E(b.native)}"></label>
   <p class="quick-help">${text(ctx,'Язык получает 4 бесплатных уровня. Его можно вписать и в готовый лист.','Your native language gets 4 free levels. You can enter it on the completed sheet.')}</p>
  </details>
 </section>`;
}
function meterHint(ctx,a){
 if(a.errors.some(e=>e.field?.startsWith('[data-quick-skill=')))return text(ctx,'Проверьте уровни от 2 до 6.','Check levels from 2 to 6.');
 const delta=86-a.points;
 return delta>0?text(ctx,`Осталось ${delta}`,`${delta} left`):delta<0?text(ctx,`Сверх лимита ${-delta}`,`${-delta} over`):text(ctx,'Распределено','Allocated');
}
function skillsBlock(ctx,b,a){
 const list=a.template.streetratSkills,er=b.method==='edgerunner',t=s=>window.SKILL_LABELS?.[s.name]?.[lang(ctx)]||s.name;
 const open=er&&tried(b).has(0)&&a.errors.some(e=>e.field?.startsWith('[data-quick-skill=')||e.field===S('data-quick-meter'));
 return `<details class="quick-fold"${open?' open':''}>
  <summary>${text(ctx,'Навыки роли','Role skills')}${er?`<b><span data-quick-summary-points>${a.points}</span> / 86</b>`:''}</summary>
  <p class="quick-help">${er?text(ctx,'Распределите 86 очков между 20 навыками. Уровни от 2 до 6, навыки ×2 стоят вдвое больше. Готовое распределение уже подходит.','Spend 86 points on 20 skills. Levels range from 2 to 6, and ×2 skills cost double. The preset levels already fit.'):text(ctx,'Уровни заданы шаблоном. Специализацию можно выбрать сейчас или позже на листе.','The template sets these levels. You can name specializations now or later on the sheet.')}</p>
  ${er?`<div class="quick-meter" data-quick-meter tabindex="-1" role="status">${text(ctx,'Потрачено','Spent')} <b data-quick-points>${a.points}</b> / 86 <span data-quick-meter-hint>${E(meterHint(ctx,a))}</span></div>`:''}
  <div class="quick-skills">${list.map(s=>`<div class="quick-skill">
    <div><strong>${E(t(s))}</strong><small>${s.costMultiplier===2?'×2 · ':''}${s.required?text(ctx,'базовый','basic'):text(ctx,'ролевой','Role')}</small></div>
    ${!er?`<b>${s.level}</b>`:`<input type="number" min="2" max="6" step="1" inputmode="numeric" required aria-label="${E(t(s))}" data-quick-skill="${E(s.name)}" value="${E(b.levels[s.name])}">`}
    ${s.needsSpecialty?`<label class="quick-specific">${text(ctx,'Специализация (можно позже)','Specialization (can wait)')}<input data-quick-specialty="${E(s.name)}" maxlength="80" value="${E(b.specialty[s.name]||'')}"></label>`:''}
  </div>`).join('')}</div>
 </details>`;
}
function packagesPage(ctx,b,a){
 const labels={gear:text(ctx,'Снаряжение','Equipment'),outfit:text(ctx,'Одежда и прочее','Clothing and extras'),cyberware:text(ctx,'Импланты','Cyberware')};
 const itemName=item=>item.name[lang(ctx)]||item.name.en;
 const itemQty=item=>item.quantity>1?' × '+item.quantity:'';
 const t=a.template,choices=[],included=[];
 for(const [k,title] of Object.entries(labels)){
  const options=t[k].filter(item=>item.type==='choice');
  let number=0;
  t[k].forEach((item,i)=>{
   if(item.type!=='choice')return;
   const qualifier=options.length>1?` · ${++number} / ${options.length}`:'';
   const error=a.errors.find(e=>e.field===`[data-quick-choice-section="${k}"][data-quick-choice-index="${i}"]`);
   choices.push(`<label class="field">${E(title+qualifier)}
    <select data-quick-choice-section="${k}" data-quick-choice-index="${i}" required>
     <option value="">${text(ctx,'Не выбрано','Not selected')}</option>
     ${item.options.map((o,j)=>`<option value="${j}" ${b.choices[k][i]===j?'selected':''}>${E(itemName(o)+itemQty(o))}</option>`).join('')}
    </select>
    ${error?`<small class="quick-choice-error">${E(error[lang(ctx)])}</small>`:''}
   </label>`);
  });
  const entries=resolveItems(b,t,k).map(item=>({label:itemName(item)+(item.style?' · '+item.style:''),value:itemQty(item).trim()}));
  included.push(window.WizardSteps.listHTML(title,entries));
 }
 const loss=t.startingHumanityLoss;
 return `<section class="card quick-panel">
  <div class="card-heading"><span>${text(ctx,'СТАРТОВЫЙ НАБОР','STARTER KIT')}</span><span>02 / 03 · ${text(ctx,'СТР.','PP.')} 98, 103, 117</span></div>
  <p class="quick-help">${text(ctx,'Варианты для вашей роли уже выбраны. Их можно заменить до подтверждения.','The options for your Role are preselected. You can change them before confirming.')}</p>
  <div class="quick-package">${choices.join('')}</div>
  <details class="quick-fold"><summary>${text(ctx,'Весь набор','Full kit')}</summary>${included.join('')}</details>
  <div class="quick-kit-cost">
   <div><span>${text(ctx,'Деньги после выдачи','Starting cash')}</span><b>${t.extraCash} eb</b></div>
   <div><span>${text(ctx,'Броня','Armor')}</span><b>SP 11</b></div>
   <div><span>Humanity</span><b>${a.stats.EMP*10} → ${a.humanity}</b></div>
  </div>
  <label class="quick-check">
   <input type="checkbox" data-quick-confirm="confirmAll" required ${b.confirmGear&&b.confirmCyber?'checked':''}>
   <span>${text(ctx,`Беру набор и подтверждаю разовую потерю ${loss} ед. Humanity за импланты.`,`I accept the kit and the one-time loss of ${loss} Humanity for cyberware.`)}</span>
  </label>
  <p class="quick-help">${text(ctx,'Набор бесплатный. На листе откройте инвентарь, выберите вещи и проверьте их эффекты. Слоты имплантов заполняются вручную.','The kit is free. Check inventory effects and fill in cyberware slots on the sheet.')}</p>
 </section>`;
}
function errorsHtml(ctx,a,step){if(step==null)return a.errors.length?`<div class="quick-errors" role="status">${[...new Set(a.errors.map(e=>e[lang(ctx)]))].map(v=>`<div>${E(v)}</div>`).join('')}</div>`:'';const list=window.WizardSteps.stepErrors(a.errors,step);return list.length?`<div class="quick-errors" role="status" data-wizard-errors tabindex="-1"><strong>${text(ctx,'Проверьте этот этап:','Check this step:')}</strong>${list.map(e=>e.field?`<div><button type="button" class="wz-error-link" data-quick-action="focus" data-quick-focus="${E(e.field)}">${E(e[lang(ctx)])}</button></div>`:`<div>${E(e[lang(ctx)])}</div>`).join('')}</div>`:''}
function reviewLists(ctx,b,a){const W=window.WizardSteps,ru=lang(ctx)==='ru';let out=W.listHTML(text(ctx,'Навыки','Skills'),(a.template?.streetratSkills||[]).map(s=>({label:(window.SKILL_LABELS?.[s.name]?.[lang(ctx)]||s.name)+(s.needsSpecialty&&String(b.specialty[s.name]||'').trim()?` (${String(b.specialty[s.name]).trim()})`:''),value:b.method==='streetrat'?s.level:num(b.levels[s.name])})));let built=null;try{built=a.errors.length?null:toCharacter(ctx)}catch{built=null}if(built?.ok){const c=built.character,items=c.extra.items||[],q=x=>x.quantity>1?'× '+x.quantity:'';out+=W.listHTML(text(ctx,'Оружие','Weapons'),(c.extra.weapons||[]).map(w=>({label:w.name,value:w.usesAmmo?(w.ammo>0?(ru?'в магазине ':'')+w.ammo+'/'+w.capacity+(ru?'':' loaded'):text(ctx,'не заряжено','not loaded')):''})));out+=W.listHTML(text(ctx,'Снаряжение и одежда','Gear and clothing'),items.filter(x=>x.category!=='cyberware').map(x=>({label:x.name,value:q(x)})));out+=W.listHTML(text(ctx,'Импланты','Cyberware'),items.filter(x=>x.category==='cyberware').map(x=>({label:x.name,value:q(x)})))}return out}
function pending(ctx,b,a){
 const parts=[];
 if(!b.native.trim())parts.push(text(ctx,'родной язык','native language'));
 for(const s of a.template.streetratSkills){
  if(s.needsSpecialty&&!String(b.specialty[s.name]||'').trim()){
   const label=window.SKILL_LABELS?.[s.name]?.[lang(ctx)]||s.name;
   parts.push(text(ctx,`специализация «${label}»`,`${label} specialization`));
  }
 }
 parts.push(text(ctx,'жизненный путь','Lifepath'));
 return `<p class="quick-help quick-later"><strong>${text(ctx,'На листе останется заполнить','Still to complete on the sheet')}</strong> — ${E(parts.join(', '))}.</p>`;
}
function review(ctx,b,a){
 const native=b.native.trim();
 return `<section class="card quick-panel">
  <div class="card-heading"><span>${text(ctx,'ПРОВЕРКА ЛИСТА','REVIEW SHEET')}</span><span>03 / 03</span></div>
  <div class="quick-preview">
   <div><h2 class="quick-review-line">${E(b.name.trim()||'—')}</h2>
   <p>${E(roleName(ctx,b.role))} · ${text(ctx,'ранг','rank')} ${a.template.roleRank}${native?` · ${E(native)} +${a.template.nativeLanguageLevels}`:''}</p></div>
   ${vitals(ctx,a,true)}
  </div>
  ${statsGrid(ctx,b,a)}${pending(ctx,b,a)}
  ${errorsHtml(ctx,a,null)}
  <div class="quick-review-lists">${reviewLists(ctx,b,a)}</div>
 </section>`;
}
function complete(ctx,b){
 return `<section class="card quick-panel quick-done">
  <div class="overline">${text(ctx,'Персонаж добавлен','Character added')}</div>
  <h1 class="quick-review-line">${E(b.name.trim())}</h1>
  <p>${E(roleName(ctx,b.role))} · ${text(ctx,'ранг','rank')} 4</p>
  ${pending(ctx,b,analyze(ctx))}
  <div class="quick-actions">
   <button class="btn primary" data-quick-action="open-sheet">${text(ctx,'Лист персонажа','Character sheet')}</button>
   <button class="btn ghost" data-quick-action="open-lifepath">${text(ctx,'Жизненный путь','Lifepath')}</button>
   <button class="btn ghost" data-quick-action="open-catalog">${text(ctx,'Каталог','Catalog')}</button>
   <button class="btn ghost" data-quick-action="reset">${text(ctx,'Новый персонаж','New character')}</button>
  </div>
  ${window.RoleSetup?.createdHint?.(b.role,lang(ctx),4)||''}
 </section>`;
}
function footer(ctx,b,a){const last=b.step===STEPS-1;return `<div class="quick-nav" data-quick-nav>${b.step?`<button class="btn ghost" data-quick-action="back">${text(ctx,'Назад','Back')}</button>`:'<span></span>'}${last?`<button class="btn" data-quick-action="create" ${a.errors.length?'disabled':''}>${text(ctx,'Создать персонажа','Create character')}</button>`:`<button class="btn" data-quick-action="next">${text(ctx,'Далее','Next')}</button>`}</div>`}
function render(ctx){
 if(!window.Archetypes)return `<p>${text(ctx,'Шаблоны ролей недоступны.','Role templates are unavailable.')}</p>`;
 const b=init(ctx);
 if(b.step===DONE)return complete(ctx,b);
 const a=analyze(ctx);
 if(!a.template)return errorsHtml(ctx,a,null);
 const p=window.WizardSteps.progress(a.errors,STEPS);
 if(b.step>p.reachable)b.step=p.reachable;
 const warning=draftRecord(ctx).kind==='unsupported'?`<div class="quick-errors" role="alert">${text(ctx,'Сохранённый черновик несовместим с этой версией и не изменён. Скачайте общую резервную копию перед восстановлением или обновлением. Запись поверх него отключена.','The saved draft is incompatible with this version and remains unchanged. Download the full backup before recovery or updating. Overwriting is disabled.')}</div>`:'';
 return `<div class="quick-builder">
  ${top(ctx,b,a)}${warning}
  <div data-quick-errors>${b.step<STEPS-1&&tried(b).has(b.step)?errorsHtml(ctx,a,b.step):''}</div>
  ${[identity,packagesPage,review][b.step](ctx,b,a)}
  ${window.WizardAutosave?`<p class="quick-help wizard-autosave-note" role="status" data-quick-save-note${autosaveFailures.has(b)?' data-failed':''}>${E(saveNote(ctx,b))}</p>`:''}
  <p class="quick-message" data-quick-message role="status"></p>${footer(ctx,b,a)}
 </div>`;
}
function chooseRole(ctx,b,role,select){
 const t=template(role),focus=S('data-quick-role');
 if(!t||role===b.role)return {handled:true,rerender:true,focus};
 const before=template(b.role);
 const reset=b.rolls.some(x=>x!==null)||!sameChoices(b.choices,defaultChoices(before))||Object.keys(b.specialty).length||
  b.confirmGear||b.confirmCyber||before.streetratSkills.some(s=>num(b.levels[s.name])!==s.level);
 if(reset&&!confirm(text(ctx,'Смена роли сбросит броски, навыки и выбор набора. Продолжить?','Changing Role clears rolls, skills and package choices. Continue?'))){
  if(select)select.value=b.role;
  return {handled:true};
 }
 if(!currentContext(ctx)||state!==b)return {handled:true,notify:text(ctx,'Данные изменились. Повторите действие.','The data changed. Try again.')};
 previousRolls.delete(b);
 b.role=role;
 b.rolls=Array(b.method==='streetrat'?1:10).fill(null);
 b.levels=Object.fromEntries(t.streetratSkills.map(s=>[s.name,s.level]));
 b.specialty={};b.choices=defaultChoices(t);b.confirmGear=false;b.confirmCyber=false;
 return {handled:true,rerender:true,focus};
}
function handle(e,ctx){let el=e.target,b=init(ctx),type=e.type;if(!el)return {handled:false};const has=n=>el.hasAttribute?.(n),get=n=>el.getAttribute(n),done=()=>({handled:true,rerender:true});
 if(has('data-quick-field')){b[get('data-quick-field')]=String(el.value).slice(0,get('data-quick-field')==='name'?80:100);refresh(el.closest?.('.quick-builder'),ctx);return {handled:true}}
 if(has('data-quick-role'))return type==='change'?chooseRole(ctx,b,el.value,el):{handled:true};
 if(has('data-quick-roll')){if(type!=='change')return {handled:true};let i=Number(get('data-quick-roll'));if(i>=0&&i<b.rolls.length){previousRolls.delete(b);b.rolls[i]=el.value===''?null:Number(el.value)}return {handled:true,rerender:true,focus:S('data-quick-roll',String(i))}}
 if(has('data-quick-skill')){b.levels[get('data-quick-skill')]=el.value;refresh(el.closest?.('.quick-builder'),ctx);return {handled:true}}
 if(has('data-quick-specialty')){b.specialty[get('data-quick-specialty')]=String(el.value).slice(0,80);refresh(el.closest?.('.quick-builder'),ctx);return {handled:true}}
 if(has('data-quick-choice-section')){if(type!=='change')return {handled:true};let k=get('data-quick-choice-section'),i=Number(get('data-quick-choice-index'));if(!['gear','outfit','cyberware'].includes(k))return {handled:true};if(el.value==='')delete b.choices[k][i];else b.choices[k][i]=Number(el.value);if(k==='cyberware')b.confirmCyber=false;else b.confirmGear=false;return {handled:true,rerender:true,focus:`[data-quick-choice-section="${k}"][data-quick-choice-index="${i}"]`}}
 if(has('data-quick-confirm')){let k=get('data-quick-confirm');if(k==='confirmGear'||k==='confirmCyber')b[k]=!!el.checked;else if(k==='confirmAll')b.confirmGear=b.confirmCyber=!!el.checked;return {handled:true,rerender:true,focus:S('data-quick-confirm',k)}}
 let button=el.closest?.('[data-quick-action]');if(!button||type!=='click')return {handled:false};let action=button.getAttribute('data-quick-action');
 if(action==='choose-role')return chooseRole(ctx,b,button.getAttribute('data-quick-role-id'));
 const go=to=>{const errs=analyze(ctx).errors,r=window.WizardSteps.resolve(errs,STEPS,b.step,to);b.step=r.step;if(r.blocked){tried(b).add(r.step);return {handled:true,rerender:true,focus:window.WizardSteps.firstField(errs,r.step)}}return {handled:true,rerender:true,focus:STEP_FOCUS}};
  if(action==='step')return go(Number(button.getAttribute('data-quick-step'))||0);if(action==='next'){tried(b).add(b.step);return go(b.step+1)}if(action==='focus')return {handled:true,focus:button.getAttribute('data-quick-focus')||null};if(action==='back'){b.step=Math.max(0,b.step-1);return {handled:true,rerender:true,focus:STEP_FOCUS}}
 if(action==='roll'||action==='undo-roll'){
  if(action==='undo-roll'){
   if(previousRolls.has(b))b.rolls=previousRolls.get(b);
   previousRolls.delete(b);
  }else{
   if(b.rolls.some(n=>n!==null))previousRolls.set(b,[...b.rolls]);
   b.rolls=window.Archetypes.rollStats(b.role,b.method).rolls;
  }
  return {handled:true,rerender:true,focus:S('data-quick-action','roll')}
 }
 if(action==='save'){let ok=draftSave(ctx);return {handled:true,...(ok?{rerender:true,focus:'.quick-more > summary'}:{}),notify:ok?text(ctx,'Черновик поставлен в очередь сохранения.','Draft queued for saving.'):text(ctx,'Сохранение черновика недоступно.','Draft saving is unavailable.')}}
 if(action==='load'){const before=draftRecord(ctx);if(before.kind!=='valid')return {handled:true,notify:text(ctx,'Нет совместимого сохранённого черновика.','No compatible saved draft found.')};const expected=JSON.stringify(before.value);if(changed(b,ctx)&&!confirm(text(ctx,'Заменить текущий незавершённый черновик сохранённым?','Replace the current unfinished draft with the saved one?')))return {handled:true};const after=draftRecord(ctx);if(!currentContext(ctx)||state!==b||after.kind!=='valid'||JSON.stringify(after.value)!==expected)return {handled:true,notify:text(ctx,'Черновик изменился. Повторите действие.','The draft changed. Try again.')};return draftLoad(ctx)?done():{handled:true,notify:text(ctx,'Не удалось загрузить черновик.','Could not load the draft.')}}
 if(action==='reset'){if(b.step!==DONE&&changed(b,ctx)&&!confirm(text(ctx,'Сбросить несохранённый мастер?','Discard the unfinished wizard?')))return {handled:true};if(!currentContext(ctx)||state!==b)return {handled:true,notify:text(ctx,'Данные изменились. Повторите действие.','The data changed. Try again.')};state=initial(ctx);return done()}
 if(action==='create'){if(b.step===DONE||b.createdId||!currentContext(ctx))return {handled:true};let result=toCharacter(ctx);if(!result.ok)return {handled:true,rerender:true,notify:result.errors?.[0]?.[lang(ctx)]||text(ctx,'Не удалось подготовить персонажа.','Could not prepare the character.')};if(typeof ctx?.createCharacter!=='function')return {handled:true,notify:text(ctx,'Создание персонажа недоступно.','Character creation is unavailable.')};let created;try{created=ctx.createCharacter(result.character)}catch{return {handled:true,notify:text(ctx,'Не удалось добавить персонажа.','Could not add the character.')}}if(created===false||created?.then)return {handled:true,notify:text(ctx,'Не удалось добавить персонажа.','Could not add the character.')};b.createdId=typeof created==='string'?created:created?.id||result.character.id;b.step=DONE;return {handled:true,rerender:true,created:b.createdId,focus:S('data-quick-action','open-sheet')}}
 if(action.startsWith('open-'))return {handled:true,navigate:action.slice(5),id:b.createdId};return {handled:false};
}
function refresh(root,ctx){if(!root?.querySelector)return;const b=init(ctx),a=analyze(ctx);if(!a.template)return;const strip=root.querySelector('[data-quick-progress]');if(strip)window.WizardSteps.swap(strip,progressHtml(ctx,b,a));const pts=root.querySelector('[data-quick-points]');if(pts)pts.textContent=a.points;
 const total=root.querySelector('[data-quick-summary-points]'),hint=root.querySelector('[data-quick-meter-hint]');
 if(total)total.textContent=a.points;
 if(hint)hint.textContent=meterHint(ctx,a);
 const box=root.querySelector('[data-quick-errors]'),show=b.step<STEPS-1&&tried(b).has(b.step);if(box)box.innerHTML=show?errorsHtml(ctx,a,b.step):'';window.WizardSteps.mark(root,show?window.WizardSteps.stepErrors(a.errors,b.step).map(e=>e.field).filter(Boolean):[])}
const coreHandle=handle;
handle=function(e,ctx){
 const r=coreHandle(e,ctx);
 if(r?.handled){
  autosave(ctx);
  if(window.WizardAutosave&&!r.rerender){
   const note=e.target?.closest?.('.quick-builder')?.querySelector?.('[data-quick-save-note]');
   if(note){
    const msg=saveNote(ctx,state);
    if(note.textContent!==msg)note.textContent=msg;
    note.toggleAttribute?.('data-failed',autosaveFailures.has(state));
   }
  }
 }
 return r;
};
window.QuickBuilder={render,handle,refresh,startNew,analyze,toCharacter,repairKit};
})();

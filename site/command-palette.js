/* Command palette: Ctrl/Cmd+K and the search button in the top bar, on every screen.
   One index over the screens, the characters, the skills of the current character (each with a roll action), the catalog,
   the rules entries, the campaigns and a few actions. The index is built only when the palette opens, so it costs nothing
   at load. A combobox for screen readers: the field owns a listbox, the highlighted option is aria-activedescendant,
   the number of results is announced through a status line. build(), rank() and normalize() are pure and exported for tests. */
(function(global){
'use strict';
const doc=global.document;
const T={
 ru:{
  title:'Поиск и команды',placeholder:'Раздел, персонаж, навык, предмет, правило…',close:'Закрыть',
  hint:'↑↓ выбор · Enter выполнить · Esc закрыть',
  all:'Все категории',category:'Где искать',page:'стр.',custom:'Своё',clear:'Очистить недавнее',
  partial:(n,total)=>`Показано ${n} из ${total}`,more:'Показать ещё',layout:q=>`Другая раскладка — «${q}»`,
  count:n=>n?`Найдено: ${n}`:'Ничего не найдено',none:'Ничего не найдено. Попробуйте другое слово.',
  kinds:{screen:'Раздел',character:'Персонаж',skill:'Навык',catalog:'Каталог',rule:'Правила',campaign:'Кампания',action:'Действие'},
  rollSkill:n=>`Бросить ${n}`,nextTurn:'Следующий ход',openGm:'Открыть ведущего',openGmHint:'Инструменты ведущего',
  quickDice:'Бросить кубик',quickDiceHint:'Быстрые кубики',newChar:'Создать персонажа',newCharHint:'Выбор способа',
  open:'Открыть',skillHint:(who,lvl)=>`${who} · уровень ${lvl} · без LUCK и разового модификатора листа`,roundHint:n=>`Раунд ${n}`,untitled:'Без имени',
  verbs:'бросить бросок проверка',recent:'Недавнее',gmPlayer:'Сейчас режим игрока: в меню раздел скрыт',toEnglish:'Переключить на английский',toRussian:'Русский язык',langHint:'Язык',
  themeBlack:'Чёрная тема',themeDark:'Тёмная тема',themeLight:'Светлая тема',themeAuto:'Тема как в системе',themeHint:'Оформление'
 },
 en:{
  title:'Search and commands',placeholder:'Screen, character, skill, item, rule…',close:'Close',
  hint:'↑↓ choose · Enter run · Esc close',
  all:'All categories',category:'Search in',page:'p.',custom:'Custom',clear:'Clear recent',
  partial:(n,total)=>`Showing ${n} of ${total}`,more:'Show more',layout:q=>`Other keyboard layout — “${q}”`,
  count:n=>n?`Results: ${n}`:'No results',none:'Nothing found. Try another word.',
  kinds:{screen:'Screen',character:'Character',skill:'Skill',catalog:'Catalog',rule:'Rules',campaign:'Campaign',action:'Action'},
  rollSkill:n=>`Roll ${n}`,nextTurn:'Next turn',openGm:'Open Game Master tools',openGmHint:'Game Master',
  quickDice:'Roll a die',quickDiceHint:'Quick dice',newChar:'Create a character',newCharHint:'Choose a method',
  open:'Open',skillHint:(who,lvl)=>`${who} · level ${lvl} · no LUCK or one-off sheet modifier`,roundHint:n=>`Round ${n}`,untitled:'Untitled',
  verbs:'roll check',recent:'Recent',gmPlayer:'Player mode is on: the section is hidden in the menu',toEnglish:'English',toRussian:'Switch to Russian',langHint:'Language',
  themeBlack:'Black theme',themeDark:'Dark theme',themeLight:'Light theme',themeAuto:'Theme follows the system',themeHint:'Look'
 }
};
const L=lang=>lang==='en'?'en':'ru';
const t=(lang,key)=>T[L(lang)][key];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=x=>Array.isArray(x)?x:[];
const str=(v,max=120)=>typeof v==='string'?v.slice(0,max):'';
const LIMIT=40,EMPTY_LIMIT=12;
// Case, ё and extra spaces do not matter.
function normalize(s){return String(s??'').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
const WEIGHT={action:30,screen:20,character:12,campaign:10,skill:6,catalog:3,rule:2};

// The sidebar supplies the visible labels. These keywords also find a screen in the
// other language without requiring a second copy of the application's navigation.
const SCREEN_WORDS={
 overview:'главная домой home',characters:'персонажи команда characters sheets',dice:'кубики броски dice rolls',
 combat:'бой combat',room:'игра онлайн комната online room',campaigns:'кампании трекер campaigns tracker',
 rules:'правила справочник rules reference',catalog:'каталог снаряжение магазин equipment catalog shop',
 lifepath:'жизненный путь lifepath',book:'книга pdf book corebook',gm:'ведущему мастер gm game master',
 net:'net сеть нетраннер netrunning',medical:'медицина лечение medicine healing',repair:'ремонт repairs',
 news:'что нового новости news releases',settings:'настройки settings'
};
const THEMES=[
 ['dark','themeDark','dark темная'],['light','themeLight','light светлая'],
 ['auto','themeAuto','auto system авто система'],['black','themeBlack','black черная oled']
];

/* src: {lang, screens:[{view,label}], characters:[{id,name,role}], current:{id,name,skills:[{key,ru,en,level}]}|null,
   catalog:[{id,label,hint}], rules:[{id,label,hint}], campaigns:[{id,name,round}], nextTurnId, hasGm}.
   Returns entries {id,kind,label,hint,n,k,w,run}: n is the normalized label, k the normalized extra words, run a plain
   description of what to do (executed by run()). */
function build(src){
 const lang=L(src?.lang),other=lang==='en'?'ru':'en',out=[];
 const add=(kind,id,label,hint,words,run,match,extra={})=>{
  const l=str(label,160).trim();if(!l)return;
  const alt=str(extra.alt,160).trim(),page=extra.page||'';
  out.push({id:`${kind}:${id}`,kind,label:l,hint:str(hint,160),n:normalize(match||l),k:normalize(words),
   alt,other:normalize(alt),page,body:normalize(str(extra.body,3000)),preview:str(extra.preview,1500),w:WEIGHT[kind]||0,run});
 };
 const turn=src?.nextTurnId&&list(src.campaigns).find(c=>c?.id===src.nextTurnId);
 if(turn)add('action','next-turn',t(lang,'nextTurn'),`${turn.name||t(lang,'untitled')} · ${t(lang,'roundHint')(turn.round||1)}`,'turn next round initiative ход следующий раунд инициатива трекер',{type:'next-turn',id:turn.id});
 add('action','quick-dice',t(lang,'quickDice'),t(lang,'quickDiceHint'),'d10 dice roll кубик бросок кость',{type:'quick-dice'});
 add('action','new-character',t(lang,'newChar'),t(lang,'newCharHint'),'new create builder новый создать персонаж',{type:'view',view:'builder-choice'});
 add('action','lang',t(lang,lang==='en'?'toRussian':'toEnglish'),t(lang,'langHint'),'language язык english русский',{type:'lang',lang:lang==='en'?'ru':'en'});
 for(const [m,k,words] of THEMES)if(m!=='black'||src?.blackTheme)add('action','theme-'+m,t(lang,k),t(lang,'themeHint'),'theme тема оформление '+words,{type:'theme',mode:m},null,{alt:t(other,k)});
 if(src?.hasGm!==false)add('action','open-gm',t(lang,'openGm'),src?.playerRole?t(lang,'gmPlayer'):t(lang,'openGmHint'),'gm game master ведущий мастер гм',{type:'view',view:'gm'});
 for(const s of list(src?.screens))if(/^[a-z][a-z-]{0,30}$/.test(String(s?.view||'')))add('screen',s.view,s.label,'',SCREEN_WORDS[s.view]||s.view,{type:'view',view:s.view});
 for(const c of list(src?.characters))if(typeof c?.id==='string'&&c.id)add('character',c.id,c.name||t(lang,'untitled'),c.role||'',c.words||c.role,{type:'open',id:c.id});
 const cur=src?.current;
 if(cur&&typeof cur.id==='string')for(const s of list(cur.skills)){
  if(!s?.key)continue;
  const name=lang==='en'?s.en:s.ru;if(!name)continue;
  add('skill',`${cur.id}:${s.key}`,t(lang,'rollSkill')(name),t(lang,'skillHint')(cur.name||t(lang,'untitled'),Math.trunc(Number(s.level))||0),`${s.ru} ${s.en} ${s.key} ${t('ru','verbs')} ${t('en','verbs')}`,{type:'roll',id:cur.id,skill:s.key},name,{alt:s[other]});
 }
 for(const c of list(src?.campaigns))if(typeof c?.id==='string'&&c.id)add('campaign',c.id,c.name||t(lang,'untitled'),c.round?t(lang,'roundHint')(c.round):'','campaign кампания трекер',{type:'campaign',id:c.id});
 for(const i of list(src?.catalog))if(i&&typeof i==='object')add('catalog',i.id,i.label,i.hint,i.words,{type:'search',view:'catalog',query:i.label},null,i);
 for(const r of list(src?.rules))if(r&&typeof r==='object')add('rule',r.id,r.label,r.hint,r.words,{type:'search',view:'rules',query:r.label},null,r);
 return out;
}
// A complete name in either language beats a prefix. Incidental matches in the
// description belong below names, page numbers, commands and catalog aliases.
function score(entry,tokens){
 let total=0,bodyHit=false;
 for(const tk of tokens){
  const n=entry.n,k=entry.k,alt=entry.other||'';
  if(n.startsWith(tk)||alt.startsWith(tk))total+=100;
  else if(n.includes(' '+tk)||alt.includes(' '+tk)||n.includes('-'+tk)||n.includes('('+tk))total+=80;
  else if(n.includes(tk)||alt.includes(tk))total+=60;
  else if((entry.page&&String(entry.page)===tk)||k.startsWith(tk)||k.includes(' '+tk))total+=40;
  else if(k.includes(tk))total+=25;
  else if(entry.body?.includes(tk)&&(tk.length>=3||/^\d+$/.test(tk)))bodyHit=true;
  else return 0;
 }
 if(bodyHit)return (entry.body.includes(tokens.join(' '))?5:1)+entry.w;
 const phrase=tokens.join(' ');
 return total+entry.w+(entry.n===phrase?52:entry.other===phrase?50:0);
}
// Try a swapped keyboard only after a miss. Never rewrite the field while typing.
const EN='qwertyuiop[]asdfghjkl;\'zxcvbnm,.',RU='йцукенгшщзхъфывапролджэячсмитьбю';
function swapLayout(q){
 if(q.length<3||!(/^[a-z\[\];',. ]+$/.test(q)||/^[а-я ]+$/.test(q)))return '';
 const [from,to]=/[а-я]/.test(q)?[RU,EN]:[EN,RU];
 return [...q].map(c=>to[from.indexOf(c)]||c).join('');
}
function results(entries,query,alias,recent,kind){
 const q=normalize(query).slice(0,160),all=kind?list(entries).filter(e=>e.kind===kind):list(entries);
 if(!q){
  const rec=list(recent),pos=e=>{const i=rec.indexOf(e.id);return i<0?rec.length:i};
  return {items:[...all].sort((a,b)=>pos(a)-pos(b)||b.w-a.w)};
 }
 function find(term){
  const page=term.match(/^(?:(?:стр(?:аница)?|p(?:age)?)\.?\s*|#)(\d{1,4})$/);
  if(page)return all.filter(e=>String(e.page)===page[1]);
  const tokens=term.split(' '),matches=[];
  for(const entry of all){
   let points=score(entry,tokens);
   if(points<10&&typeof alias==='function'&&alias(entry,term))points=10+entry.w;
   if(points)matches.push({entry,points});
  }
  return matches.sort((a,b)=>b.points-a.points).map(it=>it.entry);
 }
 const direct=find(q);
 if(!direct.length){
  const other=swapLayout(q),items=other&&other!==q?find(other):[];
  if(items.length)return {items,corrected:other};
 }
 return {items:direct};
}
function rank(entries,query,limit=LIMIT,alias,recent){
 return results(entries,query,alias,recent).items.slice(0,normalize(query)?limit:Math.min(limit,EMPTY_LIMIT));
}

// ---- The live sources ------------------------------------------------------------------------------------------------
const lang=()=>{try{return global.App?.lang?.()==='en'?'en':'ru'}catch{return 'ru'}};
const RECENT='palette-recent',RECENT_MAX=5;
function recents(){try{const v=global.UIMemory?.get(RECENT,[],x=>Array.isArray(x)&&x.every(i=>typeof i==='string'&&i.length<=200));return Array.isArray(v)?v.slice(0,RECENT_MAX):[]}catch{return []}}
function remember(id){try{global.UIMemory?.set(RECENT,[id,...recents().filter(x=>x!==id)].slice(0,RECENT_MAX))}catch{}}
function mem(name){try{return global.UIMemory?.get(name,null,v=>typeof v==='string')||null}catch{return null}}
// Use the campaign shown on Home. An open tracker in another tab or a stale
// selection must never redirect a turn to a different campaign.
function nextTurnId(campaigns){
 if(!global.Home?.nextTurn||!global.Campaigns?.select||!global.App?.setView)return null;
 const id=global.Home.model?.({campaigns,lastCampaign:mem('home-campaign')})?.campaign?.id;
 if(!id||id.length>120)return null;
 const camp=campaigns.find(c=>c?.id===id);
 return list(camp?.roster).some(row=>row&&typeof row==='object'&&row.out!==true)?id:null;
}
function sources(){
 const A=global.App,state=A?.getState?.()||{},l=lang(),chars=list(state.characters);
 const screens=[...(doc?.querySelectorAll?.('#app-sidebar .nav-item')||[])].map(el=>({view:el.dataset?.view,label:el.querySelector('.nav-text')?.textContent?.trim()||el.getAttribute('title')||''})).filter(s=>s.view);
 const last=mem('home-char'),char=chars.find(c=>c.id===state.active)||chars.find(c=>c.id===last)||chars[0]||null;
 const labels=global.SKILL_LABELS||{};
 const current=char?{id:char.id,name:char.name,skills:Object.keys(labels).map(key=>({key,ru:labels[key]?.ru,en:labels[key]?.en,level:char.skills?.[key]}))}:null;
 const camps=list(state.campaigns).filter(c=>c?.id),roles=list(global.ROLES),other=l==='en'?'ru':'en';
 const page=n=>n?`${t(l,'page')} ${n}`:'';
 const join=(...parts)=>parts.filter(Boolean).join(' · ');
 return {
  lang:l,playerRole:global.RoleMode?.get?.()==='player',screens,current,
  blackTheme:!!doc?.querySelector?.('[data-ui-theme="black"]'),
  characters:chars.map(c=>{
   const name=roles.find(r=>r.id===c.role)?.name;
   return {id:c.id,name:c.name,role:name?.[l]||c.role,words:join(name?.ru,name?.en,c.role)};
  }),
  campaigns:camps.map(c=>({id:c.id,name:c.name,round:Number(c.round)||1})),
  nextTurnId:nextTurnId(camps),hasGm:true,
  catalog:list(global.CATALOG).map(i=>({
   id:i.id,label:i.name?.[l]||i.name?.en||'',alt:i.name?.[other],page:i.page,
   hint:join(Number.isFinite(i.price)?i.price+' eb':i.priceNote?.[l],i.custom?t(l,'custom'):page(i.page)),
   body:join(i.details?.[l],i.details?.[other]),preview:i.details?.[l]
  })),
  rules:list(global.RULES).map(r=>({
   id:r.id,label:r.title?.[l]||r.title?.en||'',alt:r.title?.[other],page:r.page,
   hint:join(r.category?.[l],page(r.page)),words:join(r.category?.ru,r.category?.en),
   body:join(r.text?.[l],r.text?.[other]),preview:r.text?.[l]
  }))
 };
}
// A search can match several cards with the same name. Find the one that
// was chosen, even if the current page had to load its code first.
function reveal(entry){
 const {view,query}=entry.run;
 const state=global.App?.getState?.();
 if(!state||state.view!==view||root||doc?.querySelector?.('[aria-modal="true"],dialog[open]'))return;
 const catalog=view==='catalog',value=catalog?state.catalogQuery:state.query;
 if(value!==String(query).slice(0,80))return;
 const selector=catalog?'#catalog-list .catalog-card':'#rules-list .rule-card';
 const card=[...(doc.querySelectorAll(selector)||[])].find(el=>{
  if(catalog)return 'catalog:'+el.querySelector('.catalog-add')?.dataset.id===entry.id;
  return el.querySelector('h3')?.textContent===entry.label&&el.querySelector('.rule-source')?.dataset.page===String(entry.page);
 });
 if(!card)return;
 card.tabIndex=-1;
 card.classList.add('cmdk-destination');
 card.focus({preventScroll:true});
 card.scrollIntoView({block:'center',behavior:'instant'});
}
function search(entry,A){
 const {view,query}=entry.run;
 if(A.search?.(view,query)!==true)return false;
 const lazy=global.NCLazy,names=lazy?.missing?.(view)||[];
 if(!names.length)reveal(entry);
 else {
  const placeholder=doc?.querySelector?.('.nc-lazy');
  if(placeholder?.getAttribute('role')!=='status')return true;
  lazy.ensure(names).then(ok=>{
   if(!ok||placeholder?.isConnected)return;
   const focus=doc?.activeElement;
   if(!focus||focus===doc.body||focus.matches?.('#main-content,.content h1'))reveal(entry);
  });
 }
 return true;
}
// What an entry does. The palette is closed first; a roll stays on the screen it was made from.
function run(entry){
 const r=entry?.run,A=global.App;if(!r||!A)return false;
 switch(r.type){
  case 'view':return (A.navigate||A.setView)?.call(A,r.view)===true;
  case 'open':return A.open?.(r.id)===true;
  case 'roll':return A.rollSkill?.(r.id,r.skill)===true;
  case 'campaign':return global.Home?.openCampaign?.(r.id)===true;
  case 'next-turn':{
   if(!r.id||!global.Home)return false;
   if(r.id!==nextTurnId(list(A.getState?.()?.campaigns))){
    A.notify?.(global.Home.t(lang(),'changed'));return false;
   }
   return global.Home.nextTurn(r.id)===true;
  }
  case 'quick-dice':return global.QuickDice?.open?.()===true;
  case 'search':return search(entry,A);
  case 'lang':{if(r.lang!=='ru'&&r.lang!=='en')return false;const b=doc.querySelector(`[data-action="lang"][data-lang="${r.lang}"]`);if(!b)return false;b.click();return true}
  case 'theme':{if(!/^(auto|dark|light|black)$/.test(String(r.mode)))return false;const b=doc.querySelector(`[data-ui-theme="${r.mode}"]`);if(!b)return false;b.click();return true}
 }
 return false;
}

// ---- The dialog -----------------------------------------------------------------------------------------------------
// Prepare catalog aliases once per query, never once per matching row. Discard
// the lookup, any personal names and the search terms with the open dialog.
let catalogIndex=new Map();
function aliases(){
 const cache=new Map(),search=global.CatalogSearch;
 return (entry,q)=>{
  if(entry.kind!=='catalog'||!search)return false;
  const item=catalogIndex.get(entry.id);
  if(!item)return false;
  if(!cache.has(q))cache.set(q,search.matcher?.(q)||((x)=>search.matches?.(q,x)));
  return cache.get(q)(item);
 };
}
let root=null,input=null,listEl=null,status=null,none=null,filter=null,more=null,clear=null,layout=null;
let entries=[],shown=[],active=0,opener=null,appEl=null,visibleLimit=EMPTY_LIMIT;
const isOpen=()=>!!root;
function optionId(i){return 'cmdk-opt-'+i}
// A title alone can be puzzling when only the description matched. Show
// a short passage in the current language and escape it like the title.
function snippet(e,query){
 if(query.length<3||!e.preview||e.n.includes(query)||e.other.includes(query)||e.k.includes(query))return '';
 const source=e.preview.replace(/\s+/g,' ').trim(),at=normalize(source).indexOf(query);
 if(at<0)return '';
 const from=Math.max(0,at-35),end=Math.min(source.length,at+query.length+55);
 return (from?'…':'')+source.slice(from,end)+(end<source.length?'…':'');
}
function option(e,i,l,query,recent){
 const kind=t(l,'kinds')[e.kind],used=!query&&recent.includes(e.id);
 const foreign=e.alt&&e.other!==e.n&&query&&query.split(' ').some(w=>e.other.includes(w)&&!e.n.includes(w));
 const hint=[foreign?e.alt:'',e.hint].filter(Boolean).join(' · ');
 const sample=snippet(e,query);
 const title=[kind,e.label,hint,sample,used?t(l,'recent'):''].filter(Boolean).join(' ');
 return `<li id="${optionId(i)}" class="cmdk-opt${i===active?' active':''}" role="option" aria-selected="${i===active}" aria-label="${esc(title)}" data-cmdk-index="${i}">
  <span class="cmdk-kind" aria-hidden="true">${esc(kind)}</span>
  <span class="cmdk-text"><span class="cmdk-label">${esc(e.label)}</span> ${hint?`<span class="cmdk-sub">${esc(hint)}</span>`:''} ${sample?`<span class="cmdk-sub cmdk-sample">${esc(sample)}</span>`:''}</span>
  ${used?`<span class="cmdk-recent" aria-hidden="true">${esc(t(l,'recent'))}</span>`:''}
 </li>`;
}
function paint(expand=false){
 const l=lang(),recent=recents(),kind=filter?.value||'',q=normalize(input.value);
 const {items,corrected}=results(entries,q,aliases(),recent,kind);
 const initial=!kind&&!q;
 if(!expand){active=0;visibleLimit=initial?EMPTY_LIMIT:LIMIT}
 // The start list is a shortcut, not the result of an unrestricted search.
 const total=initial?Math.min(items.length,EMPTY_LIMIT):items.length;
 shown=items.slice(0,visibleLimit);
 if(active>=shown.length)active=Math.max(0,shown.length-1);
 listEl.innerHTML=shown.map((e,i)=>option(e,i,l,corrected||q,recent)).join('');
 if(!expand)listEl.scrollTop=0;
 none.hidden=shown.length>0;none.textContent=t(l,'none');listEl.hidden=!shown.length;
 input.setAttribute('aria-expanded',String(shown.length>0));
 if(shown.length)input.setAttribute('aria-activedescendant',optionId(active));else input.removeAttribute('aria-activedescendant');
 status.textContent=total>shown.length?t(l,'partial')(shown.length,total):t(l,'count')(shown.length);
 if(layout){layout.hidden=!corrected;layout.textContent=corrected?t(l,'layout')(corrected):''}
 if(more)more.hidden=total<=shown.length;
 if(clear)clear.hidden=!initial||!recent.length;
}
function expandList(){
 if(!more||more.hidden)return;
 active=shown.length;visibleLimit+=LIMIT;
 paint(true);
 input.focus({preventScroll:true});
 scrollActive();
}
function scrollActive(){
 listEl.querySelector('#'+optionId(active))?.scrollIntoView?.({block:'nearest'});
}
function move(d){
 if(!shown.length)return;
 if(d>0&&active===shown.length-1&&more&&!more.hidden){expandList();return}
 const previous=active;
 active=(active+d+shown.length)%shown.length;
 for(const i of [previous,active]){
  const el=listEl.querySelector('#'+optionId(i));if(!el)continue;
  el.classList.toggle('active',i===active);el.setAttribute('aria-selected',String(i===active));
 }
 input.setAttribute('aria-activedescendant',optionId(active));
 scrollActive();
}
function open(trigger){
 if(root||!doc?.body)return false;
 try{global.MoreSheet?.close?.({restore:false})}catch{}
 const app=doc.querySelector('#app');
 if(app?.inert||doc.querySelector('dialog[open],[aria-modal="true"]'))return false;
 const l=lang(),a=trigger&&trigger.nodeType===1?trigger:doc.activeElement;opener=a&&a!==doc.body?a:null;
 entries=build(sources());catalogIndex=new Map(list(global.CATALOG).map(i=>['catalog:'+i.id,i]));
 const kinds=Object.entries(t(l,'kinds')).filter(([kind])=>entries.some(e=>e.kind===kind));
 root=doc.createElement('div');root.className='cmdk';
 root.innerHTML=`<div class="cmdk-backdrop" data-cmdk-close></div>
 <div class="cmdk-box" role="dialog" aria-modal="true" aria-labelledby="cmdk-title">
  <div class="cmdk-head">
   <h2 id="cmdk-title" class="cmdk-title">${esc(t(l,'title'))}</h2>
   <button type="button" class="cmdk-close" data-cmdk-close aria-label="${esc(t(l,'close'))}">✕</button>
  </div>
  <input id="cmdk-input" class="cmdk-input" type="search" maxlength="160" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" aria-label="${esc(t(l,'title'))}" placeholder="${esc(t(l,'placeholder'))}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
  <div class="cmdk-tools">
   <select id="cmdk-kind" class="cmdk-filter" aria-label="${esc(t(l,'category'))}">
    <option value="">${esc(t(l,'all'))}</option>
    ${kinds.map(([kind,name])=>`<option value="${kind}">${esc(name)}</option>`).join('')}
   </select>
   <div class="cmdk-status" role="status" aria-live="polite"></div>
   <button type="button" class="cmdk-clear" hidden>${esc(t(l,'clear'))}</button>
  </div>
  <span class="cmdk-layout" role="status" hidden></span>
  <ul id="cmdk-list" class="cmdk-list" role="listbox" aria-label="${esc(t(l,'title'))}"></ul>
  <p class="cmdk-none" hidden></p>
  <button type="button" class="cmdk-more" hidden>${esc(t(l,'more'))}</button>
  <p class="cmdk-hint">${esc(t(l,'hint'))}</p>
 </div>`;
 input=root.querySelector('#cmdk-input');listEl=root.querySelector('#cmdk-list');status=root.querySelector('.cmdk-status');none=root.querySelector('.cmdk-none');
 filter=root.querySelector('#cmdk-kind');layout=root.querySelector('.cmdk-layout');
 more=root.querySelector('.cmdk-more');clear=root.querySelector('.cmdk-clear');
 filter?.addEventListener('change',()=>paint());
 more?.addEventListener('click',expandList);
 clear?.addEventListener('click',()=>{global.UIMemory?.remove?.(RECENT);paint();input.focus({preventScroll:true})});
 doc.body.appendChild(root);
 appEl=app;if(appEl)appEl.inert=true;
 doc.documentElement.classList.add('cmdk-open');
 paint();input.focus({preventScroll:true});
 return true;
}
function close({restore=true}={}){
 if(!root)return false;
 const el=root,back=opener,app=appEl;root=null;input=null;listEl=null;status=null;none=null;entries=[];shown=[];opener=null;appEl=null;
 filter=null;more=null;clear=null;layout=null;catalogIndex.clear();
 try{el.remove()}catch{}
 try{if(app)app.inert=false}catch{}
 doc.documentElement.classList.remove('cmdk-open');
 if(restore){try{const target=back&&back.isConnected!==false&&back!==doc.body?back:doc.querySelector('#main-content');target?.focus?.({preventScroll:true})}catch{}}
 return true;
}
function choose(i){
 const e=shown[i];if(!e)return false;
 const back=opener;
 close({restore:false});
 let ok=false;try{ok=run(e)}catch{ok=false}
 if(ok)remember(e.id);
 // A roll shows its chip at the top: the keyboard follows it there, so Details and Again can be used.
 if(ok&&e.run?.type==='roll'){try{if(global.RollChip?.focus?.())return ok}catch{}}
 // After a screen change or a roll the focus must not be on the page body: back to the opener if it is still there, else to the content.
 try{const a=doc.activeElement;if(!a||a===doc.body||a.isConnected===false){const target=back&&back.isConnected!==false&&back!==doc.body?back:doc.querySelector('#main-content');target?.focus?.({preventScroll:true})}}catch{}
 return ok;
}
function onKey(e){
 if(!root||e.isComposing||e.defaultPrevented)return false;
 if(e.key==='Escape'){e.preventDefault?.();close();return true}
 if(e.key==='ArrowDown'&&doc.activeElement===input){e.preventDefault?.();move(1);return true}
 if(e.key==='ArrowUp'&&doc.activeElement===input){e.preventDefault?.();move(-1);return true}
 if(e.key==='Enter'&&!e.isComposing&&doc.activeElement===input){e.preventDefault?.();choose(active);return true}
 if(e.key==='Tab'){
  const stops=[input,filter,clear,more,root.querySelector('.cmdk-close')].filter(el=>el&&!el.hidden),cur=doc.activeElement,i=stops.indexOf(cur),next=e.shiftKey?(i<=0?stops.length-1:i-1):(i+1)%stops.length;
  e.preventDefault?.();stops[next].focus({preventScroll:true});return true;
 }
 return false;
}
function onShortcut(e){
 if(!e||e.defaultPrevented||e.isComposing||!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey)return false;
 if(e.code!=='KeyK'&&!/^[kл]$/i.test(e.key))return false;
 if(!e.repeat&&!(root?close():open()))return false;
 e.preventDefault?.();return true;
}
if(doc?.addEventListener){
 doc.addEventListener('keydown',e=>{if(onShortcut(e))return;onKey(e)},true);
 doc.addEventListener('input',e=>{if(root&&e.target===input)paint()});
 doc.addEventListener('click',e=>{
  const o=e.target?.closest?.('[data-cmdk-open]');
  if(o){e.preventDefault?.();root?close():open(o);return}
  if(!root)return;
  if(e.target?.closest?.('[data-cmdk-close]')){close();return}
  const opt=e.target?.closest?.('[data-cmdk-index]');if(opt)choose(Number(opt.dataset.cmdkIndex));
 });
 // A pointer press on an option must not take the focus from the field.
 doc.addEventListener('mousedown',e=>{if(root&&e.target?.closest?.('[data-cmdk-index]'))e.preventDefault?.()});
 global.addEventListener?.('popstate',()=>close({restore:false}));
}
global.CommandPalette={recents,remember,build,rank,normalize,score,run,open,close,isOpen,choose,onShortcut,t};
})(typeof window!=='undefined'?window:globalThis);

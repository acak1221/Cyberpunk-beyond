/* Personal campaign workspace and combat tracker, saved via the site's sync adapter. */
(function(){
const RAND=()=>(typeof window!=='undefined'&&window.Rolls?window.Rolls.rand:Math.random)();
const rdie=n=>{const v=typeof window!=='undefined'?window.Rolls?.d?.(n):null;return Number.isInteger(v)?v:1+Math.floor(RAND()*n)};
const text={ru:{title:'КАМПАНИИ',lead:'Заметки ведущего и инициатива для вашей команды. Кампании сохраняются в этом браузере и входят в резервную копию.',create:'Новая кампания',empty:'Пока нет кампаний',emptyText:'Создайте кампанию, чтобы вести заметки и отслеживать ход боя.',open:'Открыть',back:'Все кампании',name:'Название кампании',placeholder:'Например, Работа в Уотсоне',notes:'Заметки ведущего',notesPlaceholder:'Сюжет, контакты, задания и места…',roster:'ИНИЦИАТИВА И БОЙ',addPC:'Добавить персонажа',selectPC:'Выберите персонажа',add:'Добавить',noPC:'Сначала создайте персонажа',opponent:'Новый участник / противник',opponentName:'Имя участника',opponentPlaceholder:'Имя участника',ref:'REF',addOpponent:'Добавить',emptyRoster:'Добавьте персонажей и противников, чтобы начать бой.',initiative:'Инициатива',bonus:'Бонус',tie:'Переброс',hp:'HP',next:'Следующий ход',prev:'Назад',prevTitle:'Вернуть ход предыдущему участнику',turnNow:(r,i,n,name)=>`Раунд ${r} · ход ${i} из ${n} · ${name}`,npcTemplateCount:'Сколько добавить',noteShort:'Заметка',rollAll:'Бросить инициативу',reset:'Сбросить бой',clearNpcs:'Убрать противников',confirmClearNpcs:'Убрать из инициативы всех противников? Персонажи игроков останутся.',more:'Действия',serious:'Тяжело ранен · −2 ко всем действиям',mortal:'Смертельно ранен · −4, Death Save в начале хода',dead:'Мёртв',outChip:'Выбыл',allyChip:'Союзник',heldChip:'Держит действие',deathNow:'Death Save в начале хода (стр. 188)',dmg:'Урон',dmgLoc:'Куда',dmgBody:'Тело',dmgHead:'Голова (урон сквозь броню ×2)',spHead:'SP головы',spBody:'SP тела',dmgApply:'Применить урон',dmgInvalid:'Введите урон: целое число от 1 до 999.',dmgPc:'Урон персонажу с учётом брони считается на его листе, в инструменте «Полученный урон».',dmgDone:(name,raw,sp,through,dealt,from,to,spLeft,head)=>`${name}: ${raw} − SP ${sp} = ${through}${head?` ×2 = ${dealt}`:''} · HP ${from} → ${to}${spLeft===null?'':` · SP ${spLeft}`}`,dmgStopped:(name,raw,sp)=>`${name}: ${raw} не пробивает SP ${sp}.`,dmgMortal:'Урон по смертельно раненому: бросьте критическое ранение, штраф Death Save +1 (стр. 188).',rollOne:'Бросить инициативу',toTop:'В начало очереди',hold:'Отложить действие',unhold:'Действует сейчас',markOut:'Выбыл',markIn:'Вернуть в бой',hideRow:'Скрыть от игроков',showRow:'Показать игрокам',hiddenChip:'Скрыт от игроков',body:'BODY',deathRoll:'Бросить Death Save',deathNeedBody:'Укажите BODY противника: целое число от 1 до 20.',deathOk:(name,die,pen,body)=>`${name}: Death Save 1d10 ${die} + ${pen} < BODY ${body} — жив.`,deathFail:(name,die,pen,body)=>die===10?`${name}: Death Save — выпало 10, автоматический провал. Мёртв.`:`${name}: Death Save 1d10 ${die} + ${pen} ≥ BODY ${body} — мёртв.`,deathPen:'Штраф Death Save',round:'РАУНД',turn:'ХОД',deleteCampaign:'Удалить кампанию',confirmDelete:'Удалить кампанию со всеми её заметками и участниками?',remove:'Убрать участника',confirmRemove:'Убрать участника из боя?',noCombatants:'Нет участников',local:'ЛИЧНАЯ КАМПАНИЯ',pcs:'ПЕРСОНАЖИ',npcs:'ПРОТИВНИКИ',turnOrder:'Участники отсортированы по инициативе. Результат 1d10 + REF (у персонажей — с учётом брони, Initiative Reaction и имплантов вроде Kerenzikov, как на листе; в «Бонус» их вносить не нужно); при равенстве автоматически перебрасывается инициатива; Щёлкните «Бросить инициативу», если вручную заданные значения совпали; бонус учитывает скорость и другие эффекты.',delete:'Удалить',notLinked:'Персонаж не найден',gm:'ЗАПИСИ',unknown:'Без названия'},en:{title:'CAMPAIGNS',lead:'GM notes and initiative for your crew. Campaigns are stored in this browser and included in backups.',create:'New campaign',empty:'No campaigns yet',emptyText:'Create a campaign to keep notes and track combat.',open:'Open',back:'All campaigns',name:'Campaign name',placeholder:'For example, A Job in Watson',notes:'GM notes',notesPlaceholder:'Plot, contacts, jobs, and places…',roster:'INITIATIVE & COMBAT',addPC:'Add character',selectPC:'Choose a character',add:'Add',noPC:'Create a character first',opponent:'New participant / opponent',opponentName:'Participant name',opponentPlaceholder:'Participant name',ref:'REF',addOpponent:'Add',emptyRoster:'Add characters and opponents to begin combat.',initiative:'Initiative',bonus:'Bonus',tie:'Tie',hp:'HP',next:'Next turn',prev:'Back',prevTitle:'Give the turn back to the previous participant',turnNow:(r,i,n,name)=>`Round ${r} · turn ${i} of ${n} · ${name}`,npcTemplateCount:'How many',noteShort:'Note',rollAll:'Roll initiative',reset:'Reset encounter',clearNpcs:'Remove NPCs',confirmClearNpcs:'Remove every NPC from initiative? Player characters stay.',more:'Actions',serious:'Seriously Wounded · −2 to all Actions',mortal:'Mortally Wounded · −4, Death Save at the start of the turn',dead:'Dead',outChip:'Out',allyChip:'Ally',heldChip:'Holding an Action',deathNow:'Death Save at the start of the turn (p. 188)',dmg:'Damage',dmgLoc:'Where',dmgBody:'Body',dmgHead:'Head (damage through armor ×2)',spHead:'Head SP',spBody:'Body SP',dmgApply:'Apply damage',dmgInvalid:'Enter the damage: a whole number from 1 to 999.',dmgPc:'Damage to a character with armor is worked out on the sheet, in the received damage tool.',dmgDone:(name,raw,sp,through,dealt,from,to,spLeft,head)=>`${name}: ${raw} − SP ${sp} = ${through}${head?` ×2 = ${dealt}`:''} · HP ${from} → ${to}${spLeft===null?'':` · SP ${spLeft}`}`,dmgStopped:(name,raw,sp)=>`${name}: ${raw} does not get through SP ${sp}.`,dmgMortal:'Damage to a Mortally Wounded target: roll a Critical Injury, Death Save Penalty +1 (p. 188).',rollOne:'Roll initiative',toTop:'To the top of the queue',hold:'Hold Action',unhold:'Acts now',markOut:'Out of the fight',markIn:'Back in the fight',hideRow:'Hide from players',showRow:'Show to players',hiddenChip:'Hidden from players',body:'BODY',deathRoll:'Roll Death Save',deathNeedBody:'Enter the NPC’s BODY: a whole number from 1 to 20.',deathOk:(name,die,pen,body)=>`${name}: Death Save 1d10 ${die} + ${pen} < BODY ${body} — alive.`,deathFail:(name,die,pen,body)=>die===10?`${name}: Death Save — rolled a 10, automatic failure. Dead.`:`${name}: Death Save 1d10 ${die} + ${pen} ≥ BODY ${body} — dead.`,deathPen:'Death Save Penalty',round:'ROUND',turn:'TURN',deleteCampaign:'Delete campaign',confirmDelete:'Delete this campaign and all its notes and participants?',remove:'Remove participant',confirmRemove:'Remove this participant from combat?',noCombatants:'No participants',local:'PERSONAL CAMPAIGN',pcs:'CHARACTERS',npcs:'OPPONENTS',turnOrder:'Participants are sorted by initiative. Roll 1d10 + REF (for characters with armor, Initiative Reaction and implants such as Kerenzikov, as on the sheet; do not add them to Bonus); tied initiative rolls are rerolled automatically; use Roll initiative to resolve manually entered ties; the bonus covers speedware and other effects.',delete:'Delete',notLinked:'Character not found',gm:'NOTES',unknown:'Untitled'}};
Object.assign(text.ru,{hpReason:'Перед снижением HP выберите причину',hpChoose:'Выберите причину',hpDamage:'Новый урон',hpCorrection:'Исправление значения / лечение',hpReasonRequired:'Выберите причину снижения HP: новый урон или исправление значения / лечение.',hpMedicalUnknown:'Запись стабилизации несовместима. Сверьте её с ведущим; данные не изменены.',hpInvalid:'Проверьте HP персонажа: нужно целое число от −999 до 999.',hpPad:'Изменить HP',hpDamageHelp:'Число в поле HP — точное значение. Урон с учётом брони и шаги −5 −1 +1 +5 — кнопка «Изменить HP»; новый урон снимает записанную стабилизацию, причину можно указать после изменения.'});
Object.assign(text.en,{hpReason:'Before reducing HP, choose a reason',hpChoose:'Choose a reason',hpDamage:'New damage',hpCorrection:'Correction / healing',hpReasonRequired:'Choose why HP decreased: new damage or a correction / healing.',hpMedicalUnknown:'The stabilization record is incompatible. Review it with the GM; nothing was changed.',hpInvalid:'Check character HP: enter an integer from −999 to 999.',hpPad:'Change HP',hpDamageHelp:'The number in the HP field is the exact value. Damage through armor and the −5 −1 +1 +5 steps are under «Change HP»; new damage clears recorded stabilization, and the reason can be named after the change.'});
Object.assign(text.ru,{npcTemplate:'Противник из книги',npcTemplateChoose:'Выберите шаблон',npcTemplateAdd:'Добавить противника',npcTemplateHelp:'В инициативу копируются имя, REF и HP шаблона, а его броня и оружие записываются в заметку участника. Одинаковые противники получают номера. Навыки и снаряжение смотрите в разделе «Ведущему».',npcTemplateInvalid:'Не удалось добавить шаблон: проверьте его данные и актуальность кампании.',npcTemplateSource:'Книга, стр.'});
Object.assign(text.en,{npcTemplate:'NPC from the book',npcTemplateChoose:'Choose a template',npcTemplateAdd:'Add NPC',npcTemplateHelp:'The template’s name, REF and HP are copied into initiative; its armor and weapons go into the combatant note. Identical NPCs are numbered. Skills and equipment are in GM tools.',npcTemplateInvalid:'The template could not be added; check its data and the current campaign.',npcTemplateSource:'Book, p.'});
Object.assign(text.ru,{combatNote:'Заметка об участнике',combatNoteHelp:'Записывайте ранения, броню и другие эффекты. Заметка не изменяет лист персонажа и не применяется автоматически.',combatNoteUnknown:'Формат заметки не поддерживается; существующие данные сохранены.',combatNoteInvalid:'Заметка должна содержать не более 300 символов.',combatNoteStale:'Данные изменились. Скопируйте текст и откройте кампанию заново.'});
Object.assign(text.en,{combatNote:'Combatant note',combatNoteHelp:'Record injuries, armor, and other effects. The note does not change the character sheet or apply effects automatically.',combatNoteUnknown:'This note format is unsupported; existing data was preserved.',combatNoteInvalid:'A note can contain at most 300 characters.',combatNoteStale:'The data changed. Copy your text and reopen the campaign.'});
Object.assign(text.ru,{gmNpcTitle:'Подготовленный NPC',gmNpcHelp:'Копируются текущее имя и HP из личного списка ведущего и выбранный REF. Броня, эффекты и заметки не копируются; записи независимы и не синхронизируются между собой.',gmNpcChoose:'Выберите NPC',gmNpcAdd:'Добавить NPC в инициативу',gmNpcRef:'Текущий REF для инициативы',gmNpcRefHelp:'При выборе подставляется REF из шаблона с учётом указанного в нём штрафа брони. Проверьте текущее состояние и измените значение при необходимости. Kerenzikov и другие бонусы инициативы укажите отдельно в поле бонуса участника.',gmNpcEmpty:'Нет доступных NPC в личном списке ведущего.',gmNpcInvalid:'Список NPC несовместим или изменился. Проверьте записи и откройте кампанию заново.',gmNpcConfirm:'Добавить отдельную запись в инициативу? Текущие имя и HP будут скопированы; REF возьмётся из поля формы. Броня, эффекты и заметки остаются в разделе ведущего.'});
Object.assign(text.en,{gmNpcTitle:'Prepared NPC',gmNpcHelp:'Copies the current name and HP from your personal GM roster and the chosen REF. Armor, effects and notes are not copied; the records are independent and do not stay in sync.',gmNpcChoose:'Choose an NPC',gmNpcAdd:'Add NPC to initiative',gmNpcRef:'Current REF for initiative',gmNpcRefHelp:'Selecting an NPC fills REF from the template, including its stated armor penalty. Check the current state and change the value if needed. Enter Kerenzikov and other initiative bonuses separately in the combatant bonus field.',gmNpcEmpty:'No available NPCs in your personal GM roster.',gmNpcInvalid:'The NPC roster is incompatible or changed. Check the records and reopen the campaign.',gmNpcConfirm:'Add a separate initiative entry? Current name and HP will be copied; REF comes from the form. Armor, effects and notes remain in GM tools.'});
Object.assign(text.ru,{editNpc:'Изменить имя и REF',editNpcName:'Имя NPC',editNpcRef:'REF для инициативы',editNpcHelp:'Изменённый REF используется при следующем броске инициативы. Текущий порядок и исходный NPC не меняются; броню и прочие бонусы учитывайте самостоятельно.',editNpcInvalid:'Проверьте имя и целый REF от 0 до 20. Данные не изменены.',editNpcStale:'Участник изменился. Откройте кампанию заново.',editNpcUnsupported:'Формат имени или REF этого NPC несовместим; данные сохранены.'});
Object.assign(text.en,{editNpc:'Edit name and REF',editNpcName:'NPC name',editNpcRef:'REF for initiative',editNpcHelp:'The updated REF is used on the next initiative roll. The current turn order and original NPC do not change; account for armor and other bonuses separately.',editNpcInvalid:'Check the name and enter a whole REF from 0 to 20. Data was not changed.',editNpcStale:'The combatant changed. Reopen the campaign.',editNpcUnsupported:'This NPC’s name or REF format is incompatible; its data was preserved.'});
Object.assign(text.ru,{openSheet:'Открыть лист',linksLabel:'Инструменты ведущего',lkMarket:'Ночной рынок',lkClocks:'Часы',lkTables:'Таблицы',lkWeather:'Погода',lkNpcs:'Библиотека NPC',journal:'ЖУРНАЛ',journalPh:'Что произошло…',journalAdd:'Записать',journalEmpty:'Записей пока нет.',journalDel:'Удалить запись',journalAuto:'авто',journalExport:'Весь журнал в Markdown',journalAutoRoll:n=>`Брошена инициатива для всех (участников: ${n})`,journalAutoRound:n=>`Начался раунд ${n}`,journalAutoReset:'Бой сброшен',journalTitle:'Журнал'});
Object.assign(text.en,{openSheet:'Open sheet',linksLabel:'GM tools',lkMarket:'Night Market',lkClocks:'Clocks',lkTables:'Tables',lkWeather:'Weather',lkNpcs:'NPC library',journal:'JOURNAL',journalPh:'What happened…',journalAdd:'Add entry',journalEmpty:'No entries yet.',journalDel:'Delete entry',journalAuto:'auto',journalExport:'Full journal to Markdown',journalAutoRoll:n=>`Initiative rolled for everyone (combatants: ${n})`,journalAutoRound:n=>`Round ${n} started`,journalAutoReset:'Combat reset',journalTitle:'Journal'});
Object.assign(text.ru,{dmgCrit:'Крит. ранение (+5)',dmgCritNote:'Критическое ранение: +5 напрямую в HP.',journalAutoClear:n=>`Бой окончен: противники убраны (${n})`});
Object.assign(text.en,{dmgCrit:'Critical Injury (+5)',dmgCritNote:'Critical Injury: +5 directly to HP.',journalAutoClear:n=>`Combat over: opponents removed (${n})`});
Object.assign(text.ru,{menu:'Меню кампании: ссылки, название, заметки',openCombat:'Открыть бой'});
Object.assign(text.en,{menu:'Campaign menu: links, name, notes',openCombat:'Open combat'});
const JOURNAL_MAX=300;
function readJournal(c){const raw=c&&Array.isArray(c.journal)?c.journal:[],out=[];for(const x of raw){if(!x||typeof x!=='object'||Array.isArray(x))continue;const text=typeof x.text==='string'?x.text.replace(/\u0000/g,'').slice(0,2000):'';if(!text.trim())continue;const at=Number(x.at);out.push({id:typeof x.id==='string'&&x.id&&x.id.length<=160?x.id:'j'+out.length+'-'+(Number.isFinite(at)?at:0),at:Number.isFinite(at)?at:0,text,auto:x.auto===true});if(out.length>=JOURNAL_MAX)break}return out}
function journalAdd(c,textValue,auto,now=Date.now(),id){const clean=typeof textValue==='string'?textValue.replace(/\u0000/g,'').trim().slice(0,2000):'';if(!c||typeof c!=='object'||!clean)return false;const list=readJournal(c);list.unshift({id:id||uid(),at:now,text:clean,auto:!!auto});c.journal=list.slice(0,JOURNAL_MAX);return true}
function pad2(n){return String(n).padStart(2,'0')}
function stamp(at){const d=new Date(at);return isNaN(d)?'':`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`}
function journalMarkdown(c,lang){
 const t=text[lang==='en'?'en':'ru'],list=readJournal(c).reverse();
 let out=`# ${String(c?.name||'').replace(/[\r\n]+/g,' ').trim()||t.unknown} — ${t.journalTitle}\n\n`;
 if(!list.length)return out+`_${t.journalEmpty}_\n`;
 for(const e of list){
  const date=e.at>0?stamp(e.at):'',body=e.text.replace(/\r\n?/g,'\n').replace(/\n/g,'\n  ');
  out+=`- ${date?`**${date}** `:''}${e.auto?`_(${t.journalAuto})_ `:''}${date||e.auto?'— ':''}${body}\n`;
 }
 return out;
}
function journalFile(c){return (String(c?.name||'').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,40)||'campaign')+'-journal.md'}
function downloadText(name,body){try{const url=URL.createObjectURL(new Blob([body],{type:'text/markdown;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return true}catch{return false}}
// Journal controls belong to the open campaign object. Search text and pagination never
// enter the archive, a room message or a URL. The only saved draft is the existing text box.
Object.assign(text.ru,{
 journalHelp:'В комнате видны только записи, отмеченные в «Журнале для игроков».',
 jrWrite:'Новая запись',jrTemplate:'Шаблон итогов',jrHeading:'Итоги сессии',jrStory:'События',jrOpen:'Что осталось решить',jrNext:'К следующей игре',
 jrTooLong:'Шаблон не помещается. Сначала сохраните текущую запись.',jrLatest:'Последние итоги',jrSearch:'Поиск по журналу',jrSearchHint:'Слова из записи или дата',
 jrKinds:'Тип записей',jrAll:'Все записи',jrManual:'Свои записи',jrAuto:'Автоматические',jrDates:'Дата записи',jrAnyDay:'Все даты',
 jrNone:'Подходящих записей нет.',jrClear:'Сбросить фильтры',jrCount:(n,total)=>`Показано ${n} из ${total}`,jrMore:n=>`Ещё ${n}`,
 jrFiltered:'Выборка в Markdown',jrExportFail:'Не удалось скачать журнал.',jrBack:'К трекеру',jrLimit:'Хранятся 300 последних записей. Сохраните журнал в файл, чтобы не потерять старые записи.',
 jrDeleted:'Запись удалена.',jrUnshared:'Запись удалена и у игроков. При отмене она вернётся только в ваш журнал.',jrUndo:'Отменить'
});
Object.assign(text.en,{
 journalHelp:'Only entries marked in “Journal for players” appear in the room.',
 jrWrite:'New entry',jrTemplate:'Recap template',jrHeading:'Session recap',jrStory:'What happened',jrOpen:'Loose ends',jrNext:'Next session',
 jrTooLong:'The template will not fit. Save the current entry first.',jrLatest:'Latest recap',jrSearch:'Search journal',jrSearchHint:'Words from an entry or a date',
 jrKinds:'Entry type',jrAll:'All entries',jrManual:'Your notes',jrAuto:'Automatic',jrDates:'Entry date',jrAnyDay:'All dates',
 jrNone:'No matching entries.',jrClear:'Clear filters',jrCount:(n,total)=>`Showing ${n} of ${total}`,jrMore:n=>`Show ${n} more`,
 jrFiltered:'Matches to Markdown',jrExportFail:'Could not download the journal.',jrBack:'Back to tracker',jrLimit:'Only the latest 300 entries are kept. Download the journal to keep older entries.',
 jrDeleted:'Entry deleted.',jrUnshared:'Also removed from the player journal. Undo restores the entry to your journal only.',jrUndo:'Undo'
});
const journalViews=new WeakMap(),JR_PAGE=12;
const JR_FIELDS=new Set(['campaign-journal-search','campaign-journal-kind','campaign-journal-date']);
const jrDefaults=()=>({q:'',kind:'all',date:'',limit:JR_PAGE,epoch:noteEpoch});
function journalView(c){
 const cached=journalViews.get(c);
 if(cached?.epoch===noteEpoch)return cached;
 const fresh=jrDefaults();journalViews.set(c,fresh);return fresh;
}
const fold=s=>String(s).toLowerCase().replace(/ё/g,'е');
const isRecap=e=>!e.auto&&/^(?:итоги сессии|session recap)(?:\s*$|\s*[\r\n№:#·—-])/i.test(e.text.trimStart());
const entryDay=e=>e.at>0?stamp(e.at).split(' ')[0]:'';
// Dates are the local dates of the entries, not guessed boundaries between game sessions.
function journalResults(list,f){
 const words=fold(f.q).split(/\s+/).filter(Boolean);
 return list.filter(e=>{
  if(f.kind==='auto'&&!e.auto||f.kind==='manual'&&e.auto||f.kind==='recap'&&!isRecap(e))return false;
  if(f.date&&entryDay(e)!==f.date)return false;
  if(!words.length)return true;
  const value=fold(e.text)+' '+(e.at>0?stamp(e.at):'');
  return words.every(w=>value.includes(w));
 });
}
const jrFiltered=f=>!!(f.q.trim()||f.kind!=='all'||f.date);
function journalRows(matches,f,t){
 if(!matches.length)return `<p class="muted">${jrFiltered(f)?t.jrNone:t.journalEmpty}</p>`;
 return matches.slice(0,f.limit).map(e=>{
  const tag=e.auto?t.journalAuto:isRecap(e)&&!e.text.trimStart().startsWith(t.jrHeading)?t.jrHeading:'';
  const label=t.journalDel+' · '+e.text.slice(0,55);
  return `<div class="jr-entry${e.auto?' auto':isRecap(e)?' jr-summary':''}" tabindex="-1"><div class="jr-meta">${e.at>0?`<time>${esc(stamp(e.at))}</time>`:''}${tag?`<span class="jr-tag">${esc(tag)}</span>`:''}</div><p>${esc(e.text)}</p><button type="button" class="skill-roll" data-campaign-action="journal-del" data-id="${esc(e.id)}" aria-label="${esc(label)}" title="${t.journalDel}">✕</button></div>`;
 }).join('');
}
function jrButton(action,label,extra=''){
 return `<button type="button" class="btn ghost" data-campaign-action="journal-${action}"${extra}>${esc(label)}</button>`;
}
function journalFilters(list,matches,f,t){
 if(!list.length)return '';
 const dates=[...new Set(list.map(entryDay).filter(Boolean))].sort().reverse();
 const option=(value,label,current)=>`<option value="${esc(value)}"${value===current?' selected':''}>${esc(label)}</option>`;
 const filtered=jrFiltered(f);
 return `<div class="jr-filters">
 <label class="field jr-search">${t.jrSearch}<input id="campaign-journal-search" type="search" value="${esc(f.q)}" maxlength="120" autocomplete="off" placeholder="${t.jrSearchHint}"></label>
 <label class="field">${t.jrKinds}<select id="campaign-journal-kind">${[['all',t.jrAll],['manual',t.jrManual],['auto',t.jrAuto],['recap',t.jrHeading]].map(([v,name])=>option(v,name,f.kind)).join('')}</select></label>
 <label class="field">${t.jrDates}<select id="campaign-journal-date">${option('',t.jrAnyDay,f.date)}${dates.map(d=>option(d,d,f.date)).join('')}</select></label>
 </div><div class="jr-actions jr-match-bar"><span class="muted" data-jr-count role="status">${t.jrCount(Math.min(matches.length,f.limit),matches.length)}</span>${jrButton('clear',t.jrClear,filtered?'':' hidden')}${jrButton('export-filtered',t.jrFiltered,filtered&&matches.length?'':' hidden')}</div>`;
}
function journalHTML(c,t){
 const list=readJournal(c),draft=formDraft(c.id).journal||'',f=journalView(c),latest=list.find(isRecap);
 if(f.date&&!list.some(e=>entryDay(e)===f.date))f.date='';
 if(!list.length)Object.assign(f,jrDefaults());
 const matches=journalResults(list,f),more=matches.length-f.limit;
 const recent=latest?jrButton('latest',[t.jrLatest,entryDay(latest)].filter(Boolean).join('\n')):'';
 return `<section class="card camp-journal" data-campaign-journal data-jr-epoch="${noteEpoch}" tabindex="-1" aria-labelledby="campaign-journal-title">
 <div class="card-heading"><span id="campaign-journal-title">${t.journal}</span><span>${list.length} / ${JOURNAL_MAX}</span></div>
 <p class="muted">${t.journalHelp}</p>
 ${list.length>=JOURNAL_MAX-20?`<p class="jr-limit">${t.jrLimit}</p>`:''}
 <div class="jr-add">
 <div class="jr-actions"><label for="campaign-journal-text">${t.jrWrite}</label>${jrButton('template',t.jrTemplate)}</div>
 <textarea id="campaign-journal-text" rows="${isRecap({text:draft})?11:2}" maxlength="2000" placeholder="${esc(t.journalPh)}">${draft?'\n'+esc(draft):''}</textarea>
 <div class="jr-actions"><button type="button" class="btn primary" data-campaign-action="journal-add">＋ ${t.journalAdd}</button>${recent}</div>
 </div>
 ${journalFilters(list,matches,f,t)}
 <div class="jr-list">${journalRows(matches,f,t)}</div>
 ${jrButton('more',t.jrMore(Math.min(JR_PAGE,Math.max(0,more))),more>0?'':' hidden')}
 <div class="jr-actions jr-foot">${jrButton('export','⬇ '+t.journalExport,list.length?'':' disabled')}${jrButton('back','↑ '+t.jrBack)}</div>
 </section>`;
}
function jrJump(el){
 el?.focus?.({preventScroll:true});
 el?.scrollIntoView?.({block:'start',behavior:'instant'});
}
// Repaint only the list. The search field keeps its caret, keyboard and composition.
function updateJournal(root,c,t,action){
 if(!root)return;
 const f=journalView(c),matches=journalResults(readJournal(c),f),filtered=jrFiltered(f);
 const list=root.querySelector('.jr-list');
 if(!list)return;
 const count=root.querySelector('[data-jr-count]'),get=k=>root.querySelector(`[data-campaign-action="journal-${k}"]`);
 const control=k=>root.querySelector('#campaign-journal-'+k);
 if(action==='clear'||action==='latest'){
  control('search').value=f.q;control('kind').value=f.kind;control('date').value=f.date;
 }
 list.innerHTML=journalRows(matches,f,t);
 if(count)count.textContent=t.jrCount(Math.min(matches.length,f.limit),matches.length);
 if(get('clear'))get('clear').hidden=!filtered;
 if(get('export-filtered'))get('export-filtered').hidden=!filtered||!matches.length;
 const more=get('more');
 more.hidden=matches.length<=f.limit;
 more.textContent=t.jrMore(Math.max(0,Math.min(JR_PAGE,matches.length-f.limit)));
 if(action==='clear')control('search')?.focus?.();
 if(action==='latest'||action==='more')jrJump(list.children[action==='more'?f.limit-JR_PAGE:0]);
}
function recapDraft(c,box,t,ctx){
 if(!box)return;
 const existing=box.value;
 if(!isRecap({text:existing})){
  const intro=t.jrHeading+'\n\n'+t.jrStory+'\n• ',end='\n\n'+t.jrOpen+'\n• \n\n'+t.jrNext+'\n• ';
  const draft=intro+existing+end;
  if(draft.length>2000){ctx.notify?.(t.jrTooLong);return}
  box.value=draft;
  setFormDraft(c.id,{journal:draft});
  const pos=intro.length+existing.length;
  box.setSelectionRange?.(pos,pos);
 }
 box.rows=11;box.focus?.();
}
function removeJournalEntry(c,button,ctx,t,current,stale){
 const id=button.dataset.id,row=button.closest?.('.jr-entry');
 const index=row?Array.from(row.parentElement.children).indexOf(row):0;
 const restoreFocus=()=>{
  const rows=document.querySelectorAll?.('[data-campaign-journal] .jr-entry')||[];
  const target=rows[index]||rows[rows.length-1]||document.querySelector('#campaign-journal-search')||document.querySelector('#campaign-journal-text');
  target?.focus?.({preventScroll:true});
 };
 const list=readJournal(c),at=list.findIndex(e=>e.id===id);
 if(at<0||list.some((e,i)=>i!==at&&e.id===id))return stale();
 const shared=Array.isArray(c.journalShared)&&c.journalShared.includes(id);
 // Undo is a local edit. Republishing still requires the GM's explicit check mark.
 if(shared)c.journalShared=c.journalShared.filter(key=>key!==id);
 const next=list.filter((_,i)=>i!==at),epoch=noteEpoch;
 c.journal=next;
 ctx.save();ctx.render();
 restoreFocus();
 // A later tracker action can append entries while Undo is still on screen.
 const after=JSON.stringify(next);
 window.App?.notifyAction?.(shared?t.jrUnshared:t.jrDeleted,t.jrUndo,()=>{
  if(!current()||epoch!==noteEpoch||selected!==c.id||c.journal!==next||
     JSON.stringify(next)!==after||c.journalShared?.includes?.(id))return stale();
  c.journal=list;ctx.save();ctx.render();restoreFocus();
 });
 return true;
}
function handleJournal(e,button,c,ctx,t,current,stale){
 const el=e.target,action=e.type==='click'?button?.dataset?.campaignAction:'';
 const field=(e.type==='input'||e.type==='change')&&JR_FIELDS.has(el.id);
 if(!field&&!action?.startsWith('journal-'))return false;
 if(button?.isConnected===false||el.isConnected===false)return stale();
 if(action==='journal-open'){
  const target=ctx.campaigns.find(x=>x.id===button.dataset.id);
  if(!target||ctx.isCurrent&&ctx.isCurrent(target)!==true)return stale();
  if(c!==target){
   selected=target.id;
   ctx.render();
   // Compact the long roster hints before measuring the journal's scroll position.
   // Otherwise the native look shortens the page above it on the next frame.
   window.NativeUI?.scan?.(document.querySelector('#main-content'));
  }
  jrJump(document.querySelector('[data-campaign-journal]'));
  return true;
 }
 const parent=el.closest('[data-campaign-view]'),root=el.closest('[data-campaign-journal]');
 if(!c||!current()||parent&&parent.dataset.campaignView!==c.id||root&&root.dataset.jrEpoch!==String(noteEpoch))return stale();
 const f=journalView(c);
 if(field){
  if(e.type==='input'&&el.id!=='campaign-journal-search')return true;
  if(el.id==='campaign-journal-search'){
   const start=!f.q&&el.value;
   f.q=el.value.slice(0,120);
   // Leave room for results above the on-screen keyboard when the search starts low on a phone.
   if(start&&window.matchMedia?.('(max-width:820px)').matches&&el.getBoundingClientRect().bottom>(window.visualViewport?.height||window.innerHeight)-380)
    el.closest('.jr-filters')?.scrollIntoView?.({block:'start',behavior:'instant'});
  }
  else if(el.id==='campaign-journal-date')f.date=el.value;
  else f.kind=el.value;
  f.limit=JR_PAGE;
  updateJournal(root,c,t);
  return true;
 }
 const key=action.slice('journal-'.length);
 if(key==='back'){jrJump(document.querySelector('#campaign-journal-launch'));return true}
 if(key==='export'||key==='export-filtered'){
  const part=key==='export-filtered',matches=part?journalResults(readJournal(c),f):readJournal(c);
  if(!matches.length||part&&!jrFiltered(f))return true;
  const file=part?journalFile(c).replace(/\.md$/,'-selection.md'):journalFile(c);
  if(!downloadText(file,journalMarkdown({name:c.name,journal:matches},ctx.lang)))ctx.notify?.(t.jrExportFail);
  return true;
 }
 if(key==='del')return removeJournalEntry(c,button,ctx,t,current,stale);
 if(key==='template'||key==='add'){
  const box=document.querySelector('#campaign-journal-text');
  if(key==='template'){recapDraft(c,box,t,ctx);return true}
  if(!journalAdd(c,box?.value??'',false)){box?.focus?.();return true}
  resetFormDraft(c.id,['journal']);
  Object.assign(f,jrDefaults());
  ctx.save();ctx.render();
  return true;
 }
 if(key==='more')f.limit+=JR_PAGE;
 else if(key==='clear'||key==='latest')Object.assign(f,jrDefaults(),{kind:key==='latest'?'recap':'all'});
 else return true;
 updateJournal(root,c,t,key);
 return true;
}
function gotoGM(sec){
 const app=document.querySelector('#app');if(!app)return true;
 if(!window.App?.setView?.('gm')){
  const nav=document.createElement('button');nav.dataset.action='navigate';nav.dataset.view='gm';
  app.appendChild(nav);nav.click();nav.remove?.();
 }
 const jump=()=>{
  const view=window.App?.getState?.()?.view;if(view&&view!=='gm')return;
  // Tabbed GM screens keep other tools hidden. Select the pane before scrolling.
  const tool=sec==='npcs'?'library':sec==='tables'?'random':sec;
  if(window.GmHub?.goTool?.(tool))return;
  jrJump(document.querySelector(sec==='market'?'[data-nm-root]':'[data-gx-section="'+sec.replace(/[^a-z]/g,'')+'"]'));
 };
 if(window.NCLazy?.afterView)window.NCLazy.afterView('gm',jump);else jump();
 return true;
}
function linksHTML(t){return `<div class="camp-links" data-campaign-links><span class="camp-links-label">${t.linksLabel}</span>${[['market',t.lkMarket],['clocks',t.lkClocks],['tables',t.lkTables],['weather',t.lkWeather],['npcs',t.lkNpcs]].map(([k,l])=>`<button class="btn ghost" data-campaign-action="goto-gm" data-section="${k}">${l} ↗</button>`).join('')}</div>`}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
function npcTemplates(){
 const rows=window.GMTools?.NPC_TEMPLATES;if(!Array.isArray(rows))return [];
 const ids=new Map();for(const row of rows)if(row&&typeof row.id==='string')ids.set(row.id,(ids.get(row.id)||0)+1);
 return rows.filter(row=>row&&typeof row==='object'&&!Array.isArray(row)&&typeof row.id==='string'&&!!row.id.trim()&&row.id.length<=160&&ids.get(row.id)===1&&row.name&&typeof row.name==='object'&&['ru','en'].every(l=>typeof row.name[l]==='string'&&!!row.name[l].trim()&&row.name[l].length<=100)&&Number.isSafeInteger(row.stats?.REF)&&row.stats.REF>=0&&row.stats.REF<=20&&Number.isSafeInteger(row.hp)&&row.hp>=0&&row.hp<=999&&Number.isSafeInteger(row.page)&&row.page>=1&&row.page<=999);
}
// A lone NPC keeps the plain book name. With company every copy gets a number, continuing after the highest one in use.
function templateNames(base,count,roster){
 const b=String(base).slice(0,96),re=new RegExp('^'+b.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?: (\\d+))?$');let max=0,same=0;
 for(const r of Array.isArray(roster)?roster:[]){const m=r?.kind==='npc'&&typeof r.name==='string'?re.exec(r.name):null;if(m){same++;max=Math.max(max,Number(m[1])||1)}}
 if(count===1&&!same)return [b];
 return Array.from({length:count},(_,i)=>`${b} ${max+i+1}`);
}
// The armor and weapons of a book template, for the combatant note.
function templateNote(template){
 const parts=[],a=template?.armor,sp=x=>Number.isSafeInteger(x)&&x>=0&&x<=99;
 if(a&&typeof a==='object'&&sp(a.headSP)&&sp(a.bodySP))parts.push(`SP ${a.headSP}/${a.bodySP}`);
 const weapons=(Array.isArray(template?.weapons)?template.weapons:[]).filter(w=>w&&typeof w.name==='string'&&typeof w.damage==='string').map(w=>`${w.name} ${w.damage}`).join('; ');
 if(weapons)parts.push(weapons);
 return parts.join(' · ').replace(/\s+/g,' ').slice(0,300);
}
// Adds `count` copies of a book template to a campaign roster: numbered names, the armor-and-weapons note.
function addTemplates(campaign,templateId,count,lang,firstId){
 const matches=npcTemplates().filter(x=>x.id===templateId),template=matches.length===1?matches[0]:null,l=lang==='en'?'en':'ru';
 const n=Number.isSafeInteger(count)?Math.max(1,Math.min(20,count)):1;
 if(!template||!campaign||!Array.isArray(campaign.roster)||campaign.roster.length+n>2045)return {ok:false,added:[]};
 const names=templateNames(template.name[l].trim(),n,campaign.roster),note=templateNote(template),now=Date.now(),added=[];
 names.forEach((name,i)=>{const row={id:i||!firstId?uid():firstId,kind:'npc',name,ref:template.stats.REF,hp:template.hp,maxHp:template.hp,initiative:0,order:now+i,sourceTemplate:template.id,sourcePage:template.page};
  const a=template.armor,okSp=x=>Number.isSafeInteger(x)&&x>=0&&x<=30;if(a&&okSp(a.headSP)&&okSp(a.bodySP))row.sp={head:a.headSP,body:a.bodySP};if(Number.isSafeInteger(template.stats?.BODY)&&template.stats.BODY>0)row.body=template.stats.BODY;if(note)row.combatNote={version:1,text:note};campaign.roster.push(row);added.push(row)});
 return {ok:true,added,name:template.name[l].trim()};
}
Object.assign(text.ru,{npcLevel:'Уровень угрозы',npcLevelBook:'Как в книге',npcLevelHelp:'Собственная настройка приложения, а не правило книги.'});
Object.assign(text.en,{npcLevel:'Threat level',npcLevelBook:'As in the book',npcLevelHelp:'The app’s own setting, not a book rule.'});
// The level select is offered when the GM tools (levels and scaling) are loaded; without them the form works as before.
function npcLevelHTML(lang,t){const G=window.GMTools;if(!G||!Array.isArray(G.LEVELS)||typeof G.addToCampaign!=='function'||!G.LEVEL_NAMES?.[lang])return '';return `<label class="field">${esc(t.npcLevel)}<select data-campaign-template-level><option value="">${esc(t.npcLevelBook)}</option>${G.LEVELS.map(k=>`<option value="${esc(k)}">${esc(G.LEVEL_NAMES[lang][k])}</option>`).join('')}</select></label>`}
function npcTemplateHTML(lang){const t=text[lang],rows=npcTemplates();if(!rows.length)return '';return `<section class="card" data-campaign-template-root><div class="card-heading"><span>${esc(t.npcTemplate)}</span><span>COREBOOK</span></div><p class="muted">${esc(t.npcTemplateHelp)}</p><label class="field">${esc(t.npcTemplateChoose)}<select data-campaign-template><option value="">${esc(t.npcTemplateChoose)}</option>${rows.map(r=>`<option value="${esc(r.id)}">${esc(r.name[lang])} · ${esc(t.npcTemplateSource)} ${r.page}</option>`).join('')}</select></label>${npcLevelHTML(lang,t)}<label class="field">${esc(t.npcTemplateCount)}<input type="number" inputmode="numeric" data-campaign-template-count min="1" max="10" step="1" value="1"></label><button class="btn ghost wide" type="button" data-campaign-action="add-template">＋ ${esc(t.npcTemplateAdd)}</button></section>`}
function gmNpcRows(workspace,lang){try{if(!window.GMTools?.validWorkspace?.(workspace))return null;const templates=npcTemplates(),rows=[];for(const n of workspace.roster){const matches=templates.filter(t=>t.id===n.template),temp=matches.length===1?matches[0]:null;if(!temp)continue;let armorRef=null;if(temp.effectiveStats!==undefined){if(!temp.effectiveStats||typeof temp.effectiveStats!=='object'||Array.isArray(temp.effectiveStats))return null;if(Object.hasOwn(temp.effectiveStats,'REF')){armorRef=temp.effectiveStats.REF;if(!Number.isSafeInteger(armorRef)||armorRef<0||armorRef>20)return null}}rows.push({id:n.id,name:(n.name.trim()||temp.name[lang]).slice(0,100),hp:n.hp,ref:temp.stats.REF,armorRef,template:temp.id,page:temp.page,source:n})}return rows}catch{return null}}
function gmNpcHTML(workspace,lang){const t=text[lang],rows=gmNpcRows(workspace,lang);return `<section class="card" data-campaign-gm-root data-campaign-gm-epoch="${noteEpoch}"><div class="card-heading"><span>${esc(t.gmNpcTitle)}</span><span>NPC</span></div><p class="muted">${esc(t.gmNpcHelp)}</p>${rows===null?`<p role="status">${esc(t.gmNpcInvalid)}</p>`:rows.length?`<label class="field">${esc(t.gmNpcChoose)}<select data-campaign-gm-npc><option value="">${esc(t.gmNpcChoose)}</option>${rows.map(n=>`<option value="${esc(n.id)}">${esc(n.name)} · HP ${n.hp} · ${n.armorRef!==null&&n.armorRef!==n.ref?(lang==='ru'?'REF базовый ':'base REF ')+n.ref+(lang==='ru'?' / в броне ':' / armored ')+n.armorRef:'REF '+n.ref}</option>`).join('')}</select></label><label class="field">${esc(t.gmNpcRef)}<input type="number" data-campaign-gm-ref min="0" max="20" step="1" value=""></label><p class="muted">${esc(t.gmNpcRefHelp)}</p><button class="btn ghost wide" type="button" data-campaign-action="add-gm-npc">＋ ${esc(t.gmNpcAdd)}</button>`:`<p class="muted">${esc(t.gmNpcEmpty)}</p>`}</section>`}
let noteScope=null,noteEpoch=0;
function setScope(next){if(typeof next!=='string'||!next||next.length>512)next=null;if(noteScope!==next){noteScope=next;noteEpoch++}}
const npcRecordTokens=new WeakMap();let npcRecordSequence=0;
function npcRecordToken(r){if(!npcRecordTokens.has(r))npcRecordTokens.set(r,++npcRecordSequence);return String(npcRecordTokens.get(r))}
function npcEditHTML(r,t,name){if(r.kind!=='npc')return '';if(typeof r.name!=='string'||r.name.length>100||!Number.isSafeInteger(r.ref)||r.ref<0||r.ref>20)return `<p class="campaign-combat-note muted" role="status">${esc(t.editNpcUnsupported)}</p>`;return `<details class="campaign-combat-note" data-camp-npc-editor data-camp-npc-epoch="${noteEpoch}" data-camp-npc-token="${npcRecordToken(r)}"><summary>${esc(t.editNpc)}</summary><p class="muted">${esc(t.editNpcHelp)}</p><div class="form-grid two"><label class="field">${esc(t.editNpcName)}<input data-camp-npc-name="${esc(r.id)}" data-camp-npc-original="${esc(r.name)}" maxlength="100" value="${esc(r.name)}" aria-label="${esc(t.editNpcName+' · '+name)}"></label><label class="field">${esc(t.editNpcRef)}<input data-camp-npc-ref="${esc(r.id)}" data-camp-npc-original="${r.ref}" type="number" min="0" max="20" step="1" value="${r.ref}" aria-label="${esc(t.editNpcRef+' · '+name)}"></label></div></details>`}
function validCombatNote(note){return !!note&&typeof note==='object'&&!Array.isArray(note)&&note.version===1&&typeof note.text==='string'&&note.text.length<=300}
function combatNoteHTML(r,t,name){if(r.combatNote!==undefined&&!validCombatNote(r.combatNote))return `<p class="campaign-combat-note muted" role="status">${esc(t.combatNoteUnknown)}</p>`;const noteText=r.combatNote?.text??'';return `<details class="campaign-combat-note"><summary>${esc(t.noteShort)}<span class="note-preview" data-camp-note-preview>${esc(noteText)}</span></summary><label class="field">${esc(t.combatNote)}<textarea rows="2" maxlength="300" data-camp-note="${esc(r.id)}" data-camp-note-epoch="${noteEpoch}" aria-label="${esc(t.combatNote+' · '+name)}">${esc(noteText)}</textarea></label></details>`}
let selected=null;
const campaignHPDrafts=new WeakMap();
// Unsent text in the journal box and the new-opponent form is kept per campaign (and scope), so tracker buttons, a language switch or any other re-render do not erase it; mirrored to this tab's sessionStorage so a reload keeps it too.
const FORM_DRAFT_KEY='nightcity-red-campaign-drafts',FORM_DRAFT_LIMIT=50,FORM_DRAFT_FIELDS=new Map([['campaign-journal-text',{name:'journal',max:2000,empty:''}],['campaign-npc-name',{name:'npcName',max:100,empty:''}],['campaign-npc-ref',{name:'npcRef',max:12,empty:'6'}],['campaign-npc-hp',{name:'npcHp',max:12,empty:'30'}]]);
let formDrafts=null;
function draftSession(){try{return window.sessionStorage||null}catch{return null}}
function cleanFormDraft(value){if(!value||typeof value!=='object'||Array.isArray(value))return null;const out={};for(const f of FORM_DRAFT_FIELDS.values()){const v=value[f.name];if(typeof v==='string'&&v!==f.empty)out[f.name]=v.replace(/\u0000/g,'').slice(0,f.max)}return Object.keys(out).length?out:null}
function draftMap(){if(formDrafts)return formDrafts;formDrafts=new Map();try{const raw=JSON.parse(draftSession()?.getItem(FORM_DRAFT_KEY)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const [key,value] of Object.entries(raw).slice(-FORM_DRAFT_LIMIT)){const clean=cleanFormDraft(value);if(key.length<=1000&&clean)formDrafts.set(key,clean)}}catch{}return formDrafts}
const draftKey=id=>(noteScope||'')+'\n'+id;
function formDraft(id){return draftMap().get(draftKey(id))||{}}
// changes: {field:value}; a field set to its default is dropped, null forgets the campaign's draft.
function setFormDraft(id,changes){const map=draftMap(),key=draftKey(id),next=changes===null?null:cleanFormDraft({...(map.get(key)||{}),...changes});map.delete(key);if(next)map.set(key,next);while(map.size>FORM_DRAFT_LIMIT)map.delete(map.keys().next().value);try{const s=draftSession();if(s){if(map.size)s.setItem(FORM_DRAFT_KEY,JSON.stringify(Object.fromEntries(map)));else s.removeItem(FORM_DRAFT_KEY)}}catch{}}
const resetFormDraft=(id,names)=>setFormDraft(id,Object.fromEntries([...FORM_DRAFT_FIELDS.values()].filter(f=>names.includes(f.name)).map(f=>[f.name,f.empty])));
// Runs while the old view is still in the DOM; app.js swaps in the new HTML in the same task, then focus and caret return to the matching field or button.
// Number fields (REF/HP) have no selection API and focus() leaves the caret before the value, so the next digit would land in front ("4", re-render, "5" -> "54"): the caret goes to the end instead, set while the field is briefly a text field.
function keepFocus(id){let a;try{a=document.activeElement}catch{return}try{if(!a||a.closest?.('[data-campaign-view]')?.dataset?.campaignView!==id)return;const field=FORM_DRAFT_FIELDS.has(a.id)||JR_FIELDS.has(a.id)?a.id:null,action=!field&&a.dataset?.campaignAction&&a.dataset.id===undefined?a.dataset.campaignAction:null;if(!field&&!action)return;const start=a.selectionStart,end=a.selectionEnd,dir=a.selectionDirection,top=a.scrollTop;Promise.resolve().then(()=>{try{const now=document.activeElement,root=document.querySelector('[data-campaign-view]');if(now&&now!==document.body||root?.dataset?.campaignView!==id)return;const el=field?root.querySelector('#'+field):[...root.querySelectorAll('[data-campaign-action]')].find(b=>b.dataset.campaignAction===action&&b.dataset.id===undefined);if(!el||el.disabled)return;el.focus({preventScroll:true});if(field){if(typeof start==='number'&&typeof end==='number')el.setSelectionRange(start,end,dir||'none');else if(el.type==='number'){const n=String(el.value??'').length;el.type='text';try{el.setSelectionRange(n,n)}finally{el.type='number'}}if(top)el.scrollTop=top}}catch{}})}catch{}}
// Initiative base: an NPC's REF; a character's REF after armor plus Initiative Reaction, the same number the sheet rolls with.
function initiativeBase(r,characters){
 if(r.kind!=='pc')return Number(r.ref)||0;
 const pc=characters.find(x=>x.id===r.characterId),f=window.App?.initiativeBonus;
 if(pc&&typeof f==='function'){try{const n=Number(f(pc));if(Number.isFinite(n))return n}catch{}}
 return Number(pc?.stats?.REF)||0;
}
// Wound State from HP (p. 186). An NPC's full HP is known once it was added or first changed here.
function woundOf(r,pc){
 const hp=Number(pc?pc.hp:r.hp)||0,max=pc?10+5*Math.ceil(((Number(pc.stats?.BODY)||0)+(Number(pc.stats?.WILL)||0))/2):Number.isSafeInteger(r.maxHp)&&r.maxHp>0?r.maxHp:null;
 return hp<1?'mortal':max&&hp<Math.ceil(max/2)?'serious':'';
}
const spOf=(r,loc)=>{const n=Number(r.sp?.[loc]);return Number.isSafeInteger(n)&&n>=0&&n<=30?n:0};
function stateHTML(r,pc,t,c){
 const wound=woundOf(r,pc),chips=[];
 if(r.dead===true||pc?.extra?.deathRecord?.dead===true)chips.push(['dead',t.dead]);else if(wound)chips.push([wound,t[wound]]);
 if(r.out===true&&r.dead!==true)chips.push(['out',t.outChip]);
 if(window.TrackerAllies?.label?.(r,[],'en'))chips.push(['ally',t.allyChip]);
 if(r.held===true)chips.push(['held',t.heldChip]);
 if(c&&window.RoomVisibility?.level?window.RoomVisibility.level(r,c)==='hidden':r.kind==='npc'&&(r.hidden===true||(c?.vis==='hidden'&&!['name','state','full'].includes(r.vis)&&!/^[0-9a-f]{16}:.{1,60}$/.test(typeof r.own==='string'?r.own:''))))chips.push(['hidden',t.hiddenChip]);
 return chips.length?`<p class="camp-state">${chips.map(([k,label])=>`<span class="camp-chip camp-chip-${k}">${esc(label)}</span>`).join('')}</p>`:'';
}
function moreHTML(r,pc,t,extra='',wide=false,vis=''){
 const act=(a,label,cls='btn ghost')=>`<button type="button" class="${cls}" data-campaign-action="${a}" data-id="${esc(r.id)}">${esc(label)}</button>`;
 const common=`<div class="camp-more-row">${act('roll-one','⬡ '+t.rollOne)}${act('to-top','⇡ '+t.toTop)}${act('hold',r.held===true?t.unhold:t.hold)}${r.dead===true?'':act('out',r.out===true?t.markIn:t.markOut)}${vis||(r.kind==='npc'?act('hide',r.hidden===true?t.showRow:t.hideRow):'')}</div>`;
 if(pc)return `<details class="campaign-combat-note camp-more"${wide||(woundOf(r,pc)==='mortal'&&pc?.extra?.deathRecord?.dead!==true)?' open':''}><summary>${esc(t.more)}</summary>${extra||`<p class="muted">${esc(t.dmgPc)}</p>`}${common}</details>`;
 const mortal=woundOf(r,null)==='mortal'&&r.dead!==true,live=!!(r.own&&window.Room?.liveRow?.(r,null));
 return `<details class="campaign-combat-note camp-more"${mortal||wide?' open':''}><summary>${esc(t.more)}</summary>${extra}${common}<div class="camp-more-row camp-damage"><label>${esc(t.dmg)}<input type="number" inputmode="numeric" min="1" max="999" data-camp-dmg></label><label>${esc(t.dmgLoc)}<select data-camp-dmg-loc><option value="body">${esc(t.dmgBody)}</option><option value="head">${esc(t.dmgHead)}</option></select></label>${live?'':`<label class="camp-crit"><input type="checkbox" data-camp-dmg-crit> ${esc(t.dmgCrit)}</label><label>${esc(t.spHead)}<input type="number" inputmode="numeric" min="0" max="30" data-camp-sp="head" data-camp-sp-id="${esc(r.id)}" value="${spOf(r,'head')}"></label><label>${esc(t.spBody)}<input type="number" inputmode="numeric" min="0" max="30" data-camp-sp="body" data-camp-sp-id="${esc(r.id)}" value="${spOf(r,'body')}"></label>`}${act('damage',t.dmgApply,'btn primary')}</div>${mortal?`<div class="camp-more-row camp-death"><label>${esc(t.body)}<input type="number" inputmode="numeric" min="1" max="20" data-camp-body value="${Number.isSafeInteger(r.body)&&r.body>0?r.body:''}"></label><span class="muted">${esc(t.deathPen)}: ${Number(r.deathPenalty)||0}</span>${act('death-save','⬡ '+t.deathRoll,'btn primary')}</div>`:''}</details>`;
}
// Home clicks the live tracker button. Only that synchronous click can fill its undo request.
const nextRequests=new WeakMap();
function nextWithUndo(button,id){
 const request={id};
 nextRequests.set(button,request);
 try{button.click();return request}finally{nextRequests.delete(button)}
}
function linkedTicks(id){
 const clocks=window.GMExtras?.readClocks?.(window.App?.getState?.())||[];
 return clocks.filter(x=>x.tick?.camp===id).map(({id,filled,tick})=>({id,filled,tick}));
}
function advanceTurn(c,roster,button,ctx,current){
 const request=nextRequests.get(button),step=stepTurn(c,roster,1);
 if(!step||request&&request.id!==c.id)return false;
 const actor=roster[step.index],round=Number(c.round)||1,wrap=step.round>round;
 // «Previous turn» skips eliminated participants. Undo must restore the actual starting slot,
 // a consumed hold, and the journal entry displaced when the bounded journal was full.
 const before=request&&{round:c.round,index:c.turnIndex,held:actor.held,epoch:noteEpoch,
  journal:wrap&&c.journal,ticks:wrap&&linkedTicks(c.id)};
 c.turnIndex=step.index;c.round=step.round;
 if(wrap){
  journalAdd(c,text[ctx.lang].journalAutoRound(step.round),true);
  const events=window.ClockTriggers?.round?.(c.id,round,step.round);
  if(request&&events?.length)request.message=window.ClockTriggers?.message?.(events,ctx.lang);
 }
 delete actor.held;
 if(!request)return true;
 // Keep unrelated HP and note edits intact. Decline stale undo after a change to any turn
 // field, journal we would replace, linked clock or editing scope.
 const signature=()=>JSON.stringify([c.round,c.turnIndex,c.roster.map(r=>[r.id,r.characterId,r.out,r.held,r.initiative,r.ties,r.order]),
  wrap&&c.journal,wrap&&linkedTicks(c.id)]);
 const after=signature();
 let used=false;
 request.undo=()=>{
  if(used||!current()||before.epoch!==noteEpoch||selected!==c.id||!c.roster.includes(actor)||signature()!==after)return false;
  if(wrap){
   // A clock may have discarded a full or outdated tick history. Never rewind it approximately.
   const inverse=window.ClockTriggers?.tickBack?.(linkedTicks(c.id),c.id,step.round);
   if(inverse&&JSON.stringify(inverse.clocks)!==JSON.stringify(before.ticks))return false;
   window.ClockTriggers?.round?.(c.id,step.round,round);
   if(before.journal===undefined)delete c.journal;else c.journal=before.journal;
  }
  used=true;
  if(before.round===undefined)delete c.round;else c.round=before.round;
  if(before.index===undefined)delete c.turnIndex;else c.turnIndex=before.index;
  if(before.held!==undefined)actor.held=before.held;
  ctx.save();ctx.render();return true;
 };
 return true;
}
// The next participant who is still in the fight, in either direction; null when nobody else is.
function stepTurn(c,roster,dir){
 const n=roster.length;let i=Number(c.turnIndex)||0,round=Number(c.round)||1;
 if(!roster[i])i=dir>0?-1:n;
 for(let k=0;k<n;k++){
  i+=dir;if(i>=n){i=0;round++}else if(i<0){if(round<=1)return null;i=n-1;round--}
  if(roster[i].out!==true)return {index:i,round};
 }
 return null;
}
function ordered(c){return [...(c.roster||[])].sort((a,b)=>{let n=(Number(b.initiative)||0)-(Number(a.initiative)||0);if(n)return n;let x=a.ties||[],y=b.ties||[];for(let i=0;i<Math.max(x.length,y.length);i++){n=(Number(y[i])||0)-(Number(x[i])||0);if(n)return n}return (Number(a.order)||0)-(Number(b.order)||0)})}
function rollTies(roster,characters){let groups=new Map();for(let r of roster){r.ties=[];let key=String(r.initiative);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}for(let depth=0;depth<50;depth++){let pending=[];for(let group of groups.values())if(group.length>1)pending.push(group);if(!pending.length)break;groups=new Map();for(let group of pending){for(let r of group){r.ties.push(rdie(10)+initiativeBase(r,characters)+(Number(r.bonus)||0));let key=r.initiative+':'+r.ties.join('.');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}}}}
function render(campaigns,characters,lang,gmWorkspace){const t=text[lang], c=campaigns.find(x=>x.id===selected);if(!c)return `<div class="page-header"><div><div class="overline">04 / JOB MANAGEMENT</div><h1>${t.title}</h1><p>${t.lead}</p></div><button class="btn primary" data-campaign-action="new">＋ ${t.create}</button></div><div class="campaign-grid">${campaigns.length?campaigns.map(x=>`<article class="card campaign-card"><div class="card-heading"><span>${t.local}</span><span>${(x.roster||[]).length} / 2045</span></div><h2>${esc(x.name||t.unknown)}</h2><p>${esc((x.notes||'').slice(0,160)||(lang==='ru'?'Заметок пока нет.':'No notes yet.'))}</p><div class="jr-actions"><button class="btn ghost" data-campaign-action="open" data-id="${esc(x.id)}">${t.open} ↗</button>${jrButton('open',t.journalTitle,` data-id="${esc(x.id)}"`)}</div></article>`).join(''):`<div class="empty"><div class="empty-icon">✳</div><h3>${t.empty}</h3><p>${t.emptyText}</p><button class="btn primary" data-campaign-action="new">＋ ${t.create}</button></div>`}</div>`;
// The city map is a page of its own under the open campaign (city-map.js).
if(window.CityMap?.isOpen?.(c.id))return window.CityMap.page(c,characters,lang);
const roster=ordered(c),current=roster[c.turnIndex||0],pcCount=roster.filter(x=>x.kind==='pc').length,draft=formDraft(c.id),nameOf=r=>{const pc=r.kind==='pc'?characters.find(x=>x.id===r.characterId):null;return pc?(pc.name||'Edgerunner'):(r.kind==='pc'?t.notLinked:r.name||t.unknown)};keepFocus(c.id);try{window.TrackerAllies?.sync?.(c,characters)}catch{}
return `<div class="sheet-top"><button class="back-link" data-campaign-action="back">← ${t.back}</button><span class="saved-indicator"><span class="status-dot"></span> ${t.local}</span></div><div class="page-header"><div><div class="overline">04 / JOB MANAGEMENT</div><h1 data-camp-title>${esc(c.name||t.unknown)}</h1><p>${t.lead}</p></div><div class="jr-actions"><button type="button" class="btn primary" data-action="navigate" data-view="combat">⌖ ${t.openCombat}</button>${jrButton('open',t.journalTitle,` id="campaign-journal-launch" data-id="${esc(c.id)}"`)}</div></div><div class="campaign-layout" data-campaign-view="${esc(c.id)}"><div><section class="card campaign-roster"><div class="card-heading"><span>${t.roster}</span><span>${t.round} ${Number(c.round)||1} / ${t.turn} ${roster.length?((Number(c.turnIndex)||0)+1):0}</span></div>${(window.GMTable?.helpHTML||((l,x)=>x))(lang,`<p class="muted">${t.turnOrder}</p><p class="muted">${t.hpDamageHelp}</p><p class="muted">${t.combatNoteHelp}</p>`)}${window.Onboarding?.trialHint?.(c,characters,lang)||''}<div class="campaign-turnbar"><button class="btn ghost" data-campaign-action="prev" ${!stepTurn(c,roster,-1)?'disabled':''} title="${esc(t.prevTitle)}">← ${t.prev}</button><button class="btn primary" data-campaign-action="next" ${!stepTurn(c,roster,1)?'disabled':''}>${t.next} →</button><span class="turn-now" aria-live="polite">${current?esc(t.turnNow(Number(c.round)||1,(Number(c.turnIndex)||0)+1,roster.length,nameOf(current))):''}${current&&current.dead!==true&&woundOf(current,current.kind==='pc'?characters.find(x=>x.id===current.characterId):null)==='mortal'?` · <b class="turn-death">${esc(t.deathNow)}</b>`:''}</span></div><div class="campaign-controls"><button class="btn ghost" data-campaign-action="roll-all" ${!roster.length?'disabled':''}>⬡ ${t.rollAll}</button><button class="btn ghost" data-campaign-action="reset" ${!roster.length?'disabled':''}>↺ ${t.reset}</button><button class="btn ghost" data-campaign-action="clear-npcs" ${roster.some(x=>x.kind==='npc')?'':'disabled'}>✕ ${t.clearNpcs}</button></div>${window.RoomVisibility?.defaultHTML?.(c,lang)||''}${window.ClockTriggers?.trackerHTML?.(c,lang)||''}<div class="combat-list">${roster.length?(window.GMTable?.headHTML?.(roster,lang,current?.id)||'')+roster.map((r,i)=>{const wide=!!window.GMTable?.isOpen?.(r.id,current?.id===r.id&&r.kind==='npc');let pc=r.kind==='pc'?characters.find(x=>x.id===r.characterId):null;let name=pc?(pc.name||'Edgerunner'):(r.kind==='pc'?t.notLinked:r.name||t.unknown);let live=window.Room?.liveRow?.(r,pc)||null,hp=live?live.hp:pc?pc.hp:r.hp;return `<div class="combatant ${current?.id===r.id?'current':''}${pc?' has-hp-reason':''}${r.out===true?' out':''}${window.GMTable?.rowClass?.(r,current?.id===r.id)||''}"><span class="combat-order">${String(i+1).padStart(2,'0')}</span><div class="combat-name"><strong>${esc(name)}</strong><small>${r.kind==='pc'||r.own?t.pcs:esc(window.TrackerAllies?.label?.(r,characters,lang)||t.npcs)}${r.kind==='npc'&&Number.isSafeInteger(r.sourcePage)&&r.sourcePage>=1&&r.sourcePage<=999?' · '+esc(t.npcTemplateSource)+' '+r.sourcePage:''}${current?.id===r.id?' / ▶':''}</small>${pc?`<small class="camp-live" data-camp-live="${esc(pc.id)}">${esc(window.Room?.liveText?.(pc)||'')}</small><button type="button" class="btn ghost camp-open" data-action="open" data-id="${esc(pc.id)}">${t.openSheet} ↗</button>${window.RoomGrants?.trackerButton?.(pc)||''}`:r.own?`<small class="camp-live" data-camp-live-row="${esc(r.id)}">${esc(window.Room?.liveText?.(r)||'')}</small>${window.RoomGrants?.trackerButton?.(r)||''}`:''}</div><label class="camp-init">${t.initiative}<input type="number" data-camp-initiative="${esc(r.id)}" value="${Number(r.initiative)||0}" min="-99" max="999">${r.ties?.length?`<small>${t.tie}: ${esc((Array.isArray(r.ties)?r.ties:[]).filter(n=>Number.isInteger(n)&&n>=-999&&n<=999).join('.'))}</small>`:''}</label><label class="camp-bonus">${t.bonus}<input type="number" data-camp-bonus="${esc(r.id)}" value="${Number(r.bonus)||0}" min="-99" max="99"></label>${(pc&&!live)||r.kind==='npc'?`<button type="button" class="btn ghost small camp-hp-reason camp-hp-pad" data-camp-hp-pad="${esc(r.id)}" aria-label="${esc(t.hpPad)}: ${esc(name)}">${t.hpPad}</button>`:''}<label class="camp-hp">${t.hp}<input type="number" data-camp-hp="${esc(r.id)}" value="${Number(hp)||0}" min="-999" max="999"${live?` readonly title="${esc(live.title)}"`:''}></label><button class="skill-roll camp-remove" data-campaign-action="remove" data-id="${esc(r.id)}" aria-label="${t.remove}" title="${t.remove}">✕</button>${window.GMTable?.toggleHTML?.(r,lang,current?.id===r.id,name)||''}${stateHTML(r,pc,t,c)}${moreHTML(r,pc,t,window.GMTable?.rowExtras?.(r,pc,c,characters,lang)||'',wide,window.RoomVisibility?.rowHTML?.(r,c,lang)||'')}${combatNoteHTML(r,t,name)}${npcEditHTML(r,t,name)}</div>`}).join(''):`<p class="muted">${t.emptyRoster}</p>`}</div></section><details class="card camp-menu" data-camp-menu><summary>${t.menu}</summary>${linksHTML(t)}<section class="camp-menu-body"><div class="card-heading"><span>${t.gm}</span><span>${t.local}</span></div><label class="field">${t.name}<input data-camp-field="name" value="${esc(c.name||'')}" placeholder="${t.placeholder}" maxlength="100"></label><label class="field textarea-field">${t.notes}<textarea data-camp-field="notes" rows="9" placeholder="${t.notesPlaceholder}">${esc(c.notes||'')}</textarea></label></section></details>${window.GMTable?.partyHTML?.(c,characters,lang)||''}${window.TrackerAllies?.pileHTML?.(c,characters,lang)||''}${window.BattleMap?.render?.(c,characters,lang)||''}${window.CityMap?.card?.(c,lang)||''}${window.BeatChart?.render?.(c,lang)||''}${journalHTML(c,t)}</div><aside>${window.Room?.rosterCard?.(c)||''}${window.GameCalendar?.campaignHTML?.(c,characters,lang)||''}<section class="card"><div class="card-heading"><span>${t.addPC}</span><span>${pcCount}</span></div><label class="field">${t.selectPC}<select id="campaign-pc">${characters.length?characters.map(p=>`<option value="${esc(p.id)}">${esc(p.name||'Edgerunner')} · ${esc(window.ROLES?.find?.(r=>r.id===p.role)?.name?.[lang]||p.role||'')}</option>`).join(''):`<option value="">${t.noPC}</option>`}</select></label><button class="btn ghost wide" data-campaign-action="add-pc" ${!characters.length?'disabled':''}>＋ ${t.add}</button></section><section class="card"><div class="card-heading"><span>${t.opponent}</span><span>NPC</span></div>${window.NameGen?.open?.()||''}<label class="field">${t.opponentName}<input id="campaign-npc-name" value="${esc(draft.npcName||'')}" placeholder="${t.opponentPlaceholder}" maxlength="100"></label>${window.NameGen?.close?.('npc',lang)||''}<div class="form-grid two"><label class="field">REF<input id="campaign-npc-ref" type="number" value="${esc(draft.npcRef??'6')}" min="0" max="20"></label><label class="field">HP<input id="campaign-npc-hp" type="number" value="${esc(draft.npcHp??'30')}" min="0" max="999"></label></div><button class="btn ghost wide" data-campaign-action="add-npc">＋ ${t.addOpponent}</button></section>${npcTemplateHTML(lang)}${gmNpcHTML(gmWorkspace,lang)}<button class="delete-button" data-campaign-action="delete">✕ ${t.deleteCampaign}</button></aside></div>`;}
// The player must distinguish new damage from a correction before reducing HP.
// Validate the entire supported medical record before changing either field.
function applyCharacterHP(pc,value,reason,max=999){
 const raw=String(value).trim(),oldRaw=pc?.hp,old=(typeof oldRaw==='number'||typeof oldRaw==='string'&&/^-?\d+$/.test(oldRaw.trim()))?Number(oldRaw):NaN,n=/^-?\d+$/.test(raw)?Number(raw):NaN;
 if(!Number.isSafeInteger(n)||n< -999||n>max||!Number.isSafeInteger(old))return {ok:false,reason:'invalid'};
 if(n<old){
  if(!['damage','correction'].includes(reason))return {ok:false,reason:'reason'};
  if(reason==='damage'){
   const extra=pc.extra,m=extra?.medical,object=x=>x&&typeof x==='object'&&!Array.isArray(x),validNumber=x=>Number.isSafeInteger(x)&&x>=-999&&x<=999;
   if((extra!==undefined&&!object(extra))||(m!==undefined&&(!object(m)||m.version!==1||typeof m.stabilized!=='boolean'||(m.unconscious!==undefined&&typeof m.unconscious!=='boolean')||!validNumber(m.stabilizedHp))))return {ok:false,reason:'medical'};
   if(m?.stabilized)extra.medical={...m,stabilized:false};
  }
 }
 if(n!==old)pc.hp=n;
 return {ok:true,changed:n!==old};
}
function copyPreparedNpc(button,ctx,c,t){
 const root=button.closest?.('[data-campaign-gm-root]'),select=root?.querySelector?.('[data-campaign-gm-npc]'),refInput=root?.querySelector?.('[data-campaign-gm-ref]'),scope=noteScope,epoch=noteEpoch,campaignId=selected,workspace=ctx.gmWorkspace,roster=c?.roster;
 const fail=()=>{ctx.notify?.(t.gmNpcInvalid);return false};
 const current=()=>{try{return !!scope&&ctx.scope===scope&&noteScope===scope&&noteEpoch===epoch&&selected===campaignId&&typeof ctx.isCurrent==='function'&&ctx.isCurrent(c)===true&&button.isConnected===true&&root?.isConnected===true&&select?.isConnected===true&&refInput?.isConnected===true&&button.closest?.('[data-campaign-gm-root]')===root&&root.dataset.campaignGmEpoch===String(epoch)&&c.roster===roster&&Array.isArray(roster)}catch{return false}};
 if(!current()||roster.some(r=>!r||typeof r!=='object'||typeof r.id!=='string'||!r.id)||new Set(roster.map(r=>r.id)).size!==roster.length)return fail();
 const entries=gmNpcRows(workspace,ctx.lang),matches=entries?.filter(n=>n.id===select.value),entry=matches?.length===1?matches[0]:null;
 if(!entry)return fail();
 const choice=select.value,rawRef=String(refInput.value).trim(),chosenRef=/^\d+$/.test(rawRef)?Number(rawRef):NaN;if(!Number.isSafeInteger(chosenRef)||chosenRef<0||chosenRef>20)return fail();let before,gmBefore,entryBefore;try{before=JSON.stringify(c);gmBefore=JSON.stringify(workspace);entryBefore=JSON.stringify([entry.id,entry.name,entry.hp,entry.ref,entry.armorRef,entry.template,entry.page])}catch{return fail()}
 if(!confirm(t.gmNpcConfirm+'\n'+entry.name+' · HP: '+entry.hp+' · REF: '+chosenRef))return false;
 const after=gmNpcRows(workspace,ctx.lang)?.filter(n=>n.id===choice),again=after?.length===1?after[0]:null;
 try{if(!current()||select.value!==choice||String(refInput.value).trim()!==rawRef||JSON.stringify(c)!==before||JSON.stringify(workspace)!==gmBefore||!again||again.source!==entry.source||JSON.stringify([again.id,again.name,again.hp,again.ref,again.armorRef,again.template,again.page])!==entryBefore)return fail()}catch{return fail()}
 let id;for(let i=0;i<3;i++){let candidate;try{candidate=uid()}catch{return fail()}if(typeof candidate==='string'&&candidate.length>0&&candidate.length<=160&&!roster.some(r=>r.id===candidate)){id=candidate;break}}
 if(!id)return fail();
 roster.push({id,kind:'npc',name:entry.name,ref:chosenRef,hp:entry.hp,initiative:0,order:Date.now(),sourceTemplate:entry.template,sourcePage:entry.page});return true;
}
// «Изменить HP» on a character's row: the same pad as on the sheet (hp-pad.js). A typed number in the
// HP field stays an exact value; the pad's steps and damage are damage unless the reason is named afterwards.
function openHpPad(btn,c,ctx,t,current,stale){
 const r=c.roster.find(x=>x.id===btn.dataset.campHpPad);if(!r||!window.HpPad?.open)return true;
 if(!current())return stale();
 const opts={opener:btn,lang:ctx.lang};
 if(r.kind==='pc'){
  const matches=ctx.characters.filter(x=>x.id===r.characterId),pc=matches.length===1?matches[0]:null;if(!pc)return stale();
  const base=window.HpPad.forCharacter(pc);
  window.HpPad.open({...base,dock:false,kind:'tracker',name:r.name||pc.name||'',hitForm:undefined,setHp:(next,meta)=>{
   if(!current()||!ctx.characters.includes(pc)){stale();return false}
   const res=applyCharacterHP(pc,String(next),meta?.reason==='correction'?'correction':'damage');
   if(!res.ok){ctx.notify?.(res.reason==='medical'?t.hpMedicalUnknown:t.hpInvalid);return false}
   if(res.changed)ctx.save();ctx.render?.();return {ok:true};
  }},opts);
  return true;
 }
 if(r.kind==='npc'){
  // The same pad for a prepared NPC: the SP of its armor is filled in from the row; the plain HP field above keeps working.
  window.HpPad.open({kind:'tracker',id:r.id,name:r.name||'',hp:()=>Number(r.hp)||0,max:()=>Math.max(Number(r.maxHp)||0,Number(r.hp)||0),sp:()=>({body:spOf(r,'body'),head:spOf(r,'head')}),setHp:next=>{
   if(!current()||!c.roster.includes(r)){stale();return false}
   const from=Number(r.hp)||0,n=Math.max(0,Math.min(999,Math.trunc(Number(next))));if(!Number.isFinite(n))return false;
   if(r.maxHp===undefined&&from>0)r.maxHp=from;
   r.hp=n;if(n>=1){delete r.dead;delete r.deathPenalty}
   ctx.save();ctx.render?.();return {ok:true,hp:n};
  }},opts);
 }
 return true;
}
function handle(e,ctx){const el=e.target,button=el.closest('[data-campaign-action]'),t=text[ctx.lang],c=ctx.campaigns.find(x=>x.id===selected);const current=()=>{try{return !ctx.isCurrent||ctx.isCurrent(c)===true}catch{return false}}, stale=()=>{ctx.notify?.(ctx.lang==='ru'?'Кампания изменилась; повторите действие.':'Campaign changed; try again.');return true};
 if(handleJournal(e,button,c,ctx,t,current,stale))return true;
 {const hpBtn=e.type==='click'?el.closest?.('[data-camp-hp-pad]'):null;if(hpBtn&&c&&hpBtn.dataset?.campHpPad)return openHpPad(hpBtn,c,ctx,t,current,stale)}
 if(c&&window.TrackerAllies?.sync){try{window.TrackerAllies.sync(c,ctx.characters)}catch{}const save=ctx.save;ctx={...ctx,save:()=>{try{window.TrackerAllies.sync(c,ctx.characters)}catch{}save()}}}
 // The scenario plan is its own module; it changes campaign.beats and this handler saves.
 if(c&&window.GameCalendar?.ownsCampaign?.(e)){if(!current())return stale();const r=window.GameCalendar.handleCampaign(e,c,ctx);if(r.dirty)ctx.save();if(r.rerender)ctx.render();if(r.notify)ctx.notify?.(r.notify);return true}
 if(c&&window.GMTable?.owns?.(e)){if(!current())return stale();const r=window.GMTable.handle(e,c,ctx);if(r.dirty)ctx.save();if(r.rerender)ctx.render();if(r.notify)ctx.notify?.(r.notify);return true}
 if(c&&window.BattleMap?.owns?.(e)){if(!current())return stale();const r=window.BattleMap.handle(e,c,ctx);if(r.dirty)ctx.save();return true}
 if(c&&window.CityMap?.owns?.(e)){if(!current())return stale();const r=window.CityMap.handle(e,c,ctx);if(r.dirty)ctx.save();if(r.rerender)ctx.render();if(r.notify)ctx.notify?.(r.notify);return true}
 // What players in the room see of each participant (room-visibility.js): saving sends the new list to the room.
 if(c&&window.RoomVisibility?.owns?.(e)){if(!current())return stale();const r=window.RoomVisibility.handle(e,c);if(r.dirty)ctx.save();if(r.rerender)ctx.render();return true}
 if(c&&window.BeatChart?.owns?.(e)&&!el.closest?.('[data-action="book-page"]')){if(!current())return stale();const r=window.BeatChart.handle(e,c,ctx.lang);if(!r.handled)return false;if(r.dirty)ctx.save();if(r.rerender)ctx.render();return true}if(e.type==='click'&&button){let a=button.dataset.campaignAction;if(a==='new'){let n={id:uid(),name:ctx.lang==='ru'?'Новая кампания':'New campaign',notes:'',round:1,turnIndex:0,roster:[]};ctx.campaigns.unshift(n);selected=n.id;ctx.save();ctx.render();return true}if(a==='open'){selected=button.dataset.id;ctx.render();return true}if(a==='back'){selected=null;ctx.render();return true}if(a==='goto-gm')return gotoGM(String(button.dataset.section||''));if(!c)return true;let roster=ordered(c);if(a==='delete'){if(!current())return stale();if(typeof ctx.binCampaign==='function'){setFormDraft(c.id,null);ctx.binCampaign(c);return true}const before=JSON.stringify(c),id=selected;if(!confirm(t.confirmDelete))return true;if(!current()||selected!==id||ctx.campaigns.indexOf(c)<0||JSON.stringify(c)!==before)return stale();ctx.campaigns.splice(ctx.campaigns.indexOf(c),1);setFormDraft(c.id,null);selected=null;ctx.save();ctx.render();return true}if(a==='add-pc'){let id=document.querySelector('#campaign-pc')?.value;if(id&&!c.roster.some(x=>x.kind==='pc'&&x.characterId===id)){let p=ctx.characters.find(x=>x.id===id);if(p)c.roster.push({id:uid(),kind:'pc',characterId:id,initiative:0,order:Date.now()})}}else if(a==='add-npc'){let name=document.querySelector('#campaign-npc-name')?.value.trim();if(!name){document.querySelector('#campaign-npc-name')?.focus();return true}let ref=Math.max(0,Math.min(20,Number(document.querySelector('#campaign-npc-ref')?.value)||0)),hp=Math.max(0,Math.min(999,Number(document.querySelector('#campaign-npc-hp')?.value)||0));c.roster.push({id:uid(),kind:'npc',name,ref,hp,maxHp:hp,initiative:0,order:Date.now()});resetFormDraft(c.id,['npcName','npcRef','npcHp'])}else if(a==='add-template'){
 const root=button.closest?.('[data-campaign-template-root]'),select=root?.querySelector?.('[data-campaign-template]');
 if(!current()||button.isConnected!==true||root?.isConnected!==true||select?.isConnected!==true||button.closest?.('[data-campaign-template-root]')!==root||!Array.isArray(c.roster)){ctx.notify?.(t.npcTemplateInvalid);return true}
 const matches=npcTemplates().filter(x=>x.id===select.value),template=matches.length===1?matches[0]:null;
 let id;try{id=uid()}catch{ctx.notify?.(t.npcTemplateInvalid);return true}
 if(!template||typeof id!=='string'||!id||id.length>160||c.roster.some(r=>r?.id===id)){ctx.notify?.(t.npcTemplateInvalid);return true}
 const rawCount=Number(root.querySelector?.('[data-campaign-template-count]')?.value),count=Number.isSafeInteger(rawCount)?Math.max(1,Math.min(10,rawCount)):1;
 if(c.roster.length+count>2045){ctx.notify?.(t.npcTemplateInvalid);return true}
 const levelPick=root.querySelector?.('[data-campaign-template-level]')?.value||'',levelOk=window.GMTools?.LEVELS?.includes?.(levelPick)?levelPick:'';
 if(!(levelOk?window.GMTools.addToCampaign(c,template.id,count,ctx.lang,levelOk):addTemplates(c,template.id,count,ctx.lang,id))?.ok){ctx.notify?.(t.npcTemplateInvalid);return true}
 }else if(a==='add-gm-npc'){if(!copyPreparedNpc(button,ctx,c,t))return true;
 }else if(a==='remove'){if(!current())return stale();const before=JSON.stringify(c),id=selected,target=button.dataset.id;if(!confirm(t.confirmRemove))return true;if(!current()||selected!==id||JSON.stringify(c)!==before||!c.roster.some(x=>x.id===target))return stale();let currentId=roster[c.turnIndex||0]?.id,oldIndex=c.turnIndex||0;window.TrackerAllies?.stash?.(c,c.roster.filter(x=>x.id===target),ctx.lang);c.roster=c.roster.filter(x=>x.id!==button.dataset.id);let next=ordered(c),same=next.findIndex(x=>x.id===currentId);c.turnIndex=same>=0?same:Math.min(oldIndex,Math.max(0,next.length-1))}else if(a==='roll-all'){for(let r of c.roster){r.initiative=rdie(10)+initiativeBase(r,ctx.characters)+(Number(r.bonus)||0);delete r.held}rollTies(c.roster,ctx.characters);c.turnIndex=0;c.round=1;window.ClockTriggers?.restart?.(c.id);if(c.roster.length)journalAdd(c,t.journalAutoRoll(c.roster.length),true)}else if(a==='next'){
 if(!current())return stale();
 if(!advanceTurn(c,roster,button,ctx,current))return true;
 }else if(a==='prev'){const step=roster.length?stepTurn(c,roster,-1):null;if(step){const round=Number(c.round)||1;if(step.round<round){const j=readJournal(c);if(j[0]?.auto&&j[0].text===t.journalAutoRound(round))c.journal=j.slice(1);window.ClockTriggers?.round?.(c.id,round,step.round)}c.turnIndex=step.index;c.round=step.round}}else if(['roll-one','to-top','hold','out','hide','damage','death-save'].includes(a)){
 if(!current())return stale();
 const target=c.roster.find(x=>x.id===button.dataset.id),row=button.closest?.('.combatant'),active=roster[Number(c.turnIndex)||0],pcOf=x=>x.kind==='pc'?ctx.characters.find(p=>p.id===x.characterId):null;if(!target)return stale();
 const label=x=>{const pc=pcOf(x);return pc?(pc.name||'Edgerunner'):x.name||t.unknown};
 if(a==='roll-one'){target.initiative=rdie(10)+initiativeBase(target,ctx.characters)+(Number(target.bonus)||0);target.ties=[]}
 else if(a==='to-top'){target.initiative=Math.min(999,Math.max(...c.roster.map(x=>Number(x.initiative)||0))+1);target.ties=[]}
 else if(a==='hold'){if(target.held===true)delete target.held;else target.held=true}
 else if(a==='out'){if(target.out===true)delete target.out;else{target.out=true;delete target.held}}
 else if(a==='hide'){if(target.kind!=='npc')return true;if(target.hidden===true)delete target.hidden;else target.hidden=true}
 else if(a==='damage'){
  // A row that belongs to a player in the room: their device keeps the HP, so the hit goes to them as an offer.
  let to='';try{to=(window.RoomGrants?.sendTo&&window.Room?.grantLink?.memberFor?.(target))||''}catch{to=''}
  if(to){
   const n=String(row?.querySelector?.('[data-camp-dmg]')?.value??'').trim();
   if(!/^\d{1,3}$/.test(n)||Number(n)<1){ctx.notify?.(t.dmgInvalid);return true}
   const sent=window.RoomGrants.sendTo(to,{kind:'damage',n:Number(n),loc:row?.querySelector?.('[data-camp-dmg-loc]')?.value==='head'?'head':'body',via:'armor',note:''},ctx.lang);
   if(sent.ok){const i=row?.querySelector?.('[data-camp-dmg]');if(i)i.value=''}
   ctx.notify?.(sent.ok?`${target.name||sent.character||''}: ${ctx.lang==='en'?'sent to the player':'отправлено игроку'} — ${sent.text}`:(sent.error||t.dmgInvalid));
   return true;
  }
  if(target.kind!=='npc')return true;
  const rawText=String(row?.querySelector?.('[data-camp-dmg]')?.value??'').trim(),raw=/^\d{1,3}$/.test(rawText)?Number(rawText):0,loc=row?.querySelector?.('[data-camp-dmg-loc]')?.value==='head'?'head':'body',crit=row?.querySelector?.('[data-camp-dmg-crit]')?.checked===true?5:0;
  if(raw<1){ctx.notify?.(t.dmgInvalid);return true}
  const sp=spOf(target,loc),hit=window.CombatTools?.calcDamage?.(raw,sp,false),through=hit?hit.penetrating:Math.max(0,raw-sp),dealt=(loc==='head'?through*2:through)+crit,from=Number(target.hp)||0;
  if(!dealt){ctx.notify?.(t.dmgStopped(label(target),raw,sp));return true}
  if(target.maxHp===undefined&&from>0)target.maxHp=from;
  const spLeft=sp>0&&through>0?sp-1:null;if(spLeft!==null)target.sp={head:spOf(target,'head'),body:spOf(target,'body'),[loc]:spLeft};
  target.hp=Math.max(0,from-dealt);
  let note=t.dmgDone(label(target),raw,sp,through,dealt,from,target.hp,spLeft,loc==='head')+(crit?' '+t.dmgCritNote:'');
  if(from<1){target.deathPenalty=Math.min(99,(Number(target.deathPenalty)||0)+1);note+='\n'+t.dmgMortal}
  if(crit){const inj=window.GMTable?.critInjury?.(target,loc,{lang:ctx.lang});if(inj)note+='\n'+window.GMTable.text[ctx.lang==='en'?'en':'ru'].critInjury(inj.total,inj.name,inj.saved).trim()}
  ctx.notify?.(note);
 }else{
  if(target.kind!=='npc'||target.dead===true||(Number(target.hp)||0)>=1)return true;
  const bodyText=String(row?.querySelector?.('[data-camp-body]')?.value??target.body??'').trim(),body=/^\d{1,2}$/.test(bodyText)?Number(bodyText):0;
  if(body<1||body>20){ctx.notify?.(t.deathNeedBody);return true}
  const die=rdie(10),pen=Math.max(0,Math.min(99,Number(target.deathPenalty)||0)),alive=die!==10&&die+pen<body;
  target.body=body;target.deathPenalty=pen+1;const text=(alive?t.deathOk:t.deathFail)(label(target),die,pen,body);
  if(!alive){target.dead=true;target.out=true;delete target.held}
  journalAdd(c,text,true);ctx.notify?.(text);
 }
 if(active){const index=ordered(c).findIndex(x=>x===active);if(index>=0)c.turnIndex=index}
}else if(a==='clear-npcs'){if(!current())return stale();const before=JSON.stringify(c),id=selected;if(!c.roster.some(x=>x.kind==='npc')||!confirm(t.confirmClearNpcs))return true;if(!current()||selected!==id||JSON.stringify(c)!==before)return stale();const activeId=roster[Number(c.turnIndex)||0]?.id;const gone=c.roster.filter(x=>x.kind==='npc').length;window.TrackerAllies?.stash?.(c,c.roster.filter(x=>x.kind==='npc'),ctx.lang);c.roster=c.roster.filter(x=>x.kind!=='npc');const left=ordered(c),same=left.findIndex(x=>x.id===activeId);c.turnIndex=same>=0?same:0;journalAdd(c,t.journalAutoClear(gone),true);ctx.notify?.(t.journalAutoClear(gone))}else if(a==='reset'){c.round=1;c.turnIndex=0;window.ClockTriggers?.restart?.(c.id);journalAdd(c,t.journalAutoReset,true);ctx.notify?.(t.journalAutoReset)}else return true;if((a==='add-pc'||a==='add-npc'||a==='add-template'||a==='add-gm-npc')&&roster.length){const active=roster[Number(c.turnIndex)||0],index=ordered(c).findIndex(r=>r===active);if(index>=0)c.turnIndex=index}ctx.save();ctx.render();return true}
if((e.type==='input'||e.type==='change')&&c){const draftField=FORM_DRAFT_FIELDS.get(el.id);if(draftField){
 if(draftField.name==='journal'){
  const owner=el.closest?.('[data-campaign-journal]');
  if(el.isConnected===false||!current()||owner&&owner.dataset.jrEpoch!==String(noteEpoch))return true;
 }
 if(typeof el.value==='string'&&el.closest?.('[data-campaign-view]')?.dataset?.campaignView===c.id)setFormDraft(c.id,{[draftField.name]:el.value});return true}if(el.dataset?.campNpcName!==undefined||el.dataset?.campNpcRef!==undefined){
 const nameField=el.dataset.campNpcName!==undefined,id=nameField?el.dataset.campNpcName:el.dataset.campNpcRef,editor=el.closest?.('[data-camp-npc-editor]'),row=el.closest?.('.combatant'),matches=Array.isArray(c.roster)?c.roster.filter(r=>r?.id===id):[],r=matches.length===1?matches[0]:null,selector=nameField?'[data-camp-npc-name]':'[data-camp-npc-ref]';
 let valid=false;try{valid=!!noteScope&&ctx.scope===noteScope&&typeof ctx.isCurrent==='function'&&ctx.isCurrent(c)===true&&r?.kind==='npc'&&editor?.isConnected===true&&row?.isConnected===true&&el.isConnected===true&&editor.dataset.campNpcEpoch===String(noteEpoch)&&editor.dataset.campNpcToken===npcRecordToken(r)&&editor.closest?.('.combatant')===row&&editor.querySelector?.(selector)===el&&typeof r.name==='string'&&r.name.length<=100&&Number.isSafeInteger(r.ref)&&r.ref>=0&&r.ref<=20&&String(nameField?r.name:r.ref)===el.dataset.campNpcOriginal}catch{}
 if(!valid){ctx.notify?.(t.editNpcStale);return true}
 const raw=String(el.value??''),number=/^\d+$/.test(raw)?Number(raw):NaN,value=nameField?raw:number,acceptable=nameField?raw.length<=100&&!!raw.trim():Number.isSafeInteger(number)&&number>=0&&number<=20;
 if(!acceptable){if(e.type==='change'){el.value=String(nameField?r.name:r.ref);ctx.notify?.(t.editNpcInvalid)}return true}
 if((nameField?r.name:r.ref)!==value){if(nameField){r.name=value;const heading=row.querySelector?.('.combat-name strong');if(heading)heading.textContent=value}else r.ref=value;el.dataset.campNpcOriginal=String(value);ctx.save()}
 return true;
 }if(el.dataset?.campaignGmNpc!==undefined){if(e.type==='change'){const root=el.closest?.('[data-campaign-gm-root]'),ref=root?.querySelector?.('[data-campaign-gm-ref]'),rows=gmNpcRows(ctx.gmWorkspace,ctx.lang),entry=rows?.find(n=>n.id===el.value);if(root?.isConnected===true&&el.isConnected===true&&ref?.isConnected===true&&root.dataset.campaignGmEpoch===String(noteEpoch)&&noteScope===ctx.scope&&current())ref.value=entry?String(entry.armorRef??entry.ref):''}return true}if(el.dataset?.campNote!==undefined){
 const id=el.dataset.campNote,row=el.closest?.('.combatant'),matches=Array.isArray(c.roster)?c.roster.filter(x=>x?.id===id):[],r=matches.length===1?matches[0]:null;
 if(el.dataset.campNoteEpoch!==String(noteEpoch)){ctx.notify?.(t.combatNoteStale);return true}
 if(!current()||!r||row?.isConnected!==true||el.isConnected!==true||row.querySelector?.('[data-camp-note]')!==el)return stale();
 if(r.combatNote!==undefined&&!validCombatNote(r.combatNote)){ctx.notify?.(t.combatNoteUnknown);return true}
 if(typeof el.value!=='string'||el.value.length>300){ctx.notify?.(t.combatNoteInvalid);return true}
 const previous=r.combatNote?.text??'';if(el.value!==previous){r.combatNote={...(r.combatNote||{}),version:1,text:el.value};const preview=row.querySelector?.('[data-camp-note-preview]');if(preview)preview.textContent=el.value;ctx.save()}return true;
 }if(el.dataset.campField){c[el.dataset.campField]=el.value.slice(0,20000);if(el.dataset.campField==='name'){let x=document.querySelector('[data-camp-title]');if(x)x.textContent=c.name||t.unknown}ctx.save();return true}if(el.dataset.campSp){const r=c.roster.find(x=>x.id===el.dataset.campSpId),loc=el.dataset.campSp==='head'?'head':'body',text=String(el.value??'').trim();if(!r||r.kind!=='npc'||!current())return true;if(!/^\d{1,2}$/.test(text)||Number(text)>30){if(e.type==='change')el.value=String(spOf(r,loc));return true}r.sp={head:spOf(r,'head'),body:spOf(r,'body'),[loc]:Number(text)};ctx.save();return true}
 if(el.dataset.campDmg!==undefined||el.dataset.campDmgLoc!==undefined||el.dataset.campDmgCrit!==undefined||el.dataset.campBody!==undefined)return true;
 if(el.dataset.campInitiative||el.dataset.campBonus||el.dataset.campHp){let id=el.dataset.campInitiative||el.dataset.campBonus||el.dataset.campHp,r=c.roster.find(x=>x.id===id);if(!r)return true;
 if(el.dataset.campHp&&r.kind==='pc'){
  const matches=ctx.characters.filter(x=>x.id===r.characterId),pc=matches.length===1?matches[0]:null,row=el.closest?.('.combatant');
  const capture=()=>{try{return {campaign:c,pc,row,scope:ctx.scope,signature:JSON.stringify(pc),current:ctx.isCurrent}}catch{return null}};
  if(e.type==='input'){if(!campaignHPDrafts.has(el))campaignHPDrafts.set(el,capture());return true}
  const draft=campaignHPDrafts.get(el)||capture();campaignHPDrafts.delete(el);
  let valid=false;try{valid=!!draft&&!!pc&&draft.campaign===c&&draft.pc===pc&&draft.row===row&&row?.isConnected===true&&el.isConnected===true&&(!draft.current||draft.current(c)===true)&&current()&&draft.signature===JSON.stringify(pc)}catch{}
  if(!valid){try{if(draft&&pc&&draft.scope===ctx.scope&&draft.campaign===c&&draft.pc?.id===pc.id&&current()&&draft.row===row&&row?.isConnected===true&&el.isConnected===true&&row.querySelector?.('[data-camp-hp]')===el)el.value=String(pc.hp)}catch{}return stale()}
  const result=applyCharacterHP(pc,el.value,'correction');
  if(!result.ok){el.value=String(pc.hp);ctx.notify?.(result.reason==='reason'?t.hpReasonRequired:result.reason==='medical'?t.hpMedicalUnknown:t.hpInvalid);if(result.reason==='reason'&&window.GMTable?.open?.(r.id))ctx.render();return true}
  if(result.changed)ctx.save();return true;
 }
 let previous=ordered(c)[c.turnIndex||0]?.id;let n=Math.max(-999,Math.min(999,Number(el.value)||0));if(el.dataset.campInitiative){r.initiative=n;r.ties=[]}else if(el.dataset.campBonus)r.bonus=n;else if(r.kind==='pc'){let pc=ctx.characters.find(x=>x.id===r.characterId);if(pc)pc.hp=n}else{if(r.maxHp===undefined&&Number(r.hp)>0)r.maxHp=Number(r.hp);r.hp=n;if(n>=1){delete r.dead;delete r.deathPenalty}}if(previous){let i=ordered(c).findIndex(x=>x.id===previous);if(i>=0)c.turnIndex=i}ctx.save();if(e.type==='change'&&el.dataset.campHp)ctx.render();return true}}
return false}
window.Campaigns={ordered,select:id=>{selected=typeof id==='string'&&id?id:null},selectedId:()=>selected,render,handle,setScope,applyCharacterHP,readJournal,journalAdd,journalMarkdown,JOURNAL_MAX,templateNames,templateNote,addTemplates,initiativeBase,woundOf,nextWithUndo,stepTurn,rollTies};
})();

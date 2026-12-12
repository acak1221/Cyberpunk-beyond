/* Local-only storage for Night City // RED.
   Everything lives in this browser's localStorage: no accounts, no server.
   Keeps the small adapter contract app.js was written against
   (start/save/canEdit/getScope/stateLabel/hasQueued/hasDraft/refreshLanguage). */
(function(global){
'use strict';
const KEY='nightcity-red-v1';
// Unreadable archives are set aside under dated keys (KEY:recovery:<ms>); the bare key is the single copy older versions kept.
const RECOVERY_KEY='nightcity-red-v1:recovery';
// Automatic snapshots of the data as it was before a full restore (KEY:before-restore:<ms>). One is kept: the older ones go once
// the restored data is written.
const BEFORE_RESTORE_KEY='nightcity-red-v1:before-restore';
// What this tab had not yet written when another tab replaced the data (KEY:other-tab:<ms>). The newest few are kept.
const OTHER_TAB_KEY='nightcity-red-v1:other-tab';
const BACKUP_AT_KEY='nightcity-red-last-backup-v1';
// One tab at a time writes (Web Locks): the others show the data and offer «Открыть здесь».
const LOCK_NAME='nightcity-red-writer-v1';
const LOCK_RETRY=150,MAX_OTHER_TAB=3;
const SCOPE='local';
const DELAY=200;
const MAX_COPIES=5,MAX_COPY_CHARS=3e6;

function create(options){
 const app=options.app,status=options.status;
 const lang=()=>options.language?.()==='en'?'en':'ru';
 const word=(ru,en)=>lang()==='en'?en:ru;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let started=false,pending=null,timer=null,lastWritten=null,failed=false,issue=options.initialIssue||null,paused=false,persistence='unknown';
 // follower: another tab holds the write lock, so this one only shows the data. notice: the last edit another tab made this tab lose.
 let follower=false,leader=false,queued=false,notice=null;
 // Conflict copies that do not fit on disk stay downloadable independently until explicitly discarded.
 const memoryCopies=new Map();
 let nextEdit=0;
 // erased: the archive was removed (by «Стереть данные» here or in another tab). From then on this tab writes nothing, so the
 // erased data cannot come back; only a reload leaves this state. lastWritten also holds the initial archive until the first edit.
 let erased=false;
 function markErased(){
  if(erased)return;
  erased=true;drop('erased');unsaved=null;failed=false;notice=null;memoryCopies.clear();
  paint();refocus();
 }
 // The last snapshot the browser had no room for. It is written again by the next flush (also when the page is hidden or closed),
 // so freeing space saves the edits that failed; forget() drops it when the caller puts the stored data back instead.
 let unsaved=null;
 const kind=()=>issue?.kind||'unreadable';

 function notifyFailure(){try{options.onFailure?.()}catch{}}
 function write(snapshot,quiet=false){
  let raw;
  try{raw=JSON.stringify(snapshot)}catch{failed=true;if(!quiet)notifyFailure();paint();return {ok:false,reason:'serialize'}}
  try{global.localStorage.setItem(KEY,raw)}
  catch{failed=true;unsaved=snapshot;if(!quiet)notifyFailure();paint();return {ok:false,reason:'storage'}}
  lastWritten=raw;failed=false;unsaved=null;
  // A successful retry changes the archive just as a first write does. It must count towards the next backup.
  try{global.Transfer?.noteChange?.(snapshot)}catch{}
  paint();
  return {ok:true};
 }
 function forget(){if(!unsaved)return;unsaved=null;failed=false;paint()}
 function retainDraft(reason){
  if(pending)unsaved=pending.snapshot;
  failed=true;drop(reason);paint();
  return {ok:false,reason};
 }
 function flush(){
  if(timer){clearTimeout(timer);timer=null}
  if(!pending&&!unsaved)return {ok:true};
  if(erased||paused||follower)return {ok:false,reason:erased?'erased':paused?'paused':'follower'};
  // A storage event may arrive after pagehide or the save timer. Compare the actual bytes before every write,
  // even the first edit in a tab. A failed read must never be mistaken for an empty browser.
  let current;
  try{current=global.localStorage.getItem(KEY)}catch{return retainDraft('unavailable')}
  if(current!==lastWritten){
   if(current===null){markErased();return {ok:false,reason:'erased'}}
   if(takeExternal(current))return {ok:false,reason:paused?'paused':'replaced'};
   // Leave an unrecognized replacement on disk. Offer both files and never retry over it automatically.
   paused=true;issue={kind:'replacement',raw:current};
   const result=retainDraft('paused');refocus();return result;
  }
  if(!pending)return write(unsaved,true);
  const job=pending;pending=null;
  const result=write(job.snapshot);
  for(const resolve of job.waiters)resolve(result);
  return result;
 }
 function drop(reason){if(timer){clearTimeout(timer);timer=null}if(!pending)return;const job=pending;pending=null;for(const resolve of job.waiters)resolve({ok:false,reason})}
 function save(snapshot){
  if(erased)return Promise.resolve({ok:false,reason:'erased'});
  if(paused)return Promise.resolve({ok:false,reason:'paused'});
  if(follower)return Promise.resolve({ok:false,reason:'follower'});
  // Copy now so later in-place edits cannot change what this call saves.
  let copy;try{copy=JSON.parse(JSON.stringify(snapshot))}catch{notifyFailure();return Promise.resolve({ok:false,reason:'serialize'})}
  return new Promise(resolve=>{
   if(pending){pending.snapshot=copy;pending.waiters.push(resolve)}
   else pending={snapshot:copy,waiters:[resolve]};
   if(timer)clearTimeout(timer);
   timer=setTimeout(flush,DELAY);
   paint();
  });
 }
 function stateLabel(){
  if(erased)return word('ДАННЫЕ СТЁРТЫ','DATA ERASED');
  if(paused)return word('РЕДАКТИРОВАНИЕ ПРИОСТАНОВЛЕНО','EDITING PAUSED');
  if(follower)return word('ТОЛЬКО ПРОСМОТР: ОТКРЫТО В ДРУГОЙ ВКЛАДКЕ','VIEW ONLY: OPEN IN ANOTHER TAB');
  if(failed)return word('ОШИБКА СОХРАНЕНИЯ','SAVE FAILED');
  if(pending)return word('СОХРАНЕНИЕ…','SAVING…');
  return word('СОХРАНЕНО В БРАУЗЕРЕ','SAVED IN BROWSER');
 }
 function download(raw,name){
  try{
   const blob=new Blob([raw],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{}
 }
 // Set-aside copies: unreadable archives and the snapshot taken before a full restore.
 function copyKind(k){if(k===RECOVERY_KEY)return {kind:'recovery',at:null};for(const [prefix,kind] of [[RECOVERY_KEY+':','recovery'],[BEFORE_RESTORE_KEY+':','before-restore'],[OTHER_TAB_KEY+':','other-tab']])if(typeof k==='string'&&k.startsWith(prefix)){const at=Number(k.slice(prefix.length));return {kind,at:Number.isSafeInteger(at)&&at>0?at:null}}return null}
 function copies(){
  const out=[];
  try{const ls=global.localStorage;for(let i=0;i<ls.length;i++){const id=ls.key(i),info=copyKind(id);if(!info)continue;const raw=ls.getItem(id);if(typeof raw==='string')out.push({id,...info,size:raw.length})}}catch{}
  return out.sort((a,b)=>(b.at||0)-(a.at||0));
 }
 function readCopy(id){if(!copyKind(id))return null;try{return global.localStorage.getItem(id)}catch{return null}}
 function removeCopy(id){if(!copyKind(id))return false;try{global.localStorage.removeItem(id);return true}catch{return false}}
 // A key newer than every copy of this kind (also when several are made within one millisecond or older ones were just removed),
 // so the order of the copies by their number is the order they were made in.
 function freeKey(prefix){let at=Date.now();for(const c of copies())if(c.id.startsWith(prefix+':')&&c.at!==null&&c.at>=at)at=c.at+1;while(readCopy(prefix+':'+at)!==null)at++;return prefix+':'+at}
 // Returns the new copy's id, or false when the browser has no room for it. An older snapshot stays next to the new one until the
 // caller has written the replacement and calls dropOlderBeforeRestore: a restore that does not fit must not cost the snapshot
 // the user already had.
 function keepBeforeRestore(raw){
  if(typeof raw!=='string')return false;
  const id=freeKey(BEFORE_RESTORE_KEY);
  try{global.localStorage.setItem(id,raw)}catch{return false}
  return id;
 }
 function dropOlderBeforeRestore(id){
  if(copyKind(id)?.kind!=='before-restore'||readCopy(id)===null)return;
  for(const c of copies())if(c.kind==='before-restore'&&c.id!==id)removeCopy(c.id);
 }
 // True when `chars` more characters fit in the browser right now.
 function hasRoom(chars){
  const probe=KEY+':probe',n=Math.max(0,Math.ceil(Number(chars)||0));
  try{global.localStorage.setItem(probe,'x'.repeat(n));global.localStorage.removeItem(probe);return true}
  catch{try{global.localStorage.removeItem(probe)}catch{}return false}
 }
 // The edit this tab was about to write when another tab replaced the data: kept next to the other set-aside copies, so it can
 // still be read, downloaded and added back. Only prune once the new copy has actually made it to disk.
 function keepEdit(external){
  const snapshot=pending?.snapshot||unsaved;
  if(!snapshot)return;
  const raw=JSON.stringify(snapshot);
  if(raw===external)return;
  const id=freeKey(OTHER_TAB_KEY);
  try{global.localStorage.setItem(id,raw)}
  catch{memoryCopies.set(String(++nextEdit),raw);notice=null;return}
  const old=copies().filter(c=>c.kind==='other-tab'&&c.id!==id);
  let pushed=false;
  for(const c of old.slice(MAX_OTHER_TAB-1))if(removeCopy(c.id))pushed=true;
  notice={kind:'other-tab',id,pushed};
  try{options.onSetAside?.(id)}catch{}
 }
 function setAside(){
  // Never overwrite unreadable data silently: keep every distinct unreadable copy, within a bounded count and size.
  if(!issue||kind()!=='unreadable'||typeof issue.raw!=='string')return true;
  const kept=copies().filter(c=>c.kind==='recovery'),same=kept.find(c=>readCopy(c.id)===issue.raw);
  if(same){issue.copy=same.id;return true}
  if(kept.length>=MAX_COPIES||kept.reduce((n,c)=>n+c.size,0)+issue.raw.length>MAX_COPY_CHARS)return false;
  const id=freeKey(RECOVERY_KEY);
  try{global.localStorage.setItem(id,issue.raw);issue.copy=id;return true}catch{return false}
 }
 function partList(){
  const s=issue?.summary||{},names=list=>list.length?' — '+list.slice(0,3).map(n=>word('«'+(n||'без имени')+'»','“'+(n||'unnamed')+'”')).join(', ')+(list.length>3?'…':''):'',parts=[];
  if(s.characters?.length)parts.push(word('персонажи','characters')+': '+s.characters.length+names(s.characters));
  if(s.campaigns?.length)parts.push(word('кампании','campaigns')+': '+s.campaigns.length+names(s.campaigns));
  if(s.sections)parts.push(word('другие разделы','other sections')+': '+s.sections);
  return parts.join('; ');
 }
 function message(){
  if(kind()==='replacement')return word('Другая вкладка изменила архив. Прочитать его не удалось. Редактирование приостановлено. Скачайте обе версии перед обновлением страницы.','Another tab changed the archive. The new file could not be read. Editing is paused. Download both versions before reloading.');
  if(kind()==='newer')return word('Данные в этом браузере сохранены более новой версией приложения. Чтобы ничего не потерять, редактирование приостановлено — обновите страницу.','The data in this browser was saved by a newer version of the app. Editing is paused so nothing is lost — reload the page.');
  if(kind()==='partial')return word(`Часть сохранённых данных не читается (${partList()}). Всё остальное открыто. Нечитаемые записи отложены без изменений — они на странице «Персонажи», в разделе «Корзина и отложенные данные».`,`Some saved data could not be read (${partList()}). Everything else is open. The unreadable records were set aside unchanged — see Bin and set-aside data on the Characters page.`);
  if(paused)return word('Сохранённые в браузере данные не распознаны, а отложить их копию не удалось: не хватает места или уже хранится 5 отложенных копий. Редактирование приостановлено. Скачайте исходный файл, затем начните заново.','Saved browser data could not be read and could not be set aside: storage is full or 5 set-aside copies are already kept. Editing is paused. Download the original, then start fresh.');
  return word('Сохранённые в браузере данные не распознаны. Исходная копия отложена в резерв в этом браузере — её можно скачать сейчас или позже на странице «Персонажи», в разделе «Корзина и отложенные данные».','Saved browser data could not be read. The original copy was set aside in this browser — download it now or later from Bin and set-aside data on the Characters page.');
 }
 function noticeMessage(){
  if(!notice)return '';
  const more=notice.pushed?word(' Самая старая из прежних копий «изменено в другой вкладке» удалена: хранится не больше трёх.',' The oldest earlier «changed in another tab» copy was removed: at most three are kept.'):'';
  return word('Изменено в другой вкладке. Ваша последняя правка здесь не успела сохраниться и могла пропасть, поэтому её копию мы отложили. Скачайте её сейчас или найдите позже на странице «Персонажи», в разделе «Корзина и отложенные данные».','Changed in another tab. Your last edit here had not been saved yet and could be lost, so a copy of it was set aside. Download it now or find it later on the Characters page, under Bin and set-aside data.')+more;
 }
 function followerMessage(){return word('Приложение уже открыто в другой вкладке, поэтому здесь можно только смотреть: правки сохраняет та вкладка. Закройте её или нажмите «Открыть здесь» — тогда править можно будет в этой вкладке, а в другой останется просмотр.','The app is already open in another tab, so this one is view only: that tab saves the edits. Close it, or press “Open here” — then you can edit in this tab and the other one becomes view only.')}
 function extraPanels(){
  let html='';
  if(unsaved){
   const text=paused?word('Ваши изменения остались в этой вкладке.','Your changes are still in this tab.'):word('Не удалось сохранить изменения в браузере. Скачайте их в файл перед закрытием вкладки. Проверьте доступ к хранилищу и свободное место.','The browser could not save your changes. Download them before closing this tab. Check storage permissions and free space.');
   const retry=paused?'':`<button type="button" class="btn ghost" data-store-action="retry-save">${word('Повторить сохранение','Retry save')}</button>`;
   html+=`<div class="store-issue store-unsaved" role="alert"><p>${text}</p><div class="store-issue-actions"><button type="button" class="btn primary" data-store-action="download-unsaved">${word('Скачать изменения','Download changes')}</button>${retry}</div></div>`;
  }
  if(notice)html+=`<div class="store-issue store-other-tab" role="status"><p>${esc(noticeMessage())}</p><div class="store-issue-actions"><button type="button" class="btn ghost" data-store-action="download-notice">${word('Скачать копию правки','Download the edit')}</button><button type="button" class="btn primary" data-store-action="dismiss-notice">${word('Понятно','Got it')}</button></div></div>`;
  if(memoryCopies.size){
   const text=word('Изменено в другой вкладке. Для копий ваших правок не хватает места. Скачайте нужные версии перед закрытием вкладки.','Changed in another tab. There is no room for copies of your edits. Download the versions you need before closing this tab.');
   const actions=Array.from(memoryCopies.keys(),id=>{
    const n=memoryCopies.size>1?word(' №',' #')+id:'';
    return `<div class="store-issue-actions"><button type="button" class="btn primary" data-store-action="download-conflict" data-store-edit="${id}">${word('Скачать копию правки','Download the edit')+n}</button><button type="button" class="btn ghost" data-store-action="dismiss-notice" data-store-edit="${id}">${word('Отбросить правку','Discard edit')+n}</button></div>`;
   }).join('');
   html+=`<div class="store-issue store-other-tab" role="alert"><p>${text}</p>${actions}</div>`;
  }
  if(follower)html+=`<div class="store-issue store-follower" role="status"><p>${esc(followerMessage())}</p><div class="store-issue-actions"><button type="button" class="btn primary" data-store-action="take-over">${word('Открыть здесь','Open here')}</button></div></div>`;
  return html;
 }
 function paint(){
  const label=document.querySelector('[data-app-save-status]');if(label)label.textContent=stateLabel();
  if(app){app.inert=!started||paused||erased;app.setAttribute('aria-busy',String(!started))}
  if(!status)return;
  if(erased){status.hidden=false;status.innerHTML=`<div class="store-issue store-erased" role="alert"><p>${esc(word('Данные стёрты в другой вкладке — обновите страницу.','Data was erased in another tab — reload the page.'))}</p><div class="store-issue-actions"><button type="button" class="btn primary" data-store-action="reload">${word('Обновить страницу','Reload page')}</button></div></div>`;return}
  if(!issue){const extra=extraPanels();status.hidden=!extra;if(status.innerHTML!==extra)status.innerHTML=extra;return}
  status.hidden=false;
  const replacement=kind()==='replacement';
  const labelFile=replacement?word('Скачать архив другой вкладки','Download the other tab’s archive'):word('Скачать исходные данные','Download original data');
  const downloadButton=`<button type="button" class="btn ghost" data-store-action="download-issue">${labelFile}</button>`;
  const actions=kind()==='newer'||replacement?`${downloadButton}<button type="button" class="btn primary" data-store-action="reload">${word('Обновить страницу','Reload page')}</button>`:paused?`${downloadButton}<button type="button" class="btn primary" data-store-action="reset">${word('Начать заново','Start fresh')}</button>`:`${downloadButton}<button type="button" class="btn ghost" data-store-action="dismiss">${word('Скрыть','Dismiss')}</button>`;
  status.innerHTML=`<div class="store-issue" role="alert"><p>${esc(message())}</p><div class="store-issue-actions">${actions}</div></div>`+extraPanels();
 }
 // Focus must not fall to the page when the button that was pressed goes away with its panel.
 function refocus(){try{const next=status?.querySelector?.('button');if(next){next.focus();return}const h=document.querySelector('h1')||document.querySelector('main');if(h){if(!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');h.focus()}}catch{}}
 function onStatusClick(e){
  const button=e.target.closest?.('[data-store-action]');if(!button)return;
  const action=button.dataset.storeAction;
  if(action==='download-issue'&&issue)download(issue.raw??'',`nightcity-red-original-${new Date().toISOString().slice(0,10)}.json`);
  if(action==='dismiss'){issue=null;paint()}
  const edit=button.dataset.storeEdit??(!notice&&memoryCopies.size===1?memoryCopies.keys().next().value:null);
  if(action==='dismiss-notice'){if(edit)memoryCopies.delete(edit);else notice=null;paint();refocus()}
  if(action==='download-conflict'&&memoryCopies.has(edit))download(memoryCopies.get(edit),`nightcity-red-other-tab-${new Date().toISOString().slice(0,10)}-${edit}.json`);
  if(action==='download-unsaved'&&unsaved)download(JSON.stringify(pending?.snapshot||unsaved),`nightcity-red-unsaved-${new Date().toISOString().slice(0,10)}.json`);
  if(action==='retry-save'&&unsaved&&!paused){const quiet=!pending;if(flush().ok||!unsaved||paused)refocus();else if(quiet)notifyFailure()}
  if(action==='download-notice'&&notice?.id){const raw=readCopy(notice.id);if(raw!==null)download(raw,`nightcity-red-other-tab-${new Date().toISOString().slice(0,10)}.json`)}
  if(action==='take-over')takeOver();
  if(action==='reload'){
   if((unsaved||memoryCopies.size)&&!global.confirm(word('При обновлении страницы несохранённые правки пропадут. Вы скачали нужные версии и готовы продолжить?','Reloading will discard unsaved edits. Have you downloaded the versions you need and are you ready to continue?')))return;
   try{global.location.reload()}catch{}
  }
  if(action==='reset'&&paused&&!follower&&kind()==='unreadable'&&issue){
   if(!global.confirm(word('Заменить нераспознанные данные пустым архивом? Скачайте исходный файл заранее.','Replace the unreadable data with an empty archive? Download the original first.')))return;
   try{
    // Another tab may have recovered the archive while this question was open.
    if(global.localStorage.getItem(KEY)!==issue.raw){global.location.reload();return}
    global.localStorage.removeItem(KEY);
   }catch{notifyFailure();return}
   paused=false;issue=null;unsaved=null;failed=false;lastWritten=null;
   paint();
   options.onScopeChange?.(SCOPE);
  }
 }
 function onStorage(e){
  if(e.storageArea&&e.storageArea!==global.localStorage)return;
  // The archive key was removed (or the whole storage cleared) in another tab: that is an erase, never an edit to follow.
  if((e.key===KEY&&e.newValue===null)||e.key===null){if(!issue||kind()!=='newer')markErased();return}
  if(e.key!==KEY||e.newValue===null)return;
  if(erased)return;
  takeExternal(e.newValue);
 }
 // The data was written by another tab: this tab shows it. An edit this tab had queued is not simply discarded: it is set aside.
 function takeExternal(raw){
  if(paused||typeof raw!=='string'||raw===lastWritten)return;
  let next;try{next=JSON.parse(raw)}catch{return}
  // A newer app version in another tab wrote this: stop writing here so this tab cannot overwrite it with older data.
  if(options.isNewer?.(next)){keepEdit(raw);drop('paused');unsaved=null;failed=false;paused=true;issue={kind:'newer',raw};paint();refocus();return true}
  if(!options.validate||!options.validate(next))return;
  keepEdit(raw);
  drop('replaced');unsaved=null;failed=false;
  lastWritten=raw;
  try{options.apply(next);options.onExternalChange?.()}catch{}
  paint();
  return true;
 }
 /* One tab writes at a time. The first tab takes a lock that lives as long as the page; the others wait for it and meanwhile
    only show the data (they follow what the writing tab saves). When the writing tab closes, the next one takes over and first
    reads what was saved. «Открыть здесь» takes the lock from the other tab on purpose. Where Web Locks do not exist nothing changes. */
 let closed=false,releaseLock=null;
 const locks=()=>closed?null:options.locks||global.navigator?.locks||null;
 function onPageHide(event){
  flush();
  if(event?.persisted!==false)return; // A page in the back/forward cache can still return.
  // WebKit can reject a lock after navigation, when window already points at the next document.
  // Stop this page's callbacks before releasing its lock so they cannot render or queue again.
  closed=true;
  releaseLock?.();
  releaseLock=null;
 }
 function becomeLeader(){
  leader=true;
  if(!follower)return;
  follower=false;
  try{const raw=global.localStorage.getItem(KEY);if(raw!==null)takeExternal(raw)}catch{}
  options.onScopeChange?.(SCOPE);paint();refocus();
 }
 function becomeFollower(){
  leader=false;
  if(!follower){
   follower=true;
   // Cover both the initial lock race and an unsuccessful flush when another tab takes the lock.
   let current=null;try{current=global.localStorage.getItem(KEY)}catch{}
   keepEdit(current);drop('follower');unsaved=null;failed=false;
   options.onScopeChange?.(null);paint();
  }
  waitForLock();
 }
 function hold(lock){if(closed||!lock)return undefined;becomeLeader();return new Promise(resolve=>{releaseLock=resolve})}
 function lost(error){
  // The lock was taken from this tab by «Открыть здесь» in another: what is queued here goes out first, then this tab only shows.
  if(closed||!started||!(error&&error.name==='AbortError'))return;
  flush();becomeFollower();
 }
 function waitForLock(){
  const l=locks();if(!l||queued)return;
  queued=true;
  try{Promise.resolve(l.request(LOCK_NAME,lock=>{queued=false;return hold(lock)})).catch(e=>{queued=false;lost(e)})}catch{queued=false}
 }
 function claimLeadership(){
  const l=locks();if(!l||typeof l.request!=='function')return;
  const attempt=left=>{
   if(closed)return;
   try{Promise.resolve(l.request(LOCK_NAME,{ifAvailable:true},lock=>{
    if(closed)return;
    if(!lock){if(left>0)setTimeout(()=>attempt(left-1),LOCK_RETRY);else becomeFollower();return undefined}
    return hold(lock);
   })).catch(lost)}catch{}
  };
  // A reload hands the lock over a moment late: ask again once before calling this tab a follower.
  attempt(1);
 }
 function takeOver(){
  const l=locks();if(!l||!follower)return;
  try{Promise.resolve(l.request(LOCK_NAME,{steal:true},lock=>hold(lock))).catch(lost)}catch{}
 }
 // Ask the browser not to evict this site's storage; Safari and Chrome may still decline for a site that is not installed.
 function checkPersistence(){
  let answer;
  try{
   const s=global.navigator?.storage;
   if(!s?.persist){persistence='unsupported';answer=Promise.resolve()}
   else{persistence='pending';answer=Promise.resolve(s.persisted?s.persisted():false).then(p=>p||(!closed&&s.persist())).then(p=>{persistence=p===true?'granted':'denied'},()=>{persistence='denied'})}
  }catch{persistence='unsupported';answer=Promise.resolve()}
  answer.then(()=>{if(closed)return;try{options.onPersistence?.(persistence)}catch{}});
 }
 function start(){
  if(started)return;
  started=true;
  try{lastWritten=global.localStorage.getItem(KEY)}catch{}
  if(issue&&(kind()==='newer'||!setAside()))paused=true;
  status?.addEventListener('click',onStatusClick);
  global.addEventListener?.('storage',onStorage);
  global.addEventListener?.('pagehide',onPageHide);
  global.document?.addEventListener?.('visibilitychange',()=>{if(global.document.visibilityState==='hidden')flush()});
  checkPersistence();
  paint();
  options.onScopeChange?.(SCOPE);
  claimLeadership();
 }
 return {
  start,save,flush,forget,stateLabel,download,copies,readCopy,removeCopy,keepBeforeRestore,dropOlderBeforeRestore,hasRoom,
  canEdit:()=>started&&!paused&&!follower&&!erased,
  getScope:()=>started&&!paused&&!follower&&!erased?SCOPE:null,
  isFollower:()=>follower,
  halt:markErased,
  isErased:()=>erased,
  takeOver,
  notice:()=>notice?{...notice}:memoryCopies.size?{kind:'other-tab',id:'',pushed:false}:null,
  hasDraft:()=>false,
  hasQueued(){flush();return !!(pending||unsaved)},
  refreshLanguage(){paint()},
  persistence:()=>persistence,
  markBackup(){try{global.localStorage.setItem(BACKUP_AT_KEY,new Date().toISOString())}catch{}},
  lastBackup(){try{return global.localStorage.getItem(BACKUP_AT_KEY)}catch{return null}},
 };
}
global.LocalStore={create,KEY,OTHER_TAB_KEY,LOCK_NAME};
})(typeof window!=='undefined'?window:globalThis);

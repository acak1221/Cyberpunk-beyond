/* «More»: a sheet with grouped icon tiles for every section, opened by the last button of the phone bottom bar and by the
   hamburger on a phone. It does not keep a list of its own: the tiles are read from the section menu the app has just drawn
   (so the role, the groups and the markers always agree), and the sheet is drawn again after every page redraw while it is open.
   A labelled dialog: Tab stays inside, Escape and the backdrop close it, the focus returns to the button that opened it. */
(function(global){
'use strict';
const doc=global.document;
const T={
 ru:{title:'Все разделы',close:'Закрыть',settings:'Настройки',app:'Приложение'},
 en:{title:'All sections',close:'Close',settings:'Settings',app:'App'}
};
const L=lang=>lang==='en'?'en':'ru';
const t=(lang,key)=>T[L(lang)][key];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const VIEW=/^[a-z][a-z-]{0,30}$/;
const FOCUSABLE='button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/* groups: [{label, items:[{view, label, icon, extra, active}]}]. Pure: used by the tests. `icon` and `extra` are markup the
   app drew itself (an inline SVG, a «new» dot); everything else is escaped. Items with a view that is not a plain route name are dropped. */
function build(groups,{lang='ru',role=''}={}){
 const body=(Array.isArray(groups)?groups:[]).map(g=>{
  const items=(Array.isArray(g?.items)?g.items:[]).filter(i=>i&&VIEW.test(String(i.view||''))&&String(i.label||'').trim());
  if(!items.length)return '';
  return `<section class="more-group"><h3>${esc(g.label||'')}</h3><div class="more-grid">${items.map(i=>`<button type="button" class="more-tile${i.active?' active':''}" data-more-view="${esc(i.view)}"${i.active?' aria-current="page"':''}><span class="more-icon" aria-hidden="true">${i.icon||''}</span><span class="more-label">${esc(i.label)}</span>${i.extra||''}</button>`).join('')}</div></section>`;
 }).join('');
 // The tiles already give keyboard access to every row. Keep the scrolling
 // container itself out of the Tab sequence, including in Firefox.
 return `<div class="more-handle" aria-hidden="true"></div><div class="more-head"><h2 id="more-sheet-title">${esc(t(lang,'title'))}</h2><button type="button" class="more-close" data-more-close aria-label="${esc(t(lang,'close'))}">✕</button></div><div class="more-body" tabindex="-1">${body}${role||''}</div>`;
}
// Reads the section menu the app drew: group labels, nav items, the settings item.
function read(root,lang){
 const side=root?.querySelector?.('#app-sidebar');if(!side)return [];
 const groups=[];let cur=null;
 for(const el of side.querySelectorAll('.nav-group-label, .nav-item')){
  if(el.classList.contains('nav-group-label')){cur={label:el.textContent.trim(),items:[]};groups.push(cur);continue}
  const view=el.dataset?.view;if(!view)continue;
  const text=el.querySelector('.nav-text')?.textContent?.trim()||el.getAttribute('title')||'';
  const extra=[...el.children].filter(c=>!c.classList.contains('nav-icon')&&!c.classList.contains('nav-text')&&!c.classList.contains('nav-arrow')).map(c=>c.outerHTML).join('');
  const item={view,label:text,icon:el.querySelector('.nav-icon')?.innerHTML||'',extra,active:el.classList.contains('active')};
  if(el.classList.contains('drawer-settings')){
   const app=groups.find(g=>g.label===t(lang,'app'));
   if(app)app.items.push(item);else groups.push({label:t(lang,'settings'),items:[item]});
   continue;
  }
  (cur||(cur={label:'',items:[]},groups.push(cur),cur)).items.push(item);
 }
 return groups;
}

let sheet=null,backdrop=null,opener=null,appEl=null,lastMarkup='';
const lang=()=>{try{return global.App?.lang?.()==='en'?'en':'ru'}catch{return 'ru'}};
const isOpen=()=>!!sheet;
function syncButtons(){
 const open=isOpen();
 for(const b of doc.querySelectorAll('[data-shell="menu"]')){
  b.setAttribute('aria-expanded',String(open));
  b.setAttribute('aria-haspopup','dialog');
  if(open)b.setAttribute('aria-controls','more-sheet');else b.removeAttribute('aria-controls');
 }
}
// The sheet scrolls independently. preventScroll keeps the page in place,
// but by itself would focus a tile below the fold or a role switch out of sight.
function reveal(node){
 const body=sheet?.querySelector('.more-body');
 if(!node||!body?.contains(node))return;
 const box=body.getBoundingClientRect(),r=node.getBoundingClientRect();
 if(r.top<box.top)body.scrollTop+=r.top-box.top;
 else if(r.bottom>box.bottom)body.scrollTop+=r.bottom-box.bottom;
}
function focusInside(node){
 node?.focus?.({preventScroll:true});
 reveal(node);
}
function initial(){return sheet.querySelector('.more-tile.active')||sheet.querySelector('.more-tile')||sheet.querySelector('[data-more-close]')}
function available(node){
 return !!node&&node!==doc.body&&node.isConnected!==false&&!node.disabled&&!node.hidden&&(!node.getClientRects||node.getClientRects().length>0);
}
function draw(){
 const l=lang(),role=global.RoleMode?.switchHTML?.(l)||'';
 const markup=build(read(doc,l),{lang:l,role});
 // A room update can redraw the page while someone is scrolling the menu.
 // Leave the actual controls, focus and scroll untouched if nothing changed.
 if(lastMarkup===markup)return false;
 sheet.innerHTML=markup;lastMarkup=markup;
 return true;
}
function open(trigger){
 if(sheet||!doc?.body)return false;
 const a=trigger||doc.activeElement;opener=a&&a!==doc.body?a:null;
 backdrop=doc.createElement('div');backdrop.className='more-backdrop';backdrop.setAttribute('data-more-close','');
 sheet=doc.createElement('div');sheet.id='more-sheet';sheet.className='more-sheet';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','more-sheet-title');
 // Native Tab scrolling can leave half a row clipped when moving upwards.
 // Keep the browser's focus order and scroll only the missing part of the tile.
 sheet.addEventListener?.('focusin',e=>{if(e.target.matches?.(':focus-visible'))reveal(e.target)});
 draw();
 doc.body.append(backdrop,sheet);
 appEl=doc.querySelector('#app');if(appEl)appEl.inert=true;
 doc.documentElement.classList.add('more-open');syncButtons();
 focusInside(initial());
 return true;
}
function close({restore=true}={}){
 if(!sheet)return false;
 const s=sheet,b=backdrop,back=opener,app=appEl;sheet=null;backdrop=null;opener=null;appEl=null;lastMarkup='';
 try{s.remove();b?.remove()}catch{}
 try{if(app)app.inert=false}catch{}
 doc.documentElement.classList.remove('more-open');syncButtons();
 if(restore){
  // A redraw replaces the opener. After rotating to a wide layout both phone
  // buttons may still be connected but hidden, so return to the content.
  const top=doc.querySelector('.menu-toggle'),bottom=doc.querySelector('.bottom-nav [data-shell="menu"]');
  const buttons=back?.classList?.contains('menu-toggle')?[back,top,bottom]:[back,bottom,top];
  const target=buttons.find(available)||doc.querySelector('#main-content');
  try{target?.focus?.({preventScroll:true})}catch{}
 }
 return true;
}
function toggle(trigger){return sheet?close():open(trigger)}
// The page was drawn again while the sheet is open (the role changed): the tiles follow, the focus stays on the same control.
function refresh(){
 if(!sheet)return false;
 const scroll=sheet.querySelector('.more-body')?.scrollTop||0;
 const was=doc.activeElement,key=was&&sheet.contains(was)?(was.dataset?.moreView?`[data-more-view="${was.dataset.moreView}"]`:was.dataset?.roleSet?`[data-role-set="${was.dataset.roleSet}"]`:was.hasAttribute?.('data-more-close')?'[data-more-close]':''):'';
 appEl=doc.querySelector('#app')||appEl;if(appEl)appEl.inert=true;
 if(!draw())return true;
 const body=sheet.querySelector('.more-body');if(body)body.scrollTop=scroll;
 if(key)focusInside(sheet.querySelector(key)||initial());
 return true;
}
function go(view){
 if(!VIEW.test(String(view||'')))return false;
 close({restore:false});
 const ok=(global.App?.navigate||global.App?.setView)?.call(global.App,view)===true;
 try{const a=doc.activeElement;if(!a||a===doc.body)doc.querySelector('#main-content')?.focus?.({preventScroll:true})}catch{}
 return ok;
}
function trap(e){
 if(!sheet)return false;
 if(e.key==='Escape'){e.preventDefault?.();close();return true}
 if(e.key!=='Tab')return false;
 const items=[...sheet.querySelectorAll(FOCUSABLE)].filter(x=>!x.hidden&&(typeof x.getClientRects!=='function'||x.getClientRects().length>0));
 if(!items.length)return false;
 const first=items[0],last=items[items.length-1],cur=doc.activeElement;
 if(!sheet.contains(cur)||(e.shiftKey&&cur===first)){e.preventDefault?.();focusInside(e.shiftKey?last:first);return true}
 if(!e.shiftKey&&cur===last){e.preventDefault?.();focusInside(first);return true}
 return false;
}
if(doc?.addEventListener){
 doc.addEventListener('keydown',e=>{trap(e)},true);
 doc.addEventListener('click',e=>{
  if(!sheet)return;
  const tile=e.target?.closest?.('[data-more-view]');
  if(tile&&sheet.contains(tile)){e.preventDefault?.();go(tile.dataset.moreView);return}
  if(e.target?.closest?.('[data-more-close]'))close();
 });
 global.addEventListener?.('popstate',()=>close({restore:false}));
 global.addEventListener?.('resize',()=>{if(sheet)reveal(doc.activeElement)});
}
global.MoreSheet={build,read,open,close,toggle,refresh,isOpen,syncButtons,go,trap};
})(typeof window!=='undefined'?window:globalThis);

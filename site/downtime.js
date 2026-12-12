// Downtime: the small things done between sessions, without retyping numbers by hand.
//  - «Начало сессии»: a chip in the sheet header that refills LUCK and clears the one-roll leftovers.
//  - Jump links at the top of the long «Персонаж» / «Жизнь» tab.
//  - A pay button for the medical page (hospital, therapy): the sum leaves the patient's cash through Wallet.
// The module keeps no data of its own: money is Wallet (wallet.js), LUCK is character.extra.luck.
// app.js calls handle() for clicks on [data-dt] and saves / re-renders the way it does for the other tools.
(function () {
  'use strict';

  const W = {
    ru: {
      session: 'Начало сессии', sessionHint: 'Начало сессии: восстановить LUCK, сбросить модификатор следующего броска и начать новый бой Solo',sessionFight: 'новый бой для Solo',
      sessionDone: 'Начало сессии: LUCK', sessionMod: 'модификатор броска сброшен', sessionNothing: 'LUCK уже полная, сбрасывать нечего',
      undo: 'Отменить', sessionUndone: 'Начало сессии отменено: LUCK', stale: 'Данные изменились. Повторите действие.',
      nav: 'Быстрый переход по вкладке', calendar: 'Дата игры', money: 'Деньги', ip: 'Опыт (IP)', drugs: 'Вещества', hustle: 'Заработок', living: 'Жильё и образ жизни', story: 'История', notes: 'Заметки',
      cash: 'На счету', pay: 'Оплатить', payAgain: 'Оплатить ещё раз', short: 'Не хватает', paid: 'Списано', left: 'осталось', refund: 'Возврат', refunded: 'Платёж отменён, деньги возвращены',
      noCash: 'На листе не указаны деньги.', doctor: 'Материалы врача', failed: 'Платёж не выполнен, ничего не списано.',
      budget: 'Бюджет', monthly: 'Расчёт на месяц', due: 'К оплате', planned: 'Расходы', balance: 'Останется',
      rent: 'Жильё', lifestyle: 'Образ жизни', wallet: 'Кошелёк', first: 'К платежам за', settled: 'Нет долга',
      projection: 'Включая', pending: 'Заработок ещё не зачислен',
      estimate: 'Учтены только неоплаченные расходы по выбранным ценам. Деньги остаются в кошельке до оплаты.',
      noMonth: 'Укажите дату игры или месяц в разделе «Жильё и образ жизни», чтобы учесть оплату.',
      tryCost: 'Разовый расход, eb', tryHint: 'Проверить, хватит ли денег. С листа ничего не спишется.',
      badCost: 'Введите целую сумму от 0 до 999 999 999 eb.',
    },
    en: {
      session: 'Start of session', sessionHint: 'Start of session: refill LUCK, clear the next-roll modifier and start a new Solo fight',sessionFight: 'new Solo fight',
      sessionDone: 'Start of session: LUCK', sessionMod: 'roll modifier cleared', sessionNothing: 'LUCK is already full, nothing to clear',
      undo: 'Undo', sessionUndone: 'Start of session undone: LUCK', stale: 'Data changed. Please retry.',
      nav: 'Jump within the tab', calendar: 'Game date', money: 'Cash', ip: 'Experience (IP)', drugs: 'Substances', hustle: 'Hustle', living: 'Lifestyle & housing', story: 'History', notes: 'Notes',
      cash: 'Cash,', pay: 'Pay', payAgain: 'Pay again', short: 'Short by', paid: 'Paid', left: 'left', refund: 'Refund', refunded: 'Payment reversed, the money is back',
      noCash: 'The sheet has no cash value.', doctor: "Doctor's materials", failed: 'The payment was not made and nothing was spent.',
      budget: 'Budget', monthly: 'Monthly estimate', due: 'Due', planned: 'Expenses', balance: 'Left over',
      rent: 'Housing', lifestyle: 'Lifestyle', wallet: 'Wallet', first: 'View bills for', settled: 'Nothing due',
      projection: 'Including', pending: 'Hustle income not yet credited',
      estimate: 'Only unpaid expenses at the selected rates count. Cash stays in your wallet until you pay.',
      noMonth: 'Set a game date or a month in Lifestyle & housing to include your payments.',
      tryCost: 'One-off expense, eb', tryHint: 'Check what you can afford without spending any cash.',
      badCost: 'Enter a whole amount from 0 to 999,999,999 eb.',
    },
  };
  const words = lang => W[lang === 'en' ? 'en' : 'ru'];
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const int = (value, min, max) => { const n = Math.trunc(Number(value)); return Math.min(max, Math.max(min, Number.isFinite(n) ? n : 0)); };
  const wallet = () => window.Wallet || null;
  const money = n => wallet()?.format ? wallet().format(n) : String(n);
  const cashOf = c => wallet()?.cash ? wallet().cash(c) : int(c?.extra?.cash, 0, 999999999);

  // ---- Start of session -------------------------------------------------------------------------------------------
  // LUCK comes back to the STAT; LUCK set aside for the next roll and a modifier that is not pinned are cleared.
  // Pure: -> { ok, extra, from, to, modifier, changed, before } and the character is not touched.
  function startSession(c, lang) {
    if (!c || typeof c !== 'object') return { ok: false };
    const x = c.extra && typeof c.extra === 'object' && !Array.isArray(c.extra) ? c.extra : {};
    const to = int(c.stats?.LUCK, 0, 20), from = x.luck === undefined || x.luck === '' ? to : int(x.luck, 0, 20);
    const use = int(x.luckUse, 0, 20), mod = int(x.modifier, -100, 100), clearMod = mod !== 0 && x.modifierHold !== true;
    const before = { luck: x.luck, luckUse: x.luckUse, modifier: x.modifier };
    const extra = { ...x, luck: to, luckUse: 0 };
    if (clearMod) extra.modifier = 0;
    // A saved Solo fight that is under way ends with the session: the next one starts as a new fight.
    let newFight = false;
    try {
      const RP = window.RolePlay, s = RP?.soloRound?.(c, lang);
      if (s) {
        const logged = RP.soloLogged?.(c, lang) || {}, mark = x.soloRound;
        if (s.round > 1 || mark?.spotDone === true || mark?.deflectDone === true || logged.spot === true || logged.deflect === true) {
          extra.soloRound = RP.soloAdvance(c, 'new', lang); before.soloRound = x.soloRound; before.soloRoundTouched = true; newFight = true;
        }
      }
    } catch { /* without RolePlay nothing changes */ }
    return { ok: true, extra, from, to, modifier: clearMod ? mod : 0, changed: from !== to || use !== 0 || clearMod || newFight, before, ...(newFight ? { newFight: true } : {}) };
  }
  // Puts back what startSession() changed. Pure as well.
  function undoSession(c, before) {
    const extra = { ...(c?.extra || {}) };
    for (const key of ['luck', 'luckUse', 'modifier', 'soloRound']) { if (key === 'soloRound' && !before?.soloRoundTouched) continue; if (before?.[key] === undefined) delete extra[key]; else extra[key] = before[key]; }
    return extra;
  }

  let lastSession = null; // { id, before, luck, until } — the undo is offered for a short while
  const UNDO_MS = 20000;
  const canUndoSession = c => !!lastSession && !!c && lastSession.id === c.id && Date.now() < lastSession.until && int(c.extra?.luck, 0, 20) === lastSession.luck;

  function hudChip(c, lang) {
    if (!c) return '';
    const t = words(lang);
    if (canUndoSession(c)) return `<button type="button" class="hud-chip dt-session dt-session-undo" data-dt="session-undo"><span aria-hidden="true">↶</span><small>${esc(t.undo)}</small></button>`;
    return `<button type="button" class="hud-chip dt-session" data-dt="session" title="${esc(t.sessionHint)}" aria-label="${esc(t.sessionHint)}"><span aria-hidden="true">⟳</span><small>${esc(t.session)}</small></button>`;
  }

  // ---- Between-session budget -------------------------------------------------------------------------------------
  // The wallet has already applied settled bills and credited hustles. Never replay its ledger,
  // include creation budgets, or treat pending income as money the player can spend.
  function budget(c) {
    const cash = c?.extra?.cash;
    if (!Number.isSafeInteger(cash) || cash < 0 || cash > (wallet()?.MAX ?? 999999999)) return null;
    const bills = window.LifestyleTools?.monthlyPlan?.(c);
    if (!bills) return null;
    const hustle = window.HustleTools?.state?.(c)?.value?.pending;
    const pending = hustle?.status === 'ready' ? hustle.amount : 0;
    return { ...bills, cash, pending, balance: cash - bills.total, short: Math.max(0, bills.total - cash) };
  }

  const funds = (n, t) => `${n < 0 ? t.short : t.balance} ${money(Math.abs(n))} eb`;
  function checkCost(plan, input, lang) {
    const raw = String(input ?? '').replace(/[\s\u00a0]/g, ''), t = words(lang);
    if (!raw) return t.tryHint;
    if (!plan || !/^\d{1,9}$/.test(raw)) return t.badCost;
    return funds(plan.balance - Number(raw), t);
  }

  function budgetHTML(c, lang) {
    const b = budget(c), t = words(lang);
    if (!b) return '';
    const span = b.first && b.first !== b.period ? b.first + ' … ' + b.period : b.period;
    const label = span ? `${t.budget} · ${span}` : t.monthly;
    const line = (label, amount) => `<div><dt>${esc(label)}</dt><dd>${esc(amount)}</dd></div>`;
    const expense = (label, count, rate) => line(label, count > 0 ? `${count} × ${money(rate)} eb` : t.settled);
    const showWallet = window.Money && c.id;
    const jumps = (b.first ? `<button type="button" data-dt="bill" data-id="${esc(c.id)}" data-period="${esc(b.first)}">${esc(t.first)} ${esc(b.first)} · ${money(b.firstTotal)} eb</button>` : '') +
      (showWallet ? `<button type="button" data-money-open="${esc(c.id)}" aria-haspopup="dialog">${esc(t.wallet)}</button>` : '');
    return `<details class="dt-budget" data-dt-budget="${esc(c.id)}">
      <summary>
        <strong>${esc(label)}</strong>
        <span>${esc(b.dated ? t.due : t.planned)} <b>${money(b.total)} eb</b></span>
        <span${b.short ? ' class="dt-short"' : ''}>${esc(b.short ? t.short : t.balance)} <b>${money(Math.abs(b.balance))} eb</b></span>
      </summary>
      <div class="dt-breakdown">
        <dl>${line(t.wallet, money(b.cash) + ' eb')}${expense(t.rent,b.homeCount,b.homePrice)}${expense(t.lifestyle,b.lifeCount,b.lifePrice)}</dl>
        <p>${esc(b.period ? t.estimate : t.noMonth)}</p>
        ${b.pending ? `<p>${esc(t.pending)} · <b>+${money(b.pending)} eb</b></p>` : ''}
        ${b.nextPeriod ? `<p>${esc(t.projection)} ${b.nextPeriod} (+${money(b.nextTotal)} eb) · <b>${esc(funds(b.balance - b.nextTotal, t))}</b></p>` : ''}
        <div class="dt-trial">
          <label>${esc(t.tryCost)}<input type="text" inputmode="numeric" autocomplete="off" maxlength="15" placeholder="0" data-dt-cost></label>
          <output data-dt-out aria-live="polite">${esc(t.tryHint)}</output>
        </div>
        ${jumps ? `<div class="dt-links">${jumps}</div>` : ''}
      </div>
    </details>`;
  }

  // The estimate is local to the open sheet. It is neither a wallet change nor an entry in the archive.
  const doc = window.document;
  // The manual cash field and lifestyle selects save in place. Keep the preview in sync
  // without rebuilding the sheet or moving the keyboard out of the edited field.
  doc?.addEventListener?.('change', e => {
    const el = e.target;
    if (!el?.isConnected || !el.matches?.('[data-cx-field="cash"], [data-living-period], [data-living-life], [data-living-home]')) return;
    const c = window.App?.active?.(), lang = window.App?.lang?.();
    if (!c) return;
    // SheetTabs refreshes the budget and cash jump on these changes.
    if (el.dataset.cxField === 'cash') {
      const info = doc.querySelector('[data-living-summary]');
      if (info && window.LifestyleTools) info.innerHTML = window.LifestyleTools.summary(c, lang, doc.querySelector('[data-living-period]')?.value);
    } else window.GameCalendar?.refreshDue?.(c, lang);
  });

  // ---- Jump links -------------------------------------------------------------------------------------------------
  // The targets are section ids; sheet-tabs.js already knows which tab owns each one ([data-hud-jump]).
  const JUMPS = [['sheet-calendar', 'calendar'], ['sheet-resources', 'money'], ['sheet-ip', 'ip'], ['sheet-hustle', 'hustle'], ['sheet-living', 'living'], ['sheet-drugs', 'drugs'], ['sheet-lifepath', 'story'], ['sheet-notes', 'notes']];
  function jumpNav(c, lang) {
    if (!c) return '';
    const t = words(lang), date = window.GameCalendar?.short?.(c, lang);
    const buttons = JUMPS.map(([id, key]) => {
      const value = key === 'money' ? money(cashOf(c)) + ' eb' : key === 'calendar' ? date : '';
      return `<button type="button" data-hud-jump="${id}">${esc(t[key])}${value ? ` <b>${esc(value)}</b>` : ''}</button>`;
    }).join('');
    return `<div class="dt-jump">${budgetHTML(c, lang)}<nav class="dt-links" aria-label="${esc(t.nav)}">${buttons}</nav></div>`;
  }

  // ---- Paying from a sheet ----------------------------------------------------------------------------------------
  // payHTML() is called while a page renders; it remembers what the button stands for, so the click charges exactly
  // what was shown. `paid` keeps the last payment of each button for the undo.
  const offers = new Map(), paid = new Map();
  function payHTML(o) {
    const c = o?.character, amount = Math.floor(Number(o?.amount)), key = String(o?.key || '');
    if (!c || typeof c.id !== 'string' || !c.id || !key || !Number.isFinite(amount) || amount <= 0) { offers.delete(key); return ''; }
    const t = words(o.lang), have = cashOf(c), short = Math.max(0, amount - have), done = paid.get(key), mine = done && done.id === c.id ? done : null;
    offers.set(key, { id: c.id, amount, note: String(o.note || '').slice(0, 120) });
    const who = String(c.name || '—');
    return `<div class="dt-pay" data-dt-pay="${esc(key)}">` +
      `<p class="dt-pay-line">${o.role === 'doctor' ? `<span class="dt-pay-role">${esc(t.doctor)}: ${money(amount)} eb</span>` : ''}<span>${esc(t.cash)} ${esc(who)}: <b>${money(have)} eb</b></span>${short ? `<span class="dt-pay-short" role="status">${esc(t.short)} ${money(short)} eb</span>` : ''}</p>` +
      `<div class="dt-pay-actions"><button type="button" class="btn ${mine ? 'ghost' : 'primary'}" data-dt="pay" data-key="${esc(key)}"${short ? ' disabled' : ''}>${esc(mine ? t.payAgain : t.pay)} ${money(amount)} eb</button>` +
      (mine ? `<span class="dt-pay-done" role="status">✓ ${esc(t.paid)} ${money(mine.amount)} eb</span><button type="button" class="btn ghost" data-dt="pay-undo" data-key="${esc(key)}">${esc(t.undo)}</button>` : '') +
      `</div></div>`;
  }

  // -> { handled, dirty?, rerender?, notify? }. ctx: { lang, view, characters, active, isCurrent(character) }
  function handle(event, ctx) {
    const b = event?.type === 'click' ? event.target?.closest?.('[data-dt]') : null;
    if (!b) return { handled: false };
    const t = words(ctx?.lang), kind = b.dataset.dt;
    const current = c => { try { return !!c && typeof ctx.isCurrent === 'function' && ctx.isCurrent(c) === true; } catch { return false; } };
    const refreshLater = () => { try { setTimeout(() => window.SheetTabs?.refreshHud?.(), UNDO_MS + 200); } catch { /* no timers: the chip changes on the next render */ } };

    if (kind === 'bill') {
      const c = ctx?.active, L = window.LifestyleTools, period = b.dataset.period;
      if (ctx?.view !== 'sheet' || !current(c) || b.isConnected === false || c.id !== b.dataset.id ||
          !period || period !== budget(c)?.first) return { handled: true, notify: t.stale };
      const changed = period !== L.view(c).period;
      const field = doc?.querySelector?.('[data-living-period]');
      if (changed && !L.remember(c, { period })) return { handled: true, notify: t.stale };
      // The form asks for the actual payment. This shortcut only fills in the month.
      window.setTimeout?.(() => {
        if (window.App?.active?.() !== c) return;
        doc?.querySelector?.('.dt-jump [data-hud-jump="sheet-living"]')?.click();
        doc?.getElementById?.('sheet-living')?.focus?.({ preventScroll: true });
      }, 0);
      return { handled: true, dirty: changed, rerender: changed || !!field && period !== field.value };
    }
    if (kind === 'session' || kind === 'session-undo') {
      const c = ctx?.active;
      if (ctx?.view !== 'sheet' || !current(c)) return { handled: true, notify: t.stale };
      if (kind === 'session-undo') {
        if (!canUndoSession(c)) { lastSession = null; return { handled: true, rerender: true, notify: t.stale }; }
        const was = int(c.extra?.luck, 0, 20);
        c.extra = undoSession(c, lastSession.before); lastSession = null;
        const now = c.extra.luck === undefined || c.extra.luck === '' ? int(c.stats?.LUCK, 0, 20) : int(c.extra.luck, 0, 20);
        return { handled: true, dirty: true, rerender: true, notify: `${t.sessionUndone} ${was} → ${now}.` };
      }
      const r = startSession(c, ctx?.lang);
      if (!r.ok) return { handled: true, notify: t.stale };
      const cal = window.GameCalendar?.sessionLine ? ' ' + window.GameCalendar.sessionLine(c, ctx?.lang) : '', calendar = !!window.GameCalendar;
      if (!r.changed) return { handled: true, calendar, notify: `${t.sessionNothing} (${r.to} / ${r.to}).${cal}` };
      c.extra = r.extra;
      lastSession = { id: c.id, before: r.before, luck: r.to, until: Date.now() + UNDO_MS }; refreshLater();
      return { handled: true, dirty: true, rerender: true, calendar, notify: `${t.sessionDone} ${r.from} → ${r.to}${r.modifier ? ', ' + t.sessionMod : ''}${r.newFight ? ', ' + t.sessionFight : ''}.${cal}` };
    }

    if (kind === 'pay' || kind === 'pay-undo') {
      if (kind === 'pay' && Number(event?.detail) > 1) return { handled: true }; // second click of a double click: the button under the pointer was just redrawn
      const key = String(b.dataset.key || ''), record = kind === 'pay' ? offers.get(key) : paid.get(key), Wl = wallet();
      const list = Array.isArray(ctx?.characters) ? ctx.characters.filter(x => x && x.id === record?.id) : [];
      const c = list.length === 1 ? list[0] : null;
      if (!record || !Wl || !current(c)) return { handled: true, rerender: true, notify: t.stale };
      if (kind === 'pay-undo') {
        const r = Wl.earn(c, record.amount, `${t.refund}: ${record.note}`);
        if (!r.ok) return { handled: true, notify: t.failed };
        c.extra = r.extra; paid.delete(key);
        return { handled: true, dirty: true, rerender: true, notify: `${t.refunded}: +${money(record.amount)} eb, ${t.left} ${money(r.balance)} eb.` };
      }
      const r = Wl.spend(c, record.amount, record.note);
      if (!r.ok) return { handled: true, rerender: true, notify: r.reason === 'short' ? `${t.short} ${money(r.short)} eb. ${t.failed}` : t.failed };
      c.extra = r.extra; paid.set(key, { ...record });
      return { handled: true, dirty: true, rerender: true, notify: `${t.paid} ${money(record.amount)} eb (${record.note}), ${t.left} ${money(r.balance)} eb.` };
    }
    return { handled: false };
  }

  window.Downtime = { startSession, undoSession, hudChip, jumpNav, payHTML, handle, budget, checkCost, JUMPS, reset() { offers.clear(); paid.clear(); lastSession = null; } };
})();

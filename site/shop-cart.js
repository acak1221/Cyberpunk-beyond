// Shopping cart for the equipment catalog.
//
// Three layers, kept apart so each can be tested alone:
//   1. pure cart logic  - lines, quantities, pricing plan, all-or-nothing checkout;
//   2. HTML builders    - the sticky money bar and the cart panel, as strings;
//   3. a controller     - wires clicks and field changes to the two layers above.
//
// The cart lives in memory and in its own localStorage key (KEY below). It is never part of the
// saved app state, backups or room sync: it only holds catalog ids, quantities and option names,
// and it is sanitized against the catalog every time it is read. Characters are changed in one
// place only, checkout(), and only by a single assignment of a fully staged `extra`.
(function () {
  'use strict';

  const KEY = 'nightcity-red-cart-v1';
  // Carts of the other characters (parked while someone else shops) and who the live cart belongs to.
  const PARK_KEY = 'nightcity-red-carts-v1', OWNER_KEY = 'nightcity-red-cart-owner-v1';
  const MAX_LINES = 50, MAX_QTY = 50;
  const BUDGETS = ['cash', 'gearBudget', 'fashionBudget'];
  const MODES = [...BUDGETS, 'split'];
  const RICH = Number.MAX_SAFE_INTEGER;
  // A price typed on a line and the cart-wide percentage are the player's own numbers, not rules: both are clamped.
  const MAX_PRICE = 100000000, ADJUST_MIN = -100, ADJUST_MAX = 300;
  const fmt = n => (window.Wallet && window.Wallet.format ? window.Wallet.format(n) : String(n));

  const S = {
    ru: {
      split: 'Разделить оплату', shared: 'Несколько бюджетов', splitHelp: 'Сначала расходуется бюджет на одежду и модные импланты. Остальное оплачивается из бюджета на снаряжение, затем из кошелька.',
      splitDone: n => `Покупка на ${fmt(n)} eb добавлена на лист.`, splitTitle: 'Разбивка оплаты', splitLeft: 'Остаток',
      splitShort: n => `Не хватает ${fmt(n)} eb с учётом ограничений бюджетов.`,
      cash: 'Деньги', gearBudget: 'Стартовое снаряжение', fashionBudget: 'Стартовая одежда',
      buyer: 'Покупает', chooseBuyer: 'Выберите персонажа', noBuyerHint: 'Выберите, кто покупает, — здесь появятся его деньги.',
      cart: 'Корзина', cartEmpty: 'Корзина пуста', cartBar: (n, sum) => `Корзина: ${n} · ${fmt(sum)} eb`,
      remains: 'Останется', short: 'Не хватает', payFrom: 'Платить из', notSet: 'не указано', paying: 'оплата отсюда',
      close: 'Закрыть', closeCart: 'Закрыть корзину',
      emptyHelp: 'Корзина пуста. Нажмите «В корзину» на карточке предмета — деньги спишутся только после кнопки «Купить всё».',
      each: 'за шт.', qty: 'Количество', rooms: 'Комнат', less: 'Меньше', more: 'Больше', remove: 'Убрать',
      ammoType: 'Тип боеприпаса', chipType: 'Тип Skill Chip', chooseType: 'Выберите тип', units: 'шт.',
      total: 'Итого', was: 'Сейчас', clear: 'Очистить корзину', buyAll: 'Купить всё',
      review: 'Проверьте покупку', reviewFor: 'Покупатель', back: 'Назад к корзине', pay: sum => `Оплатить ${fmt(sum)} eb`,
      paySummary: (sum, name, was, left) => `Будет списано ${fmt(sum)} eb из бюджета «${name}». Сейчас там ${fmt(was)} eb, останется ${fmt(left)} eb.`,
      reviewNote: 'Предметы появятся в листе персонажа. Покупка не меняет Humanity и ничего не устанавливает.',
      cyberNote: (loss, install) => `Киберимплант. Потеря Humanity при установке: ${loss}${install ? ` · установка: ${install}` : ''}. Покупка Humanity не меняет — установка делается на листе.`,
      chipNote: 'Конкретный навык для чипа укажите на листе вручную.',
      ammoNote: (label, n) => `${label} · ${n} шт.`,
      roomsNote: n => `Комнат: ${n}`,
      added: name => `В корзину: ${name}`, cartOf: name => `Корзина персонажа: ${name}`, addedSet: name => `В корзину: ${name} ×2 (тело и голова)`, oneLocation: 'Одна часть брони закрывает одну часть тела: голову или тело. Для обеих нужны две.', needOption: 'Выберите тип в корзине, иначе позицию нельзя купить.',
      full: 'В корзине уже максимум позиций. Купите или уберите что-нибудь.',
      maxQty: 'Не больше 50 штук одной позиции.',
      empty: 'Корзина пуста.', noBuyer: 'Сначала выберите, кто покупает.',
      badFunds: 'В этом бюджете на листе персонажа нет суммы. Укажите её на листе или выберите другой бюджет.',
      gone: 'Этой позиции больше нет в каталоге. Уберите её из корзины.',
      shortBy: n => `Не хватает ${fmt(n)} eb в выбранном бюджете.`, lineShort: 'На эту позицию денег в выбранном бюджете уже не хватает.',
      stale: 'Цены, корзина или деньги изменились. Проверьте покупку ещё раз.',
      confirmNeeded: 'Сначала подтвердите покупку.', failed: 'Покупка не выполнена, ничего не списано.',
      blocked: 'Покупку нельзя оформить',
      done: (n, sum, name, left) => `Куплено: ${n} поз. на ${fmt(sum)} eb. В бюджете «${name}» осталось ${fmt(left)} eb.`,
      receipt: 'Покупка оформлена', bought: 'Куплено', openSheet: name => `Открыть лист: ${name}`, keepShopping: 'Продолжить покупки',
      cleared: 'Корзина очищена.', removed: name => `Убрано из корзины: ${name}`,
      payHere: 'Платить отсюда', setMoney: 'Указать деньги', addMoney: '＋ Добавить деньги',
      switchTo: (name, n) => `Оплатить из «${name}» (${fmt(n)} eb)`, logNote: names => `Каталог: ${names}`,
      quality: 'Качество', ownPrice: 'Своя цена за шт., eb', badPrice: 'Своя цена: нужно целое число от 0. Взята цена из каталога.', adjust: 'Скидка или наценка, %',
      adjustHint: 'Минус — скидка, плюс — наценка. Применяется ко всей корзине.',
      adjustNote: (pct, list) => `${pct > 0 ? 'Наценка' : 'Скидка'} ${Math.abs(pct)}%: без неё ${fmt(list)} eb`
    },
    en: {
      split: 'Split payment', shared: 'Multiple budgets', splitHelp: 'Fashion and Fashionware use the fashion budget first. The rest comes from starting gear, then cash.',
      splitDone: n => `Purchase of ${fmt(n)} eb added to the sheet.`, splitTitle: 'Payment breakdown', splitLeft: 'Balance',
      splitShort: n => `Short by ${fmt(n)} eb after budget restrictions.`,
      cash: 'Cash', gearBudget: 'Starting gear', fashionBudget: 'Starting fashion',
      buyer: 'Buyer', chooseBuyer: 'Choose a character', noBuyerHint: 'Choose who is buying to see their money here.',
      cart: 'Cart', cartEmpty: 'Cart is empty', cartBar: (n, sum) => `Cart: ${n} · ${fmt(sum)} eb`,
      remains: 'Left after', short: 'Short by', payFrom: 'Pay from', notSet: 'not set', paying: 'paying from here',
      close: 'Close', closeCart: 'Close cart',
      emptyHelp: 'The cart is empty. Press “Add to cart” on an item card — money is only spent after “Buy all”.',
      each: 'each', qty: 'Quantity', rooms: 'Rooms', less: 'Fewer', more: 'More', remove: 'Remove',
      ammoType: 'Ammunition type', chipType: 'Skill Chip type', chooseType: 'Choose a type', units: 'units',
      total: 'Total', was: 'Now', clear: 'Clear cart', buyAll: 'Buy all',
      review: 'Review the purchase', reviewFor: 'Buyer', back: 'Back to cart', pay: sum => `Pay ${fmt(sum)} eb`,
      paySummary: (sum, name, was, left) => `${fmt(sum)} eb will be paid from “${name}”. It holds ${fmt(was)} eb now and ${fmt(left)} eb will remain.`,
      reviewNote: 'The items will appear on the character sheet. Buying does not change Humanity or install anything.',
      cyberNote: (loss, install) => `Cyberware. Humanity loss on installation: ${loss}${install ? ` · installation: ${install}` : ''}. Buying does not change Humanity — installation is done on the sheet.`,
      chipNote: 'Note the specific skill for the chip on the sheet manually.',
      ammoNote: (label, n) => `${label} · ${n} units`,
      roomsNote: n => `Rooms: ${n}`,
      added: name => `Added to cart: ${name}`, cartOf: name => `Cart of: ${name}`, addedSet: name => `Added to cart: ${name} ×2 (body and head)`, oneLocation: 'One armor piece covers one location: head or body. Wearing both takes two.', needOption: 'Choose a type in the cart, otherwise the item cannot be bought.',
      full: 'The cart already holds the maximum number of lines. Buy or remove something.',
      maxQty: 'No more than 50 of one item.',
      empty: 'The cart is empty.', noBuyer: 'First choose who is buying.',
      badFunds: 'This budget has no amount on the character sheet. Set it on the sheet or choose another budget.',
      gone: 'This item is no longer in the catalog. Remove it from the cart.',
      shortBy: n => `Short by ${fmt(n)} eb in the chosen budget.`, lineShort: 'The chosen budget does not stretch to this line.',
      stale: 'Prices, the cart or the money changed. Review the purchase again.',
      confirmNeeded: 'Confirm the purchase first.', failed: 'The purchase was not made and nothing was spent.',
      blocked: 'The purchase cannot be completed',
      done: (n, sum, name, left) => `Bought: ${n} line(s) for ${fmt(sum)} eb. “${name}” has ${fmt(left)} eb left.`,
      receipt: 'Purchase complete', bought: 'Bought', openSheet: name => `Open sheet: ${name}`, keepShopping: 'Keep shopping',
      cleared: 'Cart cleared.', removed: name => `Removed from cart: ${name}`,
      payHere: 'Pay from here', setMoney: 'Set money', addMoney: '＋ Add money',
      switchTo: (name, n) => `Pay from “${name}” (${fmt(n)} eb)`, logNote: names => `Catalog: ${names}`,
      quality: 'Quality', ownPrice: 'Own price each, eb', badPrice: 'Own price: a whole number from 0 is needed. The catalog price is used.', adjust: 'Discount or markup, %',
      adjustHint: 'Minus is a discount, plus is a markup. Applies to the whole cart.',
      adjustNote: (pct, list) => `${pct > 0 ? 'Markup' : 'Discount'} ${Math.abs(pct)}%: ${fmt(list)} eb without it`
    }
  };
  const L = lang => (lang === 'en' ? 'en' : 'ru');
  const t = (lang, key, ...args) => { const v = S[L(lang)][key]; return typeof v === 'function' ? v(...args) : v; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMoney = v => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
  const tools = () => window.EquipmentTools;
  const findItem = (catalog, id) => (Array.isArray(catalog) ? catalog.find(x => x && x.id === id) : null) || null;
  const itemName = (item, lang) => String(item?.name?.[L(lang)] || item?.name?.en || item?.id || '');

  // ---------- 1. Pure cart logic ----------

  const emptyCart = () => ({ mode: 'cash', lines: [] });
  const lineKey = line => [line.itemId, line.ammoType || '', line.skillChipType || ''].join('|') + (line.quality && line.quality !== 'standard' ? '|' + line.quality : '');
  const minQty = item => (item?.priceUnit?.en === 'per room' && Number.isSafeInteger(item?.stats?.minRooms) ? Math.max(1, Math.min(MAX_QTY, item.stats.minRooms)) : 1);
  const clampQty = (n, item) => { n = Math.floor(Number(n)); return Math.max(minQty(item), Math.min(MAX_QTY, Number.isFinite(n) ? n : 1)); };
  const ammoOptions = (item, lang) => (item?.category === 'ammo' ? tools()?.ammoTypeOptions?.(item, lang) || [] : []);
  const chipOptions = (item, lang) => (item?.id === 'cyberware-skill-chip' ? tools()?.skillChipOptions?.(item, lang) || [] : []);
  // Qualities of a weapon with their prices, from the reference table (weapon-attach.js); [] when the weapon has none.
  const qualityOptions = (item, lang) => (item?.category === 'weapon' ? window.WeaponAttach?.qualityOptions?.(item, lang) || [] : []);
  const adjustOf = cart => (Number.isSafeInteger(cart?.adjust) && cart.adjust >= ADJUST_MIN && cart.adjust <= ADJUST_MAX ? cart.adjust : 0);
  const adjustTotal = (list, pct) => Math.max(0, Math.round(list * (100 + pct) / 100));

  // A richly funded, empty stand-in buyer: tells whether an item can be bought at all, funds aside.
  const richStage = (mode, items = 0, weapons = 0) => ({ extra: { [mode]: RICH, items: new Array(items), weapons: new Array(weapons) } });

  // Why an item can never go through the cart (services, no numeric price...): {reason, message}, or null when it can.
  // Missing ammo or Skill Chip type is not a refusal: that is chosen on the cart line.
  function refusal(item, lang) {
    const q = tools()?.quote?.(richStage('cash'), item, 'cash', lang, { quantity: minQty(item), ammoType: ammoOptions(item, lang)[0]?.value, skillChipType: chipOptions(item, lang)[0]?.value });
    return !q ? { reason: 'purchaseFail', message: t(lang, 'failed') } : q.ok ? null : { reason: q.reason, message: q.message };
  }
  const buyable = item => !!item && !refusal(item, 'en');

  // Anything read from storage goes through here: unknown ids, bad shapes and absurd numbers are dropped.
  function sanitize(raw, catalog) {
    const cart = emptyCart();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return cart;
    if (MODES.includes(raw.mode)) cart.mode = raw.mode;
    if (Number.isSafeInteger(raw.adjust) && raw.adjust >= ADJUST_MIN && raw.adjust <= ADJUST_MAX && raw.adjust !== 0) cart.adjust = raw.adjust;
    const seen = new Set();
    for (const entry of Array.isArray(raw.lines) ? raw.lines : []) {
      if (cart.lines.length >= MAX_LINES) break;
      if (!entry || typeof entry !== 'object' || typeof entry.itemId !== 'string') continue;
      const item = findItem(catalog, entry.itemId);
      if (!item) continue;
      const line = { itemId: item.id, quantity: clampQty(entry.quantity, item) };
      if (typeof entry.ammoType === 'string' && ammoOptions(item, 'en').some(o => o.value === entry.ammoType)) line.ammoType = entry.ammoType;
      if (typeof entry.skillChipType === 'string' && chipOptions(item, 'en').some(o => o.value === entry.skillChipType)) line.skillChipType = entry.skillChipType;
      if (typeof entry.quality === 'string' && entry.quality !== 'standard' && qualityOptions(item, 'en').some(o => o.value === entry.quality)) line.quality = entry.quality;
      if (isMoney(entry.priceOverride) && entry.priceOverride <= MAX_PRICE) line.priceOverride = entry.priceOverride;
      const key = lineKey(line);
      if (seen.has(key)) continue;
      seen.add(key); cart.lines.push(line);
    }
    return cart;
  }
  const serialize = cart => ({ v: 1, mode: MODES.includes(cart?.mode) ? cart.mode : 'cash', lines: (cart?.lines || []).map(l => ({ itemId: l.itemId, quantity: l.quantity, ...(l.ammoType ? { ammoType: l.ammoType } : {}), ...(l.skillChipType ? { skillChipType: l.skillChipType } : {}), ...(l.quality ? { quality: l.quality } : {}), ...(isMoney(l.priceOverride) ? { priceOverride: l.priceOverride } : {}) })), ...(adjustOf(cart) ? { adjust: adjustOf(cart) } : {}) });
  function load(storage, catalog) {
    try { const text = storage?.getItem?.(KEY); return sanitize(text ? JSON.parse(text) : null, catalog); } catch { return emptyCart(); }
  }
  function store(storage, cart) {
    // The pay source is settled anew for the buyer on screen, so an empty cart leaves nothing worth keeping.
    try { if (cart.lines.length) storage?.setItem?.(KEY, JSON.stringify(serialize(cart))); else storage?.removeItem?.(KEY); return true; } catch { return false; }
  }

  // Adds one more of an item. The same item with the same options joins its existing line.
  function add(cart, item, lang, options = {}) {
    if (!item || typeof item !== 'object' || !item.id) return { ok: false, reason: 'invalidItem', message: tools()?.quote?.(null, null, 'cash', lang)?.message || t(lang, 'failed') };
    const why = refusal(item, lang);
    if (why) return { ok: false, ...why };
    const ammo = ammoOptions(item, lang), chip = chipOptions(item, lang);
    const line = { itemId: item.id, quantity: clampQty(options.quantity ?? 1, item) };
    const ammoType = options.ammoType || (ammo.length === 1 ? ammo[0].value : '');
    const chipType = options.skillChipType || (chip.length === 1 ? chip[0].value : '');
    if (ammoType && ammo.some(o => o.value === ammoType)) line.ammoType = ammoType;
    if (chipType && chip.some(o => o.value === chipType)) line.skillChipType = chipType;
    if (options.quality && options.quality !== 'standard' && qualityOptions(item, lang).some(o => o.value === options.quality)) line.quality = options.quality;
    const key = lineKey(line), same = cart.lines.find(l => lineKey(l) === key);
    const needsOption = (ammo.length > 0 && !line.ammoType) || (chip.length > 0 && !line.skillChipType);
    if (same) {
      if (same.quantity >= MAX_QTY) return { ok: false, reason: 'maxQty', message: t(lang, 'maxQty'), key };
      same.quantity = Math.min(MAX_QTY, same.quantity + (options.quantity ? line.quantity : 1));
      return { ok: true, key, merged: true, needsOption };
    }
    if (cart.lines.length >= MAX_LINES) return { ok: false, reason: 'full', message: t(lang, 'full') };
    cart.lines.push(line);
    return { ok: true, key, merged: false, needsOption };
  }
  function setQuantity(cart, key, quantity, catalog) {
    const line = cart.lines.find(l => lineKey(l) === key);
    if (!line) return false;
    line.quantity = clampQty(quantity, findItem(catalog, line.itemId));
    return true;
  }
  // Sets the ammo or Skill Chip type of a line. If that makes it identical to another line, the two merge.
  function setOption(cart, key, value, catalog) {
    const index = cart.lines.findIndex(l => lineKey(l) === key);
    if (index < 0) return '';
    const line = cart.lines[index], item = findItem(catalog, line.itemId), old = { ammoType: line.ammoType, skillChipType: line.skillChipType, quality: line.quality };
    delete line.ammoType; delete line.skillChipType; delete line.quality;
    if (ammoOptions(item, 'en').some(o => o.value === value)) line.ammoType = value;
    else if (chipOptions(item, 'en').some(o => o.value === value)) line.skillChipType = value;
    else if (value !== 'standard' && qualityOptions(item, 'en').some(o => o.value === value)) line.quality = value;
    const next = lineKey(line), twin = cart.lines.find((l, i) => i !== index && lineKey(l) === next);
    // Two lines with different own prices of their own do not merge: one of the prices would be lost without a word.
    if (twin && twin.priceOverride !== line.priceOverride) {
      delete line.ammoType; delete line.skillChipType; delete line.quality;
      for (const k of Object.keys(old)) if (old[k] !== undefined) line[k] = old[k];
      return lineKey(line);
    }
    if (twin) { twin.quantity = Math.min(MAX_QTY, twin.quantity + line.quantity); cart.lines.splice(index, 1); }
    return next;
  }
  function remove(cart, key) {
    const index = cart.lines.findIndex(l => lineKey(l) === key);
    if (index < 0) return false;
    cart.lines.splice(index, 1); return true;
  }
  function clear(cart) { cart.lines.length = 0; delete cart.adjust; }
  // A price of the player's own for one line (per unit); '' or anything unusable takes it back. False: no such line.
  const priceUsable = value => { const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value); return Number.isFinite(n) && Math.floor(n) === n && n >= 0 && n <= MAX_PRICE; };
  function setPrice(cart, key, value) {
    const line = cart.lines.find(l => lineKey(l) === key);
    if (!line) return false;
    const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
    if (Number.isFinite(n) && Math.floor(n) === n && n >= 0 && n <= MAX_PRICE) line.priceOverride = n; else delete line.priceOverride;
    return true;
  }
  // The cart-wide percentage: whole numbers from ADJUST_MIN to ADJUST_MAX; 0 (or nonsense) means none.
  function setAdjust(cart, value) {
    const n = typeof value === 'string' && value.trim() === '' ? 0 : Math.round(Number(value));
    const pct = Number.isFinite(n) ? Math.max(ADJUST_MIN, Math.min(ADJUST_MAX, n)) : 0;
    if (pct) cart.adjust = pct; else delete cart.adjust;
    return true;
  }
  function setMode(cart, mode) { if (!MODES.includes(mode)) return false; cart.mode = mode; return true; }

  // The three budgets of a character; null where the sheet holds no usable number.
  function budgets(c) {
    const x = c && c.extra && typeof c.extra === 'object' && !Array.isArray(c.extra) ? c.extra : null;
    return Object.fromEntries(BUDGETS.map(m => [m, isMoney(x?.[m]) ? x[m] : null]));
  }

  // The only restricted source is fashion. Spending it first on each eligible line
  // leaves the same unrestricted total regardless of the order of the cart.
  function allocate(amount, balances, sources) {
    const paidFrom = {};
    for (const source of sources) {
      const debit = Math.min(amount, balances[source] ?? 0);
      if (debit > 0) {
        paidFrom[source] = debit;
        balances[source] -= debit;
        amount -= debit;
      }
    }
    return { paidFrom, short: amount };
  }

  // Prices the whole cart for one buyer without touching anyone. Lines are taken in order: each one sees the
  // inventory room used up by the lines before it, and a line is marked short of funds from the point where
  // the running total passes the budget. `c` may be null (nobody chosen): lines are still priced.
  function plan(c, cart, catalog, lang) {
    const ET = tools(), mode = MODES.includes(cart?.mode) ? cart.mode : 'cash';
    const x = c && c.extra && typeof c.extra === 'object' && !Array.isArray(c.extra) ? c.extra : null;
    const split = mode === 'split', before = budgets(c), after = { ...before };
    const funds = split && BUDGETS.some(m => before[m] != null)
      ? BUDGETS.reduce((n, m) => n + (before[m] ?? 0), 0) : before[mode];
    const fundsOk = isMoney(funds);
    let short = 0;
    let items = Array.isArray(x?.items) ? x.items.length : 0, weapons = Array.isArray(x?.weapons) ? x.weapons.length : 0;
    let total = 0, count = 0, listSum = 0;
    const adjust = adjustOf(cart), blockers = [];
    const lines = (cart?.lines || []).map(line => {
      const key = lineKey(line), item = findItem(catalog, line.itemId);
      const out = { key, itemId: line.itemId, item, name: itemName(item || { id: line.itemId }, lang), quantity: line.quantity, ammoType: line.ammoType || '', skillChipType: line.skillChipType || '', ok: false, reason: '', message: '', unitPrice: null, total: null, notes: [], quality: line.quality || '', priceOverride: isMoney(line.priceOverride) ? line.priceOverride : null, adjust };
      count += line.quantity;
      if (!item) { out.reason = 'gone'; out.message = t(lang, 'gone'); return out; }
      const source = split ? 'cash' : mode;
      const q = ET?.quote ? ET.quote(richStage(source, items, weapons), item, source, lang, { quantity: line.quantity, ammoType: line.ammoType || undefined, skillChipType: line.skillChipType || undefined }) : { ok: false, reason: 'purchaseFail', message: t(lang, 'failed') };
      if (!q.ok) {
        out.reason = q.reason; out.message = q.message;
        if (isMoney(item.price) && !['ammoManual', 'ammoUnsupported', 'skillChipManual', 'skillChipUnsupported'].includes(q.reason)) out.unitPrice = item.price;
        return out;
      }
      // The price of one unit: the catalog price, or the price of the chosen quality (the reference table), or the player's own.
      let unit = q.unitPrice;
      const qopt = line.quality ? qualityOptions(item, lang).find(o => o.value === line.quality) : null;
      if (qopt) { unit = qopt.price; out.variant = qopt.label; } else out.quality = '';
      out.listPrice = unit;
      if (isMoney(line.priceOverride)) unit = line.priceOverride; else out.priceOverride = null;
      out.baseTotal = q.total; out.listTotal = unit * q.quantity;
      out.unitPrice = unit; out.total = adjustTotal(out.listTotal, adjust); total += out.total; listSum += out.listTotal;
      if (item.category === 'weapon' && item.stats?.damage && item.stats?.skill) weapons += q.quantity; else items += 1;
      if (q.ammoLabel) { out.variant = q.ammoLabel; out.ammoCount = q.ammoCount; out.notes.push(t(lang, 'ammoNote', q.ammoLabel, q.ammoCount)); }
      if (q.skillChipLabel) { out.variant = q.skillChipLabel; out.notes.push(t(lang, 'chipNote')); }
      if (item.priceUnit?.en === 'per room') out.notes.push(t(lang, 'roomsNote', q.quantity));
      if (item.category === 'cyberware') { out.humanityLoss = item.stats?.humanityLoss ?? null; out.installation = item.stats?.installation ?? null; if (out.humanityLoss != null) out.notes.push(t(lang, 'cyberNote', out.humanityLoss, out.installation)); }
      if (split) {
        const sources = ET.isFashion(item) ? ['fashionBudget', 'gearBudget', 'cash'] : ['gearBudget', 'cash'];
        const part = allocate(out.total, after, sources);
        out.paidFrom = part.paidFrom;
        const parts = Object.entries(out.paidFrom).map(([m, n]) => t(lang, m) + ' ' + fmt(n) + ' eb');
        if (parts.length) out.notes.push(parts.join(' + '));
        short += part.short;
        if (part.short) { out.reason = 'noFunds'; out.message = t(lang, 'splitShort', part.short); return out; }
      } else if (fundsOk && total > funds) { out.reason = 'noFunds'; out.message = t(lang, 'lineShort'); return out; }
      out.ok = true;
      return out;
    });
    if (!lines.length) blockers.push({ reason: 'empty', message: t(lang, 'empty') });
    if (!c) blockers.push({ reason: 'noBuyer', message: t(lang, 'noBuyer') });
    else if (!fundsOk) blockers.push({ reason: 'badFunds', message: t(lang, 'badFunds') });
    const priced = lines.every(l => l.total != null);
    const bad = lines.find(l => !l.ok && l.reason !== 'noFunds') || lines.find(l => !l.ok);
    const remaining = fundsOk ? (short ? -short : funds - total) : null;
    const spent = split ? Object.fromEntries(BUDGETS.map(m => [m, before[m] - after[m]])) : { [mode]: total };
    // One sentence for the whole cart: a broken line is named; a shortage is given as the full missing sum.
    if (bad) blockers.push({ reason: bad.reason, message: bad.reason === 'noFunds' ? t(lang, split ? 'splitShort' : 'shortBy', -remaining) : bad.name + ': ' + bad.message, key: bad.key });
    return {
      ok: !blockers.length, mode, buyerId: c?.id ?? null, available: fundsOk ? funds : null, total, adjust, listTotal: listSum, remaining, count, priced, lines, blockers,
      // What the buyer was shown. Checkout refuses to pay if a fresh plan no longer matches it.
      spent, ...(split ? { before, after } : {}),
      signature: JSON.stringify([c?.id ?? null, mode, split ? before : funds, total, lines.map(l => [l.key, l.quantity, l.unitPrice, l.total, l.ok, l.paidFrom]), adjust])
    };
  }

  // Can this source pay the whole cart: it holds enough and takes every line (the fashion budget only takes fashion).
  function covers(c, cart, catalog, mode) {
    const p = plan(c, { ...cart, mode }, catalog, 'en');
    return p.available != null && p.remaining >= 0 && !p.lines.some(l => l.reason === 'badBudget' || l.reason === 'noFunds');
  }
  // The source a buyer pays from unless they choose another. Starting budgets go first while they hold money
  // (fashion for a cart of fashion only): what is left of them is lost or turns into cash when creation is
  // finished, so cash is never spent before them. A source that cannot cover the cart gives way to one that can.
  function pickMode(c, cart, catalog) {
    if (!c) return 'cash';
    const b = budgets(c), lines = cart?.lines || [];
    const order = [...(lines.length && b.fashionBudget > 0 ? ['fashionBudget'] : []), ...(b.gearBudget > 0 ? ['gearBudget'] : []), 'cash'];
    if (lines.length && BUDGETS.filter(m => b[m] > 0).length > 1) order.push('split');
    return order.find(m => covers(c, cart, catalog, m)) || ((b.gearBudget ?? 0) > (b.cash ?? 0) ? 'gearBudget' : 'cash');
  }
  // Another source that can pay a cart the chosen one cannot; '' when there is none or no need.
  function alternative(c, cart, catalog) {
    if (!c || !(cart?.lines || []).length || covers(c, cart, catalog, cart.mode)) return '';
    const m = pickMode(c, cart, catalog);
    return m !== cart.mode && covers(c, cart, catalog, m) ? m : '';
  }

  // The records a line made: the chosen quality goes onto a weapon, and a price that is not the catalog price is what the record remembers.
  function settleRecords(stage, made, line, expected) {
    const left = { ...expected.paidFrom };
    let index = 0;
    for (const m of made || []) {
      const kind = m.kind === 'weapon' ? 'weapons' : 'items', rec = (Array.isArray(stage.extra[kind]) ? stage.extra[kind] : []).find(r => r && r.id === m.id);
      if (!rec) continue;
      if (kind === 'weapons' && expected.quality) rec.quality = expected.quality;
      const p = rec.purchase;
      if (!p || typeof p !== 'object') continue;
      if (expected.quality) p.quality = expected.quality;
      // Multiple individual records must add up to the line total even after percentage rounding.
      if (expected.total !== expected.baseTotal) {
        const each = Math.floor(expected.total / line.quantity) + (index < expected.total % line.quantity ? 1 : 0);
        p.unitPrice = kind === 'items' ? Math.round(expected.total / line.quantity) : each;
        p.total = kind === 'items' ? expected.total : each;
      }
      if (expected.paidFrom && p.total) {
        const { paidFrom } = allocate(p.total, left, Object.keys(left));
        // Keep a real budget in mode: existing sheets use it to distinguish creation purchases.
        // Any contribution from a starting budget keeps the creation-time installation default.
        p.mode = Object.keys(paidFrom)[0];
        if (Object.keys(paidFrom).length > 1) p.paidFrom = paidFrom;
      }
      index++;
    }
  }

  // Buys the whole cart or nothing. Everything is staged on a copy of `extra`; the character is changed
  // by one assignment at the very end, after every line and the final sum have been checked again.
  function checkout(c, cart, catalog, lang, options = {}) {
    const fail = (reason, message, key) => ({ ok: false, reason, message: message || t(lang, 'failed'), ...(key ? { key } : {}) });
    if (options.confirmed !== true) return fail('confirmNeeded', t(lang, 'confirmNeeded'));
    const ET = tools();
    if (!ET?.purchase) return fail('purchaseFail');
    const fresh = plan(c, cart, catalog, lang);
    if (!fresh.ok) return fail(fresh.blockers[0].reason, fresh.blockers[0].message, fresh.blockers[0].key);
    if (options.signature !== fresh.signature) return fail('stale', t(lang, 'stale'));
    let stage;
    // The copy keeps the rest of the character (stats above all): defaults such as the current LUCK are derived from it.
    try { stage = { ...c, extra: JSON.parse(JSON.stringify(c.extra)) }; } catch { return fail('purchaseFail'); }
    const created = [], bought = [];
    // The lines are priced by the plan, not by the purchase: the staged money is only a stand-in and is settled once, below.
    const source = fresh.mode === 'split' ? 'cash' : fresh.mode;
    let baseSum = 0;
    stage.extra[source] = RICH;
    for (let i = 0; i < cart.lines.length; i++) {
      const line = cart.lines[i], expected = fresh.lines[i];
      let r;
      try { r = ET.purchase(stage, expected.item, source, lang, { quantity: line.quantity, ammoType: line.ammoType || undefined, skillChipType: line.skillChipType || undefined, confirmed: true }); } catch { r = null; }
      if (!r?.ok) return fail(r?.reason || 'purchaseFail', expected.name + ': ' + (r?.message || t(lang, 'failed')), expected.key);
      if (r.quote.total !== expected.baseTotal) return fail('stale', t(lang, 'stale'), expected.key);
      baseSum += r.quote.total;
      settleRecords(stage, r.created, line, expected);
      created.push(...r.created);
      bought.push({ key: expected.key, itemId: expected.itemId, name: expected.name, variant: expected.variant || '', quantity: line.quantity, total: expected.total });
    }
    if (stage.extra[source] !== RICH - baseSum) return fail('stale', t(lang, 'stale'));
    if (fresh.mode === 'split') {
      for (const m of BUDGETS) {
        if (fresh.after[m] != null) stage.extra[m] = fresh.after[m];
        else if (Object.hasOwn(c.extra, m)) stage.extra[m] = c.extra[m];
        else delete stage.extra[m];
      }
    } else stage.extra[source] = fresh.remaining;
    // Cash spent in the shop goes into the wallet ledger, so the sheet can show where the money went.
    if (fresh.spent.cash > 0 && window.Wallet?.spend) {
      const paid = bought.filter((_, i) => fresh.mode === 'cash' || fresh.lines[i].paidFrom.cash);
      const logged = window.Wallet.spend({ extra: { ...stage.extra, cash: c.extra.cash } }, fresh.spent.cash, t(lang, 'logNote', paid.map(x => x.name + (x.quantity > 1 ? ' ×' + x.quantity : '')).join(', ')));
      if (!logged.ok || logged.balance !== stage.extra.cash) return fail('purchaseFail');
      stage.extra = logged.extra;
    }
    c.extra = stage.extra;
    return { ok: true, dirty: true, mode: fresh.mode, total: fresh.total, available: fresh.available, remaining: fresh.remaining, created, bought,
      ...(fresh.mode === 'split' ? { spent: fresh.spent, before: fresh.before, after: fresh.after } : {}) };
  }

  // ---------- 2. HTML builders ----------

  // Inner HTML of the live money region in the bar.
  function moneyHTML(view) {
    const lang = view.lang, c = view.buyer, p = view.plan;
    if (!c) return `<span class="shop-hint">${esc(t(lang, 'noBuyerHint'))}</span>`;
    const b = budgets(c);
    // Starting budgets are noise once they are spent or closed; cash and the budget being paid from always show.
    // Each one is a button: pressing it makes that source the one the cart is paid from.
    const chips = BUDGETS.filter(m => m === 'cash' || m === p.mode || (b[m] ?? 0) > 0).map(m => `<button type="button" data-action="cart-mode" data-mode="${m}" aria-pressed="${m === p.mode}" title="${esc(t(lang, m === p.mode ? 'paying' : 'payHere'))}" class="shop-chip${m === p.mode ? ' is-paying' : ''}"><span class="shop-chip-name">${esc(t(lang, m))}</span> <b>${b[m] == null ? esc(t(lang, 'notSet')) : fmt(b[m]) + ' eb'}</b>${m === p.mode ? `<span class="sr-only"> — ${esc(t(lang, 'paying'))}</span>` : ''}</button>`).join('');
    // No money at all, or not enough for the cart: the wallet opens right here (money.js), no trip to the sheet.
    const broke = BUDGETS.every(m => !(b[m] > 0)), lacking = p.lines.length > 0 && p.remaining != null && p.remaining < 0;
    const wallet = window.Money && (broke || lacking) ? `<button type="button" class="shop-chip shop-add-money" data-money-open="${esc(c.id)}" aria-haspopup="dialog">${esc(t(lang, broke ? 'setMoney' : 'addMoney'))}</button>` : '';
    let after = '';
    if (p.lines.length && p.remaining != null) after = p.remaining < 0
      ? `<span class="shop-after is-short">${esc(t(lang, 'short'))} <b>${fmt(-p.remaining)} eb</b></span>`
      : `<span class="shop-after">${esc(t(lang, 'remains'))} <b>${fmt(p.remaining)} eb</b></span>`;
    const split = p.mode === 'split' ? `<span class="shop-chip is-paying shop-split-label">${esc(t(lang, 'shared'))}</span>` : '';
    return chips + split + after + wallet;
  }
  const toggleText = (lang, p) => (p.lines.length ? t(lang, 'cartBar', p.count, p.total) : t(lang, 'cartEmpty'));

  // A single armor piece (not the full-body suit): it covers the head or the body, not both.
  const isPiece = item => item?.category === 'armor' && item.id !== 'armor-bodyweight-suit' && Number.isSafeInteger(item.stats?.sp);
  function lineHTML(lang, l) {
    const name = esc(l.name), key = esc(l.key), item = l.item;
    const ammo = ammoOptions(item, lang), chip = chipOptions(item, lang), qual = qualityOptions(item, lang), opts = ammo.length ? ammo : chip.length ? chip : qual;
    const chosen = l.ammoType || l.skillChipType || (qual.length ? l.quality || 'standard' : '');
    const optionLabel = t(lang, ammo.length ? 'ammoType' : chip.length ? 'chipType' : 'quality');
    const select = opts.length ? `<label class="shop-line-option"><span>${esc(optionLabel)}</span><select data-cart-option="${key}" aria-label="${esc(optionLabel)}: ${name}"${chosen ? '' : ' aria-invalid="true"'}>${qual.length && !ammo.length && !chip.length ? '' : `<option value="">${esc(t(lang, 'chooseType'))}</option>`}${opts.map(o => `<option value="${esc(o.value)}"${o.value === chosen ? ' selected' : ''}>${esc(o.label)}${o.price ? ' · ' + fmt(o.price) + ' eb' : ''}</option>`).join('')}</select></label>` : '';
    const rooms = item?.priceUnit?.en === 'per room', unit = item?.priceUnit?.[L(lang)];
    const adj = l.total != null && l.listTotal != null && l.total !== l.listTotal ? ` <small>(${esc((l.adjust > 0 ? '+' : '−') + Math.abs(l.adjust) + '%')})</small>` : '';
    const own = l.listPrice == null ? '' : `<label class="shop-line-option shop-line-own"><span>${esc(t(lang, 'ownPrice'))}</span><input type="number" inputmode="numeric" min="0" max="${MAX_PRICE}" step="1" data-cart-price="${key}" value="${l.priceOverride == null ? '' : l.priceOverride}" placeholder="${l.listPrice}" aria-label="${esc(t(lang, 'ownPrice'))}: ${name}"></label>`;
    const price = l.unitPrice == null ? '' : `<span class="shop-line-price">${fmt(l.unitPrice)} eb${unit ? ' / ' + esc(unit) : ''} × ${l.quantity}${l.total != null ? ` = <b>${fmt(l.total)} eb</b>${adj}` : ''}</span>`;
    const qtyLabel = t(lang, rooms ? 'rooms' : 'qty');
    return `<li class="shop-line${l.ok ? '' : ' is-bad'}" data-cart-line="${key}"><div class="shop-line-head"><strong>${name}</strong>${price}</div>${isPiece(item) ? `<p class="shop-line-note" data-armor-note>${esc(t(lang, 'oneLocation'))}</p>` : ''}${select}${own}<div class="shop-line-ctl"><span class="shop-step" role="group" aria-label="${esc(qtyLabel)}: ${name}"><button type="button" class="btn ghost" data-action="cart-dec" data-key="${key}" aria-label="${esc(t(lang, 'less'))}: ${name}"${l.quantity <= minQty(item) ? ' disabled' : ''}>−</button><input type="number" inputmode="numeric" min="${minQty(item)}" max="${MAX_QTY}" value="${l.quantity}" data-cart-qty="${key}" aria-label="${esc(qtyLabel)}: ${name}"><button type="button" class="btn ghost" data-action="cart-inc" data-key="${key}" aria-label="${esc(t(lang, 'more'))}: ${name}"${l.quantity >= MAX_QTY ? ' disabled' : ''}>+</button></span><button type="button" class="btn ghost shop-remove" data-action="cart-remove" data-key="${key}" aria-label="${esc(t(lang, 'remove'))}: ${name}">${esc(t(lang, 'remove'))}</button></div>${l.notes.map(n => `<p class="shop-line-note">${esc(n)}</p>`).join('')}${l.ok ? '' : `<p class="shop-line-error">${esc(l.message)}</p>`}</li>`;
  }
  function modeHTML(lang, c, p) {
    const b = budgets(c);
    const canSplit = p.mode === 'split' || BUDGETS.some(m => m !== 'cash' && b[m] > 0);
    const split = canSplit ? `<option value="split"${p.mode === 'split' ? ' selected' : ''}>${esc(t(lang, 'split'))}</option>` : '';
    const hint = p.mode === 'split' ? `<small>${esc(t(lang, 'splitHelp'))}</small>` : '';
    return `<label class="field shop-mode">${esc(t(lang, 'payFrom'))}<select id="catalog-mode">${BUDGETS.filter(m => !c || m === 'cash' || m === p.mode || (b[m] ?? 0) > 0).map(m => `<option value="${m}"${m === p.mode ? ' selected' : ''}>${esc(t(lang, m))}${c ? ' — ' + (b[m] == null ? esc(t(lang, 'notSet')) : fmt(b[m]) + ' eb') : ''}</option>`).join('')}${split}</select>${hint}</label>`;
  }
  function breakdown(lang, p) {
    if (p.mode !== 'split') return '';
    const rows = BUDGETS.filter(m => p.spent[m] || p.before[m] > 0).map(m =>
      `<div><dt>${esc(t(lang, m))}</dt><dd><strong>−${fmt(p.spent[m])} eb</strong> · ${esc(t(lang, 'splitLeft'))} ${fmt(p.after[m])} eb</dd></div>`);
    return `<section class="shop-breakdown" data-cart-breakdown aria-label="${esc(t(lang, 'splitTitle'))}"><b>${esc(t(lang, 'splitTitle'))}</b><dl>${rows.join('')}</dl></section>`;
  }
  function doneText(lang, r) {
    return r.mode === 'split' ? t(lang, 'splitDone', r.total) : t(lang, 'done', r.bought.length, r.total, t(lang, r.mode), r.remaining);
  }
  function totalsHTML(lang, p) {
    const left = p.remaining == null || p.mode === 'split' ? '' : `<span>${esc(t(lang, 'was'))}: <b>${fmt(p.available)} eb</b></span><span class="${p.remaining < 0 ? 'is-short' : ''}">${esc(t(lang, p.remaining < 0 ? 'short' : 'remains'))}: <b>${fmt(Math.abs(p.remaining))} eb</b></span>`;
    const note = p.adjust ? `<span class="shop-adjust-note" data-adjust-note>${esc(t(lang, 'adjustNote', p.adjust, p.listTotal))}</span>` : '';
    const field = `<label class="field shop-adjust"><span>${esc(t(lang, 'adjust'))}</span><input type="number" inputmode="numeric" min="${ADJUST_MIN}" max="${ADJUST_MAX}" step="1" value="${p.adjust || 0}" data-cart-adjust aria-describedby="shop-adjust-hint"><small id="shop-adjust-hint">${esc(t(lang, 'adjustHint'))}</small></label>`;
    return `<p class="shop-total"><span>${esc(t(lang, 'total'))}: <b>${fmt(p.total)} eb</b></span>${note}${left}</p>${breakdown(lang, p)}${field}`;
  }

  // Inner HTML of the cart panel: the receipt of the last purchase, the review step, or the editable cart.
  function panelHTML(view) {
    const lang = view.lang, c = view.buyer, p = view.plan, buyerName = view.buyerName || '';
    const head = title => `<div class="shop-cart-head"><h2 id="shop-cart-title" tabindex="-1">${esc(title)}</h2><button type="button" class="btn ghost shop-close" data-action="cart-close" aria-label="${esc(t(lang, 'closeCart'))}">${esc(t(lang, 'close'))}</button></div>`;
    if (view.receipt) {
      const r = view.receipt;
      return head(t(lang, 'receipt')) + `<p class="shop-done">${esc(doneText(lang, r))}</p>${breakdown(lang, r)}<ul class="shop-review-list">${r.bought.map(x => `<li><span>${esc(x.name)}${x.variant ? ' · ' + esc(x.variant) : ''} × ${x.quantity}</span><b>${fmt(x.total)} eb</b></li>`).join('')}</ul>${window.GearFlow?.receiptHTML?.(r.armor) || ''}<div class="shop-actions"><button type="button" class="btn ghost" data-action="cart-close">${esc(t(lang, 'keepShopping'))}</button><button type="button" class="btn primary" data-action="cart-open-sheet" data-id="${esc(r.buyerId)}">${esc(t(lang, 'openSheet', r.buyerName))}</button></div>`;
    }
    if (!p.lines.length) return head(t(lang, 'cart')) + `<p class="shop-empty">${esc(t(lang, 'emptyHelp'))}</p>` + modeHTML(lang, c, p);
    if (view.review && p.ok) {
      return head(t(lang, 'review')) + `<p class="shop-review-buyer">${esc(t(lang, 'reviewFor'))}: <b>${esc(buyerName)}</b></p><ol class="shop-review-list">${p.lines.map(l => `<li><span>${esc(l.name)}${l.variant ? ' · ' + esc(l.variant) : ''} × ${l.quantity}${l.notes.map(n => `<small>${esc(n)}</small>`).join('')}</span><b>${fmt(l.total)} eb</b></li>`).join('')}</ol>${p.mode === 'split' ? breakdown(lang, p) : `<p class="shop-pay">${esc(t(lang, 'paySummary', p.total, t(lang, p.mode), p.available, p.remaining))}</p>`}${p.adjust ? `<p class="shop-line-note">${esc(t(lang, 'adjustNote', p.adjust, p.listTotal))}</p>` : ''}<p class="shop-line-note">${esc(t(lang, 'reviewNote'))}</p><div class="shop-actions"><button type="button" class="btn ghost" data-action="cart-back">${esc(t(lang, 'back'))}</button><button type="button" class="btn primary" data-action="cart-pay">${esc(t(lang, 'pay', p.total))}</button></div>`;
    }
    const offer = view.alt === 'split' ? `<button type="button" class="btn primary shop-switch" data-action="cart-mode" data-mode="split">${esc(t(lang,'split'))}</button>` : view.alt && c ? `<button type="button" class="btn primary shop-switch" data-action="cart-mode" data-mode="${esc(view.alt)}">${esc(t(lang, 'switchTo', t(lang, view.alt), budgets(c)[view.alt]))}</button>` : '';
    const blocker = p.blockers[0] ? `<p class="shop-blocker" id="shop-blocker">${esc(t(lang, 'blocked'))}: ${esc(p.blockers[0].message)}</p>${offer}` : '';
    return head(t(lang, 'cart')) + modeHTML(lang, c, p) + `<ul class="shop-lines">${p.lines.map(l => lineHTML(lang, l)).join('')}</ul>` + totalsHTML(lang, p) + blocker + `<div class="shop-actions"><button type="button" class="btn ghost" data-action="cart-clear">${esc(t(lang, 'clear'))}</button><button type="button" class="btn primary" data-action="cart-review"${blocker ? ' aria-describedby="shop-blocker"' : ''}>${esc(t(lang, 'buyAll'))}</button></div>`;
  }

  // The whole dock: sticky bar (buyer, money, cart button) with the cart panel folded under it.
  function shellHTML(view) {
    const lang = view.lang, open = !!view.open;
    const options = (view.characters || []).map(c => `<option value="${esc(c.id)}"${view.buyer && view.buyer.id === c.id ? ' selected' : ''}>${esc(view.nameOf ? view.nameOf(c) : c.name)}</option>`).join('');
    return `<div class="shop-dock" id="shop-dock"><div class="shop-bar"><label class="shop-buyer"><span>${esc(t(lang, 'buyer'))}</span><select id="catalog-target"${view.buyer ? '' : ' class="is-empty"'}><option value="">${esc(t(lang, 'chooseBuyer'))}</option>${options}</select></label><div class="shop-money" id="shop-money" role="status" aria-live="polite">${moneyHTML(view)}</div><button type="button" class="btn primary shop-toggle" id="shop-toggle" data-action="cart-toggle" aria-expanded="${open}" aria-controls="shop-cart">${esc(toggleText(lang, view.plan))}</button></div><section class="shop-cart" id="shop-cart" aria-labelledby="shop-cart-title"${open ? '' : ' hidden'}>${open ? panelHTML(view) : ''}</section></div>`;
  }

  // ---------- 3. Controller ----------

  // host: { lang(), characters(), buyerId(), nameOf(c), catalog(), scope(), epoch(), current(c, scope), stale(),
  //         notify(text), save(), needBuyer(), openSheet(id), document?, storage?, window?, defer?(fn) }
  function controller(host) {
    const doc = host.document || (typeof document !== 'undefined' ? document : null);
    const storage = 'storage' in host ? host.storage : (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } })();
    const win = host.window || (typeof window !== 'undefined' ? window : null);
    const later = host.defer || (typeof setTimeout === 'function' ? fn => setTimeout(fn, 0) : fn => fn());
    const raw = () => { try { return storage?.getItem?.(KEY) ?? null; } catch { return null; } };
    // The stored text this tab last read or wrote. Anything else in storage was put there by another tab.
    let seen = raw();
    const cart = load(storage, host.catalog());
    let open = false, review = null, receipt = null;
    // Makes the live cart the same as another one (a parked cart, or what another tab stored).
    function take(src) { cart.mode = src.mode; cart.lines.splice(0, cart.lines.length, ...src.lines); if (src.adjust) cart.adjust = src.adjust; else delete cart.adjust; }
    // shown: the panel was open at the last paint. pressing: a pointer is down. pending: the panel is waiting to be rebuilt.
    let shown = false, pressing = false, pending = false;
    const $ = sel => doc?.querySelector?.(sel) || null;
    // Each character keeps their own cart: the live cart belongs to `owner`, the others wait in PARK_KEY.
    const get = key => { try { return storage?.getItem?.(key) ?? null; } catch { return null; } };
    const put = (key, text) => { try { if (text == null) storage?.removeItem?.(key); else storage?.setItem?.(key, text); } catch { /* storage blocked */ } };
    let owner = get(OWNER_KEY) || null;
    const parked = () => { try { const o = JSON.parse(get(PARK_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
    // The buyer another tab saved as the owner of the live cart, when that is one of the known characters.
    const storedOwner = () => { const v = get(OWNER_KEY); return v && (host.characters() || []).some(x => x.id === v) ? v : null; };
    function follow() {
      { const stored = storedOwner(); if (stored && stored !== owner) { if (raw() !== seen) sync(); owner = stored; } }
      const id = host.buyerId(), c = (host.characters() || []).find(x => x.id === id);
      if (!c || c.id === owner) return;
      if (!owner) { owner = c.id; put(OWNER_KEY, owner); return; }
      const all = parked(), old = owner;
      { if (cart.lines.length) all[old] = serialize(cart); else delete all[old]; }
      const next = all[c.id] ? sanitize(all[c.id], host.catalog()) : emptyCart();
      delete all[c.id];
      const moved = !!(cart.lines.length || next.lines.length);
      take(next);
      review = null; receipt = null; owner = c.id;
      put(PARK_KEY, Object.keys(all).length ? JSON.stringify(all) : null); put(OWNER_KEY, owner);
      persist();
      if (moved && old) later(() => host.notify(t(host.lang(), 'cartOf', host.nameOf(c))));
    }
    const buyer = () => { const id = host.buyerId(); return (host.characters() || []).find(c => c.id === id) || null; };
    // manual: the source this buyer picked by hand. It holds for that buyer only, and only while that source has money.
    let manual = null;
    // Settles what the cart is paid from for the buyer on screen: their own choice while it is usable, else the default.
    function tune() {
      const c = buyer(), b = budgets(c), starting = b.gearBudget > 0 || b.fashionBudget > 0;
      if (manual && !(c && manual.id === c.id && (manual.mode === 'cash' || (manual.mode === 'split' ? starting : b[manual.mode] > 0)))) manual = null;
      const wasSplit = starting && cart.mode === 'split' && cart.lines.length;
      const next = manual?.mode || (wasSplit ? 'split' : pickMode(c, cart, host.catalog()));
      if (next === cart.mode) return false;
      cart.mode = next; review = null;
      return true;
    }
    const view = () => { follow(); tune(); const c = buyer(), lang = host.lang(), catalog = host.catalog(); return { lang, buyer: c, buyerName: c ? host.nameOf(c) : '', characters: host.characters(), nameOf: host.nameOf, plan: plan(c, cart, catalog, lang), alt: alternative(c, cart, catalog), open, review: !!review, receipt }; };
    const persist = () => { store(storage, cart); seen = raw(); };
    // Another tab changed the stored cart (bought it, cleared it, edited it): take its version, so that
    // a cart that was already paid for cannot be paid again here or written back. True when it changed.
    function sync() {
      { const stored = storedOwner(); if (stored) owner = stored; }
      const now = raw();
      if (now === seen) return false;
      seen = now;
      const fresh = load(storage, host.catalog());
      take(fresh);
      review = null;
      return true;
    }
    const focus = sel => { const el = $(sel); el?.focus?.({ preventScroll: false }); return !!el; };
    const attr = key => String(key).replace(/["\\]/g, '\\$&');
    // A selector that finds the same control again after the panel has been rebuilt.
    function selectorOf(el) {
      const d = el?.dataset || {};
      if (!el?.closest?.('#shop-cart')) return '';
      if (el.id) return '#' + el.id;
      if (d.cartQty !== undefined) return `[data-cart-qty="${attr(d.cartQty)}"]`;
      if (d.cartOption !== undefined) return `[data-cart-option="${attr(d.cartOption)}"]`;
      if (d.cartPrice !== undefined) return `[data-cart-price="${attr(d.cartPrice)}"]`;
      if (d.cartAdjust !== undefined) return '[data-cart-adjust]';
      if (d.action) return `[data-action="${d.action}"]` + (d.key !== undefined ? `[data-key="${attr(d.key)}"]` : '');
      return '';
    }
    // Tells the stylesheet how much of the top of the screen the sticky dock covers, so that a control
    // scrolled into view by the keyboard stops below it instead of under it.
    function measure() {
      const dock = $('#shop-dock'), root = doc?.documentElement;
      if (!dock?.getBoundingClientRect || !root?.style?.setProperty || !win?.getComputedStyle) return;
      const stick = parseFloat(win.getComputedStyle(dock).top) || 0;
      root.style.setProperty('--shop-dock-h', Math.round(Math.min(stick + dock.getBoundingClientRect().height, (win.innerHeight || 800) * .6)) + 'px');
    }
    // The dock only sticks once the page is scrolled. When the cart opens while the dock still sits lower
    // in the page and would run off the bottom, scroll the page so the dock sticks and the panel is on screen.
    function reveal() {
      const dock = $('#shop-dock');
      if (!dock?.getBoundingClientRect || !win?.scrollBy || !win?.getComputedStyle) return;
      const stick = parseFloat(win.getComputedStyle(dock).top) || 0, box = dock.getBoundingClientRect();
      if (box.top > stick + 1 && box.bottom > (win.innerHeight || 0) - 76) win.scrollBy({ top: box.top - stick, behavior: 'instant' });
    }

    // Repaints the money region, the cart button and (when open) the panel. Missing nodes are skipped.
    // barOnly leaves the panel alone (it stays pending); keep puts the keyboard back on the control it was on.
    function paint(how = {}) {
      const v = view(), money = $('#shop-money'), toggle = $('#shop-toggle'), panel = $('#shop-cart');
      if (money) { const html = moneyHTML(v); if (money.innerHTML !== html) money.innerHTML = html; }
      if (toggle) { toggle.textContent = toggleText(v.lang, v.plan); toggle.setAttribute?.('aria-expanded', String(open)); }
      $('#catalog-target')?.classList?.toggle?.('is-empty', !v.buyer);
      if (how.barOnly) return v;
      pending = false;
      const keep = how.keep && open ? selectorOf(doc?.activeElement) : '';
      if (panel) { panel.hidden = !open; panel.innerHTML = open ? panelHTML(v) : ''; }
      if (open && !shown) reveal();
      shown = open;
      if (keep) focus(keep) || focus('#shop-cart-title');
      measure();
      return v;
    }
    // Rebuilding the panel destroys the button under a pressed pointer (the click is lost) and the control
    // the Tab key is moving to. So a typed quantity repaints the bar at once and the panel a moment later:
    // after the press has turned into a click, or after the focus has moved.
    const flush = () => { if (pending) paint({ keep: true }); };
    const soon = () => { pending = true; if (!pressing) later(flush); };
    function setOpen(next, focusSel) {
      open = next; if (!next) { review = null; receipt = null; }
      paint();
      focus(next ? focusSel || '#shop-cart-title' : '#shop-toggle');
    }
    // Any edit invalidates a review in progress: the buyer must look at the new sums before paying.
    function edited(focusSel) { review = null; receipt = null; persist(); paint(); if (focusSel) focus(focusSel) || focus('#shop-cart-title'); }

    function startReview() {
      const c = buyer(), lang = host.lang();
      if (!c) { host.needBuyer(); return; }
      const scope = host.scope();
      if (!host.current(c, scope)) { host.stale(); return; }
      tune();
      const p = plan(c, cart, host.catalog(), lang);
      if (!p.ok) {
        const b = p.blockers[0]; host.notify(t(lang, 'blocked') + ': ' + b.message);
        open = true; review = null; paint();
        if (b.key) focus(`[data-cart-option="${attr(b.key)}"]`) || focus(`[data-cart-qty="${attr(b.key)}"]`); else focus('#catalog-mode');
        return;
      }
      review = { c, scope, epoch: host.epoch(), signature: p.signature };
      open = true; receipt = null; paint(); focus('#shop-cart-title');
    }
    function pay() {
      const token = review, lang = host.lang();
      review = null;
      if (!token || host.epoch() !== token.epoch || !host.current(token.c, token.scope) || buyer() !== token.c) { paint(); host.stale(); return; }
      const r = checkout(token.c, cart, host.catalog(), lang, { confirmed: true, signature: token.signature });
      if (!r.ok) { paint(); host.notify(r.reason === 'stale' ? r.message : t(lang, 'blocked') + ': ' + r.message); focus('#shop-cart-title'); return; }
      clear(cart); persist();
      // New armor goes straight onto a bare location; the receipt says what was put on and what is still unprotected.
      try { r.armor = window.GearFlow?.wearBought?.(token.c, r.created, lang) || null; } catch { r.armor = null; }
      receipt = { ...r, buyerId: token.c.id, buyerName: host.nameOf(token.c) };
      host.save();
      open = true; paint();
      host.notify(doneText(lang, r));
      focus('#shop-cart-title');
    }

    const api = {
      cart, paint,
      shell() {
        // Coming back to the catalog from another screen starts with the panel closed.
        if (!$('#shop-dock')) { open = false; shown = false; review = null; receipt = null; }
        sync();
        return shellHTML(view());
      },
      // Buyer or budget changed elsewhere, or a character was edited: re-price and repaint.
      changed() { review = null; paint(); },
      setMode(mode) { if (sync()) paint({ keep: true }); if (setMode(cart, mode)) { const c = buyer(); manual = c ? { id: c.id, mode } : null; edited('#catalog-mode'); } },
      sync,
      click(action, button) {
        const lang = host.lang(), key = button?.dataset?.key, catalog = host.catalog();
        if (sync()) paint({ keep: true });
        if (action === 'cart-add' || action === 'cart-add-set') {
          const pair = action === 'cart-add-set', item = findItem(catalog, button?.dataset?.id), chosen = !pair && typeof button?.closest === 'function' ? button.closest('.catalog-card')?.querySelector?.('[data-catalog-quality]')?.value : '', r = add(cart, item, lang, pair ? { quantity: 2 } : chosen ? { quality: chosen } : {});
          if (!r.ok) { host.notify(r.message); return true; }
          review = null; receipt = null; persist();
          if (r.needsOption) { open = true; paint(); host.notify(t(lang, 'needOption')); focus(`[data-cart-option="${attr(r.key)}"]`); }
          else { paint(); host.notify(t(lang, pair ? 'addedSet' : 'added', itemName(item, lang))); }
        } else if (action === 'cart-toggle') { const panel = $('#shop-cart'); setOpen(!(open && panel?.hidden !== true)); }
        else if (action === 'cart-mode') { const mode = button?.dataset?.mode; api.setMode(mode); if (!button?.closest?.('#shop-cart')) focus(`[data-action="cart-mode"][data-mode="${attr(mode)}"]`); }
        else if (action === 'cart-close') setOpen(false);
        else if (action === 'cart-inc' || action === 'cart-dec') {
          const line = cart.lines.find(l => lineKey(l) === key);
          if (line && setQuantity(cart, key, line.quantity + (action === 'cart-inc' ? 1 : -1), catalog)) {
            edited();
            // Keep the keyboard on the stepper; a button that just became disabled hands over to the number field.
            const again = $(`[data-action="${action}"][data-key="${attr(key)}"]`);
            if (again && !again.disabled) again.focus?.(); else focus(`[data-cart-qty="${attr(key)}"]`);
          }
        } else if (action === 'cart-remove') {
          const index = cart.lines.findIndex(l => lineKey(l) === key), name = itemName(findItem(catalog, cart.lines[index]?.itemId), lang);
          if (remove(cart, key)) {
            edited();
            const next = cart.lines[Math.min(index, cart.lines.length - 1)];
            if (next) focus(`[data-action="cart-remove"][data-key="${attr(lineKey(next))}"]`); else focus('#shop-cart-title');
            host.notify(t(lang, 'removed', name));
          }
        } else if (action === 'cart-clear') { clear(cart); edited('#shop-cart-title'); host.notify(t(lang, 'cleared')); }
        else if (action === 'cart-review') startReview();
        else if (action === 'cart-back') { review = null; paint(); focus('[data-action="cart-review"]'); }
        else if (action === 'cart-pay') pay();
        else if (action === 'cart-open-sheet') { const id = button?.dataset?.id; open = false; receipt = null; host.openSheet(id); }
        else return false;
        return true;
      },
      // A quantity field or an option select inside a cart line changed.
      field(el) {
        const data = el?.dataset || {}, catalog = host.catalog();
        if (sync()) paint({ keep: true });
        // No forced focus here: the change usually fires because the keyboard or the pointer is leaving the field.
        if (data.cartQty !== undefined) { if (setQuantity(cart, data.cartQty, el.value, catalog)) { review = null; receipt = null; persist(); paint({ barOnly: true }); soon(); } return true; }
        if (data.cartPrice !== undefined) { const bad = String(el.value ?? '').trim() !== '' && !priceUsable(el.value); el.setAttribute?.('aria-invalid', bad ? 'true' : 'false'); if (bad) window.App?.notify?.(t(window.App?.lang?.() === 'en' ? 'en' : 'ru', 'badPrice')); if (setPrice(cart, data.cartPrice, el.value)) { review = null; receipt = null; persist(); paint({ barOnly: true }); soon(); } return true; }
        if (data.cartAdjust !== undefined) { setAdjust(cart, el.value); review = null; receipt = null; persist(); paint({ barOnly: true }); soon(); return true; }
        if (data.cartOption !== undefined) { const next = setOption(cart, data.cartOption, el.value, catalog); if (next) edited(`[data-cart-option="${attr(next)}"]`) ; return true; }
        return false;
      },
      // Escape closes the panel (or steps back from the review) and returns focus to where it came from.
      key(event) {
        if (event?.key !== 'Escape' || !open || !$('#shop-cart')) return false;
        // Only when the keyboard is in the dock: Escape elsewhere belongs to whatever is open there.
        if (event.target?.closest && !event.target.closest('#shop-dock')) return false;
        if (review) { review = null; paint(); focus('[data-action="cart-review"]'); } else setOpen(false);
        return true;
      },
      state: () => ({ open, review: !!review, receipt })
    };
    doc?.addEventListener?.('keydown', event => { if (event?.key === 'Tab') measure(); if (api.key(event)) event.preventDefault?.(); });
    for (const type of ['pointerdown', 'mousedown']) doc?.addEventListener?.(type, () => { pressing = true; }, true);
    for (const type of ['pointerup', 'pointercancel', 'mouseup']) doc?.addEventListener?.(type, () => { pressing = false; if (pending) later(flush); }, true);
    // The price field and the percentage are not routed by app.js: they listen here.
    doc?.addEventListener?.('change', event => { const d = event?.target?.dataset; if (d && (d.cartPrice !== undefined || d.cartAdjust !== undefined)) api.field(event.target); });
    // Runs after the app's own click handler, so an action pressed right after typing sees the panel it was pressed in.
    doc?.addEventListener?.('click', () => { pressing = false; flush(); });
    // The wallet (money.js) changed somebody's money while the shop is on screen.
    doc?.addEventListener?.('nc-money', () => { if ($('#shop-dock')) api.changed(); });
    // The cart is shared by every tab of the app; follow what the other tabs do with it.
    win?.addEventListener?.('storage', event => { if ((event?.key == null || event.key === KEY) && sync()) paint({ keep: true }); });
    return api;
  }

  window.ShopCart = { isPiece, KEY, MAX_LINES, MAX_QTY, MODES, text: t, emptyCart, lineKey, buyable, refusal, sanitize, serialize, load, store, add, setQuantity, setOption, setPrice, priceUsable, setAdjust, qualityOptions, MAX_PRICE, ADJUST_MIN, ADJUST_MAX, remove, clear, setMode, budgets, covers, pickMode, alternative, plan, checkout, moneyHTML, panelHTML, shellHTML, toggleText, controller };
})();

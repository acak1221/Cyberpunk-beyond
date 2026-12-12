// A release that changes a single lazy file. Run it on a fresh loopback origin so the real
// ServiceWorker registration, activation and offline navigation are exercised in two tabs.
const fs = require('node:fs'), path = require('node:path'), offlineOrigin = require('./offline-origin.cjs');
const sha = body => require('node:crypto').createHash('sha256').update(body).digest('hex');

module.exports = async function offlineRecovery({ check, device, out }) {
  await check('offline recovery: retry first install and use both builds across a two-tab update', async fail => {
    const read = file => fs.readFileSync(path.join(out, file));
    const sw = read('sw.js').toString(), first = JSON.parse(sw.match(/const VERSION = (".*?");/)[1]);
    const next = 'badc0ffee123', book = 'nc-book.js', changed = Buffer.concat([read(book), Buffer.from('\nwindow.newBookBuild=true;')]);
    const oldHash = sha(read(book)), newHash = sha(changed);
    const integrity = hash => Buffer.from(hash, 'hex').toString('base64');
    let available = false, update = false;
    const downloads = [];
    const { ctx, page } = await device({ width: 320, lang: 'en', look: 'cyber' });
    const { base, stop } = await offlineOrigin(out, (file, url, body) => {
      if (!available && file === 'sw.js') return null;
      if (update) {
        if (url.search === '?v=' + next) downloads.push(file);
        if (file === book) body = changed;
        if (file === 'index.html' || file === 'sw.js') {
          body = body.toString().replaceAll(first, next).replaceAll(oldHash, newHash).replaceAll(integrity(oldHash), integrity(newHash));
        }
      }
      return body;
    });
    try {
      await page.goto(base);
      await page.getByRole('button', { name: 'Retry', exact: true }).waitFor({ timeout: 10000 });
      const usable = await page.evaluate(async () => {
        await document.fonts.ready;
        const toast = document.querySelector('#pwa-toast');
        await Promise.allSettled(toast.getAnimations().map(a => a.finished));
        const box = toast.getBoundingClientRect(), die = document.querySelector('.qd-fab:not([hidden])')?.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth && box.height <= 80
          && (!die || die.right <= box.left || die.left >= box.right)
          && [...toast.querySelectorAll('button')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44);
      });
      if (!usable) fail('the offline notice is too large for a narrow screen or hides the quick die');
      available = true;
      await ctx.setOffline(true);
      await ctx.setOffline(false);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller && !document.querySelector('#pwa-toast.visible'), null, { timeout: 20000 });
      const other = await ctx.newPage();
      await other.goto(base);
      await other.evaluate(() => { window.unsubmitted = 'keep'; });
      update = true;
      await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
      await page.locator('#pwa-toast.visible button.btn').waitFor({ timeout: 20000 });
      if (downloads.length !== 1 || downloads[0] !== book) fail('unexpected update downloads: ' + downloads.join());
      await page.locator('#pwa-toast .pwa-toast-close').click();
      await page.goto(base + '#/sheet/v1');
      await page.waitForSelector('.sheet-dock', { timeout: 6000 });
      const chipFits = () => page.waitForFunction(() => {
        const rect = document.querySelector('#pwa-chip').getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight && rect.height >= 44 &&
          [...document.querySelectorAll('.qd-fab:not([hidden]),.to-top:not([hidden]),.bottom-nav,.sheet-dock,.topbar')].every(el => {
            const b = el.getBoundingClientRect();
            return b.right <= rect.left || b.left >= rect.right || b.bottom <= rect.top || b.top >= rect.bottom;
          });
      }, null, { timeout: 2500 }).then(() => true, () => false);
      if (!await chipFits()) fail('the update chip overlaps a control on the sheet');
      await page.setViewportSize({ width: 320, height: 568 });
      await page.evaluate(() => window.NativeUI.setStyle('board'));
      if (!await chipFits()) fail('the update chip covers the expanded Dossier HUD');
      await page.evaluate(() => window.MoreSheet.open());
      await page.locator('#pwa-chip').waitFor({ state: 'hidden', timeout: 2500 });
      await page.evaluate(() => window.MoreSheet.close());
      await page.locator('#pwa-chip').waitFor({ state: 'visible', timeout: 2500 });
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForSelector('.to-top:not([hidden])', { timeout: 4000 });
      if (!await chipFits()) fail('the update chip overlaps a control on a scrolled sheet');
      await page.locator('#pwa-chip').click();
      await page.waitForFunction(v => document.documentElement.dataset.build === v && !!window.App, next);
      // Playwright's simulated WebKit outage can reject requests before the worker sees them.
      // Shutting down the only origin proves both tabs really have their own files.
      await stop();
      for (const tab of [other, page]) {
        await tab.goto(base + '#/book');
        await tab.waitForFunction(() => !!window.Book || !!document.querySelector('[data-lazy-retry]'), null, { timeout: 10000 });
        const state = await tab.evaluate(() => ({ book: !!window.Book, updated: !!window.newBookBuild, draft: window.unsubmitted }));
        if (!state.book || state.updated !== (tab === page)) fail('the wrong reader was opened ' + JSON.stringify(state));
        if (tab === other && state.draft !== 'keep') fail('the other tab lost work');
      }
      // Only after checking the untouched draft, reload both tabs explicitly into the current build.
      for (const tab of [other, page]) {
        await tab.reload();
        await tab.waitForFunction(v => document.documentElement.dataset.build === v && !!window.newBookBuild, next, { timeout: 10000 });
        await tab.goto(base + 'catalog');
        await tab.waitForFunction(() => window.App?.getState()?.view === 'catalog' && !!window.ShopCart, null, { timeout: 10000 });
      }
    } finally {
      await ctx.close();
      await stop();
    }
  });
};

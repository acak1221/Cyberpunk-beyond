// Real page, real downloads and real Web Locks. Fail only the write to this profile's main archive.
module.exports = async function archiveRecovery({ check, device, BASE, axeAt }) {
  const key = 'nightcity-red-v1';
  const download = '[data-store-action="download-unsaved"]';
  const retry = '[data-store-action="retry-save"]';
  const take = '[data-store-action="take-over"]';
  const erase = '[data-set="erase-open"]';
  await check('archive recovery: a rejected write keeps a downloadable JSON and can be retried before reload', async fail => {
    const { ctx, page } = await device({ width: 390 });
    try {
      page.setDefaultTimeout(8000);
      await page.goto(BASE + '#/settings');
      await page.waitForSelector(erase);
      const saved = await page.evaluate(async key => {
        const before = localStorage.getItem(key);
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (this === localStorage && k === key) throw new DOMException('No room', 'QuotaExceededError');
          return original.call(this, k, v);
        };
        window.allowSave = () => { Storage.prototype.setItem = original; };
        App.getState().characters[0].name = 'Kite';
        const outcome = await App.save();
        return { reason: outcome.reason, unchanged: localStorage.getItem(key) === before };
      }, key);
      if (!saved.unchanged || saved.reason !== 'storage') fail('the rejected write did not preserve the old archive');
      await page.waitForSelector(download);
      await axeAt(page, '.store-unsaved', 'archive warning', fail);
      const [file] = await Promise.all([page.waitForEvent('download'), page.click(download)]);
      const stream = await file.createReadStream(), parts = [];
      for await (const data of stream) parts.push(data);
      const raw = Buffer.concat(parts).toString('utf8');
      const name = await page.evaluate(raw => App.archive.read(JSON.parse(raw)).snapshot.characters[0].name, raw);
      if (name !== 'Kite') fail('the exported JSON does not contain the changes in memory');
      await page.evaluate(() => window.allowSave());
      await page.click(retry);
      await page.waitForSelector(retry, { state: 'hidden' });
      await page.reload();
      await page.waitForSelector(erase);
      if (await page.evaluate(() => App.getState().characters[0]?.name) !== 'Kite') fail('the retry did not survive reload');
      for (const error of page.errs) fail(error);
    } finally { await ctx.close(); }
  });
  await check('archive recovery: reload and hand over editing between tabs without losing the last save', async fail => {
    const { ctx, page } = await device({ width: 390, lang: 'en' });
    try {
      ctx.setDefaultTimeout(8000);
      await page.goto(BASE + '#/settings');
      await page.waitForSelector(erase);
      await page.evaluate(() => { App.getState().characters[0].name = 'Nova'; App.save(); });
      await page.reload();
      await page.waitForSelector(erase);
      const other = await ctx.newPage();
      other.on('pageerror', e => fail(e.message));
      await other.goto(BASE + '#/settings');
      await other.waitForSelector(take);
      if (await other.locator(erase).count()) fail('a read-only tab can erase the archive');
      await other.click(take);
      await page.waitForSelector(take);
      await other.waitForSelector(erase);
      if (await other.evaluate(() => App.getState().characters[0]?.name) !== 'Nova') fail('the new editor did not receive the latest change');
      await other.evaluate(async () => { App.getState().characters[0].name = 'Luna'; await App.save(); });
      await other.close();
      await page.waitForSelector(erase);
      await page.waitForFunction(() => App.getState().characters[0]?.name === 'Luna');
      if (!(await page.evaluate(() => App.archive.canEdit()))) fail('the original tab stayed read-only');
      for (const error of page.errs) fail(error);
    } finally { await ctx.close(); }
  });
};

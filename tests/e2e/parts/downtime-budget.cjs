// A trial expense must survive typing and blur without triggering the generic sheet save.
module.exports = async function downtimeBudget({ check, device, BASE, until, character }) {
  await check('downtime budget: preview, jump to an earlier bill, reprice, settle once and reload on a phone', async fail => {
    const { ctx, page } = await device({ width: 390, lang: 'en' });
    try {
      page.setDefaultTimeout(6000);
      await page.goto(BASE + '#/sheet/' + character.id);
      await page.waitForSelector('[data-sheet-tab="life"]');
      await page.evaluate(() => {
        Object.assign(window.App.active().extra, {
          cash: 1250, calendar: { version: 1, date: '2045-04-09', marks: { living: '2045-02' } },
          living: { version: 1, current: { period: '2045-04', home: 'cube', life: 'generic' },
            log: [{ period: '2045-03', choice: 'kibble', type: 'life', amount: 100 }] }
        });
        window.App.save();
        window.App.render();
      });
      await page.click('.sheet-tabs [data-sheet-tab="life"]');
      const panel = page.locator('[data-dt-budget]'), trial = panel.locator('[data-dt-cost]');
      const shows = text => until(() => panel.locator('summary').textContent().then(s => s.includes(text)), 2500, 50);
      if (!(await shows('1 300 eb'))) fail('an unpaid month was skipped or the paid lifestyle counted twice');
      const before = await page.evaluate(() => JSON.stringify(window.App.active().extra));
      await panel.locator('summary').click();
      await trial.pressSequentially('15', { delay: 50 });
      if ((await trial.inputValue()) !== '15' || !(await panel.locator('output').textContent()).includes('65 eb')) fail('typing the trial lost a key or the balance');
      if ((await page.evaluate(() => JSON.stringify(window.App.active().extra))) !== before) fail('the preview changed the sheet');
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail('expanded budget overflows the phone');
      await panel.locator('[data-dt="bill"]').click();
      if (!(await until(() => page.evaluate(() => document.activeElement?.id === 'sheet-living'), 2500, 50))) fail('the month shortcut did not focus the payment form');
      if ((await page.inputValue('[data-living-period]')) !== '2045-03') fail('wrong month opened');
      if ((await page.evaluate(() => window.App.active().extra.cash)) !== 1250) fail('jumping to a bill spent cash');
      await page.selectOption('[data-living-home]', 'cargo');
      if (!(await shows('2 300 eb')) || !(await page.textContent('[data-cal-row="living"]')).includes('1 000 eb')) fail('changed rent did not reach the budget and the calendar');
      await page.selectOption('[data-living-home]', 'cube');
      await page.click('[data-living-pay="month"]');
      if (!(await shows('800 eb'))) fail('the remaining bill is wrong after paying');
      await page.reload();
      await panel.waitFor();
      const extra = await page.evaluate(() => window.App.active().extra);
      if (extra.cash !== 750 || extra.living.log.length !== 2 || !(await shows('800 eb'))) fail('the payment was lost or counted twice after reload');
      for (const error of page.errs) fail(error);
    } finally { await ctx.close(); }
  });
};

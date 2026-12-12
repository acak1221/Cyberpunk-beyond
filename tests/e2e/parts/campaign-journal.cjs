// The GM journal in the bundled app. Player visibility is read from the real room payload.
const { readFile } = require('node:fs/promises');
module.exports = async function campaignJournal({ check, device, BASE, axeAt }) {
  await check('campaign journal: template, private search, filtered download, undo and GM shortcuts', async fail => {
    const { ctx, page } = await device({ width: 390, lang: 'ru' });
    try {
      page.setDefaultTimeout(6000);
      const action = key => page.locator('[data-campaign-action="journal-' + key + '"]');
      await page.goto(BASE + '#/campaigns');
      await page.waitForSelector('[data-campaign-action="journal-open"]');
      await page.evaluate(() => {
        const c = window.App.getState().campaigns[0];
        c.journal = Array.from({ length: 35 }, (_, i) => ({
          id: 'j' + i, at: Date.now() - i * 1000, auto: false,
          text: i === 0 ? 'Public note' : 'Точка ' + i
        }));
        c.journalShared = ['j0'];
        window.App.render();
      });
      const shared = () => page.evaluate(() => window.RoomJournal.payload(window.App.getState().campaigns[0]).data.list.map(e => e.text));
      await action('open').click();
      const journalVisible = await page.locator('[data-campaign-journal]').evaluate(async el => {
        const visible = () => {
          const top = el.getBoundingClientRect().top;
          const bar = document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
          return el === document.activeElement && top >= Math.max(55, bar) && top < innerHeight;
        };
        if (!visible()) return false;
        // The native theme compacts roster hints on the next frame. Check after layout too.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return visible();
      });
      if (!journalVisible) fail('missing focus or journal hidden by the top bar');
      await action('more').click();
      if (await page.locator('.jr-entry').count() <= 12) fail('the next page did not appear');
      await page.fill('#campaign-journal-text', 'Private clue');
      await action('template').click();
      const draft = await page.inputValue('#campaign-journal-text');
      if (!draft.startsWith('Итоги сессии') || !draft.includes('Private clue')) fail('template lost the draft');
      await action('add').click();
      await page.fill('#campaign-journal-search', 'ТОЧКА');
      if (!await page.locator('#campaign-journal-search').evaluate(el => el === document.activeElement)) fail('search lost focus');
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) fail('journal overflowed the phone');
      await axeAt(page, '[data-campaign-journal]', 'filtered campaign journal', fail);
      const [download] = await Promise.all([page.waitForEvent('download'), action('export-filtered').click()]);
      const text = await readFile(await download.path(), 'utf8');
      if (!text.includes('Точка 34') || text.includes('Private clue') || text.includes('Public note')) fail('the file did not match the filtered journal');
      await action('latest').click();
      if (await page.locator('.jr-entry').count() !== 1 || !(await page.locator('.jr-entry').innerText()).includes('Private clue')) fail('latest recap not found');
      await action('del').click();
      await page.click('#app-notice .notice-action');
      if (await page.locator('.jr-entry').count() !== 1) fail('undo failed');
      if (JSON.stringify(await shared()) !== '["Public note"]') fail('private text leaked or sharing changed');
      await action('back').click();
      await page.click('[data-camp-menu] summary');
      await page.click('[data-campaign-action="goto-gm"][data-section="weather"]');
      await page.waitForSelector('[data-gm-hub][data-tab="world"] [data-gx-section="weather"]');
      if (!await page.locator('[data-gx-section="weather"]').evaluate(el => el === document.activeElement && el.getBoundingClientRect().top >= 115)) fail('the weather shortcut did not reach the visible tool');
      for (const e of page.errs) fail(e);
    } finally { await ctx.close(); }
  });
};

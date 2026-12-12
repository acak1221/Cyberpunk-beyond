// The palette in a production build: the catalog arrives through a lazy chunk.
module.exports = async function palette({ check, device, BASE, axeAt }) {
  await check('command palette: filter results, load more, focus the exact match and clear recent choices', async fail => {
    for (const [lang, look, theme, width] of [['ru', 'native', 'light', 360], ['en', 'board', 'dark', 1280]]) {
      const { ctx, page } = await device({ lang, look, theme, width });
      try {
        page.setDefaultTimeout(5000);
        await page.goto(BASE);
        await page.waitForSelector('.content h1');
        await page.keyboard.press('Control+k');
        const search = page.locator('#cmdk-input'), category = page.locator('#cmdk-kind');
        await search.fill('erKjy');
        if (!(await page.locator('.cmdk-layout').isVisible()) || !/Уклонение|Evasion/.test(await page.locator('.cmdk-opt').first().innerText())) fail('keyboard correction is missing');
        await category.selectOption('catalog');
        await search.fill('');
        if (await page.locator('.cmdk-opt').count() !== 40) fail('first catalog page');
        await page.click('.cmdk-more');
        if (await page.locator('.cmdk-opt').count() !== 80 || await search.getAttribute('aria-activedescendant') !== 'cmdk-opt-40') fail('show more should move to the first new option');
        await search.fill('Flak');
        await axeAt(page, '.cmdk', 'palette ' + lang, fail);
        if (await page.evaluate(() => document.querySelector('.cmdk-box').scrollWidth > document.querySelector('.cmdk-box').clientWidth)) fail('palette wider than the phone');
        await page.locator('.cmdk-opt').filter({ hasText: '369' }).first().click();
        await page.waitForSelector('.catalog-card:focus .catalog-add[data-id="extra-program-flak"]');
        await page.keyboard.press('Control+k');
        if (!await page.locator('.cmdk-opt').first().locator('.cmdk-recent').isVisible()) fail('missing recent marker');
        await page.click('.cmdk-clear');
        if (await page.evaluate(() => window.CommandPalette.recents().length || document.activeElement.id !== 'cmdk-input')) fail('clearing recent commands did not clear or restore focus');
        // In English the Cyberleg alias matches almost a hundred items, more than a catalog page.
        await category.selectOption('catalog');
        await search.fill(lang === 'en' ? 'кибернога' : 'Cyberleg');
        await search.press('Enter');
        await page.waitForSelector('.catalog-card:focus .catalog-add[data-id="cyberware-cyberleg"]');
        await page.keyboard.press('Control+k');
        await category.selectOption('rule');
        await search.fill('стр. 129');
        if (!await page.locator('.cmdk-opt').count()) fail('no page search results');
        await search.fill('Автоматический огонь');
        await page.locator('.cmdk-opt').filter({ hasText: '138' }).first().click();
        await page.waitForSelector('.rule-card:focus .rule-source[data-page="138"]');
        if (await page.evaluate(() => window.App.getState().history.length)) fail('viewing a rule unexpectedly rolled the skill');
        for (const e of page.errs) fail(e);
      } finally { await ctx.close(); }
    }
  });
};

// Local character pins should survive a reload without changing a sheet or its order in the archive.
module.exports = async function characterPins({ check, device, BASE, until, character }) {
  await check('character pins: keep a favorite, search by role and open the only result on Enter', async fail => {
    const { ctx, page } = await device({ width: 390, lang: 'ru' });
    try {
      await page.goto(BASE + '#/characters');
      const cards = page.locator('.character-grid [data-character-card]:visible');
      const query = page.locator('[data-char-tags="query"]');
      const pin = page.locator('[data-cl="pin"][data-id="c2"]');
      await cards.first().waitFor();
      await page.evaluate(c => {
        const s = window.App.getState();
        s.characters.push({ ...c, id: 'c2', name: 'Ива Фрост', role: 'netrunner', rank: 2, extra: { uid: 'c2' } });
        window.App.save();
        window.App.render();
      }, character);
      await page.selectOption('[data-cl-sort]', 'rank');
      if (await cards.first().getAttribute('data-character-card') !== 'v1') fail('rank sort should put the Solo first');
      if (!(await until(() => page.evaluate(() => JSON.parse(localStorage.getItem('nightcity-red-v1')).characters.length === 2)))) {
        fail('the second sheet was not saved'); return;
      }
      // The star can be used from the keyboard, even when reordering takes it out of its old place.
      await pin.focus();
      await page.keyboard.press('Enter');
      if (!(await pin.evaluate(b => b === document.activeElement && b.getAttribute('aria-pressed') === 'true'))) fail('the star lost its focus or pressed state');
      await page.reload();
      await pin.waitFor();
      if (await cards.first().getAttribute('data-character-card') !== 'c2' || await pin.getAttribute('aria-pressed') !== 'true') fail('the pin was not remembered');
      const ids = await page.evaluate(() => JSON.parse(localStorage.getItem('nightcity-red-v1')).characters.map(c => c.id).join());
      if (ids !== 'v1,c2') fail('pinning changed archive order');
      await query.fill('netrunner');
      if (await cards.count() !== 1 || await cards.first().getAttribute('data-character-card') !== 'c2') fail('English role did not filter the Russian list');
      await query.fill('нетраннер Фрост');
      await query.press('Enter');
      if (!(await until(() => page.evaluate(() => location.hash === '#/sheet/c2')))) fail('Enter did not open the match');
      for (const e of page.errs) fail(e);
    } finally { await ctx.close(); }
  });
};

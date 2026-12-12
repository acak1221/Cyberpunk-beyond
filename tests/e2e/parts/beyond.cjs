// Shop and home in the bundled app. All fixtures are local to an isolated browser profile.
module.exports = async function beyond({ check, device, BASE, axeAt }) {
  await check('home and sidebar: welcome without data, tablet theme controls and draft recovery', async fail => {
    for (const [width, look, lang] of [[821, 'native', 'ru'], [1024, 'board', 'ru'], [1280, 'cyber', 'en'], [320, 'native', 'en']]) {
      const { ctx, page } = await device({ width, lang, look, theme: 'light', data: false });
      try {
        page.setDefaultTimeout(5000);
        await page.goto(BASE);
        await page.waitForSelector('.home-hero');
        if (lang === 'en') await page.click('.topbar [data-lang="en"]');
        await page.evaluate(() => document.fonts.ready);
        if (width > 820) {
          const outside = await page.evaluate(() => {
            const side = document.getElementById('app-sidebar');
            return [...side.querySelectorAll('.drawer-quick button')].filter(b =>
              b.getBoundingClientRect().right > side.getBoundingClientRect().right || b.scrollWidth > b.clientWidth + 1
            ).map(b => b.innerText);
          });
          if (outside.length) fail(look + ' cropped controls: ' + outside.join(', '));
        }
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fail(look + ': horizontal overflow');
        await axeAt(page, '.home', look + ' welcome', fail);
        if (width === 821) {
          await page.locator('.home-path-main').click();
          await page.waitForSelector('.content h1');
          await page.evaluate(() => {
            window.WizardAutosave.write(window.App.editScope(), 'streetrat', {name: 'Meridian', method: 'streetrat', step: 0});
            window.App.navigate('overview');
          });
          await page.reload();
          await page.waitForSelector('.home .wizard-draft');
          if (!/Meridian/.test(await page.innerText('.home .wizard-draft'))) fail('draft missing from Home');
          await page.click('.home .wizard-draft');
          if (!page.url().includes('#/quick-builder')) fail('draft did not open the quick builder');
        }
        for (const e of page.errs) fail(e);
      } finally { await ctx.close(); }
    }
  });
  await check('split payment on a phone: exact receipt, ledger and inventory survive a reload', async fail => {
    for (const [width, lang, look] of [[320, 'en', 'board'], [390, 'ru', 'native'], [390, 'en', 'cyber']]) {
      const { ctx, page } = await device({ width, lang, look, theme: 'light' });
      try {
        page.setDefaultTimeout(5000);
        await page.goto(BASE);
        await page.evaluate(() => {
          const data = JSON.parse(localStorage.getItem('nightcity-red-v1'));
          data.characters[0].extra = { cash: 55, gearBudget: 35, fashionBudget: 75 };
          localStorage.setItem('nightcity-red-v1', JSON.stringify(data));
          localStorage.setItem('nightcity-red-cart-v1', JSON.stringify({ mode: 'cash', lines: [
            { itemId: 'cyberware-biomonitor', quantity: 1, priceOverride: 65 },
            { itemId: 'weapon-medium-pistol', quantity: 1 }
          ] }));
        });
        await page.reload();
        await page.goto(BASE + '#/catalog');
        await page.selectOption('#catalog-target', 'v1');
        await page.click('#shop-toggle');
        await page.selectOption('#catalog-mode', 'split');
        await page.click('[data-action="cart-review"]');
        const pay = page.locator('[data-action="cart-pay"]');
        await pay.scrollIntoViewIfNeeded();
        if (!await pay.evaluate(b => {
          const r = b.getBoundingClientRect();
          return b.contains(document.elementFromPoint(r.right - 14, r.top + r.height / 2));
        })) fail(look + ': the payment button is covered');
        if (await page.locator('[data-cart-breakdown] dd').count() !== 3) fail(look + ': missing payment breakdown');
        if (await page.evaluate(() => [document.documentElement, document.querySelector('#shop-cart')].some(el => el.scrollWidth > el.clientWidth + 1))) fail(look + ': horizontal scroll');
        await axeAt(page, '#shop-dock', look + ' payment', fail);
        await pay.click();
        await page.waitForSelector('.shop-done');
        if (await page.locator('[data-cart-breakdown] dd').count() !== 3) fail(look + ': missing receipt breakdown');
        await page.reload();
        await page.waitForSelector('#shop-dock');
        const saved = await page.evaluate(() => {
          const c = window.App.getState().characters[0], x = c.extra;
          return [x.cash, x.gearBudget, x.fashionBudget, x.walletLog?.[0]?.delta, x.items.length, x.weapons.length, c.humanity, localStorage.getItem('nightcity-red-cart-v1')];
        });
        if (JSON.stringify(saved) !== '[40,0,10,-15,1,1,60,null]') fail(look + ': unexpected checkout ' + JSON.stringify(saved));
        for (const e of page.errs) fail(e);
      } finally { await ctx.close(); }
    }
  });
};

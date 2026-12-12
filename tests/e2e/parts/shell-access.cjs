// Regression checks for the sticky bars and for moving keyboard focus inside the phone menu.
module.exports = async function shellAccess({ check, device, BASE, axeAt }) {
  await check('phone navigation: focus stays visible through Tab, a role change and rotation', async fail => {
    for (const [width, look, lang] of [[320, 'native', 'ru'], [390, 'board', 'en'], [320, 'cyber', 'ru']]) {
      const { page, ctx } = await device({ width, look, lang });
      try {
        page.setDefaultTimeout(5000);
        await page.setViewportSize({ width, height: 480 });
        await page.goto(BASE + '#/settings');
        // The production build can paint the heading before its async CSS
        // guard lifts. Wait for both the controls and their final layout.
        await page.waitForSelector('html:not(.nc-css) #main-content button[data-ui-style="native"]');
        await page.waitForSelector('html:not(.nc-css) .skip-link');
        await page.evaluate(() => document.fonts.ready);
        if (!await page.evaluate(() => {
          const title = document.querySelector('.top-context strong');
          return title.clientWidth >= title.scrollWidth - 1 && title.clientHeight >= title.scrollHeight - 1 &&
            document.querySelector('.topbar .top-gear').clientWidth >= 44 &&
            document.querySelector('.topbar .lang-switch [aria-pressed="true"]')?.dataset.lang === document.documentElement.lang &&
            document.documentElement.scrollWidth <= innerWidth + 1;
        })) fail(look + ': the header cuts off the title, language or settings');
        const visible = async (selector, step) => {
          // WebKit scrolls the focused button into view after the key event.
          // Wait for the entire control to clear the bars or its dialog edges.
          try {
            await page.waitForFunction(sel => {
              const el = document.activeElement;
              if (!el?.matches(sel)) return false;
              const r = el.getBoundingClientRect(), body = el.closest('.more-body')?.getBoundingClientRect();
              if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) return false;
              if (body) return r.top >= body.top - 1 && r.bottom <= body.bottom + 1;
              if (!el.closest('#main-content')) return true;
              return r.top >= document.querySelector('.topbar').getBoundingClientRect().bottom - 1 &&
                r.bottom <= document.querySelector('.bottom-nav').getBoundingClientRect().top + 1;
            }, selector, { timeout: 1500 });
          } catch (error) {
            if (error.name !== 'TimeoutError') throw error;
            const actual = await page.evaluate(() => {
              const el = document.activeElement, r = el.getBoundingClientRect();
              const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
              return [el.tagName, el.id || el.className, el.dataset.uiStyle || el.dataset.uiTheme, Math.round(r.top), Math.round(r.bottom), hit?.className].join(' ');
            });
            fail(look + ': keyboard focus is missing or covered ' + step + ' (' + actual + ')');
          }
        };
        await page.focus('.skip-link');
        await page.keyboard.press('Enter');
        const clear = await page.evaluate(() =>
          document.activeElement.id === 'main-content' &&
          document.querySelector('#main-content h1').getBoundingClientRect().top >= document.querySelector('.topbar').getBoundingClientRect().bottom - 1
        );
        if (!clear) fail(look + ': heading hidden under the header');
        // The next controls are the three looks, then the themes. At 480px tall the
        // fixed navigation bar used to cover the focused buttons at the bottom.
        for (const value of ['native', 'board', 'cyber', 'auto', 'dark', 'light', 'black']) {
          await page.keyboard.press('Tab');
          const attr = ['native', 'board', 'cyber'].includes(value) ? 'data-ui-style' : 'data-ui-theme';
          await visible('#main-content button[' + attr + '="' + value + '"]', 'in settings, ' + value);
        }
        await page.click('.menu-toggle');
        await visible('.more-tile[aria-current="page"]', 'when opening More from Settings');
        if (axeAt) await axeAt(page, '#more-sheet', look + ' menu', fail);
        const keptPlace = await page.evaluate(() => {
          const body = document.querySelector('.more-body');
          body.scrollTop = 0;
          window.App.render();
          return body.isConnected && body.scrollTop === 0;
        });
        if (!keptPlace) fail(look + ': unrelated page render moved the menu');
        await page.focus('.more-close');
        await page.keyboard.press('Tab');
        await visible('.more-group:first-child .more-tile:first-child', 'moving from Close to the first tile');
        await page.keyboard.press('Shift+Tab');
        await visible('.more-close', 'moving back to Close');
        await page.keyboard.press('Shift+Tab');
        await visible('#more-sheet [data-role-set="gm"]', 'after reverse wrapping');
        const before = await page.evaluate(() => scrollY);
        await page.keyboard.press('Shift+Tab');
        await visible('#more-sheet [data-role-set="player"]', 'moving back to player');
        // A partially visible row used to stay clipped while tabbing upwards.
        const views = await page.$$eval('#more-sheet .more-tile', tiles => tiles.map(tile => tile.dataset.moreView));
        for (const view of views.reverse()) {
          await page.keyboard.press('Shift+Tab');
          await visible('.more-tile[data-more-view="' + view + '"]', 'moving back to ' + view);
        }
        await page.keyboard.press('Shift+Tab');
        await visible('.more-close', 'after reaching the first tile');
        await page.keyboard.press('Shift+Tab');
        await visible('#more-sheet [data-role-set="gm"]', 'returning to the role switch');
        await page.click('#more-sheet [data-role-set="player"]');
        await visible('#more-sheet [data-role-set="player"][aria-pressed="true"]', 'after switching to player');
        await page.click('#more-sheet [data-role-set="gm"]');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await visible('#more-sheet [data-role-set="gm"][aria-pressed="true"]', 'after switching to GM');
        if (Math.abs(await page.evaluate(() => scrollY) - before) > 1) fail(look + ': changing roles scrolled the underlying page');
        await page.keyboard.press('Escape');
        await visible('.menu-toggle', 'on return to the replaced opener');
        await page.click('.bottom-nav [data-shell="menu"]');
        await page.setViewportSize({ width: 1100, height: 520 });
        await page.keyboard.press('Escape');
        if (!await page.evaluate(() => document.activeElement.id === 'main-content' && !document.querySelector('#app').inert)) {
          fail(look + ': hidden opener lost focus after rotating');
        }
        await page.setViewportSize({ width, height: 480 });
        await page.goto(BASE + '#/combat');
        await page.waitForSelector('.bottom-nav [data-ctx="next"]');
        const gap = await page.evaluate(() => innerWidth - document.querySelector('.bottom-nav [data-shell="menu"]').getBoundingClientRect().right);
        if (gap > 10) fail(look + ': a four-item navigation bar still has an empty fifth column');
        for (const e of page.errs) fail(e);
      } finally { await ctx.close(); }
    }
  });
};

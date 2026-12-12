// Real mobile interactions that the wizard's DOM-free tests cannot cover.
module.exports = async function quickBuilder({check, device, BASE, axeAt}) {
  await check('quick builder on a narrow phone: edit, recover a draft, validate and review', async fail => {
    const {ctx, page} = await device({width:320, look:'native', theme:'light', data:false});
    try {
      page.setDefaultTimeout(5000);
      const act = a => page.click('[data-quick-action="' + a + '"]');
      const focused = sel => page.evaluate(s => !!document.activeElement?.matches(s) && !!document.activeElement.getClientRects().length,sel);
      await page.goto(BASE + '#/builder-choice');
      await page.locator('[data-action="start-builder"][data-method="edgerunner"]').first().click();
      await page.reload();
      await page.waitForSelector('[data-quick-roll="9"]',{state:'attached'});
      await page.fill('[data-quick-field="name"]','Pulse');
      await page.locator('.quick-role-info summary').press('Enter');
      await page.locator('[data-quick-role-id="medtech"]').press('Enter');
      if (await page.inputValue('[data-quick-role]') !== 'medtech' || !await focused('[data-quick-role]')) fail('role comparison did not update the select and focus it');
      await page.locator('.quick-stats summary').press('Enter');
      await page.selectOption('[data-quick-roll="0"]','9');
      if (!await focused('[data-quick-roll="0"]')) fail('choosing a manual roll collapsed the list or lost focus');
      await act('roll');
      await act('undo-roll');
      if (await page.inputValue('[data-quick-roll="0"]') !== '9' || await page.inputValue('[data-quick-roll="1"]') !== '') fail('Undo did not restore partial rolls');
      await act('roll');
      await page.click('.quick-fold:has(.quick-skills) summary');
      const level = page.locator('[data-quick-skill]').first(), original = await level.inputValue();
      await level.fill('1');
      await act('next');
      if (!await focused('[data-quick-skill][aria-invalid=true]')) fail('an invalid skill is inside a closed fold or lacks focus');
      await level.fill(original);
      await act('next');
      await page.check('[data-quick-confirm="confirmAll"]');
      await act('next');
      await page.reload();
      await page.waitForSelector('.quick-preview');
      if (await page.textContent('.quick-review-line') !== 'Pulse') fail('the review did not survive reload');
      const layout = await page.evaluate(() => {
        const progress = document.querySelector('.quick-progress');
        const buttons = [...document.querySelectorAll('.quick-nav button')].map(b=>b.getBoundingClientRect());
        return progress.scrollWidth <= progress.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1 &&
          buttons.length === 2 && Math.abs(buttons[0].top - buttons[1].top) < 8 && buttons.every(b=>b.height >= 44 && b.width >= 44);
      });
      if (!layout) fail('step labels or the action row do not fit at 320 px');
      await axeAt(page, '#main-content', 'quick review, native light 320', fail);
      for (const error of page.errs) fail(error);
    } finally { await ctx.close(); }
  });
};


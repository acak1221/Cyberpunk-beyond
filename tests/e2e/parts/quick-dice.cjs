// Exercise the real roll engine: saving a preset must not count as a roll or send anything to a room.
module.exports = async function quickDice({ check, device, BASE, wait, until, axeAt, brokerUrl }) {
  await check('saved quick dice: create, repeat 50 dice with a modifier, save a check from history, edit and undo', async fail => {
    const { ctx, page: p } = await device({ width: 320, lang: 'en' });
    const click = s => p.locator(s).first().click();
    const field = s => p.locator(`[data-qd-value="${s}"]`);
    try {
      await p.setViewportSize({ width: 320, height: 600 });
      await p.goto(BASE + '#/dice');
      await click('.qd-launch');
      await click('[data-qd-custom]');
      await field('n').fill('1'); await field('sides').fill('2'); await field('bonus').fill('-100');
      if ((await p.locator('[data-qd-outlook]').innerText()) !== 'Total from -99 to -98') fail('the preview hid a negative total');
      await p.fill('[data-qd-name]', 'Metro <b>1</b>');
      await field('n').fill('51');
      await click('[data-qd-save]');
      if (!(await p.locator('[data-qd-error]').innerText()).includes('50')) fail('an invalid count did not show the limit');
      await field('n').fill('50'); await field('sides').fill('100'); await field('bonus').fill('-7');
      if ((await p.locator('[data-qd-preview]').innerText()) !== '50d100 − 7') fail('the preview missed the modifier');
      await axeAt(p, '.qd-sheet', 'quick dice editor', fail);
      await click('[data-qd-save]');
      if (await p.evaluate(() => App.getState().history.length || RollHistory.all().length || JSON.stringify(App.getState()).includes('Metro'))) fail('saving changed the archive or history');
      await p.reload(); await click('.qd-launch');
      if (!(await p.locator('[data-qd-use]').innerText()).includes('Metro <b>1</b>')) fail('the saved name did not survive the reload or was treated as markup');
      await click('[data-qd-use]');
      const q = await p.evaluate(() => {
        const panel = document.querySelector('.qd-sheet'), close = panel.querySelector('.qd-close'), chip = document.getElementById('app-notice');
        return { overflow:panel.scrollWidth - panel.clientWidth, covered:close.getBoundingClientRect().top < chip.getBoundingClientRect().bottom };
      });
      if (q.overflow > 0 || q.covered) fail('the phone dialog overflows or the result covers Close');
      await click('#app-notice .roll-again');
      const rolls = await p.evaluate(() => RollHistory.all());
      if (rolls.length !== 2 || (await p.locator('.qd-rows li').count()) !== 2) fail('the repeated roll was not listed exactly once');
      for (const r of rolls) {
        const terms = r.detail.split(' − ')[0].split(' + ').map(Number);
        if (terms.length !== 50 || terms.some(v => v < 1 || v > 100) || terms.reduce((a,b) => a+b,0) - 7 !== r.total) fail('repeat lost dice or applied the modifier twice');
      }
      await click('[data-qd-edit]'); await click('[data-qd-remove]'); await click('[data-qd-undo]');
      if (!(await p.locator('[data-qd-use]').innerText()).includes('50d100')) fail('undo did not restore the preset');
      await click('[data-qd-pin]');
      await p.fill('[data-qd-name]', 'Spot');
      await field('dv').fill('14');
      if (!(await p.locator('[data-qd-outlook]').innerText()).includes('%')) fail('the DV preview is missing');
      await click('[data-qd-save]'); await click('[data-qd-use="0"]');
      if (!(await p.evaluate(() => RollHistory.all()[0].replay.dv === 14 && App.getState().history.length === 3))) fail('the saved check lost its DV');
      await p.keyboard.press('Escape');
      if (!(await p.evaluate(() => document.activeElement.matches('.qd-launch')))) fail('closing did not restore focus');
      await p.reload(); await click('[data-rh-save="0"]');
      if (await field('dv').inputValue() !== '14') fail('the history recipe lost its DV');
      await p.keyboard.press('Escape');
      if (!(await p.evaluate(() => document.activeElement.matches('[data-rh-save]')))) fail('cancel did not return to the history button');
      await click('.qd-launch'); await click('[data-qd-custom]');
      await field('n').fill('1'); await field('sides').fill('2'); await field('bonus').fill('-100');
      await click('[data-qd-test]'); await wait(100);
      const negative = await p.evaluate(() => [Number(document.querySelector('#app-notice .roll-total').textContent), RollHistory.all()[0].total]);
      if (![-99,-98].includes(negative[0]) || negative[0] !== negative[1]) fail('the number in the chip is not the negative result recorded in history');
      for (const e of p.errs) fail(e);
    } finally { await ctx.close(); }
  });

  if (!brokerUrl) return;
  await check('saved quick dice in a room: editing stays local and only the explicit roll reaches the player', async fail => {
    const gm = await device(), player = await device({width:390});
    const G = gm.page, P = player.page;
    try {
      await G.goto(BASE + '#/room');
      await G.fill('#room-gm-name', 'Мастер'); await G.selectOption('#room-campaign', 'k1'); await G.click('[data-room-action="create"]');
      const link = await until(() => G.evaluate(() => { const s = Room._test.session(); return s?.code && s.gmFp ? Room._test.roomLink(s.code) : null; }));
      if (!link) return fail('the room was not created');
      await P.goto(link); await wait(350);
      await P.fill('#room-player-name', 'Аня'); await P.selectOption('#room-character', 'v1'); await P.click('[data-room-action="join"]');
      if (!(await until(() => G.evaluate(() => [...Room._test.members().values()].some(m => m.name === 'Аня'))))) return fail('the player did not join');
      const feed = () => P.evaluate(() => Room._test.state().feed.filter(r => r.label.includes('Ветер')));
      await G.click('.qd-fab'); await G.click('[data-qd-custom]'); await G.fill('[data-qd-name]', 'Ветер');
      await G.fill('[data-qd-value="n"]', '50'); await G.fill('[data-qd-value="sides"]', '100');
      await G.fill('[data-qd-value="bonus"]', '5'); await G.click('[data-qd-save]');
      if ((await feed()).length || await G.evaluate(() => RollHistory.all().length)) fail('saving alone rolled the dice');
      await G.click('[data-qd-use]');
      const roll = await G.evaluate(() => RollHistory.all()[0]);
      if (!(await until(async () => (await feed()).length > 0))) return fail('the roll did not reach the player');
      const received = await feed();
      if (received.length !== 1 || received[0].total !== roll.total || received[0].label !== roll.label || received[0].detail !== roll.detail) fail('the received roll differs from local history');
      if (await P.evaluate(() => QuickDice.presets().length)) fail('the preset itself was shared');
      for (const e of [...G.errs, ...P.errs]) fail(e);
    } finally { await gm.ctx.close(); await player.ctx.close(); }
  });
};

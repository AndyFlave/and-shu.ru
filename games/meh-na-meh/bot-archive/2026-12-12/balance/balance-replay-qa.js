async page => {
  const root = 'artifacts/siamga-balance';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({width:1440,height:900});
  await page.clock.install();
  await page.reload();
  await page.waitForFunction(() => [...fighterSprites.values()].every(sprites =>
    Object.values(sprites).every(sprite => sprite.complete && sprite.naturalWidth)));
  await page.addScriptTag({path: root + '/balance-engine.js'});
  await page.addScriptTag({path: root + '/balance-replay.js'});
  const results = [];
  for (const [arena, score] of [['Квартира',[2,1]],['Лесопункт',[1,2]]]) {
    await page.getByRole('navigation', {name:'Повтор турнирного боя'}).getByRole('button', {name:arena,exact:true}).click();
    await page.clock.runFor(60000);
    const result = await page.evaluate(() => ({ canvasWidth:canvas.width, screen, score:wins, sample:balanceReplay.current.result?.sampleId,
      fatality:finale?.executing === true, result:balanceReplay.current.result?.rounds.map(round => ({
        endingHp:round.endingHp, contacts:round.contacts.length, hpReconciled:round.hpReconciled
      })) }));
    if (result.screen !== 'match' || result.score.join() !== score.join() || !result.fatality ||
        !result.result?.every(round => round.hpReconciled)) throw Error(JSON.stringify(result));
    results.push({arena,...result});
  }
  await page.getByRole('button', {name:'Повторить бой'}).click();
  await page.clock.runFor(3000);
  if (!await page.evaluate(() => screen === 'fight' && roundNumber === 1 && wins.join() === '0,0')) throw Error('Replay did not restart');
  if (errors.length) throw Error(errors.join('\n'));
  return results;
}

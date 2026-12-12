async page => {
  const root = 'artifacts/siamga-balance';
  await page.bringToFront();
  await page.reload();
  await page.waitForFunction(() => [...fighterSprites.values()].every(sprites =>
    Object.values(sprites).every(sprite => sprite.complete && sprite.naturalWidth)), undefined, {timeout: 20000});
  await page.evaluate(() => {
    window.mehReplayExamples = [
      {id:'2-3-1-2-4-0', pair:[2,3], styles:[1,2], seed:20402121, arena:0, expected:[1,2]},
      {id:'2-3-1-2-3-0', pair:[2,3], styles:[1,2], seed:20401850, arena:1, expected:[2,1]}
    ];
  });
  await page.addScriptTag({path:root + '/balance-engine.js'});
  await page.addScriptTag({path:root + '/balance-replay.js'});
  await page.getByRole('navigation', {name:'Повтор турнирного боя'}).getByRole('button', {name:'Квартира', exact:true}).click();
  await page.waitForFunction(() => screen === 'fight' && battleTelemetry.round?.contacts.some(contact => contact.damage > 0),
    undefined, {timeout: 20000});
  return await page.evaluate(() => ({
    fighters:fighters.map(fighter => fighter.model.name), arena:arenas[arenaSlot].name, sample:balanceReplay.current.spec.id,
    screen, inFront:document.visibilityState === 'visible', sound:!muted && !arenaTrack.paused
  }));
}

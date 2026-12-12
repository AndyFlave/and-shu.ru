async page => {
  const root = 'artifacts/siamga-balance';
  await page.bringToFront();
  await page.waitForFunction(() => [...fighterSprites.values()].every(sprites =>
    Object.values(sprites).every(sprite => sprite.complete && sprite.naturalWidth)), undefined, {timeout: 20000});
  await page.addScriptTag({path: root + '/balance-engine.js'});
  await page.addScriptTag({path: root + '/balance-replay.js'});
  await page.getByRole('navigation', {name:'Повтор турнирного боя'}).getByRole('button', {name:'Квартира', exact:true}).click();
  await page.waitForFunction(() => screen === 'fight' && battleTelemetry.round?.contacts.some(contact => contact.damage > 0),
    undefined, {timeout: 20000});
  return await page.evaluate(() => ({
    title: document.title, fighters: fighters.map(fighter => fighter.model.name), arena: arenas[arenaSlot].name,
    sample: balanceReplay.current.spec.id, screen, contacts: battleTelemetry.round.contacts.length, canvasWidth: canvas.width,
    sound: !muted && !arenaTrack.paused, inFront: document.visibilityState === 'visible'
  }));
}

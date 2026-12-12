async page => {
  const root = 'artifacts/siamga-balance';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; });
  await page.setViewportSize({width:1440,height:900});
  await page.reload();
  await page.waitForFunction(() => [...fighterSprites.values()].every(sprites =>
    Object.values(sprites).every(sprite => sprite.complete && sprite.naturalWidth)));
  await page.addScriptTag({path:root+'/balance-engine.js'});
  await page.addScriptTag({path:root+'/katyukha-ab-cases.js'});
  const result = await page.evaluate(() => {
    balancePrepare();
    const base = {wins:0, combos:0};
    for (const spec of katyukhaCases) {
      base.wins += Number(spec.previous.win);
      base.combos += spec.previous.combos;
    }
    function run() {
      const current = {wins:0, combos:0, anchors:0, hypnosis:0, activations:0, flippedFor:0, flippedAgainst:0, issues:0};
      for (const spec of katyukhaCases) {
        const row = balanceMatch(spec);
        const win = row.winner === spec.side;
        current.wins += Number(win);
        current.flippedFor += Number(win && !spec.previous.win);
        current.flippedAgainst += Number(!win && spec.previous.win);
        for (const round of row.rounds) {
          const stats = round.sides[spec.side];
          current.combos += Object.values(stats.combos).reduce((total, move) => total + move.completed, 0);
          current.anchors += stats.attacks['ability:down+forward+lowPunch']?.hitAttempts ?? 0;
          current.activations += stats.attacks['ability:back+down+highPunch']?.attempts ?? 0;
          current.hypnosis += round.sides[1-spec.side].control.byState.hypnosis ?? 0;
          if (!round.hpReconciled || round.unattributedContacts || row.result !== 'completed') current.issues++;
        }
      }
      return current;
    }
    const samePilot = run();
    const katyukha = fighterRoster.find(fighter => fighter.id === 'katyukha');
    const rageIndex = katyukha.abilities.findIndex(ability => ability.move.spawn === 'rage');
    const [rage] = katyukha.abilities.splice(rageIndex, 1);
    const anchorOnly = run();
    katyukha.abilities.splice(rageIndex, 0, rage);
    balanceRanges.anchor[1] = canvas.width;
    const rangePilot = run();
    const originalDecide = balanceDecide;
    balanceDecide = (actor,rival,pilot,frame) => {
      const time = frame * balanceStep;
      if (actor.rageMove && actor.rageCharge >= actor.rageMove.damageThreshold && !rageActive(actor) &&
          !actor.strike && !actor.stun && !actor.anchorBind && !actor.takeoff && !actor.landing && !actor.backstep &&
          !actor.downed && grounded(actor) && !pilot.keys.length && time > pilot.guardUntil && time >= pilot.nextPlan &&
          Math.abs(actor.x-rival.x) > 155) {
        const ability = actor.model.abilities.find(ability => ability.move === actor.rageMove);
        balanceSchedule(pilot,frame,ability.input);
        pilot.nextPlan = time + .65;
      }
      return originalDecide(actor,rival,pilot,frame);
    };
    const rangeRagePilot = run();
    return {matchesPerCondition:katyukhaCases.length, base, anchorOnly, samePilot, rangePilot, rangeRagePilot};
  });
  if (errors.length || [result.anchorOnly,result.samePilot,result.rangePilot,result.rangeRagePilot].some(run=>run.issues)) {
    throw Error(JSON.stringify({errors,result}));
  }
  return result;
}

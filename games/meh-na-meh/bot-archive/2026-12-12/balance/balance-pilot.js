async page => {
  const url = 'http://127.0.0.1:4313/games/meh-na-meh/index.html';
  const root = 'artifacts/siamga-balance';
  await page.addInitScript(() => { requestAnimationFrame = () => 0; });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await page.waitForFunction(() => [...fighterSprites.values()].every(sprites =>
    Object.values(sprites).every(sprite => sprite.complete && sprite.naturalWidth)), undefined, {timeout: 20000});
  await page.addScriptTag({path: root + '/balance-engine.js'});
  return await page.evaluate(() => {
    balancePrepare();
    const started = performance.now();
    const summaries = [];
    for (let first = 0; first < fighterRoster.length; first++) {
      for (let second = first + 1; second < fighterRoster.length; second++) {
        for (const swapped of [false, true]) {
          const pair = swapped ? [second, first] : [first, second];
          const styles = swapped ? [second % 3, first % 3] : [first % 3, second % 3];
          const result = balanceMatch({id: first + '-' + second + '-' + swapped, pair, styles,
            seed: 84711 + first * 137 + second * 419, arena: 0, swapped});
          summaries.push({result: result.result, winner: result.fighters[result.winner], rounds: result.rounds.length,
            timeouts: result.rounds.filter(round => round.result === 'timeout').length,
            control: result.rounds.map(round => round.sides.map(side => side.control.totalSeconds)),
            issues: result.rounds.filter(round => !round.hpReconciled || round.unattributedContacts).length,
            actions: result.rounds.reduce((sum, round) => sum + round.contacts.length, 0)});
        }
      }
    }
    const sameSpec = {id:'repeat', pair:[0,1], styles:[2,0], seed:38423, arena:0, swapped:false};
    const repeats = [balanceMatch(sameSpec), balanceMatch(sameSpec)].map(({startedAt, ...rest}) => rest);
    return {duration: (performance.now() - started) / 1000, matches: summaries.length,
      reproducible: JSON.stringify(repeats[0]) === JSON.stringify(repeats[1]),
      incomplete: summaries.filter(item => item.result !== 'completed').length,
      issues: summaries.reduce((sum, item) => sum + item.issues, 0),
      timeouts: summaries.reduce((sum, item) => sum + item.timeouts, 0),
      rounds: summaries.reduce((sum, item) => sum + item.rounds, 0),
      contacts: summaries.reduce((sum, item) => sum + item.actions, 0)};
  });
}

async page => {
  const root = 'artifacts/siamga-balance';
  const output = root + '/dec12';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { requestAnimationFrame = () => 0; });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:4313/games/meh-na-meh/index.html');
  await page.waitForFunction(() => [...fighterSprites.values()].every(sprites =>
    Object.values(sprites).every(sprite => sprite.complete && sprite.naturalWidth)), undefined, {timeout: 20000});
  await page.addScriptTag({path: root + '/balance-engine.js'});
  const meta = await page.evaluate(() => {
    balancePrepare();
    return {revision: combatRevision, schema: combatReportVersion, step: balanceStep,
      styles: balanceStyles, rules: roundRules, arenaWidth: canvas.width, viewport: [innerWidth, innerHeight],
      arenas: arenas.map(arena => arena.id), fighters: fighterRoster.map(model => ({
        id: model.id, name: model.name, speed: model.speed, reviveHealth: model.reviveHealth ?? 0,
        abilities: model.abilities.map(ability => ({ name: ability.name, key: ability.input.join('+'), onlyAgainst: ability.onlyAgainst })),
        combos: model.combos.map(combo => ({ name: combo.name, key: combo.input.join('+'), length: combo.input.length }))
      }))};
  });
  const save = async (name, read) => {
    const [download, info] = await Promise.all([
      page.waitForEvent('download', {timeout: 45000}),
      page.evaluate(async ({name, fn}) => {
        const { data, info } = Function('return (' + fn + ')')()();
        const stream = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'));
        const blob = await new Response(stream).blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = name;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 12000);
        return { ...info, bytes: blob.size };
      }, {name, fn: read})
    ]);
    await download.saveAs(output + '/' + name);
    return info;
  };
  const pairResults = [];
  for (let first = 0; first < meta.fighters.length; first++) {
    for (let second = first + 1; second < meta.fighters.length; second++) {
      const name = 'matches-' + first + '-' + second + '.json.gz';
      const info = await save(name, `() => {
        const first = ${first};
        const second = ${second};
        const matches = [];
        for (let styleA = 0; styleA < balanceStyles.length; styleA++) {
          for (let styleB = 0; styleB < balanceStyles.length; styleB++) {
            for (let sample = 0; sample < 12; sample++) {
              const seed = 84711 + first * 10000003 + second * 100019 + styleA * 2309 + styleB * 6977 + sample * 271;
              for (const swapped of [false, true]) {
                const pair = swapped ? [second, first] : [first, second];
                const styles = swapped ? [styleB, styleA] : [styleA, styleB];
                matches.push(balanceMatch({id: [first, second, styleA, styleB, sample, Number(swapped)].join('-'),
                  pair, styles, seed, arena: sample % arenas.length, swapped}));
              }
            }
          }
        }
        return {data: matches, info: {matches: matches.length, rounds: matches.reduce((sum, match) => sum + match.rounds.length, 0)}};
      }`);
      pairResults.push({first, second, ...info});
    }
  }
  const lab = await save('drills.json.gz', '() => { const data = balanceLab(); return { data, info: { cases: data.length } }; }');
  await save('conditions.json.gz', '() => ({data:' + JSON.stringify(meta) + ', info: {}})');
  if (errors.length) throw Error(errors.join('\n'));
  return { matches: pairResults.reduce((sum, pair) => sum + pair.matches, 0), pairResults, lab };
}

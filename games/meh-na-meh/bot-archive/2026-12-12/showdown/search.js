async page => {
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto('http://127.0.0.1:18432/');
  await page.addScriptTag({path:'artifacts/siamga-showdown/director.js'});
  return await page.evaluate(async () => {
    let rows = scheduleBouts(25);
    if (rows.some(row => !row.success || row.winner !== row.favored)) {
      rows = rows.map(row => {
        if (row.success && row.winner === row.favored) return row;
        const alternatives = Array.from({length: 21}, (_, i) => assess(row, (row.index + 1) * 81013 + (i + 1) * 899));
        const winner = [row, ...alternatives].sort((a,b) => b.quality - a.quality)[0];
        return {...row, ...winner, successes: row.successes + alternatives.filter(a=>a.success).length};
      });
    }
    const result = await fetch('/_promo/schedule.json', { method:'POST', body:new Blob([JSON.stringify(rows)]) });
    if (!result.ok) throw new Error('Cannot save schedule: ' + result.status);
    return rows.map(({id, winner, favored, totals, success, stop, hp, successes}) => ({id, winner, favored,
      sourceSeconds:Number(stop.toFixed(1)), hp, success, attempts:successes,
      combos:totals.map(x=>x.combos), longest:totals.map(x=>x.longest), powers:totals.map(x=>x.powers.length)}));
  });
}

'use strict';

function doubleElimination(seeds, play) {
  if (seeds.length !== 6 || new Set(seeds).size !== 6) throw new Error('Expected six different tournament seeds');
  const stages = [
    { id: 'W1', branch: 'upper', label: 'Верхняя · первый раунд', entrants: [seeds[3], seeds[4]] },
    { id: 'W2', branch: 'upper', label: 'Верхняя · первый раунд', entrants: [seeds[2], seeds[5]] },
    { id: 'W3', branch: 'upper', label: 'Верхняя · полуфинал', entrants: [seeds[0], 'W1.winner'] },
    { id: 'W4', branch: 'upper', label: 'Верхняя · полуфинал', entrants: [seeds[1], 'W2.winner'] },
    { id: 'L1', branch: 'lower', label: 'Нижняя · первый раунд', entrants: ['W1.loser', 'W4.loser'] },
    { id: 'L2', branch: 'lower', label: 'Нижняя · первый раунд', entrants: ['W2.loser', 'W3.loser'] },
    { id: 'W5', branch: 'upper', label: 'Финал верхней сетки', entrants: ['W3.winner', 'W4.winner'] },
    { id: 'L3', branch: 'lower', label: 'Нижняя · полуфинал', entrants: ['L1.winner', 'L2.winner'] },
    { id: 'L4', branch: 'lower', label: 'Финал нижней сетки', entrants: ['L3.winner', 'W5.loser'] },
    { id: 'GF', branch: 'final', label: 'Гранд-финал', entrants: ['W5.winner', 'L4.winner'] }
  ];
  const completed = new Map();
  const losses = new Map(seeds.map(fighter => [fighter, 0]));
  const resolve = entrant => {
    if (typeof entrant === 'number') return entrant;
    const [stage, place] = entrant.split('.');
    return completed.get(stage)[place];
  };
  for (const stage of stages) {
    const pair = stage.entrants.map(resolve);
    if (pair[0] === pair[1] || pair.some(fighter => losses.get(fighter)>=2)) throw new Error('Invalid entrants for '+stage.id);
    const result = play(stage, pair, completed.size);
    if (result?.winner!==0 && result?.winner!==1) throw new Error('No winner in '+stage.id);
    const winner = pair[result.winner];
    const loser = pair[1-result.winner];
    losses.set(loser, losses.get(loser)+1);
    completed.set(stage.id,{...stage,pair,winner,loser,score:result.score,seed:result.seed,arena:result.arena});
    if (stage.id==='GF' && losses.get(loser)===1) {
      stages.push({id:'GF2',branch:'final',label:'Решающий гранд-финал',entrants:['GF.loser','GF.winner']});
    }
  }
  const champion = completed.get('GF2')?.winner ?? completed.get('GF').winner;
  if ([...losses].some(([fighter,count])=>fighter===champion ? count>1 : count!==2)) {
    throw new Error('Double-elimination invariant failed');
  }
  return {champion,matches:[...completed.values()],losses:Object.fromEntries(losses)};
}

function tripleElimination(seeds, play) {
  if (seeds.length !== 6 || new Set(seeds).size !== 6) throw new Error('Expected six different tournament seeds');
  const losses = new Map(seeds.map(fighter => [fighter, 0]));
  const byes = new Map(seeds.map(fighter => [fighter, 0]));
  const matches = [];
  let remaining = seeds.slice();
  let round = 1;
  while (remaining.length > 1) {
    let pairs;
    if (round === 1) {
      pairs = [[seeds[0], seeds[5]], [seeds[1], seeds[4]], [seeds[2], seeds[3]]];
    } else {
      const pool = remaining.slice();
      if (pool.length % 2) {
        const bye = pool.toSorted((a, b) => byes.get(a) - byes.get(b) || losses.get(a) - losses.get(b))[0];
        byes.set(bye, byes.get(bye) + 1);
        pool.splice(pool.indexOf(bye), 1);
      }
      const pairCost = (a, b) => {
        const meetings = matches.filter(match => match.pair.includes(a) && match.pair.includes(b));
        const rematch = meetings.at(-1)?.round === round - 1 ? 8 : 0;
        return Math.abs(losses.get(a) - losses.get(b)) * 45 + meetings.length * 5 + rematch;
      };
      function bestPairing(fighters) {
        if (!fighters.length) return { cost: 0, pairs: [] };
        const [first, ...others] = fighters;
        let best;
        for (const second of others) {
          const rest = bestPairing(others.filter(fighter => fighter !== second));
          const cost = rest.cost + pairCost(first, second);
          if (!best || cost < best.cost) best = { cost, pairs: [[first, second], ...rest.pairs] };
        }
        return best;
      }
      pairs = bestPairing(pool).pairs.sort((a, b) =>
        Math.min(...a.map(fighter => losses.get(fighter))) - Math.min(...b.map(fighter => losses.get(fighter))));
    }

    for (const pair of pairs) {
      const before = pair.map(fighter => losses.get(fighter));
      const final = remaining.length === 2;
      const id = 'T' + (matches.length + 1);
      const label = final ? 'Финал · ' + before.join('–') : 'Тур ' + round + ' · ' + before.join('–');
      const stage = { id, label, round, final, before, branch: Math.max(...before) };
      const result = play(stage, pair, matches.length);
      if (result?.winner !== 0 && result?.winner !== 1) throw new Error('No winner in ' + id);
      const winner = pair[result.winner];
      const loser = pair[1 - result.winner];
      losses.set(loser, losses.get(loser) + 1);
      const after = pair.map(fighter => losses.get(fighter));
      matches.push({ ...stage, pair, winner, loser, after, score: result.score, seed: result.seed, arena: result.arena });
    }
    remaining = remaining.filter(fighter => losses.get(fighter) < 3);
    round++;
  }
  const [champion] = remaining;
  if (matches.length < 15 || matches.length > 17 || [...losses].some(([fighter, count]) =>
    fighter === champion ? count > 2 : count !== 3)) {
    throw new Error('Triple-elimination invariant failed');
  }
  return { champion, matches, losses: Object.fromEntries(losses) };
}

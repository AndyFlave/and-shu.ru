import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

const dir = new URL('./dec12/', import.meta.url);
const read = async name => JSON.parse(gunzipSync(await readFile(new URL(name, dir))));
const files = (await readdir(dir)).filter(name => /^matches-\d-\d\.json\.gz$/.test(name)).sort();
const [conditions, drills, ...groups] = await Promise.all([read('conditions.json.gz'), read('drills.json.gz'), ...files.map(read)]);
const matches = groups.flat();
const ids = conditions.fighters.map(fighter => fighter.id);
const seats = [0, 1];
const styleIds = conditions.styles.map(style => style.id);
const total = 3240;
const perPair = 216;
const perFighter = 1080;
assert.equal(files.length, 15);
assert.equal(matches.length, total);
assert.equal(new Set(matches.map(match => match.sampleId)).size, total);

const safeDivide = (value, count) => count ? value / count : 0;
const sum = (items, select = value => value) => items.reduce((total, item) => total + select(item), 0);
const max = (items, select) => Math.max(0, ...items.map(select));
const percentile = (values, fraction) => values.toSorted((a, b) => a - b)[Math.min(values.length - 1, Math.floor(fraction * values.length))];
const rates = (wins, played) => 100 * safeDivide(wins, played);
const byFighter = Object.fromEntries(ids.map(id => [id, []]));
const attackers = Object.fromEntries(ids.map(id => [id, { moves: {}, combos: {} }]));
const pairRecords = [];
const strata = new Map();
const audit = { rounds: 0, contacts: 0, timeouts: 0, knockouts: 0, roundDraws: 0, revived: 0,
  soloChipping: 0, hitBlocks: 0, evades: 0, escapes: 0, simulatorDraws: 0, firstSeatWins: 0 };

function mergeAttack(pool, key, attack) {
  const row = pool[key] ??= { key, label: attack.label, attempts: 0, hitAttempts: 0, blockedAttempts: 0,
    hits: 0, blocks: 0, damage: 0, maxCastDamage: 0 };
  for (const field of ['attempts', 'hitAttempts', 'blockedAttempts', 'hits', 'blocks', 'damage']) row[field] += attack[field];
  return row;
}

for (const group of groups) {
  assert.equal(group.length, perPair);
  const [first, second] = group[0].fighters;
  const day = { fighters: [first, second], wins: { [first]: 0, [second]: 0 }, draws: 0,
    sameStyleWins: { [first]: 0, [second]: 0 } };
  for (const match of group) {
    const [expectedA, expectedB, styleA, styleB, seedIndex, side] = match.sampleId.split('-').map(Number);
    assert.deepEqual(match.fighters, side ? [ids[expectedB], ids[expectedA]] : [ids[expectedA], ids[expectedB]]);
    assert.deepEqual(match.pilots, side ? [styleIds[styleB], styleIds[styleA]] : [styleIds[styleA], styleIds[styleB]]);
    assert.equal(match.arena, conditions.arenas[seedIndex % 2]);
    assert.equal(match.revision, conditions.revision);
    assert.ok(match.complete && match.roundTarget === 2);
    const winner = match.fighters[match.winner];
    if (match.result === 'completed') {
      assert.equal(match.score[match.winner], 2);
      day.wins[winner]++;
      if (styleA === styleB) day.sameStyleWins[winner]++;
      audit.firstSeatWins += Number(match.winner === 0);
    } else {
      assert.equal(match.result, 'roundLimit');
      day.draws++;
      audit.simulatorDraws++;
    }
    const stratumId = [expectedA, expectedB, styleA, styleB].join('-');
    const blocks = strata.get(stratumId) ?? new Map();
    strata.set(stratumId, blocks);
    const block = blocks.get(seedIndex) ?? [0, 0, 0];
    block[winner === first ? 0 : winner === second ? 1 : 2]++;
    blocks.set(seedIndex, block);

    for (const round of match.rounds) {
      assert.ok(round.complete && round.hpReconciled);
      assert.equal(round.arenaWidth, conditions.arenaWidth);
      assert.deepEqual(round.rules, conditions.rules);
      assert.equal(round.ruleChanges.length + round.arenaChanges.length + round.droppedContacts + round.unattributedContacts, 0);
      audit.rounds++;
      audit.contacts += round.contacts.length;
      if (round.result === 'timeout') audit.timeouts++;
      if (round.result === 'knockout') audit.knockouts++;
      if (round.winner === null) audit.roundDraws++;
      const hp = round.sides.map(side => side.startingHp);
      const hitsByCast = new Map();
      const damageBySide = [0, 0];
      for (const event of round.contacts) {
        assert.equal(hp[event.target], event.before);
        assert.equal(event.before - event.hpRemoved + event.healed, event.after);
        hp[event.target] = event.after;
        damageBySide[event.source] += event.damage;
        if (event.healed) audit.revived++;
        if (event.outcome === 'escape') audit.escapes++;
        if (event.outcome === 'evade') audit.evades++;
        if (event.outcome === 'block') {
          audit.hitBlocks++;
          audit.soloChipping += event.hpRemoved;
        }
        const key = [event.source, event.attack, event.attempt].join('|');
        hitsByCast.set(key, (hitsByCast.get(key) ?? 0) + event.damage);
      }
      assert.deepEqual(hp, round.endingHp);
      for (const index of seats) {
        const side = round.sides[index];
        assert.equal(side.fighter, match.fighters[index]);
        assert.equal(side.damage, damageBySide[index]);
        assert.equal(side.damage, sum(Object.values(side.attacks), attack => attack.damage));
        assert.ok(side.control.longestSeconds <= side.control.totalSeconds + 1e-8);
        assert.ok(side.control.totalSeconds <= round.elapsedSeconds + 1e-8);
        assert.ok(Math.abs(sum(Object.values(side.control.byState)) - side.control.totalSeconds) < 1e-7);
        const { moves, combos } = attackers[side.fighter];
        for (const [key, attack] of Object.entries(side.attacks)) mergeAttack(moves, key, attack);
        for (const [key, combo] of Object.entries(side.combos)) {
          const row = combos[key] ??= { key, label: combo.label, attempts: 0, completed: 0, hits: 0, damage: 0, energy: 0, maxDamage: 0 };
          for (const field of ['attempts', 'completed', 'hits', 'damage', 'energy']) row[field] += combo[field];
          row.maxDamage = Math.max(row.maxDamage, combo.maxDamage);
        }
      }
      for (const [cast, damage] of hitsByCast) {
        const [index, key] = cast.split('|');
        const attack = attackers[match.fighters[index]].moves[key];
        assert.ok(attack, 'Every contact has an originating attack');
        attack.maxCastDamage = Math.max(attack.maxCastDamage, damage);
      }
    }
    for (const index of seats) {
      byFighter[match.fighters[index]].push({ match, index, won: index === match.winner, rounds: match.rounds });
    }
  }
  assert.equal(Object.values(day.wins).reduce((a, b) => a + b) + day.draws, perPair);
  pairRecords.push(day);
}
assert.ok([...strata.values()].every(blocks => blocks.size === 12 &&
  [...blocks.values()].every(block => sum(block) === 2)));
assert.equal(strata.size, 135);
assert.ok(drills.every(drill => drill.hpReconciled && !drill.unattributed));

// Resample entire mirrored pairs within each style matchup, preserving the experimental mix.
const rng = (function* () {
  let state = 500693;
  while (true) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    yield state / 4294967296;
  }
})();
const bootstrap = Object.fromEntries(ids.map(id => [id, []]));
const blocksByStratum = [...strata].map(([key, blocks]) => ({ pair: key.split('-').slice(0, 2).map(index => ids[index]), blocks: [...blocks.values()] }));
for (let run = 0; run < 1500; run++) {
  const wins = Object.fromEntries(ids.map(id => [id, 0]));
  for (const { pair, blocks } of blocksByStratum) {
    for (let k = 0; k < blocks.length; k++) {
      const [a, b] = blocks[Math.floor(rng.next().value * blocks.length)];
      wins[pair[0]] += a;
      wins[pair[1]] += b;
    }
  }
  for (const id of ids) bootstrap[id].push(rates(wins[id], perFighter));
}

const results = conditions.fighters.map(person => {
  const entries = byFighter[person.id];
  assert.equal(entries.length, perFighter);
  const rounds = entries.flatMap(({rounds, index}) => rounds.map(round => ({
    side: round.sides[index], rival: round.sides[1 - index], won: round.winner === index, elapsed: round.elapsedSeconds
  })));
  const wins = sum(entries, entry => Number(entry.won));
  const group = attackers[person.id];
  const abilities = person.abilities.map(ability => {
    const row = group.moves['ability:' + ability.key] ?? { label: ability.name, attempts: 0, hitAttempts: 0, damage: 0, maxCastDamage: 0 };
    const practice = drills.filter(drill => drill.type === 'ability' && drill.attacker === person.id && drill.key === ability.key);
    return { ...row, key: ability.key, onlyAgainst: ability.onlyAgainst,
      damagePerCast: safeDivide(row.damage, row.attempts), hitRate: rates(row.hitAttempts, row.attempts),
      labMax: max(practice, drill => drill.damage), labControl: max(practice, drill => drill.control.longestSeconds) };
  }).sort((a, b) => b.damage - a.damage);
  const combos = Object.values(group.combos).toSorted((a, b) => b.damage - a.damage);
  const fullCombos = combos.filter(combo => !combo.key.startsWith('partial:'));
  const comboLab = person.combos.map(combo => {
    const runs = drills.filter(drill => drill.type === 'combo' && drill.attacker === person.id && drill.key === combo.key);
    const complete = runs.filter(drill => drill.completed);
    return { ...combo, cases: runs.length, completed: complete.length, averageDamage: safeDivide(sum(complete, drill => drill.damage), complete.length),
      maxDamage: max(complete, drill => drill.damage), energy: max(complete, drill => drill.energy),
      averageControl: safeDivide(sum(complete, drill => drill.control.longestSeconds), complete.length),
      maxControl: max(complete, drill => drill.control.longestSeconds) };
  }).sort((a, b) => b.averageDamage - a.averageDamage || b.averageControl - a.averageControl);
  const asStyle = Object.fromEntries(styleIds.map(style => {
    const uses = entries.filter(({match, index}) => match.pilots[index] === style);
    return [style, { played: uses.length, wins: sum(uses, entry => Number(entry.won)) }];
  }));
  const mirrorStyle = entries.filter(({ match }) => match.pilots[0] === match.pilots[1]);
  const sameStyle = Object.fromEntries(styleIds.map(style => {
    const uses = mirrorStyle.filter(({ match }) => match.pilots[0] === style);
    return [style, { played: uses.length, wins: sum(uses, entry => Number(entry.won)) }];
  }));
  const controlReasons = {};
  for (const {rival} of rounds) {
    for (const [label, value] of Object.entries(rival.control.byState)) {
      controlReasons[label] = (controlReasons[label] ?? 0) + value;
    }
  }
  const rivalControl = rounds.map(round => round.rival.control.longestSeconds);
  return { id: person.id, name: person.name, wins, played: entries.length, winRate: rates(wins, entries.length),
    shareAllWins: rates(wins, total), interval: [percentile(bootstrap[person.id], .025), percentile(bootstrap[person.id], .975)],
    leftWins: entries.filter(({index, won}) => index === 0 && won).length, asStyle, sameStyle,
    sameStyleWinRate: rates(sum(mirrorStyle, entry => Number(entry.won)), mirrorStyle.length),
    rounds: rounds.length, roundWins: sum(rounds, round => Number(round.won)),
    damagePerRound: safeDivide(sum(rounds, round => round.side.damage), rounds.length),
    damageTakenPerRound: safeDivide(sum(rounds, round => round.side.hpLost), rounds.length),
    abilityDamagePerRound: safeDivide(sum(abilities, ability => ability.damage), rounds.length), abilities,
    comboDamagePerRound: safeDivide(sum(combos, combo => combo.damage), rounds.length),
    comboAttempts: sum(combos, combo => combo.attempts), combosCompleted: sum(fullCombos, combo => combo.completed),
    mostUsedCombos: fullCombos.toSorted((a, b) => b.completed - a.completed),
    comboLab,
    controlPer10Seconds: 10 * safeDivide(sum(rounds, round => round.rival.control.totalSeconds), sum(rounds, round => round.elapsed)),
    controlP95: percentile(rivalControl, .95), controlMax: max(rivalControl, value => value), controlReasons,
    commonAttacks: Object.values(group.moves).filter(move => !move.key.includes(':')).sort((a, b) => b.attempts - a.attempts),
    controlCornerShare: rates(sum(rounds, round => round.rival.control.cornerSeconds), sum(rounds, round => round.rival.control.totalSeconds)),
    positions: Object.fromEntries(seats.map(index => [index, entries.filter(entry => entry.index === index).length])) };
}).sort((a, b) => b.winRate - a.winRate);

const styleMeetings = Object.fromEntries(styleIds.map(own => [own, Object.fromEntries(styleIds.map(other => {
  const trials = matches.flatMap(match => seats.filter(seat => match.pilots[seat] === own && match.pilots[1 - seat] === other).map(seat => ({ seat, winner: match.winner })));
  return [other, {played: trials.length, wins: trials.filter(trial => trial.seat === trial.winner).length}];
}))]));
const output = { conditions, total, perPair, perFighter, audit, results, pairRecords, styleMeetings,
  averageRoundSeconds: safeDivide(sum(matches, match => sum(match.rounds, round => round.elapsedSeconds)), audit.rounds),
  comboDrills: drills.filter(drill => drill.type === 'combo').length,
  comboDrillsPassed: drills.filter(drill => drill.type === 'combo' && drill.completed).length,
  abilityDrills: drills.filter(drill => drill.type === 'ability').length };
await writeFile(new URL('summary.json', dir), JSON.stringify(output, null, 2) + '\n');
const csv = [['Боец', ...results.map(person => person.name)].join(';')];
for (const person of results) {
  csv.push([person.name, ...results.map(opponent => {
    if (opponent === person) return '—';
    const pair = pairRecords.find(pair => pair.fighters.includes(person.id) && pair.fighters.includes(opponent.id));
    return pair.wins[person.id] + '/' + perPair;
  })].join(';'));
}
await writeFile(new URL('matchups.csv', dir), '\uFEFF' + csv.join('\r\n') + '\r\n');
console.log(JSON.stringify({total, audit, output: new URL('summary.json', dir).pathname, comboDrills: output.comboDrills, comboDrillsPassed: output.comboDrillsPassed}, null, 2));

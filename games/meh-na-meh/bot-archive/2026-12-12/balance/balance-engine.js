'use strict';

const balanceStyles = [
  { id: 'pressure', block: .35, power: .44, combo: .70, jump: .25, close: 79, reach: 94 },
  { id: 'neutral', block: .60, power: .59, combo: .54, jump: .16, close: 94, reach: 121 },
  { id: 'spacing', block: .69, power: .80, combo: .44, jump: .11, close: 105, reach: 165 }
];
const balanceButtons = Object.fromEntries(attackButtons.map(button => [button.id, button.pad]));
const balanceStep = 1 / 60;
const balanceRanges = {
  hiccup: [100, 328], cloud: [51, 153], summon: [104, 416], ouroboros: [103, 412],
  anchor: [99, 305], arthur: [99, 328], portal: [161, 263], blink: [52, 140], projectile: [103, 288]
};
const emptyBalancePad = { buttons: [], directions: {}, tap: () => false, directionTap: () => false };
const idleBalancePads = [emptyBalancePad, emptyBalancePad];

function balanceRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value ^= value + Math.imul(value ^ value >>> 7, 61 | value);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function balancePilot(style, random) {
  return { style, random, keys: [], previous: emptyBalancePad, target: style.close, nextPlan: .09 + random() * .24,
    guardFrom: 0, guardUntil: 0, low: false, threat: null, airAttack: false, lastSpecial: null };
}

function balanceSchedule(pilot, frame, keys, spacing = 4) {
  for (const [index, key] of keys.entries()) pilot.keys.push({ key, frame: frame + index * spacing });
}

function balancePick(pilot, choices) {
  return choices[Math.floor(pilot.random() * choices.length)];
}

function balancePad(pilot, buttons, directions) {
  const previous = pilot.previous;
  pilot.previous = { buttons, directions };
  return { buttons, directions, tap: key => Boolean(buttons[key] && !previous.buttons[key]),
    directionTap: key => Boolean(directions[key] && !previous.directions[key]) };
}

function balanceAbilityFits(actor, rival, moveSet, gap) {
  if ((moveSet.onlyAgainst && rival.model.id !== moveSet.onlyAgainst) ||
      (actor.cooldowns.get(moveSet) ?? 0) > combatTime) return false;
  const move = moveSet.move;
  const range = balanceRanges[move.spawn ?? (move.projectile ? 'projectile' : '')] ??
    [42, contactReach(actor.model, move) + (move.travel ?? 0) * .68 + rival.model.width * .7];
  return gap >= range[0] && gap <= range[1] && (grounded(rival) || Boolean(move.projectile || move.spawn));
}

function balanceDecide(actor, rival, pilot, frame) {
  const { random, style } = pilot;
  const time = frame * balanceStep;
  const gap = Math.abs(actor.x - rival.x);
  const facing = actor.face;
  const buttons = [];
  const directions = {};
  const move = sign => { directions[sign > 0 ? 'right' : 'left'] = true; };
  const ready = grounded(actor) && !actor.strike && !actor.stun && !actor.takeoff && !actor.landing && !actor.backstep && !actor.downed;

  if (rival.strike !== pilot.threat) {
    pilot.threat = rival.strike;
    const threat = rival.strike?.move;
    if (threat && !threat.throw && gap < (threat.reach ?? 195) + 35 && random() < style.block) {
      pilot.guardFrom = time + .092 + random() * .092;
      pilot.guardUntil = pilot.guardFrom + .14 + random() * .20;
      pilot.low = threat.level === 'low';
    }
  }
  if (ready && !pilot.keys.length && time > pilot.guardUntil && frame % 7 === 0) {
    const shot = projectiles.find(shot => shot.owner === rival.index && Math.abs(shot.x - actor.x) < 105);
    const trap = hazards.find(hazard => hazard.owner === rival.index && Math.abs(hazard.x - actor.x) < 66 &&
      ['portal', 'arthur', 'cloud', 'summon', 'ouroboros'].includes(hazard.type));
    if ((shot || trap) && random() < style.block * .48) {
      if (random() < .36) {
        balanceSchedule(pilot, frame, ['up']);
        pilot.airAttack = true;
      } else {
        pilot.guardFrom = time + .055;
        pilot.guardUntil = time + .24;
        pilot.low = shot ? shot.move.level === 'low' : trap.type !== 'portal';
      }
    }
  }
  const guarding = time >= pilot.guardFrom && time < pilot.guardUntil && !pilot.keys.length;
  if (guarding) {
    buttons[xbox.rt] = true;
    if (pilot.low) directions.down = true;
  }
  if (pilot.airAttack && actor.jumping && !actor.airSpent && !actor.strike && !pilot.keys.length &&
      gap < 134 && Math.abs(actor.y - rival.y) < 98) {
    balanceSchedule(pilot, frame, [random() < .72 ? 'highKick' : 'highPunch']);
    pilot.airAttack = false;
  }

  const hasRange = actor.model.abilities.some(({ move }) => move.projectile || ['hiccup', 'summon', 'ouroboros', 'anchor', 'arthur', 'portal'].includes(move.spawn));
  const chase = actor.hp < rival.hp - 9 && time > 34;
  if (ready && !guarding && !pilot.keys.length && time >= pilot.nextPlan) {
    const specials = actor.model.abilities.filter(ability => balanceAbilityFits(actor, rival, ability, gap));
    const rotation = specials.filter(ability => ability !== pilot.lastSpecial);
    const special = balancePick(pilot, rotation.length ? rotation : specials);
    const throwRange = actor.model.width + rival.model.width + 26;
    const hitReach = key => contactReach(actor.model, actor.model.moves[key]) + rival.model.width * .78;
    const routes = actor.model.combos.filter(route => {
      const opener = actor.model.moves[route.input[0]];
      const cost = [0, 0, 12, 28, 48, 72][route.input.length];
      return actor.stamina >= cost && !actor.exhausted && (!rival.crouch || opener.level !== 'high') &&
        gap < hitReach(route.input[0]) - 5;
    });
    if (!rival.downed && special && random() < style.power * (gap > 117 ? .94 : .45)) {
      balanceSchedule(pilot, frame, special.input);
      pilot.lastSpecial = special;
      pilot.nextPlan = time + .51 + random() * .26;
    } else if (gap < 139 && !rival.downed) {
      if (grounded(rival) && gap < throwRange && random() < (rival.guard ? .46 : .17)) {
        buttons[xbox.lt] = true;
      } else if (routes.length && grounded(rival) && random() < style.combo) {
        balanceSchedule(pilot, frame, balancePick(pilot, routes).input, 3);
      } else if (!grounded(rival) && gap < 105 && random() < .46) {
        balanceSchedule(pilot, frame, ['down', 'highPunch'], 0);
      } else {
        const options = ['highPunch', 'lowPunch', 'highKick', 'lowKick'].filter(key => gap < hitReach(key) + 5);
        const normal = balancePick(pilot, options) ?? 'lowKick';
        const trip = normal === 'lowKick' && random() < .30;
        balanceSchedule(pilot, frame, trip ? ['back', 'lowKick'] : [normal], 2);
      }
      pilot.nextPlan = time + .28 + random() * .32;
    } else if (gap > 133 && gap < 245 && random() < style.jump) {
      balanceSchedule(pilot, frame, ['forward', 'up'], 0);
      pilot.airAttack = true;
      pilot.nextPlan = time + .58;
    } else if (!chase && gap < 145 && random() < .13 && actor.stamina > 28) {
      buttons[xbox.lb] = true;
      pilot.nextPlan = time + .34;
    } else pilot.nextPlan = time + .14 + random() * .18;
    pilot.target = (chase ? 75 : hasRange ? style.reach : style.close) + (random() - .5) * 24;
  }
  if (!guarding && !pilot.keys.length && ready) {
    if (gap > pilot.target + 9) {
      move(facing);
      const reserve = style.id === 'pressure' ? 42 : 53;
      if (gap > 225 && actor.stamina > reserve) buttons[xbox.rb] = true;
    } else if (gap < pilot.target - 16 &&
      (facing > 0 ? actor.x > stageBounds.left + 70 : actor.x < stageBounds.right - 70)) move(-facing);
  }
  while (pilot.keys.length && pilot.keys[0].frame <= frame) {
    const { key } = pilot.keys.shift();
    if (key === 'forward' || key === 'back') move(key === 'forward' ? facing : -facing);
    else if (key === 'up' || key === 'down') directions[key] = true;
    else buttons[balanceButtons[key]] = true;
  }
  return balancePad(pilot, buttons, directions);
}

function balancePrepare() {
  muted = true;
  roundRules = { seconds: defaultRoundLength, invulnerable: false };
  battleTelemetry.enabled = true;
}

function balanceMatch(spec) {
  const oldRandom = Math.random;
  Math.random = balanceRandom(spec.seed + 271828);
  try {
    lineup = spec.pair;
    arenaSlot = spec.arena;
    startMatch();
    const record = battleTelemetry.match;
    Object.assign(record, { sampleId: spec.id, seed: spec.seed, pilots: spec.styles.map(style => balanceStyles[style].id),
      sideSwapped: spec.swapped });
    while (battleTelemetry.match && roundNumber <= 8) {
      const pilots = spec.styles.map((style, index) => balancePilot(balanceStyles[style],
        balanceRandom(spec.seed + spec.pair[index] * 29171 + style * 907 + roundNumber * 21821)));
      for (let frame = 0; screen === 'intro' && frame < 135; frame++) tick(balanceStep, idleBalancePads);
      let frame = 0;
      for (; screen === 'fight' && frame < 7500; frame++) {
        const pads = pilots.map((pilot, index) => balanceDecide(fighters[index], fighters[1 - index], pilot, frame));
        tick(balanceStep, pads);
      }
      if (!battleTelemetry.match) break;
      if (screen !== 'between') throw Error('Round stalled ' + spec.id + ' ' + screen + ' ' + frame);
      if (roundNumber === 8) break;
      beginRoundChange();
      advanceRoundFlow(.65);
    }
    if (battleTelemetry.match) {
      battleTelemetry.finishRound(fighters, 'aborted');
      battleTelemetry.finishMatch('roundLimit');
    }
    const report = battleTelemetry.snapshot(fighters);
    return { ...report.matches.at(-1), revision: report.combatRevision, schema: report.schemaVersion, score: wins.slice() };
  } finally {
    Math.random = oldRandom;
    battleTelemetry.matches.length = 0;
  }
}

function balanceLab() {
  const results = [];
  const originalRandom = Math.random;
  try {
    for (const [attacker, model] of fighterRoster.entries()) {
      const drills = [
        ...model.combos.map(route => ({ type: 'combo', ...route })),
        ...model.abilities.map(ability => ({ type: 'ability', ...ability }))
      ];
      for (const drill of drills) {
        for (const [opponent, rival] of fighterRoster.entries()) {
          if (drill.onlyAgainst && rival.id !== drill.onlyAgainst) continue;
          for (const slot of [0, 1]) {
            lineup = slot ? [opponent, attacker] : [attacker, opponent];
            arenaSlot = 0;
            const separation = model.width + rival.width + 16;
            const move = drill.move;
            const range = move && balanceRanges[move.spawn ?? (move.projectile ? 'projectile' : '')];
            const gaps = range ? [range[0] + 8, Math.floor((range[0] + range[1]) / 2), range[1] - 8] : [separation];
            for (const gap of gaps) {
              Math.random = balanceRandom((attacker + 1) * 77113 + (opponent + 1) * 41431);
              startMatch();
              screen = 'fight';
              fighters[0].x = 550 - gap / 2;
              fighters[1].x = 550 + gap / 2;
              const pilot = { previous: emptyBalancePad };
              for (let frame = 0; frame < 214 && screen === 'fight'; frame++) {
                const buttons = [];
                const directions = {};
                const key = frame % 3 === 0 ? drill.input[frame / 3] : null;
                if (key === 'forward' || key === 'back') directions[(key === 'forward') !== Boolean(slot) ? 'right' : 'left'] = true;
                else if (key === 'down') directions.down = true;
                else if (key) buttons[balanceButtons[key]] = true;
                const pad = balancePad(pilot, buttons, directions);
                tick(balanceStep, slot ? [emptyBalancePad, pad] : [pad, emptyBalancePad]);
              }
              const report = battleTelemetry.snapshot(fighters).matches.at(-1).rounds[0];
              const side = report.sides[slot];
              const key = drill.input.join('+');
              const result = drill.type === 'combo' ? side.combos[key] : side.attacks['ability:' + key];
              results.push({ attacker: model.id, target: rival.id, slot, gap, type: drill.type, move: drill.name, key,
                damage: result?.damage ?? 0, hits: result?.hits ?? 0, started: result?.attempts ?? 0,
                completed: result?.completed ?? 0, energy: result?.energy ?? 0, control: report.sides[1 - slot].control,
                hpReconciled: report.hpReconciled, unattributed: report.unattributedContacts });
              battleTelemetry.finishRound(fighters, 'lab');
              battleTelemetry.finishMatch('lab');
              battleTelemetry.matches.length = 0;
            }
          }
        }
      }
    }
    return results;
  } finally {
    Math.random = originalRandom;
  }
}

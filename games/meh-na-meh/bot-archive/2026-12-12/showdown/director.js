'use strict';

const bouts = [
  [0,5,0], [1,4,1], [2,3,2],
  [0,4,4], [5,3,5], [1,2,2],
  [0,3,3], [4,2,4], [5,1,5],
  [0,2,0], [3,1,1], [4,5,5],
  [0,1,1], [2,5,2], [3,4,3]
].map(([first, second, winner], index) => ({ index, pair: [first, second],
  favored: first === winner ? 0 : 1, arena: index % 2, id: 'fight-' + String(index + 1).padStart(2, '0') }));

const frameStep = 1 / 30;
const buttonFor = Object.fromEntries(attackButtons.map(button => [button.id, button.pad]));
const powerDistances = {
  hiccup: [128,320], cloud: [61,164], summon: [135,405], ouroboros: [123,413],
  anchor: [118,306], arthur: [125,337], portal: [165,259], blink: [72,122], projectile: [117,278]
};

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function pick(items, random) {
  return items[Math.floor(random() * items.length)];
}

function driver(side) {
  return { side, taps: [], previous: null, target: 81, planAt: .25 + side * .17,
    guardUntil: 0, threat: null, guardLow: false, pendingAir: false,
    lastPower: null, favorite: -1, retreatUntil: 0, engageAt: 0, finishQueued: false };
}

function schedule(bot, now, keys, spacing = .095) {
  const sequence = keys.flatMap(key => key === 'risingHook' ? ['down', 'up'] : [key]);
  sequence.forEach((key, index) => bot.taps.push({ key, at: now + index * spacing }));
}

function abilityFits(actor, rival, gap, ability) {
  if (ability.onlyAgainst && rival.model.id !== ability.onlyAgainst) return false;
  if ((actor.cooldowns.get(ability) ?? 0) > combatTime) return false;
  const move = ability.move;
  const limits = powerDistances[move.spawn ?? (move.projectile ? 'projectile' : '')] ??
    [52, move.reach + (move.travel ?? 0) * .65 + rival.model.width * .79 - 7];
  return gap >= limits[0] && gap <= limits[1] && (grounded(rival) || Boolean(move.projectile || move.spawn));
}

function chooseGuard(bot, actor, rival, now, gap, chance, random) {
  const threat = rival.strike;
  if (threat !== bot.threat) {
    bot.threat = threat;
    if (threat && !actor.strike && !actor.stun && !actor.downed && gap < (threat.move.reach ?? 170) + 35 &&
      !threat.move.throw && random() < chance) {
      bot.guardLow = threat.move.level === 'low';
      bot.guardUntil = now + .28 + random() * .24;
    }
  }
  if (!actor.strike && !actor.stun && now > bot.guardUntil && random() < chance * .09) {
    const alarm = projectiles.find(shot => shot.owner === rival.index && Math.abs(shot.x - actor.x) < 70);
    if (alarm) {
      bot.guardLow = alarm.move.level === 'low';
      bot.guardUntil = now + .27;
    }
  }
}

function movePad(state, round, now, random) {
  const actor = fighters[state.side];
  const rival = fighters[1 - state.side];
  const face = actor.face;
  const gap = Math.abs(rival.x - actor.x);
  const directions = {};
  const buttons = [];
  const addDirection = sign => { directions[sign > 0 ? 'right' : 'left'] = true; };
  const ready = grounded(actor) && !actor.strike && !actor.stun && !actor.landing && !actor.takeoff && !actor.backstep && !actor.downed;

  if (screen === 'finish' && state.side === finale.winner && !state.finishQueued) {
    state.finishQueued = true;
    state.taps = [];
    schedule(state, now + .78, finale.script.input, .175);
  }
  if (screen === 'fight') {
    const lastAct = now > 48;
    const initiative = Math.floor((now + 1.05) / (5.0 + round.index % 3 * .42)) % 2;
    const leading = state.side === round.favored;
    const budget = Math.min(115, now * 2.45 + 6 + (leading ? 4 : -1));
    const leadProtected = now > 39 && !leading && rival.hp < 33;
    const canDamage = lastAct ? leading || rival.hp > 47 : !leadProtected && maxHealth - rival.hp < budget && rival.hp > 11;
    const press = initiative === state.side || random() < .037 || (lastAct && leading);
    const defense = lastAct ? leading ? .36 : .02 : press ? .18 : .52;
    chooseGuard(state, actor, rival, now, gap, defense, random);
    if (actor.strike || actor.stun || actor.downed) state.guardUntil = Math.min(state.guardUntil, now + .14);
    const guarding = now < state.guardUntil && state.taps.length === 0;

    if (guarding) {
      buttons[xbox.rt] = true;
      if (state.guardLow) directions.down = true;
    }
    if (state.pendingAir && actor.jumping && !actor.airSpent && !actor.strike && gap < 112 &&
      Math.abs(actor.y - rival.y) < 120) {
      schedule(state, now, [random() < .68 ? 'highKick' : 'highPunch']);
      state.pendingAir = false;
    }
    if (grounded(actor) && now > state.engageAt + .55) state.pendingAir = false;

    if (ready && !guarding && state.taps.length === 0 && now >= state.planAt) {
      if (canDamage && press) {
        const powers = actor.model.abilities.filter(ability => abilityFits(actor, rival, gap, ability));
        const useable = powers.filter(ability => ability !== state.lastPower);
        const power = pick(useable.length ? useable : powers, random);
        if (power && !rival.downed && random() < (gap > 113 ? .77 : .32)) {
          schedule(state, now, power.input);
          state.lastPower = power;
          state.planAt = now + .85 + random() * .32;
        } else if (gap < 130 && !rival.downed) {
          const routes = actor.model.combos.filter(route => {
            const first = actor.model.moves[route.input[0]];
            return gap < first.reach + rival.model.width * .79 - 3 &&
              (!rival.crouch || first.level !== 'high') &&
              (lastAct || rival.hp >= (route.input.length > 3 ? 41 : 31));
          });
          if (routes.length && grounded(rival) && random() < .76) {
            const long = routes.filter(route => route.input.length >= 3);
            const route = pick(long.length && random() < .81 ? long : routes, random);
            schedule(state, now, route.input, route.input.length > 3 ? .106 : .106 + random() * .018);
          } else if (gap < 82 && random() < .20) {
            buttons[xbox.lt] = true;
          } else if (!grounded(rival) && gap < 105) {
            schedule(state, now, ['down', 'up']);
          } else {
            const normal = gap > 111 ? 'lowKick' : pick(['lowPunch', 'highPunch', 'lowKick', 'highKick'], random);
            if (normal === 'lowKick' && gap < 120 && random() < .30) schedule(state, now, ['back', 'lowKick']);
            else schedule(state, now, [normal]);
          }
          state.planAt = now + .65 + random() * .37;
          state.target = 78 + random() * 37;
        } else if (gap > 131 && gap < 266 && random() < .18 && now > 3) {
          schedule(state, now, ['forward', 'up'], .035);
          state.pendingAir = true;
          state.engageAt = now;
          state.planAt = now + .88;
        } else {
          state.target = lastAct ? 73 : 76 + random() * 48;
          state.planAt = now + .095;
        }
      } else {
        if (gap < 115 && random() < .27 && !lastAct) {
          buttons[xbox.lb] = true;
          state.retreatUntil = now + .28;
        } else if (gap < 178 && random() < .10 && now > 4 && !lastAct) {
          schedule(state, now, [random() < .55 ? 'back' : 'forward', 'up'], .035);
        }
        state.target = (lastAct ? 81 : 95) + random() * (canDamage ? 38 : 76);
        state.planAt = now + .28 + random() * .31;
      }
    }
    if (!guarding && state.taps.length === 0 && ready) {
      if (gap > state.target + 9) {
        addDirection(face);
        if (gap > 288 && actor.stamina > 27) buttons[xbox.rb] = true;
      } else if (gap < state.target - 16 && (now < state.retreatUntil || !press || !canDamage) &&
        (face > 0 ? actor.x > 107 : actor.x < canvas.width - 107)) addDirection(-face);
    }
  }
  if (screen === 'fight' || screen === 'finish') {
    let jumpDirection = 0;
    while (state.taps.length && state.taps[0].at <= now + .00001) {
      const { key } = state.taps.shift();
      if (key === 'forward' || key === 'back') {
        const sign = key === 'forward' ? face : -face;
        addDirection(sign);
        state.jumpDirection = sign;
        state.jumpDirectionAt = now;
      } else if (key === 'down' || key === 'up') {
        directions[key] = true;
        if (key === 'up' && state.pendingAir && state.jumpDirectionAt > now - .10) jumpDirection = state.jumpDirection;
      } else buttons[buttonFor[key]] = true;
    }
    if (jumpDirection) addDirection(jumpDirection);
  }
  const previous = state.previous;
  const pad = { buttons, directions, tap: key => buttons[key] && !previous?.buttons[key],
    directionTap: key => directions[key] && !previous?.directions[key] };
  state.previous = {buttons, directions};
  return pad;
}

function makeSearch(round, seed) {
  const random = seeded(seed);
  const originalRandom = Math.random;
  Math.random = random;
  const originalSound = playSound;
  const originalReaction = playFighterReaction;
  const originalHit = applyHit;
  let time = 0;
  const events = [];
  const landed = [[], []];
  const states = [driver(0),driver(1)];
  const phases = {};
  playSound = name => events.push([time, name]);
  playFighterReaction = (fighter, kind, depth) => events.push([time, 'reaction', fighter.index, fighter.model.id, kind, depth]);
  applyHit = packet => {
    const previous = packet.target.hp;
    originalHit(packet);
    const impact = previous - packet.target.hp;
    if (impact > 0 || (packet.target.guard && packet.target.reaction?.age === 0)) {
      landed[1 - packet.target.index].push({ time, impact, combo: packet.strike?.combo?.name,
        depth: packet.strike?.depth ?? 0, full: packet.move.finisher, level: packet.move.level,
        power: packet.strike?.ability?.name ?? packet.move.visual, guard: packet.target.guardStun,
        reaction: packet.target.reaction?.kind, pose: packet.move.pose });
    }
  };

  lineup = round.pair.slice();
  wins = [1,1];
  revived = [false,false];
  roundNumber = 3;
  arenaSlot = round.arena;
  roundFade = null;
  roundResult = null;
  finale = null;
  paused = false;
  screen = 'fight';
  view.veil.inert = false;
  view.veil.hidden = true;
  finishView.panel.hidden = true;
  resetArena();
  fighters[0].x = 387 - random() * 34;
  fighters[1].x = 714 + random() * 31;
  playSound('bell');

  const step = frame => {
    time = frame * frameStep;
    if (screen === 'fight') tick(frameStep, states.map(state => movePad(state, round, time, random)));
    else if (screen === 'finish' || screen === 'fatality') updateFinish(frameStep, states.map(state => movePad(state, round, time, random)));
    else if (screen === 'between' || screen === 'match') advanceRoundFlow(frameStep);
    phases[screen] ??= time;
  };
  const unhook = () => {
    Math.random = originalRandom;
    playSound = originalSound;
    playFighterReaction = originalReaction;
    applyHit = originalHit;
  };
  return { step, unhook, phases, events, landed };
}

function assess(round, seed) {
  const attempt = makeSearch(round, seed);
  for (let frame = 0; frame < 2120; frame++) {
    attempt.step(frame);
    if (screen === 'match' || screen === 'between') break;
  }
  const winner = fighters.find(fighter => fighter.hp > 0 && fighters[1 - fighter.index].hp === 0)?.index;
  const hp = fighters.map(fighter => fighter.hp);
  const totals = attempt.landed.map(side => ({
    hits: side.filter(hit => hit.impact > 0).length,
    combos: side.filter(hit => hit.full && hit.impact > 0).length,
    chains: side.filter(hit => hit.depth > 1 && hit.impact > 0).length,
    longest: side.reduce((depth, hit) => Math.max(depth, hit.impact > 0 ? hit.depth : 0), 0),
    blocks: side.filter(hit => hit.guard).length,
    air: side.filter(hit => hit.impact > 0 && hit.reaction === 'launch').length,
    powers: [...new Set(side.filter(hit => hit.power && hit.impact > 0).map(hit => hit.power))]
  }));
  const stop = attempt.phases.match ?? attempt.phases.between ?? 70;
  const winnerFit = winner === round.favored;
  const success = Boolean(attempt.phases.fatality && winner !== undefined);
  const quality = (success ? 100 : 0) + (winnerFit ? 21 : 0) + totals.reduce((sum, stats) =>
    sum + Math.min(stats.combos, 4) * 4 + Math.min(stats.blocks, 6) * 1.1 + Math.min(stats.powers.length, 5) * 2.4 +
    Math.min(stats.hits, 19) * .36 + Math.min(stats.air, 3) * .95 + Math.min(stats.longest, 5) * 2.3 -
    (stats.combos ? 0 : 13) - (stats.powers.length ? 0 : 12), 0)
    - 1.55 * Math.abs(stop - 56) - (winner === undefined ? 0 : Math.max(0, hp[winner] - 51) * .45);
  attempt.unhook();
  return { seed, totals, stop, winner, success, quality, hp, phases: attempt.phases };
}

function scheduleBouts(attempts) {
  return bouts.map(round => {
    const tests = Array.from({length: attempts}, (_, index) => assess(round, (round.index + 1) * 1483 + (index + 1) * 293));
    const best = tests.sort((a,b) => b.quality - a.quality)[0];
    return { ...round, ...best, successes: tests.filter(attempt => attempt.success).length };
  });
}

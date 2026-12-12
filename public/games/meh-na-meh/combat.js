'use strict';

const commandWindow = .64;
const gravity = 1540;
const hiccupBeat = .19;
const hiccupRange = 432;
const mobilityMax = 100;
const maxSeriesDamage = 38;
const seriesScale = [1, .83, .70, .61, .52];
const crouchMoves = { highPunch: 'upper', lowPunch: 'crouchHook', highKick: 'knee', lowKick: 'sweep' };
const cloudHit = { damage: 4, force: 0, level: 'low', chip: 0, hazard: true };
const summonHit = { damage: 3, force: 55, level: 'low', chip: 0, hazard: true };
const serpentHit = { damage: 18, force: 218, level: 'low', chip: 2, visual: 'ouroboros' };
const hiccupHit = { damage: 6, force: 105, level: 'mid', chip: 1, hitStun: .1, visual: 'hiccup' };
const anchorHit = { damage: 14, force: 96, pull: 427, level: 'mid', chip: 1, hitStun: .24, visual: 'anchor' };
const arthurHit = { damage: 16, force: 185, level: 'low', chip: 1, visual: 'arthur' };
const portalHit = { damage: 14, force: 184, launch: 338, level: 'low', chip: 2, visual: 'portal' };
const portalWarmup = .30;
const portalActive = .11;

function recordCombatInput(fighter, input) {
  if (input.backstep) fighter.backstepUntil = combatTime + .17;
  if (input.throw) fighter.throwUntil = combatTime + .19;
  fighter.commands = fighter.commands.filter(command => combatTime - command.time <= commandWindow);
  fighter.buffer = fighter.buffer.filter(attack => attack.expires > combatTime);
  let hook = false;
  for (const command of input.commands) {
    const previous = fighter.commands.at(-1);
    const key = command.key;
    fighter.commands.push({ key: command.key, time: combatTime });
    if (key === 'up' && previous?.key === 'down' && combatTime - previous.time <= .30 &&
      grounded(fighter) && !input.down && !input.block && !input.direction) {
      fighter.buffer.push({ key: 'risingHook', expires: combatTime + .46 });
      hook = true;
      continue;
    }
    if (!fighter.model.moves[key]) continue;
    const ability = grounded(fighter) && fighter.model.abilities.find(candidate =>
      combatTime >= (fighter.cooldowns.get(candidate) ?? 0) &&
      candidate.input.every((key, index) => fighter.commands.at(index - candidate.input.length)?.key === key)
    );
    if (ability) {
      fighter.commands = [];
      fighter.buffer = [{ ability, key, expires: combatTime + .31 }];
    } else if (fighter.buffer.length < 4) {
      const stepBack = input.direction === -fighter.face || (previous?.key === 'back' && combatTime - previous.time <= .13);
      const trip = key === 'lowKick' && !command.down && stepBack;
      fighter.buffer.push({ ...command, key: trip ? 'trip' : key, expires: combatTime + .62 });
    }
  }
  if (hook) fighter.jumpUntil = 0;
  else if (input.jump) {
    fighter.jumpUntil = combatTime + .17;
    fighter.jumpDirection = input.direction;
  }
}

function startStrike(fighter, move, { routes = [], combo, depth = 1, dealt = 0, ability, lowPose = false } = {}) {
  fighter.strike = { move, elapsed: 0, face: fighter.face, landed: false, connected: false, routes, combo, depth, dealt, ability, lowPose };
  fighter.guard = false;
  if (ability) fighter.cooldowns.set(ability, combatTime + move.cooldown);
}

function startBufferedStrike(fighter) {
  const attack = fighter.buffer.shift();
  const { moves, combos } = fighter.model;
  if (grounded(fighter)) {
    if (attack.ability) {
      if (attack.ability.onlyAgainst && fighters[1 - fighter.index].model.id !== attack.ability.onlyAgainst) {
        showLines([[fighter.index, 'Приём работает только против Никитоса']], .9);
        return;
      }
      startStrike(fighter, attack.ability.move, { ability: attack.ability });
    } else if (attack.down) {
      fighter.crouch = true;
      startStrike(fighter, moves[crouchMoves[attack.key]], { lowPose: true });
    } else {
      const routes = combos.filter(route => route.input[0] === attack.key);
      startStrike(fighter, moves[attack.key], { routes });
    }
  } else if (fighter.jumping && !attack.ability && !fighter.airSpent &&
    (fighter.vy < 0 || floor - fighter.y > 30)) {
    const kick = attack.key.endsWith('Kick');
    const airMove = fighter.roll ? (kick ? moves.flipKick : moves.flipPunch) : (kick ? moves.airKick : moves.airPunch);
    fighter.airSpent = true;
    startStrike(fighter, airMove);
  }
}

function tryCombo(fighter) {
  const strike = fighter.strike;
  const attack = fighter.buffer[0];
  if (!strike?.routes.length || !strike.connected || !grounded(fighter) || !attack || attack.ability || attack.down) return;
  const depth = strike.depth + 1;
  const routes = strike.routes.filter(route => route.input[depth - 1] === attack.key);
  if (!routes.length) return;
  const base = fighter.model.moves[attack.key];
  const finish = routes.find(route => depth === route.input.length);
  const cat = routes[0].catSteps?.[depth];
  const move = {
    ...base,
    level: 'mid',
    height: Math.min(base.height, 91),
    band: base.band + 10,
    ...arthurAssists[cat],
    ...finish?.finish,
    startup: Math.max(.060, base.startup * .67),
    travel: finish ? 24 : 22,
    cat
  };
  if (finish) {
    move.finisher = depth;
    move.force = Math.max(move.force, depth < 4 ? 320 : 355);
    if (!move.knockdown && !move.launch) {
      if (depth >= 4) move.launch = depth === 5 ? 465 : 355;
      else if (depth === 3) move.knockdown = true;
    }
  }
  const reserve = finish ? 0 : (Math.min(...routes.map(route => route.input.length)) - depth + 1) * 3;
  move.damage = clamp(Math.round(move.damage * seriesScale[depth - 1]), 0, maxSeriesDamage - strike.dealt - reserve);
  fighter.buffer.shift();
  startStrike(fighter, move, { routes: finish ? [] : routes, combo: routes[0], depth, dealt: strike.dealt });
}

function startJump(fighter, direction) {
  fighter.takeoff = .037;
  fighter.jumpDirection = direction;
  fighter.jumpUntil = 0;
}

function launchJump(fighter) {
  const direction = fighter.jumpDirection;
  fighter.vy = -fighter.model.jump;
  fighter.airX = direction * fighter.model.airSpeed * (direction === -fighter.face ? .79 : 1);
  fighter.airTime = 0;
  fighter.roll = direction;
  fighter.airSpent = false;
  fighter.jumping = true;
  playSound('jump');
}

function integrateAir(fighter, dt) {
  if (grounded(fighter)) return;
  fighter.airTime += dt;
  fighter.crouch = false;
  fighter.x += fighter.airX * dt;
  fighter.y += fighter.vy * dt + gravity * dt * dt * .5;
  fighter.vy += gravity * dt;
  if (fighter.y < floor) return;
  fighter.y = floor;
  fighter.vy = 0;
  const landingSpeed = fighter.airX;
  fighter.airX = 0;
  fighter.roll = 0;
  if (fighter.reaction?.kind === 'trip') {
    fighter.downed = .24;
    fighter.escapeUntil = Math.max(fighter.escapeUntil, combatTime + .37);
    effects.push({ x: fighter.x, y: floor - 2, life: .24, color: '#b8c5a6', dust: true, face: fighter.face });
    playSound('fall');
  }
  if (!fighter.jumping) return;
  fighter.jumping = false;
  fighter.landing = fighter.airSpent ? .093 : .058;
  fighter.knock += landingSpeed * .13;
  if (fighter.airSpent) fighter.strike = null;
  effects.push({ x: fighter.x, y: floor - 2, life: .24, color: '#b8c5a6', dust: true, face: fighter.face });
  playSound('land');
}

function moveFighter(fighter, other, input, dt) {
  fighter.flash = Math.max(0, fighter.flash - dt);
  fighter.stun = Math.max(0, fighter.stun - dt);
  fighter.downed = Math.max(0, fighter.downed - dt);
  if (fighter.reaction) {
    fighter.reaction.age += dt;
    if (fighter.reaction.age > fighter.reaction.length && !fighter.downed && grounded(fighter)) fighter.reaction = null;
  }
  fighter.walking = false;
  fighter.guard = false;
  fighter.lastX = fighter.x;
  fighter.landing = Math.max(0, fighter.landing - dt);
  if (!fighter.stun) fighter.guardStun = false;
  fighter.running = false;
  if (!input.run || fighter.stamina >= 24) fighter.exhausted = false;
  if (fighter.backstep > 0) {
    fighter.backstep = Math.max(0, fighter.backstep - dt);
    fighter.x -= fighter.face * 415 * dt;
  } else if (fighter.takeoff > 0) {
    fighter.jumpDirection ||= input.direction;
    fighter.takeoff = Math.max(0, fighter.takeoff - dt);
    if (!fighter.takeoff) launchJump(fighter);
  } else if (!fighter.strike && (!fighter.stun || fighter.guardStun) && !fighter.landing && !fighter.downed) {
    fighter.face = other.x >= fighter.x ? 1 : -1;
    fighter.crouch = input.down && grounded(fighter);
    fighter.guard = input.block && grounded(fighter);
    if (!fighter.guard && !fighter.stun && grounded(fighter) && fighter.backstepUntil > combatTime && fighter.stamina >= 22) {
      fighter.backstep = .145;
      fighter.backstepUntil = 0;
      fighter.stamina -= 22;
      fighter.staminaRegenAt = combatTime + .57;
      playSound('dash');
    } else if (!fighter.guard && !fighter.stun && grounded(fighter) && fighter.throwUntil > combatTime && !fighter.crouch) {
      fighter.throwUntil = 0;
      startStrike(fighter, throwMove);
    } else if (!fighter.guard && !fighter.stun && fighter.jumpUntil > combatTime && grounded(fighter) && !fighter.crouch) {
      startJump(fighter, input.direction || fighter.jumpDirection);
    }
    if (!fighter.guard && !fighter.stun && !fighter.takeoff && !fighter.backstep && !fighter.strike && fighter.buffer.length) startBufferedStrike(fighter);
    if (!fighter.guard && !fighter.stun && grounded(fighter) && input.direction && !fighter.crouch && !fighter.strike && !fighter.takeoff && !fighter.backstep) {
      fighter.running = input.run && input.direction === fighter.face && !fighter.exhausted && fighter.stamina > 1;
      if (fighter.running) {
        fighter.stamina = Math.max(0, fighter.stamina - dt * 86);
        fighter.exhausted = fighter.stamina <= 1;
        fighter.staminaRegenAt = combatTime + .58;
      }
      fighter.x += fighter.model.speed * input.direction * dt * (fighter.running ? 1.77 : 1);
      fighter.walking = true;
      fighter.stride += dt * (fighter.running ? 23 : 13) * input.direction * fighter.face;
    }
  } else if (!fighter.stun) {
    tryCombo(fighter);
  }
  if (combatTime >= fighter.staminaRegenAt) fighter.stamina = Math.min(mobilityMax, fighter.stamina + dt * 61);
  const strike = fighter.strike;
  if (strike?.move.travel && strike.elapsed < strike.move.startup + strike.move.active) {
    fighter.x += strike.face * strike.move.travel * dt / (strike.move.startup + strike.move.active);
  }
  integrateAir(fighter, dt);
  fighter.x = clamp(fighter.x + fighter.knock * dt, stageBounds.left, stageBounds.right);
  fighter.knock *= Math.exp(-7 * dt);
}

function bodyTop(fighter) {
  const fraction = fighter.downed ? .35 : fighter.crouch ? .58 : !grounded(fighter) && fighter.roll ? .65 : .92;
  return fighter.y - fighter.model.height * fraction;
}

function hurtbox(fighter) {
  const half = fighter.model.width * (fighter.crouch ? .95 : .79);
  return { left: fighter.x - half, right: fighter.x + half, top: bodyTop(fighter), bottom: fighter.y - 5 };
}

function separateFighters() {
  const [first, second] = fighters;
  if (first.y - 6 < bodyTop(second) + 22 || second.y - 6 < bodyTop(first) + 22) return;
  const [left, right] = first.lastX <= second.lastX ? [first, second] : [second, first];
  const gap = left.model.width + right.model.width + 12;
  if (right.x - left.x >= gap) return;
  left.x = clamp((left.x + right.x - gap) / 2, stageBounds.left, stageBounds.right - gap);
  right.x = left.x + gap;
}

function blinkFighter(fighter, strike) {
  const { face, move } = strike;
  const other = fighters[1 - fighter.index];
  const distance = (other.x - fighter.x) * face;
  const gap = fighter.model.width + other.model.width + 12;
  const room = face > 0 ? stageBounds.right - fighter.x : fighter.x - stageBounds.left;
  let travel = Math.min(move.distance, room);
  if (distance >= 0 && travel > distance - gap && travel < distance + gap) {
    travel = Math.max(0, distance - gap);
  }
  const from = fighter.x;
  fighter.x += face * travel;
  fighter.lastX = fighter.x;
  fighter.face = other.x >= fighter.x ? 1 : -1;
  strike.face = fighter.face;
  effects.push({ x: from, y: fighter.y, arrival: fighter.x, face, color: fighter.model.spark, life: .32, blink: true });
  playSound('blink');
}

function abilityEffect(fighter, strike) {
  const { move, face, ability } = strike;
  const owner = fighter.index;
  const x = fighter.x + face * 48;
  const color = fighter.model.spark;
  if (move.projectile) {
    const end = x + face * (move.projectileRange ?? canvas.width);
    projectiles.push({ owner, x, end, y: fighter.y - move.projectileHeight, face, move, color, launched: false });
  } else if (move.spawn === 'cloud') {
    playSound('mire');
    hazards.push({ type: 'cloud', owner, x, y: floor, life: 2.48, age: 0, wait: .27, radius: 31, face, color: '#b9cb59' });
  } else if (move.spawn === 'ouroboros') {
    playSound('serpent');
    const target = fighters[1 - owner];
    const release = fighter.x + face * 16;
    const distance = clamp((target.x - release) * face - 101, 0, 360);
    hazards.push({ type: 'ouroboros', owner, x: release, y: floor, face, life: 1.65, age: 0, phaseTime: 0,
      goal: clamp(release + face * distance, stageBounds.left, stageBounds.right),
      phase: 'fling', color: '#ffac57', touched: false });
  } else if (move.spawn === 'anchor') {
    playSound('anchor');
    const release = fighter.x + face * 53;
    hazards.push({ type: 'anchor', owner, x: release, start: release, y: fighter.y - 85, face,
      life: .62, color, settled: false });
  } else if (move.spawn === 'arthur') {
    playSound('arthur');
    hazards.push({ type: 'arthur', owner, x, start: x, y: floor, face,
      life: 1.01, wait: .11, gait: 0, color: '#f5bc79', settled: false });
  } else if (move.spawn === 'portal') {
    playSound('stone');
    hazards.push({ type: 'portal', owner, x: clamp(fighter.x + face * 214, stageBounds.left, stageBounds.right),
      y: floor, face, life: .64, age: 0, radius: 48, color: '#b88aff', touched: false });
  } else if (move.spawn === 'blink') {
    blinkFighter(fighter, strike);
  } else {
    playSound('mire');
    for (let index = 0; index < 5; index++) {
      hazards.push({ type: 'summon', owner, x: x - face * index * 17, y: floor, life: 2.8,
        wait: index * .16, face, color: '#a9dbca', gait: index * .9 });
    }
  }
  showLines([[owner, ability.name]], .92);
}

function emitHiccup(fighter, strike) {
  const pulse = strike.pulses ?? 0;
  const jitter = amount => (Math.random() - .5) * amount;
  const forward = strike.face === 1 ? 0 : Math.PI;
  const angles = [jitter(.055), -.44 + jitter(.23), .39 + jitter(.20), -.92 + jitter(.22),
    2.35 + jitter(.52), -2.54 + jitter(.45)].map(angle => forward + strike.face * angle);
  const x = fighter.x + strike.face * (pulse % 2 ? 18 : 29);
  const y = fighter.y - (pulse % 2 ? 116 : 127);
  hazards.push({ type: 'hiccup', owner: fighter.index, x, y, angles, radius: 5,
    speed: 740 + jitter(106), range: hiccupRange, life: .77, touched: false, color: '#e8a7f8' });
  if (!pulse) showLines([[fighter.index, strike.ability.name]], 1.05);
  effects.push({ x, y, color: '#f5cbff', face: strike.face, life: .22, pulse: true });
  fighter.knock -= strike.face * 42;
  strike.pulses = pulse + 1;
  playSound(pulse === 1 ? 'hiccupLow' : 'hiccup');
}

function strikeHit(fighter, other, dt) {
  const strike = fighter.strike;
  if (!strike) return;
  const { move, face } = strike;
  strike.elapsed += dt;
  if (move.cat && !strike.catCue && strike.elapsed >= move.startup) {
    playSound('cat' + move.cat);
    strike.catCue = true;
  }
  if (strike.elapsed >= move.startup + move.active + move.recovery) fighter.strike = null;
  if (move.spawn === 'hiccup') {
    const pulse = strike.pulses ?? 0;
    if (pulse < 3 && strike.elapsed >= move.startup + pulse * hiccupBeat) emitHiccup(fighter, strike);
    return;
  }
  if (strike.landed || strike.elapsed < move.startup || strike.elapsed >= move.startup + move.active) return;
  if (move.projectile || move.spawn) {
    abilityEffect(fighter, strike);
    strike.landed = true;
    return;
  }
  if (strike.ability && !strike.announced) {
    showLines([[fighter.index, strike.ability.name]], .80);
    strike.announced = true;
    if (move.pose === 'verdict') {
      playSound('verdict');
      effects.push({ x: fighter.x + face * 66, y: fighter.y - 81, color: fighter.model.spark,
        face, life: .22, pulse: true });
    } else if (move.visual === 'shag' || move.visual === 'shoulder') {
      playSound('shag');
    } else if (move.visual === 'feedback') {
      playSound('stageFeedback');
      effects.push({ x: fighter.x + face * 37, y: fighter.y - move.height, face, reach: move.reach - 37,
        color: fighter.model.spark, life: .27, feedback: true });
    } else if (move.visual === 'microphone') playSound('micLift');
  }
  if (other.downed || (move.groundOnly && !grounded(other)) || (move.throw && (!grounded(other) || other.backstep > 0))) return;
  const target = hurtbox(other);
  const near = fighter.x + face * 12;
  const far = fighter.x + face * move.reach;
  const y = fighter.y - move.height;
  if ((other.x - fighter.x) * face <= 0 ||
    Math.max(near, far) < target.left || Math.min(near, far) > target.right) return;
  if (move.level === 'high' && other.crouch) return;
  if (y + move.band < target.top || y - move.band > target.bottom) return;
  strike.landed = true;
  return { target: other, move, face, x: face === 1 ? target.left : target.right,
    y: clamp(y, target.top, target.bottom), color: fighter.model.spark, source: fighter, strike };
}

function flyProjectiles(dt, hits) {
  projectiles = projectiles.filter(shot => {
    if (!shot.launched) {
      shot.launched = true;
      playSound(shot.move.visual === 'rule' ? 'rule' : 'mire');
      effects.push({ x: shot.x, y: shot.y, color: shot.color, face: shot.face, life: .22, pulse: true });
    }
    const from = shot.x;
    const step = shot.move.projectile * dt;
    const travelling = (shot.end - from) * shot.face > step;
    shot.x = travelling ? from + shot.face * step : shot.end;
    if (shot.x < 0 || shot.x > canvas.width) return false;
    const target = fighters[1 - shot.owner];
    const width = target.model.width * .74 + 10;
    if (Math.min(from, shot.x) > target.x + width || Math.max(from, shot.x) < target.x - width) return travelling;
    if (shot.move.level === 'high' && target.crouch) return travelling;
    if (shot.y < bodyTop(target) - (shot.move.projectileBand ?? 8) || shot.y > target.y + 2) return travelling;
    hits.push({ target, move: shot.move, face: shot.face, x: shot.x, y: shot.y, color: shot.color });
    return false;
  });
}

function moveOuroboros(hazard, target, dt, hits) {
  hazard.phaseTime += dt;
  if (hazard.phase === 'fling') {
    const delta = hazard.goal - hazard.x;
    hazard.x += Math.sign(delta) * Math.min(Math.abs(delta), 625 * dt);
    hazard.y = floor - Math.sin(Math.PI * Math.min(1, hazard.phaseTime / .49)) * 65;
    if (hazard.phaseTime >= .49 && Math.abs(delta) < 8) {
      hazard.phase = 'aim';
      hazard.phaseTime = 0;
      hazard.y = floor;
    }
    return true;
  }
  if (hazard.phase === 'aim' && hazard.phaseTime >= .29) {
    hazard.phase = 'fire';
    hazard.phaseTime = 0;
    playSound('serpentFire');
  }
  if (hazard.phase === 'fire' && !hazard.touched) {
    const box = hurtbox(target);
    const start = hazard.x + hazard.face * 32;
    const end = start + hazard.face * 196 * Math.min(1, hazard.phaseTime / .11);
    const y = hazard.y - 49;
    if (Math.max(start, end) >= box.left && Math.min(start, end) <= box.right && box.bottom >= y - 10 && box.top <= y + 10) {
      hazard.touched = true;
      hits.push({ target, move: serpentHit, face: hazard.face, x: target.x, y, color: hazard.color });
    }
  }
  return hazard.phase !== 'fire' || hazard.phaseTime < .31;
}

function moveHiccup(wave, target, dt, hits) {
  const previous = wave.radius;
  wave.radius = Math.min(wave.range, wave.radius + wave.speed * dt);
  if (wave.touched) return;
  const box = hurtbox(target);
  const dx = target.x - wave.x;
  for (const height of [.13, .43, .73, .94]) {
    const y = box.top + (box.bottom - box.top) * height;
    const dy = y - wave.y;
    const distance = Math.hypot(dx, dy);
    if (distance > wave.range || distance + 19 < previous || distance - 19 > wave.radius) continue;
    const angle = Math.atan2(dy, dx);
    const inArc = wave.angles.some((direction, index) =>
      Math.abs(Math.atan2(Math.sin(angle - direction), Math.cos(angle - direction))) <= (index < 4 ? .19 : .23));
    if (inArc) {
      wave.touched = true;
      hits.push({ target, move: hiccupHit, face: dx < 0 ? -1 : 1, x: target.x, y, color: wave.color });
      break;
    }
  }
}

function moveAnchor(thread, target, dt, hits) {
  if (thread.settled) {
    thread.x = target.x;
    return true;
  }
  const previous = thread.x;
  thread.x = thread.start + thread.face * Math.min(290, Math.abs(previous - thread.start) + 580 * dt);
  const box = hurtbox(target);
  if (Math.max(previous, thread.x) + 10 >= box.left && Math.min(previous, thread.x) - 10 <= box.right &&
    thread.y + 13 >= box.top && thread.y - 13 <= box.bottom) {
    thread.x = target.x;
    thread.settled = true;
    thread.life = target.guard && target.face === -thread.face ? .12 : .30;
    hits.push({ target, move: anchorHit, face: thread.face, x: target.x, y: thread.y, color: thread.color });
  }
  return thread.settled || (Math.abs(thread.x - thread.start) < 290 && thread.x >= 0 && thread.x <= canvas.width);
}

function moveArthur(cat, target, dt, hits) {
  if (cat.settled) return true;
  cat.wait = Math.max(0, cat.wait - dt);
  if (cat.wait > 0) return true;
  const previous = cat.x;
  cat.x += cat.face * 362 * dt;
  cat.gait += dt * 19;
  const box = hurtbox(target);
  if (Math.max(previous, cat.x) + 14 >= box.left && Math.min(previous, cat.x) - 14 <= box.right &&
    box.bottom >= floor - 32 && box.top <= floor - 9) {
    cat.settled = true;
    cat.life = .18;
    hits.push({ target, move: arthurHit, face: cat.face, x: target.x, y: floor - 27, color: cat.color });
  }
  return cat.settled || (cat.x >= 0 && cat.x <= canvas.width && Math.abs(cat.x - cat.start) <= 318);
}

function movePortal(portal, target, dt, hits) {
  const before = portal.age;
  portal.age += dt;
  if (portal.age < portalWarmup || portal.touched || before >= portalWarmup + portalActive) return;
  if (before < portalWarmup) playSound('rift');
  const box = hurtbox(target);
  if (box.left > portal.x + portal.radius || box.right < portal.x - portal.radius || box.bottom < floor - 51) return;
  portal.touched = true;
  hits.push({ target, move: portalHit, face: portal.face, x: target.x, y: floor - 28, color: portal.color });
}

function flyHazards(dt, hits) {
  hazards = hazards.filter(hazard => {
    hazard.life -= dt;
    if (hazard.life <= 0) return false;
    const target = fighters[1 - hazard.owner];
    if (hazard.type === 'hiccup') {
      moveHiccup(hazard, target, dt, hits);
      return hazard.radius < hazard.range;
    }
    if (hazard.type === 'ouroboros') {
      hazard.age += dt;
      return moveOuroboros(hazard, target, dt, hits);
    }
    if (hazard.type === 'anchor') return moveAnchor(hazard, target, dt, hits);
    if (hazard.type === 'arthur') return moveArthur(hazard, target, dt, hits);
    if (hazard.type === 'portal') {
      movePortal(hazard, target, dt, hits);
      return true;
    }
    hazard.wait = Math.max(0, hazard.wait - dt);
    if (hazard.type === 'cloud') {
      hazard.age += dt;
      hazard.radius = 31 + 64 * Math.min(1, hazard.age / .70);
      if (!hazard.wait && Math.abs(target.x - hazard.x) <= hazard.radius + target.model.width * .42 && target.y >= floor - 53) {
        hits.push({ target, move: cloudHit, face: hazard.face, x: target.x, y: floor - 30, color: hazard.color });
        hazard.wait = .45;
      }
      return true;
    }
    if (hazard.wait > 0) return true;
    const delta = target.x - hazard.x;
    const face = delta < 0 ? -1 : 1;
    hazard.face = face;
    hazard.x += face * Math.min(Math.abs(delta), 254 * dt);
    hazard.gait += dt * 15;
    if (Math.abs(delta) > 31 || target.y < floor - 49) return true;
    hits.push({ target, move: summonHit, face, x: target.x, y: floor - 32, color: hazard.color });
    return false;
  });
}

function applyHit({ target, move, face, x, y, color, source, strike }) {
  if (!target.hp || target.downed) return;
  const independent = strike && !strike.ability && !move.throw && strike.depth === 1;
  if (independent && (combatTime < target.escapeUntil || (target.backstep > .071 && move.level !== 'low'))) {
    effects.push({ x, y, color: '#e1d6a2', life: .17, guard: true, face });
    return;
  }
  const guarded = !move.throw && target.guard && target.face === -face &&
    (move.level !== 'low' || target.crouch) && (move.level !== 'overhead' || !target.crouch);
  const damage = guarded ? (move.chip ?? (move.projectile ? 2 : 0)) : move.damage;
  const dealt = Math.min(damage, target.hp);
  target.hp = Math.max(guarded ? 1 : 0, target.hp - damage);
  const restored = !target.hp && target.model.reviveHealth && !revived[target.index];
  if (restored) {
    revived[target.index] = true;
    target.hp = target.model.reviveHealth;
    showLines([[target.index, 'Артефакт возрождения']], 1.6);
    effects.push({ x: target.x, y: target.y - 63, color: '#b3edd0', life: .64, guard: false, face, revive: true });
    playSound('revive');
  }
  const pressure = independent ? target.pressure : null;
  const next = independent && source.buffer[0];
  const enteringSeries = next && !next.down && !next.ability && strike.routes.some(route => route.input[1] === next.key);
  const repeating = !guarded && pressure && pressure.move === move && pressure.owner === source.index &&
    combatTime - pressure.time < .91 && !enteringSeries;
  if (independent && !guarded) {
    target.pressure = { move, owner: source.index, time: combatTime };
  } else if (guarded || strike?.depth > 1) target.pressure = null;
  if (strike && !guarded) {
    strike.dealt += dealt;
    strike.connected = !repeating;
    if (strike.depth > 1 && !restored) {
      showLines([[source.index, strike.combo.name + ' · ' + strike.depth +
        (strike.depth > 4 ? ' ударов' : ' удара') + ' · ' + strike.dealt + ' HP']], .88);
    } else if (strike.ability?.hitLines?.[target.model.id] && !restored) {
      showLines([[source.index, strike.ability.hitLines[target.model.id]]], .95);
    }
  }
  target.flash = .12;
  const airborne = !grounded(target);
  const reaction = guarded ? 'guard' : move.grip ? 'grabbed' : move.knockdown ? 'trip' : move.launch || airborne ? 'launch' : 'body';
  const reactionLength = move.grip ? .38 : move.finisher ? .29 : .23;
  target.reaction = {
    kind: reaction, age: 0, length: guarded ? .125 : move.hazard ? .095 : reactionLength,
    from: face, finisher: guarded ? 0 : move.finisher
  };
  if (move.hazard) {
    if (!guarded && move.force) target.knock = face * move.force;
  } else {
    const linking = strike?.routes.length && strike.connected && !guarded;
    const pinned = face > 0 ? stageBounds.right - target.x < 32 : target.x - stageBounds.left < 32;
    target.knock = face * (move.pull && !guarded ? -move.pull : move.force * (guarded ? .34 : linking ? .52 : 1));
    target.stun = repeating ? .075 : guarded ? .08 : move.knockdown ? .41 : move.launch ? .32 :
      linking ? .30 : (move.hitStun ?? (move.finisher ? .24 : .18));
    target.guardStun = guarded;
    if (source && pinned && (!linking || guarded)) source.knock = -face * (repeating ? 325 : guarded ? 164 : 224);
    if (repeating) {
      target.escapeUntil = combatTime + .45;
      if (!restored) showLines([[target.index, 'Окно для выхода']], .55);
    }
    target.strike = null;
    target.backstep = 0;
    if (!guarded) target.takeoff = 0;
    if (!guarded && (move.launch || move.knockdown)) {
      target.vy = -(move.launch ?? 205);
      target.roll = 0;
      target.airX = face * (move.knockdown ? 84 : clamp(move.force * .68, 115, 215));
      target.crouch = false;
      target.jumping = false;
      target.landing = 0;
    }
    hitStop = Math.max(hitStop, guarded || move.visual === 'hiccup' ? .024 : .042);
    shake = guarded ? 2 : move.damage > 15 ? 8 : 4;
  }
  effects.push({ x, y, color: guarded ? '#d5efec' : color, life: .22, guard: guarded, face, pulse: Boolean(move.visual) });
  playSound(guarded ? (target.crouch ? 'blockLow' : 'block') : move.knockdown ? 'trip' :
    move.launch ? 'launcher' : move.damage > 15 ? 'heavy' : 'light');
  if (!guarded && !move.hazard) playFighterReaction(target, reaction, strike?.depth ?? 1);
}

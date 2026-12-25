'use strict';

const commandWindow = .64;
const sanyaSmokeRadius = 96;
const attackBufferWindow = .125;
const comboBufferWindow = .80;
const gravity = 1540;
const jumpGravity = 2150;
const combatStepRate = 120;
const knockDecay = 7;
const pushImpulsePerUnit = -Math.expm1(-knockDecay / combatStepRate) * combatStepRate;
const hiccupBeat = .19;
const hiccupRange = 432;
const mobilityMax = 200;
const recoveredStamina = 24;
const seriesEnergy = [0, 0, 12, 16, 20, 24];
const seriesLinkWindow = .115;
const pressureInterval = .72;
const escapeWindow = .32;
const escapeReplyLimit = .16;
const damageScale = .9;
const maxSeriesDamage = 38;
const swampFollowUpDamage = 6;
const proneSpitRange = 265;
const proneHitBudget = .20;
const proneHitReaction = .20;
const proneRiseWindow = .115;
const reactionRiseDuration = .085;
const proneLandingDuration = .045;
const tripProneDuration = .24;
const swampPoisonTick = { damage: 2, damageOnly: true, nonlethal: true, fixedDamage: true };
const seriesScale = [1, .83, .70, .61, .52];
const crouchMoves = { highPunch: 'upper', lowPunch: 'crouchPunch', highKick: 'knee', lowKick: 'crouchKick' };
const cloudHit = { damage: 4, force: 0, level: 'low', chip: 0, hazard: true };
const summonHit = { damage: 3, force: 145, level: 'low', chip: 0, hazard: true, interruptsSeries: true };
const serpentRollHit = { damage: 3, force: 0, level: 'low', chip: 0, gentle: true };
const serpentBlast = { damage: 9, force: 550, level: 'mid', chip: 0, lightDisorientation: .66,
  disorientsOnBreakout: true, visual: 'ouroboros', followUp: 'ouroboros' };
const serpentRadius = 128;
const serpentBlastHeight = 96;
const serpentBlastLife = .44;
const serpentScale = 1.035 * 1.04;
const serpentSpeed = 750;
const serpentFuse = .23;
const wetChildHit = { damage: 3, force: 65, level: 'mid', chip: 0, wetChild: true, interruptsSeries: true, lightDisorientation: .23 };
const wetArrivalStun = .50;
const wetAnchorEscapeDistance = 120;
const wetAnchorEntryOffset = 72;
const wetAnchorArrival = .46;
const wetAnchorDuration = 2.2;
const wetAnchorWalkScale = .10;
const wetChildPaths = [
  { style: 'run', wait: .08, speed: 327, rise: 0 },
  { style: 'high', wait: .24, speed: 365, rise: 223 },
  { style: 'leap', wait: .45, speed: 335, rise: 116 },
  { style: 'crawl', wait: .64, speed: 414, rise: 0 }
];
const hiccupHit = { damage: 6, force: 105, level: 'mid', chip: 1, hitStun: .1, visual: 'hiccup' };
const anchorHit = { damage: 6, force: 0, level: 'mid', chip: 0, visual: 'anchor' };
const anchorHypnosis = 1;
const anchorHeight = 81 * fighterScale;
const arthurHit = { damage: 16, force: 185, level: 'low', chip: 1, visual: 'arthur', fixedDamage: true };
const ragingArthurHit = { ...arthurHit, damage: 20 };
const portalHit = { damage: 14, force: 184, launch: 338, level: 'low', chip: 2, visual: 'portal' };
const portalWarmup = .30;
const portalActive = .11;
const portalRadius = 60;
const lowGripStyle = { time: .32, lift: 18 };
const throwStyles = {
  shoulder: { time: .32, turn: 'trip-windup', finish: 'upper', lean: .17, launch: 215, speed: 184, damage: 8,
    arc: [[.35, 38, 24, .12], [.72, -12, 118, 1.65], [1, -72, 80, 2.45]] },
  heave: { time: .38, turn: 'throw-grab', finish: 'cast', lean: .23, launch: 285, speed: 165, damage: 9,
    arc: [[.37, 37, 23, .15], [.69, 49, 79, -.35], [1, 94, 100, -.92]] },
  hip: { time: .35, turn: 'trip-windup', finish: 'verdict', lean: .28, launch: 90, speed: 182, damage: 9,
    arc: [[.36, 36, 14, .26], [.65, 17, 81, 1.65], [1, -70, 42, 2.75]] },
  slam: { time: .39, turn: 'scruff', finish: 'shoulder', lean: .31, launch: 54, speed: 125, damage: 9,
    arc: [[.34, 39, 39, .16], [.65, 52, 94, -.65], [1, 83, 21, -1.35]] },
  redirect: { time: .27, turn: 'trip-windup', finish: 'body-punch', lean: .09, launch: 92, speed: 172, damage: 7,
    arc: [[.30, 42, 7, .14], [.62, 16, 36, 1.05], [1, -62, 25, 2.03]] },
  spin: { time: .31, turn: 'trip-windup', finish: 'cast', lean: .28, launch: 157, speed: 201, damage: 8,
    arc: [[.32, 35, 14, .38], [.66, -8, 63, 2.61], [1, 77, 68, 5.3]] }
};
const swampDiveStyle = { time: 1.26 };
const swampDiveContacts = [.48, .72];
let activeThrow = null;

function easeGrapple(progress) {
  const t = clamp(progress, 0, 1);
  return t * t * (3 - 2 * t);
}

function grabbedShoulder(fighter) {
  return fighter.throwFrame?.grip ?? (fighter.throwFrame?.pose === 'hit-air' ? [.39, .30] : [.38, .32]);
}

function alignThrowGrip(source, target, weight) {
  const hand = posePoint(source, gripPoint(source));
  const view = combatFighterFrame(target);
  if (!hand || !view) return;
  const socket = grabbedShoulder(target);
  const torso = [socket[0] + .10, socket[1] + .27];
  const fitAt = angle => {
    const pose = { ...view, angle };
    const bottom = frameBottom(pose) + (hand.y - framePoint(pose, ...socket).y) * weight;
    const adjustment = (framePoint(pose, ...torso).y - framePoint(pose, ...socket).y) * weight;
    const slide = adjustment > 0 ? clamp((bottom - floor - 2) / adjustment, 0, 1) : 0;
    const penetration = Math.max(0, bottom - adjustment * slide - floor - 2);
    return { angle, slide, cost: penetration * 2 + Math.abs(angle - view.angle) + slide * .29 };
  };
  let best = fitAt(view.angle);
  if (best.cost > 0) {
    for (const tilt of [.12,.24,.36,.48,.60,.72,.84]) {
      for (const side of [-1,1]) {
        const fit = fitAt(view.angle + tilt * side);
        if (fit.cost < best.cost) best = fit;
      }
      if (tilt >= best.cost) break;
    }
  }
  target.throwFrame.angle = best.angle;
  if (best.slide) target.throwFrame.grip = socket.map((coordinate, axis) => coordinate + (torso[axis] - coordinate) * best.slide);
  const shoulder = posePoint(target, grabbedShoulder(target));
  const desiredX = target.x + (hand.x - shoulder.x) * weight;
  target.x = clamp(desiredX, stageBounds.left, stageBounds.right);
  source.x = clamp(source.x + target.x - desiredX, stageBounds.left, stageBounds.right);
  target.y += (hand.y - shoulder.y) * weight;
}

function rageActive(fighter) {
  return Boolean(fighter?.rageMove && fighter.rageUntil > combatTime);
}

function disorientFromShout(target, face, duration) {
  if (!target.hp || target.downed || target.breakoutPending || combatTime < target.escapeUntil) return;
  if (target.strike) battleTelemetry.finishSeries(target.strike, target.index);
  target.strike = null;
  clearCombatBuffer(target);
  target.guard = target.guardStun = false;
  target.stun = Math.max(target.stun, duration);
  const reaction = target.reaction;
  target.reaction = reaction && reaction.kind !== 'guard'
    ? { ...reaction, disoriented: true, length: Math.max(reaction.length, reaction.age + duration) }
    : { kind: 'body', from: face, age: 0, length: duration, disoriented: true };
}

function attackMove(fighter, key) {
  if (key === 'headbutt') return rageActive(fighter) ? fighter.rageMove.headbutt : undefined;
  return fighter.model.moves[key === 'backHighKick' ? 'highKick' : key];
}

function openerRoutes(fighter, key) {
  const rageRoutes = rageActive(fighter) ? fighter.rageMove.combos : null;
  const routes = rageRoutes ? [...fighter.model.combos, ...rageRoutes] : fighter.model.combos;
  return routes.filter(route => route.input[0] === key && combatComboAvailable(fighter, route));
}

function bindAnchor(fighter, source, face) {
  const distance = Math.abs(fighter.x - source.x);
  const duration = clamp(distance / 2600, .10, .32);
  clearCombatBuffer(fighter);
  fighter.anchorBind = { source, face, fromX: fighter.x, fromY: fighter.y, duration, pull: duration, hypnosis: anchorHypnosis };
  fighter.pressure = null;
  fighter.vy = fighter.airX = fighter.knock = fighter.roll = fighter.landing = 0;
  fighter.jumping = fighter.crouch = false;
  return duration;
}

function advanceAnchorBinding(fighter, dt) {
  const bind = fighter.anchorBind;
  if (!bind) return false;
  if (bind.pull > 0) {
    bind.pull = Math.max(0, bind.pull - dt);
    const progress = 1 - bind.pull / bind.duration;
    const ease = progress * progress * (3 - 2 * progress);
    const gap = standingBodyGap(fighter, bind.source);
    const goal = clamp(bind.source.x + bind.face * gap, stageBounds.left, stageBounds.right);
    fighter.x = bind.fromX + (goal - bind.fromX) * ease;
    fighter.y = bind.fromY + (floor - bind.fromY) * ease;
    return true;
  }
  bind.hypnosis = Math.max(0, bind.hypnosis - dt);
  if (!bind.hypnosis) {
    fighter.anchorBind = null;
    openRecoveryWindow(fighter);
  }
  return false;
}

function spendStamina(fighter, cost, reason) {
  battleTelemetry.spend(fighter, reason, Math.min(cost, fighter.stamina));
  fighter.stamina = Math.max(0, fighter.stamina - cost);
  if (!fighter.stamina) fighter.exhausted = true;
  fighter.staminaRegenAt = combatTime + .76;
}

function openRecoveryWindow(fighter) {
  fighter.breakoutPending = true;
  fighter.pressure = null;
}

function closeCombo(strike) {
  if (strike.depth > 1 && strike.linkTarget) openRecoveryWindow(strike.linkTarget);
  strike.routes = [];
  strike.linkTarget = null;
  strike.connected = false;
}

function expireAttackBuffer(fighter) {
  const expired = fighter.buffer.findIndex(attack => attack.expires <= combatTime);
  if (expired !== -1) {
    battleTelemetry.input(fighter, 'expired', fighter.buffer.length - expired);
    fighter.buffer.length = expired;
  }
}

function comboBufferMatches(fighter, attack) {
  const strike = fighter.strike;
  const first = fighter.buffer[0];
  const opener = strike || first;
  if (opener && !attack.ability && !attack.down && !fighter.exhausted && !fighter.stun) {
    const depth = strike?.depth ?? 1;
    const pending = fighter.buffer.slice(strike ? 0 : 1);
    const routes = strike?.routes ?? (!first.down && !first.ability ? openerRoutes(fighter, first.key) : []);
    const keys = [...pending, attack];
    return routes.some(route => keys.every((queued, index) => !queued.down && !queued.ability &&
      route.input[depth + index] === queued.key));
  }
  return false;
}

function bufferAttack(fighter, attack) {
  if (comboBufferMatches(fighter, attack)) {
    fighter.buffer.push({ ...attack, comboOnly: true, expires: combatTime + comboBufferWindow });
    battleTelemetry.buffer(fighter);
    return;
  }
  battleTelemetry.input(fighter, 'replaced', fighter.buffer.length);
  fighter.buffer = [{ ...attack, expires: combatTime + attackBufferWindow }];
  battleTelemetry.buffer(fighter);
}

function discardComboBuffer(fighter) {
  if (fighter.buffer[0]?.comboOnly) {
    battleTelemetry.input(fighter, 'discarded', fighter.buffer.length);
    fighter.buffer.length = 0;
  }
}

function clearCombatBuffer(fighter) {
  battleTelemetry.input(fighter, 'discarded', fighter.buffer.length);
  fighter.buffer.length = 0;
  fighter.commands.length = 0;
  fighter.backstepUntil = fighter.throwUntil = fighter.jumpUntil = 0;
}

function recordCombatInput(fighter, input) {
  if (activeThrow || fighter.anchorBind || fighter.wetRitual) return;
  if (input.backstep) fighter.backstepUntil = combatTime + .17;
  if (input.throw) fighter.throwUntil = combatTime + .19;
  fighter.commands = fighter.commands.filter(command => combatTime - command.time <= commandWindow);
  expireAttackBuffer(fighter);
  for (const command of input.commands) {
    const previous = fighter.commands.at(-1);
    const key = command.key;
    const stepBack = (command.direction ?? input.direction) === -fighter.face || (previous?.key === 'back' && combatTime - previous.time <= .13);
    const spin = key === 'highKick' && !command.down && stepBack &&
      fighter.model.abilities.some(candidate => candidate.move.potKick === 'ground');
    const commandKey = spin ? 'backHighKick' : key;
    const normal = attackMove(fighter, key);
    if (normal && fighter.model.jumpPivots && fighter.jumping && fighter.airSpent) {
      battleTelemetry.input(fighter, 'presses', 1);
      battleTelemetry.input(fighter, 'discarded', 1);
      continue;
    }
    fighter.commands.push({ key: commandKey, time: combatTime });
    if (!normal) continue;
    battleTelemetry.input(fighter, 'presses', 1);
    if (spin && comboBufferMatches(fighter, { ...command, key: commandKey })) {
      fighter.commands = [];
      bufferAttack(fighter, { ...command, key: commandKey });
      continue;
    }
    const ability = fighter.model.abilities.find(candidate =>
      (grounded(fighter) ? !candidate.move.airOnly :
        kosyakCanAirBottle(fighter, candidate.move) ||
        (candidate.move.airOnly || candidate.move.swampDive) && fighter.jumping && !fighter.airSpent) &&
      combatTime >= (fighter.cooldowns.get(candidate) ?? 0) &&
      candidate.input.every((key, index) => fighter.commands.at(index - candidate.input.length)?.key === key)
    );
    if (ability) {
      fighter.commands = [];
      bufferAttack(fighter, { ability, key });
    } else {
      const trip = key === 'lowKick' && !command.down && stepBack && grounded(fighter);
      bufferAttack(fighter, { ...command, key: trip ? 'trip' : key });
    }
  }
  if (input.jump && !fighter.jumping && !fighter.takeoff && !wetAnklesHeld(fighter)) {
    fighter.jumpUntil = combatTime + .17;
    fighter.jumpDirection = input.jumpDirection ?? input.direction;
  }
}

function startStrike(fighter, move, { routes = [], combo, depth = 1, dealt = 0, ability, key = move.pose } = {}) {
  const previous = fighter.strike;
  const contactStepFrom = previous?.contactStep || previous?.contactStepFrom ? contactStepOffset(previous) * fighter.face : 0;
  kosyakStartAttack(fighter, move);
  move = edStartMove(fighter, move);
  if (move.provocation) fighter.provocationUntil = combatTime + move.startup + move.active + .35;
  const raging = rageActive(fighter);
  if (raging && move.spawn === 'anchor') move = { ...move, startup: .20, recovery: .24 };
  if (depth === 1 && fighter.exhausted) {
    move = { ...move, startup: move.startup * 1.24, recovery: move.recovery * 1.28 };
    routes = [];
  }
  if (fighter.escapeUntil && fighter.escapeUntil > combatTime) {
    fighter.escapeUntil = Math.min(fighter.escapeUntil,
      combatTime + Math.min(escapeReplyLimit, move.startup + 2 / combatStepRate));
  }
  const ragingArthur = raging && ability?.move.spawn === 'arthur';
  const attackKey = ability ? 'ability:' + ability.input.join('+') + (ragingArthur ? ':rage' : move.potKick === 'air' ? ':air' : '') :
    depth > 1 ? 'link:' + key + ':' + move.pose : key;
  const label = ability ? ability.name + (ragingArthur ? ' · ярость' : '') :
    (depth > 1 ? 'Звено · ' : '') + (combatAttackLabels[key] ?? key);
  const attempt = battleTelemetry.attempt(fighter, attackKey, label);
  fighter.strike = { move, key, elapsed: 0, face: fighter.face, landed: false, connected: false, routes, combo, depth, dealt, ability, attempt, raging, contactStepFrom };
  fighter.guard = false;
  if (move.pose === 'katana-throw' || move.potKick) fighter.crouch = false;
  if (ability) fighter.cooldowns.set(ability, combatTime + move.cooldown);
}

function startBufferedStrike(fighter, other) {
  const attack = fighter.buffer.shift();
  if (attack.comboOnly) {
    discardComboBuffer(fighter);
    return;
  }
  const { moves } = fighter.model;
  const normal = attackMove(fighter, attack.key);
  if (!normal || (attack.key === 'headbutt' && !grounded(fighter))) {
    discardComboBuffer(fighter);
    return;
  }
  if (attack.ability && !potAbilityAvailable(fighter, attack.ability.move)) {
    showLines([[fighter.index, potMemoryActive(fighter) ? 'Провал памяти' : 'Без музыки злее']], .78);
    return;
  }
  if (attack.ability?.move.staminaCost > fighter.stamina) {
    showLines([[fighter.index, 'Не хватает энергии']], .7);
    return;
  }
  if (attack.ability?.move.airAllowed && !grounded(fighter)) {
    if (!kosyakCanAirBottle(fighter, attack.ability.move) || floor - fighter.y < 30) return;
    fighter.airSpent = true;
    fighter.roll = 0;
    const move = { ...attack.ability.move, startup: .105, recovery: .15, height: 72, band: 42, level: 'overhead' };
    startStrike(fighter, move, { ability: attack.ability, key: attack.key });
    return;
  }
  if (attack.ability?.move.swampDive) {
    if (wetAnklesHeld(fighter)) return;
    if (!grounded(fighter) && (!fighter.jumping || fighter.airSpent)) return;
    const motion = swampDiveMotion(fighter);
    Object.assign(fighter, motion.flight);
    playSound('jump');
    startStrike(fighter, { ...attack.ability.move, startup: motion.startup, diveImpact: motion.impact },
      { ability: attack.ability, key: attack.key });
    return;
  }
  if (attack.ability?.move.potKick === 'air') {
    const motion = potAirSpinMotion(fighter, attack.ability.move);
    if (!motion) return;
    Object.assign(fighter, motion.flight);
    startStrike(fighter, { ...attack.ability.move, startup: motion.startup }, { ability: attack.ability, key: attack.key });
    return;
  }
  if (attack.ability?.move.airOnly) {
    if (!fighter.jumping || fighter.airSpent || floor - fighter.y <= 55) return;
    fighter.airSpent = true;
    fighter.roll = 0;
    fighter.vy = Math.max(570, fighter.vy);
    fighter.airX = fighter.face * 415;
    startStrike(fighter, attack.ability.move, { ability: attack.ability });
    return;
  }
  if (grounded(fighter)) {
    if (attack.ability) {
      if (attack.ability.onlyAgainst && fighters[1 - fighter.index].model.id !== attack.ability.onlyAgainst) {
        showLines([[fighter.index, attack.ability.unavailableMessage]], .9);
        return;
      }
      if (attack.ability.move.spawn === 'rage' && (rageActive(fighter) || fighter.rageCharge < fighter.rageMove.damageThreshold)) {
        showLines([[fighter.index, rageActive(fighter) ? 'Ярость уже активна' : 'Ярость ещё не накоплена']], .75);
        return;
      }
      const move = prepareAbility(fighter, attack.ability.move);
      if (move.visual === 'feedback') fighter.sanyaEchoUntil = 0;
      if (move.respectRush && other.guard) {
        fighter.cooldowns.set(attack.ability, combatTime + .8);
        showLines([[other.index, 'Алексей Николаевич, понял.']], .95);
        return;
      }
      const lowSpit = move.charge && other?.downed && Math.abs(other.x - fighter.x) <= proneSpitRange;
      const routes = move.respectRush ? fighter.model.combos.filter(route => route.respectRoute) : [];
      startStrike(fighter, lowSpit ? { ...move, startup: .10, lowSpit: true } : move,
        { ability: attack.ability, key: attack.key, routes });
      if (move.spawn === 'wetAnchor') {
        fighter.strike.wetAnchorAim = { origin: other.x, side: -other.face, fastOffset: 0, escaped: false };
      }
      if (move.spawn === 'portal' || move.spawn === 'kosyakGeyser') fighter.strike.portalX = other.x;
    } else if (attack.down) {
      fighter.crouch = true;
      const key = crouchMoves[attack.key];
      startStrike(fighter, moves[key], { key });
    } else {
      if (attack.key === 'headbutt') fighter.crouch = false;
      startStrike(fighter, normal, { routes: openerRoutes(fighter, attack.key), key: attack.key });
    }
  } else if (fighter.jumping && !attack.ability && !fighter.airSpent &&
    (fighter.vy < 0 || floor - fighter.y > 30)) {
    const kick = attack.key.endsWith('Kick');
    const key = fighter.roll ? (kick ? 'flipKick' : 'flipPunch') : (kick ? 'airKick' : 'airPunch');
    const move = moves[key];
    if (fighter.model.jumpPivots && airTimeRemaining(fighter) <= move.startup * (fighter.exhausted ? 1.24 : 1)) return;
    fighter.airSpent = true;
    const turn = fighter.model.jumpPivots ? jumpTurnAngle(fighter) * fighter.face : 0;
    if (fighter.model.jumpPivots) fighter.face = other.x >= fighter.x ? 1 : -1;
    startStrike(fighter, move, { key });
    if (fighter.model.jumpPivots) fighter.strike.airTurnFrom = Math.atan2(Math.sin(turn * fighter.face), Math.cos(turn * fighter.face));
  }
}

function tryCombo(fighter) {
  const strike = fighter.strike;
  const attack = fighter.buffer[0];
  if (!strike?.routes.length || !strike.connected || !grounded(fighter) || !attack || attack.ability || attack.down) return;
  const linkTime = strike.move.startup + Math.min(.045, strike.move.active * .60);
  if (strike.elapsed < linkTime) return;
  const depth = strike.depth + 1;
  const raging = rageActive(fighter);
  const routes = strike.routes.filter(route => route.input[depth - 1] === attack.key &&
    (raging || !fighter.rageMove?.combos?.includes(route)) && combatComboAvailable(fighter, route));
  if (!routes.length) return;
  const base = attackMove(fighter, attack.key);
  if (!base) return;
  const target = strike.linkTarget;
  if (!target?.stun || target.breakoutPending || strike.elapsed >= strike.followUpUntil) {
    closeCombo(strike);
    return;
  }
  const cost = seriesEnergy[depth];
  if (fighter.exhausted || fighter.stamina < cost) {
    closeCombo(strike);
    if (attack.comboOnly) {
      const recent = attack.expires - comboBufferWindow + attackBufferWindow;
      battleTelemetry.input(fighter, 'discarded', fighter.buffer.length - Number(recent > combatTime));
      fighter.buffer = recent > combatTime ? [{ ...attack, comboOnly: false, expires: recent }] : [];
    }
    showLines([[fighter.index, 'Не хватает энергии']], .64);
    return;
  }
  const finish = routes.find(route => depth === route.input.length);
  const cat = routes[0].catSteps?.[depth];
  const overrides = { ...arthurAssists[cat], ...routes[0].steps?.[depth], ...finish?.finish };
  const move = {
    ...base,
    level: base.level === 'low' ? 'low' : 'mid',
    band: base.band + 6,
    ...overrides,
    startup: Math.max(finish ? .085 : .060, base.startup * (finish ? .73 : .64)),
    travel: finish ? 24 : 22,
    cat
  };
  if (move.pose !== base.pose) move.reachLimb = overrides.reachLimb;
  if (move.potKick) {
    move.startup = move.potKick === 'ground' ? .19 : .15;
    move.active = .105;
    move.recovery = .27;
  }
  if (move.pose === 'trip' || move.pose === 'sweep') move.level = 'low';
  if (finish) {
    move.finisher = depth;
    move.force = Math.max(move.force, depth < 4 ? 320 : 355);
    if (!move.knockdown && !move.launch) {
      if (depth >= 4) move.launch = depth === 5 ? 465 : 355;
      else if (depth === 3) move.knockdown = true;
    }
  }
  if (grounded(target)) {
    const drift = target.knock * -Math.expm1(-knockDecay * move.startup) / knockDecay;
    const targetX = clamp(target.x + drift, stageBounds.left, stageBounds.right);
    const gap = standingBodyGap(fighter, target);
    move.travel = Math.max(move.travel, (targetX - fighter.x) * strike.face - gap);
  }
  const reserve = finish ? (finish.finish.swampFollowUp ? swampFollowUpDamage : 0) : Math.min(...routes.map(route => {
    const remaining = route.input.length - depth;
    if (route.finish.beerBurst) {
      const hook = Math.round(route.finish.damage * seriesScale[route.input.length - 1]);
      return (remaining - 1) * 3 + hook + beerBurstDamage;
    }
    return (remaining + 1) * 3 + (route.finish.swampFollowUp ? swampFollowUpDamage : 0);
  }));
  const damageLimit = finish?.damageLimit ?? Math.max(...routes.map(route => route.damageLimit ?? maxSeriesDamage));
  move.seriesDamageLimit = Math.max(0, roundHealth(damageLimit - reserve - strike.dealt / damageScale));
  move.damage = clamp(Math.round(move.damage * seriesScale[depth - 1]), 0, move.seriesDamageLimit);
  spendStamina(fighter, cost, 'combo');
  target.stun = Math.max(target.stun, move.startup + move.active);
  fighter.buffer.shift();
  startStrike(fighter, move, { routes: finish ? [] : routes, combo: routes[0], depth, dealt: strike.dealt, key: attack.key });
  battleTelemetry.link(fighter, strike, fighter.strike, finish, cost);
  fighter.strike.comboTarget = target;
}

function jumpTakeoffTime(model) {
  return model.jumpPivots ? .067 : .037;
}

function jumpLandingTime(fighter) {
  if (fighter.strike?.move.potKick === 'air') return .16;
  if (fighter.model.jumpPivots) return fighter.airSpent ? .15 : .115;
  return fighter.airSpent ? .093 : .058;
}

function startJump(fighter, direction) {
  fighter.takeoff = jumpTakeoffTime(fighter.model);
  fighter.jumpDirection = direction;
  fighter.jumpUntil = 0;
}

function launchJump(fighter) {
  const direction = fighter.jumpDirection;
  if (fighter.model.reactionPivots && !fighter.stun) {
    fighter.reaction = null;
    fighter.reactionRise = 0;
  }
  fighter.vy = -fighter.model.jump;
  fighter.airX = direction * fighter.model.airSpeed * kosyakSpeed(fighter) * edSpeed(fighter) * potSpeed(fighter) * (direction === -fighter.face ? .79 : 1);
  fighter.airTime = 0;
  fighter.roll = direction;
  fighter.airSpent = false;
  fighter.jumpUntil = 0;
  fighter.jumping = true;
  playSound('jump');
}

function gravityFor(fighter) {
  return fighter.jumping ? jumpGravity : gravity;
}

function airTimeRemaining(fighter) {
  const acceleration = gravityFor(fighter);
  return (Math.sqrt(fighter.vy ** 2 + 2 * acceleration * Math.max(0, floor - fighter.y)) - fighter.vy) / acceleration;
}

function swampDiveMotion(fighter) {
  const fromGround = grounded(fighter);
  const height = floor - fighter.y;
  const high = height >= 160;
  const vaultSpeed = Math.sqrt(2 * jumpGravity * Math.max(12, 140 - height));
  return {
    startup: fromGround ? .27 : high ? .115 : .14,
    impact: high ? 5 : 0,
    flight: {
      vy: high ? 190 : -vaultSpeed,
      airX: fighter.face * (fromGround ? 270 : high ? 350 : 310),
      roll: 0, airTime: 0, crouch: false, airSpent: true, jumping: true
    }
  };
}

function setProne(fighter, duration) {
  fighter.downed = duration;
  fighter.proneExtensionLeft = proneHitBudget;
  fighter.proneHitAt = undefined;
  if (fighter.model.reactionPivots) {
    fighter.proneLanding = Math.min(proneLandingDuration, duration);
    fighter.reactionRise = 0;
  }
}

function beginReactionRise(fighter) {
  if (!fighter.model.reactionPivots || !fighter.hp) return;
  fighter.reactionRise = reactionRiseDuration;
  fighter.reactionRiseFace = fighter.reaction?.from ? -fighter.reaction.from : fighter.face;
}

function integrateAir(fighter, dt) {
  if (grounded(fighter) || dt <= 0) return;
  const acceleration = gravityFor(fighter);
  const lands = fighter.y + fighter.vy * dt + acceleration * dt * dt * .5 >= floor;
  const flight = lands ? Math.min(dt, airTimeRemaining(fighter)) : dt;
  fighter.airTime += flight;
  fighter.crouch = false;
  fighter.x += fighter.airX * flight;
  fighter.y += fighter.vy * flight + acceleration * flight * flight * .5;
  fighter.vy += acceleration * flight;
  if (!lands) return;
  fighter.y = floor;
  fighter.vy = 0;
  fighter.airRelaunches = 0;
  const landingSpeed = fighter.airX;
  fighter.airX = 0;
  fighter.roll = 0;
  if (fighter.reaction?.kind === 'trip') {
    setProne(fighter, tripProneDuration);
    openRecoveryWindow(fighter);
    effects.push({ x: fighter.x, y: floor - 2, life: .24, color: '#b8c5a6', dust: true, face: fighter.face });
    playSound('fall');
  } else if (fighter.reaction?.kind === 'launch' && !fighter.reaction.releasePose) beginReactionRise(fighter);
  if (!fighter.jumping) return;
  fighter.jumping = false;
  fighter.landing = Math.max(0, jumpLandingTime(fighter) - (dt - flight));
  fighter.jumpLanding = fighter.landing > 0;
  if (fighter.strike?.move.potKick === 'air') {
    fighter.potLandingUntil = combatTime + fighter.landing;
  }
  fighter.knock += landingSpeed * (fighter.model.jumpPivots ? .045 : .13);
  if (fighter.airSpent) {
    if (fighter.strike) battleTelemetry.finishSeries(fighter.strike, fighter.index);
    fighter.strike = null;
    if (fighter.model.jumpPivots && fighter.buffer?.length) {
      battleTelemetry.input(fighter, 'discarded', fighter.buffer.length);
      fighter.buffer.length = 0;
    }
  }
  effects.push({ x: fighter.x, y: floor - 2, life: .24, color: '#b8c5a6', dust: true, face: fighter.face });
  playSound('land');
}

function wetAnklesHeld(fighter) {
  return Boolean(fighter.wetAnkleUntil && fighter.wetAnkleUntil > combatTime);
}

function trackWetAnchorEscape(aim, from, to) {
  if (!aim || aim.escaped) return;
  const end = clamp(to, stageBounds.left, stageBounds.right);
  aim.fastOffset += end - clamp(from, stageBounds.left, stageBounds.right);
  const offset = end - aim.origin;
  aim.escaped = Math.abs(offset) >= wetAnchorEscapeDistance &&
    Math.sign(offset) * aim.fastOffset >= wetAnchorEscapeDistance;
}

function moveFighter(fighter, other, input, dt) {
  let airDt = dt;
  fighter.bodyPushed = false;
  if (fighter.wetRitual) return;
  fighter.attackHeld = input.attackHeld;
  fighter.flash = Math.max(0, fighter.flash - dt);
  fighter.stun = Math.max(0, fighter.stun - dt);
  const wasDowned = fighter.downed > 0;
  fighter.downed = Math.max(0, fighter.downed - dt);
  if (fighter.model.reactionPivots) {
    fighter.proneLanding = Math.max(0, (fighter.proneLanding ?? 0) - dt);
    fighter.reactionRise = Math.max(0, (fighter.reactionRise ?? 0) - dt);
    if (wasDowned && !fighter.downed) beginReactionRise(fighter);
  }
  advanceKosyakState(fighter);
  advanceEdState(fighter);
  if (fighter.reaction) {
    fighter.reaction.age += dt;
    if (fighter.reaction.age > fighter.reaction.length && !fighter.downed && grounded(fighter)) fighter.reaction = null;
  }
  fighter.walking = false;
  fighter.walkDirection = 0;
  fighter.movementPose = 1;
  fighter.guard = false;
  fighter.lastX = fighter.x;
  fighter.landing = Math.max(0, fighter.landing - dt);
  if (!fighter.landing) fighter.jumpLanding = false;
  if (!fighter.stun) fighter.guardStun = false;
  fighter.running = false;
  const wetAnchored = wetAnklesHeld(fighter);
  const wetAnchorAim = fighter.wetAnchorMark ?? other.strike?.wetAnchorAim;
  if (advanceAnchorBinding(fighter, dt)) return;
  if (fighter.exhausted && fighter.stamina >= recoveredStamina) fighter.exhausted = false;
  if (fighter.breakoutPending && !fighter.anchorBind && !fighter.stun && !fighter.downed && !fighter.landing && grounded(fighter)) {
    fighter.breakoutPending = false;
    fighter.escapeUntil = combatTime + escapeWindow;
    showLines([[fighter.index, 'Окно для выхода']], escapeWindow);
  }
  if (fighter.anchorBind) {
    fighter.crouch = false;
  } else if (fighter.backstep > 0) {
    fighter.backstep = Math.max(0, fighter.backstep - dt);
    const from = fighter.x;
    fighter.x -= fighter.face * 415 * dt * (wetAnchored ? wetAnchorWalkScale : 1);
    if (stageBounds.maxSeparation !== undefined) fighter.x = clampFighterTravel(fighter.x, other.x, stageBounds);
    if (!wetAnchored) trackWetAnchorEscape(wetAnchorAim, from, fighter.x);
  } else if (fighter.takeoff > 0) {
    fighter.jumpDirection ||= input.direction;
    airDt = Math.max(0, dt - fighter.takeoff);
    fighter.takeoff = Math.max(0, fighter.takeoff - dt);
    if (!fighter.takeoff) launchJump(fighter);
  } else if (!fighter.strike && (!fighter.stun || fighter.guardStun) && !fighter.landing && !fighter.downed) {
    if (!fighter.jumping || !fighter.model.jumpPivots) fighter.face = other.x >= fighter.x ? 1 : -1;
    fighter.crouch = input.down && grounded(fighter);
    fighter.guard = input.block && grounded(fighter) && !rageActive(fighter);
    if (!fighter.guard && !fighter.stun && grounded(fighter) && fighter.backstepUntil > combatTime && !fighter.exhausted && fighter.stamina >= 22) {
      fighter.backstep = .145;
      fighter.backstepUntil = 0;
      spendStamina(fighter, 22, 'backstep');
      playSound('dash');
    } else if (!fighter.guard && !fighter.stun && grounded(fighter) && fighter.throwUntil > combatTime && !fighter.crouch) {
      fighter.throwUntil = 0;
      startStrike(fighter, throwMove, { key: 'throw' });
    } else if (!wetAnchored && !fighter.guard && !fighter.stun && fighter.jumpUntil > combatTime && grounded(fighter) && !fighter.crouch) {
      startJump(fighter, input.direction || fighter.jumpDirection);
    }
    if (!fighter.guard && !fighter.stun && !fighter.takeoff && !fighter.backstep && !fighter.strike && fighter.buffer.length) startBufferedStrike(fighter, other);
    if (!fighter.guard && !fighter.stun && grounded(fighter) && input.direction && !fighter.crouch && !fighter.strike && !fighter.takeoff && !fighter.backstep) {
      fighter.running = !wetAnchored && input.run && input.direction === fighter.face && !fighter.exhausted && fighter.stamina > 0;
      if (fighter.running) {
        spendStamina(fighter, dt * 86, 'run');
      }
      const speed = fighter.model.speed * kosyakSpeed(fighter) * edSpeed(fighter) * potSpeed(fighter) * (rageActive(fighter) ? fighter.rageMove.speedMultiplier : 1);
      const from = fighter.x;
      fighter.x += speed * input.direction * dt * (fighter.running ? 1.77 : wetAnchored ? wetAnchorWalkScale : 1);
      if (stageBounds.maxSeparation !== undefined) fighter.x = clampFighterTravel(fighter.x, other.x, stageBounds);
      if (fighter.running) trackWetAnchorEscape(wetAnchorAim, from, fighter.x);
      fighter.walking = true;
      fighter.walkDirection = input.direction * fighter.face;
      fighter.stride += dt * (fighter.running ? 23 : wetAnchored ? 3 : 13) * input.direction * fighter.face;
    }
  } else if (!fighter.stun) {
    if (!tryPotCancel(fighter, other)) tryCombo(fighter);
  }
  if (combatTime >= fighter.staminaRegenAt && !fighter.strike && !fighter.stun && !fighter.downed && grounded(fighter)) {
    fighter.stamina = Math.min(mobilityMax, fighter.stamina + dt * 38);
  }
  const strike = fighter.strike;
  if (strike?.move.travel && strike.elapsed < strikeTravelTime(strike)) {
    const duration = strikeTravelTime(strike);
    const ease = progress => progress * progress * (3 - 2 * progress);
    const from = strike.elapsed / duration;
    const to = Math.min(1, (strike.elapsed + dt) / duration);
    fighter.x += strike.face * strike.move.travel * (ease(to) - ease(from));
  }
  const from = fighter.x;
  const jumping = fighter.jumping;
  integrateAir(fighter, airDt);
  if (jumping && !fighter.jumping && fighter.model.jumpPivots) fighter.face = other.x >= fighter.x ? 1 : -1;
  if (stageBounds.maxSeparation !== undefined) fighter.x = clampFighterTravel(fighter.x, other.x, stageBounds);
  if (jumping) trackWetAnchorEscape(wetAnchorAim, from, fighter.x);
  fighter.x = clampFighterTravel(fighter.x + fighter.knock * dt, other.x, stageBounds);
  if (fighter.walking && fighter.x === fighter.lastX) fighter.movementPose = 0;
  fighter.knock *= Math.exp(-knockDecay * dt);
}

function beginLocomotionTransition(fighter, clip, mode) {
  if (!clip?.settle?.length) {
    fighter.walkTransition = null;
    return;
  }
  const duration = mode === 'start' ? .075 : .12;
  const previous = fighter.walkTransition;
  const elapsed = previous?.clip === clip && previous.mode !== mode
    ? duration * (1 - previous.elapsed / previous.duration) : 0;
  fighter.walkTransition = { clip, mode, elapsed, duration };
}

function canAnimateStance(fighter) {
  return Boolean(fighter.hp && grounded(fighter) && !fighter.wetRitual && !fighter.strike && !fighter.stun &&
    !fighter.downed && !fighter.guard && !fighter.takeoff && !fighter.landing &&
    !fighter.throwFrame && !fighter.anchorBind && !fighter.backstep);
}

function canAnimateLocomotion(fighter) {
  return !fighter.crouch && canAnimateStance(fighter);
}

function advanceGuardMotion(fighter, dt) {
  if (!fighter.model.groundCombatPivots) return;
  const level = fighter.crouch ? 'low' : 'high';
  const previous = fighter.guardMotion;
  if (fighter.guard) {
    const progress = previous?.level === level ? previous.progress : 0;
    if (progress === 1) return;
    fighter.guardMotion = { level, progress: Math.min(1, progress + dt / .058) };
  } else if (previous?.level === level && canAnimateStance(fighter) && !fighter.walking) {
    const progress = Math.max(0, previous.progress - dt / .075);
    fighter.guardMotion = progress ? { level, progress } : null;
  } else {
    fighter.guardMotion = null;
  }
}

function advanceStance(fighter, dt) {
  advanceGuardMotion(fighter, dt);
  if (!fighter.model.stanceTransitions) return;
  const target = Number(Boolean(fighter.crouch));
  if (!canAnimateStance(fighter)) {
    fighter.stanceFacing = fighter.face;
    if (fighter.guard && fighter.model.groundCombatPivots) {
      const progress = fighter.stanceCrouch ?? target;
      fighter.stanceCrouch = progress + clamp(target - progress, -dt / .10, dt / .10);
    } else fighter.stanceCrouch = target;
    fighter.stanceTurn = 0;
    return;
  }
  const progress = fighter.stanceCrouch ?? target;
  fighter.stanceCrouch = fighter.walking && !fighter.crouch ? 0 :
    progress + clamp(target - progress, -dt / .10, dt / .10);
  if (fighter.stanceFacing !== undefined && fighter.stanceFacing !== fighter.face && !fighter.crouch) {
    fighter.stanceTurn = .075;
  }
  fighter.stanceFacing = fighter.face;
  fighter.stanceTurn = fighter.crouch ? 0 : Math.max(0, (fighter.stanceTurn ?? 0) - dt);
}

function advanceLocomotion(fighter, dt) {
  const { walkForward, walkBackward, runForward } = fighter.model;
  if (!walkForward && !walkBackward && !runForward) return;
  const backward = !fighter.running && fighter.walkDirection < 0 && walkBackward;
  const clip = fighter.running ? runForward : backward || walkForward;
  const canAnimate = canAnimateLocomotion(fighter);
  if (!canAnimate || fighter.walkFacing !== fighter.face) {
    fighter.walkClip = null;
    fighter.walkDistance = null;
    fighter.walkTransition = null;
    fighter.walkFacing = fighter.face;
    if (!canAnimate) return;
  }
  const travel = (fighter.x - fighter.lastX) * fighter.face;
  const moving = clip && fighter.walking && fighter.walkDirection &&
    Math.abs(travel) > .05 && Math.sign(travel) === fighter.walkDirection;
  const previous = fighter.walkClip;
  if (moving) {
    if (!previous) {
      beginLocomotionTransition(fighter, clip, 'start');
    } else if (previous !== clip) {
      fighter.walkDistance = (fighter.walkDistance ?? 0) / previous.cycleDistance * clip.cycleDistance;
      if (fighter.running || backward || previous === walkBackward) beginLocomotionTransition(fighter, clip, 'start');
      else beginLocomotionTransition(fighter, previous, 'stop');
    }
    fighter.walkClip = clip;
    const distance = backward ? -travel : travel;
    fighter.walkDistance = ((fighter.walkDistance ?? 0) + distance + clip.cycleDistance) % clip.cycleDistance;
  } else {
    if (previous) beginLocomotionTransition(fighter, previous, 'stop');
    fighter.walkClip = null;
    fighter.walkDistance = null;
    if (fighter.walking) fighter.movementPose = 0;
  }
  if (fighter.walkTransition) {
    fighter.walkTransition.elapsed += dt;
    if (fighter.walkTransition.elapsed >= fighter.walkTransition.duration) fighter.walkTransition = null;
  }
}

function bodyTop(fighter) {
  const fraction = fighter.downed ? .35 : fighter.crouch ? .58 : !grounded(fighter) && fighter.roll ? .65 : .92;
  return fighter.y - fighter.model.height * fraction;
}

function baseBodyGap(first, second) {
  return (first.model.width + second.model.width + 12) * fighterScale;
}

function standingBodyGap(first, second) {
  return Math.max(baseBodyGap(first, second), groundSilhouetteGap(first, second));
}

function bodyGap(first, second) {
  return grounded(first) && grounded(second) && !first.downed && !second.downed
    ? standingBodyGap(first, second) : baseBodyGap(first, second);
}

function throwRange(first, second) {
  return bodyGap(first, second) + 17 * fighterScale;
}

function strikePhase(strike) {
  if (strike.elapsed < strike.move.startup) return 'startup';
  return strike.elapsed < strike.move.startup + strike.move.active ? 'active' : 'recovery';
}

function strikeTravelTime(strike) {
  return strike.move.startup + (strike.comboTarget ? 0 : strike.move.active);
}

function isContactMove(move) {
  return !move.projectile && !move.spawn;
}

function contactStepOffset(strike) {
  const { startup, active, recovery } = strike.move;
  const step = strike.contactStep ?? 0;
  const from = strike.contactStepFrom ?? 0;
  if (strike.elapsed < startup) return strike.face * (from + (step - from) * easeGrapple(strike.elapsed / startup));
  if (strike.elapsed < startup + active) return strike.face * step;
  return strike.face * step * (1 - easeGrapple((strike.elapsed - startup - active) / recovery));
}

function prepareStrikeContact(fighter, other, strike) {
  if (strike.contactStep !== undefined) return;
  strike.contactStep = 0;
  if (!limbMove(strike.move) || !grounded(fighter)) return;
  const active = { ...strike, elapsed: strike.move.startup + Math.min(1 / combatStepRate, strike.move.active / 2) };
  const untilContact = Math.max(0, active.elapsed - strike.elapsed);
  let source = fighter;
  let rival = other;
  const linked = strike.comboTarget === other;
  const wetOpening = other.reaction?.followUp?.kind === 'wetReturn' && other.reaction.followUp.owner === fighter.index &&
    fighter.wetReturnAt !== undefined && combatTime - fighter.wetReturnAt <= wetArrivalStun && other.stun > untilContact;
  if (grounded(other) && !other.downed && (linked || other.stun > 0)) {
    const drift = (other.knock ?? 0) * -Math.expm1(-knockDecay * untilContact) / knockDecay;
    const x = clampFighterTravel(other.x + drift, fighter.x, stageBounds);
    const reaction = other.reaction && { ...other.reaction, age: other.reaction.age + untilContact };
    rival = { ...other, x, stun: Math.max(0, (other.stun ?? 0) - untilContact), reaction: reaction && reaction.age < reaction.length ? reaction : null };
  }
  // Linked attacks travel toward a recoiling target before the contact frame.
  if (linked && strike.move.travel && grounded(other)) {
    const gap = standingBodyGap(fighter, other);
    const remainingTravel = strike.move.travel * (1 - easeGrapple(strike.elapsed / strikeTravelTime(strike)));
    const approach = Math.min(remainingTravel, Math.max(0, (rival.x - fighter.x) * strike.face - gap));
    source = { ...fighter, x: fighter.x + strike.face * approach };
  }
  if (linked) active.comboTarget = rival;
  if (!closeMeleePosition(source, rival, active)) return;
  const attack = limbHitbox(source, active);
  if (!attack) return;
  const target = hurtbox(rival);
  if (strike.move.level === 'high' && rival.crouch) return;
  if (attack.bottom < target.top || attack.top > target.bottom) return;
  const padding = linked || wetOpening ? 10 : 3;
  if (limbContact(target, attack)) {
    if (linked) {
      for (let step = padding; step > 0; step -= 2) {
        if (limbContact(target, attack, step * strike.face)) {
          strike.contactStep = step;
          break;
        }
      }
    }
    return;
  }
  const shortStrike = ['upper', 'crouch-punch', 'crouch-knee'].includes(strike.move.pose);
  const maxStep = (wetOpening && strike.move.uppercut ? 98 : linked ? 74 : shortStrike ? 66 : 45) * fighterScale;
  const gap = strike.face > 0 ? target.left - attack.right : attack.left - target.right;
  for (let step = Math.max(4, Math.ceil(gap / 4) * 4); step <= maxStep; step += 4) {
    if (limbContact(target, attack, step * strike.face)) {
      const paddedStep = Math.min(maxStep, step + padding);
      strike.contactStep = limbContact(target, attack, paddedStep * strike.face) ? paddedStep : step;
      return;
    }
  }
}

function meleeHitbox(fighter, strike) {
  const { move, face } = strike;
  if (move.potKick) return potKickHitbox(fighter, strike);
  const limb = limbHitbox(fighter, strike);
  if (limb !== undefined) return limb;
  const scale = move.cat ? 1 : fighterScale;
  const reach = contactReach(fighter.model, move) * scale * (move.uppercut ? .90 : 1);
  if (!Number.isFinite(reach)) return null;
  const near = fighter.x + face * 12 * scale;
  const far = fighter.x + face * (reach + (strike.closeReach ?? 0));
  const airView = fighter.jumping ? combatFighterFrame({ ...fighter, strike }) : null;
  const y = (airView?.y ?? fighter.y) - move.height * scale;
  const band = move.band * scale * (move.uppercut ? .85 : 1);
  return { left: Math.min(near, far), right: Math.max(near, far), top: y - band, bottom: y + band };
}

function closeMeleePosition(fighter, other, strike) {
  if (!grounded(fighter) || (!grounded(other) && strike.comboTarget !== other)) return null;
  const gap = fighter.crouch
    ? Math.max(standingBodyGap(fighter, other), groundSilhouetteGap(fighter, other, true))
    : standingBodyGap(fighter, other);
  const distance = (other.x - fighter.x) * strike.face;
  const closeWindow = strike.comboTarget === other ? 38 : (strike.move.uppercut ? 12 : 17) * fighterScale;
  if (distance <= 0 || distance > gap + closeWindow) return null;
  return { gap, distance };
}

function closeMeleeReach(fighter, other, strike) {
  const position = closeMeleePosition(fighter, other, strike);
  if (!position) return 0;
  const { gap, distance } = position;
  const extra = gap - baseBodyGap(fighter, other);
  if (!extra) return 0;
  if (strike.move.uppercut) return (extra + 5) * clamp(1 - (distance - gap - 2) * .055, .35, 1);
  return extra + (strike.move.throw || strike.move.pose === 'crouch-knee' ? 12 : 5);
}

function meleeMissReason(fighter, other, strike, attack, target) {
  const { move, face } = strike;
  if (move.airOnly && grounded(fighter)) return 'Боец приземлился';
  if (move.swampDive && (!fighter.jumping || fighter.vy <= 0)) return 'Наскок ещё не пошёл вниз';
  if (other.downed && !move.hitsProne) return 'Соперник упал';
  if ((move.groundOnly || move.throw) && !grounded(other)) return 'Соперник в воздухе';
  if (move.edGrapple === 'wedding' && other.crouch && !other.stun) return 'Соперник пригнулся';
  if (move.throw && other.backstep > 0) return 'Соперник отскочил';
  if ((other.x - fighter.x) * face <= 0) return 'Соперник за спиной';
  if (move.pose === 'throw-grab' && Math.abs(other.x - fighter.x) > throwRange(fighter, other)) return 'Слишком далеко';
  if (attack.right < target.left || attack.left > target.right) return 'Слишком далеко';
  if (move.level === 'high' && other.crouch) return 'Соперник пригнулся';
  if (attack.bottom < target.top || attack.top > target.bottom) return 'Удар прошёл по другой высоте';
  return '';
}

function meleeContact(fighter, other, strike, target = hurtbox(other)) {
  prepareStrikeContact(fighter, other, strike);
  const test = attack => {
    if (!attack) return null;
    strike.contactResult = meleeMissReason(fighter, other, strike, attack, target);
    return !strike.contactResult && ((attack.rows ? limbContact(target, attack) : hurtboxContact(target, attack)) ?? false);
  };
  strike.closeReach = 0;
  const attack = meleeHitbox(fighter, strike);
  const contact = test(attack);
  if (contact || contact === null || attack.rows || strike.move.potKick) return contact;
  strike.closeReach = closeMeleeReach(fighter, other, strike);
  return strike.closeReach ? test(meleeHitbox(fighter, strike)) : contact;
}

function startGrapple(hit) {
  const { source, target, strike, face, move } = hit;
  const baseStyle = throwStyles[source.model.throwStyle];
  const lowGrip = move.pose === 'grabLow';
  const style = lowGrip ? lowGripStyle : move.pose === 'scruff'
    ? { ...baseStyle, grab: 'scruff', time: .42, damage: move.damage, launch: move.launch, speed: move.force * .68 }
    : baseStyle;
  strike.contactResult = 'Захват';
  if (target.strike) battleTelemetry.finishSeries(target.strike, target.index);
  target.strike = null;
  target.reaction = null;
  if (target.anchorBind) target.anchorBind.pull = 0;
  for (const fighter of [source, target]) {
    clearCombatBuffer(fighter);
    fighter.guard = false;
    fighter.crouch = false;
    fighter.walking = false;
    fighter.knock = 0;
  }
  activeThrow = { hit, style, elapsed: 0, sourceX: source.x, lowGrip,
    arc: lowGrip ? null : [[0, (target.x - source.x) * face, 0, 0], ...style.arc] };
  advanceGrapple(0);
  playSound('lock');
}

function advanceGrapple(dt) {
  const grab = activeThrow;
  for (const fighter of [grab.hit.source, grab.hit.target]) {
    if (fighter.flash) fighter.flash = Math.max(0, fighter.flash - dt);
  }
  if (grab.lowGrip) {
    advanceLowGrip(grab, dt);
    return;
  }
  if (grab.edGrapple) {
    advanceEdGrapple(grab, dt);
    return;
  }
  if (grab.swampDive) {
    const elapsed = Math.min(dt, grab.style.time - grab.elapsed);
    advanceSwampDive(grab, dt);
    const { source, target } = grab.hit;
    const hits = [];
    hazards = hazards.filter(hazard => {
      if (hazard.type !== 'summon' || hazard.owner !== source.index) return true;
      hazard.life -= elapsed;
      return hazard.life > 0 && moveSummon(hazard, target, elapsed, hits, true);
    });
    hits.forEach(applyHit);
    return;
  }
  const { hit, style, arc } = grab;
  const { source, target, strike, face } = hit;
  grab.elapsed += dt;
  const progress = Math.min(1, grab.elapsed / style.time);
  const segment = arc.findIndex((point, index) => index > 0 && point[0] >= progress);
  const [startTime, startX, startLift, startAngle] = arc[segment - 1];
  const [endTime, endX, endLift, endAngle] = arc[segment];
  const stretch = (progress - startTime) / (endTime - startTime);
  const ease = easeGrapple(stretch);
  source.x = clamp(grab.sourceX + 15 * face * easeGrapple(progress / .24), stageBounds.left, stageBounds.right);
  target.x = clamp(source.x + face * (startX + (endX - startX) * ease), stageBounds.left, stageBounds.right);
  target.y = floor - startLift - (endLift - startLift) * ease;
  target.throwFrame = {
    pose: progress < .30 ? 'hit-back' : 'hit-air', face: -face, held: true,
    angle: startAngle + (endAngle - startAngle) * ease
  };
  source.throwFrame = {
    pose: progress < .51 ? style.grab ?? 'throw-grab' : progress < .79 ? style.turn : style.finish, face,
    angle: Math.sin(Math.PI * progress) * style.lean
  };
  const grip = easeGrapple(progress / .22) * (1 - easeGrapple((progress - .64) / .31));
  if (grip > 0) alignThrowGrip(source, target, grip);
  const victimFrame = combatFighterFrame(target);
  if (victimFrame) target.y -= Math.max(0, frameBottom(victimFrame) - floor - 3);
  grab.showHands = grip > .56;
  if (progress < 1) return;

  const releasePose = target.throwFrame;
  activeThrow = null;
  source.throwFrame = null;
  target.throwFrame = null;
  const releaseFace = Math.sign(endX) * face;
  source.face = strike.face = releaseFace;
  strike.elapsed = strike.move.startup + strike.move.active;
  applyHit({
    ...hit, face: releaseFace, x: target.x, y: target.y - 36, released: true,
    move: { ...hit.move, damage: style.damage, launch: style.launch, throwSpeed: style.speed, knockdown: true }
  });
  if (target.reaction) {
    target.reaction.releasePose = releasePose;
    target.reaction.spin = clamp((endAngle - startAngle) * 1.4, -2.35, 2.35);
  }
}

function advanceLowGrip(grab, dt) {
  const { hit, style } = grab;
  const { source, target, strike, face } = hit;
  grab.elapsed = Math.min(style.time, grab.elapsed + dt);
  if (grab.elapsed === style.time) {
    activeThrow = null;
    source.throwFrame = target.throwFrame = null;
    strike.elapsed = strike.move.startup + strike.move.active;
    applyHit({ ...hit, released: true, move: { ...hit.move, followUp: 'lowGrip', disorientsOnBreakout: true } });
    if (target.hp && target.reaction?.strongDisorientation) {
      showLines([[target.index, 'Сильная дизориентация']], hit.move.strongDisorientation);
    }
    return;
  }

  const pose = lowGripPose(face);
  const lift = easeGrapple(grab.elapsed / .105) * (1 - easeGrapple((grab.elapsed - .21) / .11));
  source.throwFrame = { pose, face, angle: -.135 * lift };
  target.throwFrame = { pose: 'low-grip-held', face: -face, angle: .032 * lift, held: true, offsetY: -style.lift * lift };
  const planted = combatFighterFrame(source);
  if (planted) source.throwFrame.offsetY = floor + 3 - frameBottom(planted);
  const hand = posePoint(source, lowGripHands[pose]);
  const hip = posePoint(target, lowGripSocket);
  if (!hand || !hip) return;
  source.throwFrame.offsetX = (hip.x - hand.x) * .45;
  target.throwFrame.offsetX = (hand.x - hip.x) * .55;
  const vertical = hip.y - hand.y;
  const settleHand = clamp(vertical, -7, 3);
  source.throwFrame.offsetY += settleHand;
  target.throwFrame.offsetY = Math.min(0, target.throwFrame.offsetY + clamp(settleHand - vertical, -6, 6));
}

function clampProneX(target, x) {
  const room = proneHalfWidth(target.model) + 10;
  return clamp(x, Math.max(stageBounds.left, arenaBounds.left + room),
    Math.min(stageBounds.right, arenaBounds.right - room));
}

function resizeGrapple(shift) {
  if (!activeThrow) return;
  const moveX = x => clamp(x + shift, stageBounds.left, stageBounds.right);
  const grab = activeThrow;
  grab.sourceX = moveX(grab.sourceX);
  if (grab.edGrapple) grab.targetX = moveX(grab.targetX);
  if (!grab.swampDive) return;
  grab.targetX = moveX(grab.targetX);
  grab.restX = clampProneX(grab.hit.target, grab.restX + shift);
  if (grab.lastGripX !== undefined) grab.lastGripX = moveX(grab.lastGripX);
}

function startSwampDive(hit) {
  const { source, target, strike } = hit;
  strike.contactResult = 'Захват в прыжке';
  if (target.strike) battleTelemetry.finishSeries(target.strike, target.index);
  target.strike = null;
  target.reaction = null;
  if (target.anchorBind) target.anchorBind.pull = 0;
  for (const fighter of [source, target]) {
    clearCombatBuffer(fighter);
    fighter.guard = fighter.crouch = fighter.walking = fighter.jumping = false;
    fighter.vy = fighter.airX = fighter.knock = fighter.roll = 0;
  }
  const restX = clampProneX(target, target.x + hit.face * 16);
  activeThrow = { hit, style: swampDiveStyle, elapsed: 0, swampDive: true,
    sourceX: source.x, sourceY: source.y, targetX: target.x, restX };
  advanceSwampDive(activeThrow, 0);
  playSound('lock');
  if (hit.move.diveImpact) {
    applyHit({ ...hit, released: true, move: { ...hit.move, damage: hit.move.diveImpact, damageOnly: true } });
    playSound('swampStomp');
  }
}

function grapplePosePoint(fighter, fromPose, toPose, blend, pointForPose) {
  const point = pose => {
    const posed = { ...fighter, throwFrame: { ...fighter.throwFrame, pose } };
    return posePoint(posed, pointForPose(posed));
  };
  if (!blend) return point(fromPose);
  if (blend === 1) return point(toPose);
  const from = point(fromPose);
  const to = point(toPose);
  return from && to ? { x: from.x + (to.x - from.x) * blend, y: from.y + (to.y - from.y) * blend } : from ?? to;
}

function advanceSwampDive(grab, dt) {
  const { hit, style } = grab;
  const { source, target, face, strike } = hit;
  grab.elapsed = Math.min(style.time, grab.elapsed + dt);
  const progress = grab.elapsed / style.time;
  const fallEnd = .31;
  const exitStart = .81;
  const pull = easeGrapple(progress / fallEnd);
  const retreat = clamp((progress - exitStart) / (1 - exitStart), 0, 1);
  target.x = grab.targetX + (grab.restX - grab.targetX) * pull;
  const contactX = clamp(target.x - face * 51, stageBounds.left, stageBounds.right);
  const clearDistance = standingBodyGap(source, target) + 32;
  const exitX = clamp(target.x - face * clearDistance, stageBounds.left, stageBounds.right);
  if (progress < fallEnd) {
    target.throwFrame = { pose: progress < .12 ? 'hit-back' : 'hit-air', face: -face, held: true,
      angle: -.94 * pull, prone: easeGrapple((progress - .11) / .20) };
    source.throwFrame = { pose: progress < .10 ? 'swamp-dive' : 'swamp-grab', face, angle: .14 * (1 - pull) };
    source.x = grab.sourceX + (contactX - grab.sourceX) * pull;
    source.y = grab.sourceY + (floor - grab.sourceY) * pull;
    const hand = grapplePosePoint(source, 'swamp-dive', 'swamp-grab', easeGrapple((progress - .053) / .102), gripPoint);
    const shoulder = grapplePosePoint(target, 'hit-back', 'hit-air', easeGrapple((progress - .08) / .08), grabbedShoulder);
    if (hand && shoulder) {
      const grip = easeGrapple(progress / .13) * (1 - easeGrapple((progress - .21) / .10));
      source.x = clamp(source.x + (shoulder.x - hand.x) * grip, stageBounds.left, stageBounds.right);
      source.y += (shoulder.y - hand.y) * grip;
    }
    grab.lastGripX = source.x;
    grab.lastGripY = source.y;
  } else {
    const [first, second] = swampDiveContacts;
    const hopFrom = progress < first ? fallEnd : .55;
    const hopTo = progress < first ? first : second;
    const hopPhase = clamp((progress - hopFrom) / (hopTo - hopFrom), 0, 1);
    const hop = Math.sin(Math.PI * hopPhase) * (progress < first ? 51 : 63);
    const impact = progress >= second ? second : progress >= first ? first : null;
    const sinceContact = impact === null ? Infinity : progress - impact;
    const victimPose = sinceContact < .075 ? 'prone-compress' : sinceContact < .17 ? 'prone-twist' : 'prone-rest';
    target.throwFrame = { pose: victimPose, face, held: true, angle: 0, prone: 1 };
    source.throwFrame = { pose: retreat ? 'swamp-rebound' : hop > 12 ? 'swamp-stomp' : 'swamp-plant', face, angle: 0 };
    const chest = proneSupport(target, .57, 'prone-rest');
    source.x = contactX + (exitX - contactX) * retreat;
    source.y = floor;
    const foot = () => [.47, .985];
    const sole = retreat
      ? grapplePosePoint(source, 'swamp-plant', 'swamp-rebound', easeGrapple(retreat / .45), foot)
      : grapplePosePoint(source, 'swamp-plant', 'swamp-stomp', easeGrapple((hop - 3) / 30), foot);
    if (chest && sole) {
      const recoil = Math.sin(Math.PI * retreat) * 33;
      const landingX = chest.x + (exitX - chest.x) * retreat;
      const landingY = chest.y + (floor - chest.y) * retreat - hop - recoil;
      const blend = easeGrapple((progress - fallEnd) / .12);
      const plantedX = source.x + landingX - sole.x;
      const plantedY = source.y + landingY - sole.y;
      source.x = clamp((grab.lastGripX ?? plantedX) * (1 - blend) + plantedX * blend, stageBounds.left, stageBounds.right);
      source.y = (grab.lastGripY ?? plantedY) * (1 - blend) + plantedY * blend;
    }
  }
  while (progress >= swampDiveContacts[grab.impacts ?? 0]) {
    grab.impacts = (grab.impacts ?? 0) + 1;
    const half = Math.floor(hit.move.damage / 2);
    applyHit({ ...hit, x: target.x, y: floor - 18, released: true,
      move: { ...hit.move, damage: grab.impacts === 1 ? half : hit.move.damage - half, damageOnly: true } });
    effects.push({ x: target.x, y: floor - 3, color: '#b7b2a1', life: .24, dust: true });
    playSound('swampStomp');
  }
  if (progress < 1) return;
  activeThrow = null;
  source.x = exitX;
  source.y = target.y = floor;
  source.throwFrame = target.throwFrame = null;
  source.strike = null;
  source.landing = .12;
  setProne(target, .43);
  target.reaction = { kind: 'body', from: face, age: .14, length: .57, prone: true };
  openRecoveryWindow(target);
  strike.landed = true;
}

function crossingBodies(first, second) {
  return (first.jumping && !first.strike && grounded(second) && !second.downed) ||
    (second.jumping && !second.strike && grounded(first) && !first.downed);
}

function jumpAgainstGround(fighter, other) {
  return fighter.jumping && fighter.model.jumpPivots && !fighter.strike?.ability && grounded(other) && !other.downed;
}

function jumpBodyGap(jumper, opponent, groundGap) {
  const stanceHeight = opponent.model.heightCm * fighterScale * 182 / 175;
  const opponentHeight = stanceHeight * (opponent.crouch ? .72 : 1);
  const progress = clamp(jumper.airTime / (2 * jumper.model.jump / jumpGravity), 0, 1);
  const tuckLift = jumper.model.heightCm * fighterScale * 182 / 175 * .10 * Math.sin(Math.PI * progress) ** 2;
  const overlap = jumper.y - tuckLift - (floor - opponentHeight);
  // The body clearance grows continuously as the legs descend, regardless of which cel is drawn.
  return groundGap * easeGrapple(overlap / (opponentHeight * .65));
}

function proneRiseProgress(fighter) {
  if (!fighter.model.reactionPivots || !fighter.hp || !fighter.downed || fighter.proneLanding > 0 ||
      !grounded(fighter) || fighter.throwFrame) return 0;
  return easeGrapple(1 - fighter.downed / proneRiseWindow);
}

function pushboxGap(left, right) {
  if (left.wetRitual || right.wetRitual) return 0;
  if (grounded(left) && grounded(right)) {
    const rise = Math.max(proneRiseProgress(left), proneRiseProgress(right));
    if (rise > 0) {
      const gap = baseBodyGap(left, right);
      return gap + (standingBodyGap(left, right) - gap) * rise;
    }
  }
  if (jumpAgainstGround(left, right)) return jumpBodyGap(left, right, standingBodyGap(left, right));
  if (jumpAgainstGround(right, left)) return jumpBodyGap(right, left, standingBodyGap(left, right));
  if (crossingBodies(left, right)) return jumpSilhouetteGap(left, right);
  if (left.y - 6 < bodyTop(right) + 22 || right.y - 6 < bodyTop(left) + 22) return 0;
  return bodyGap(left, right);
}

function separateFighters() {
  const [first, second] = fighters;
  const [left, right] = (first.lastX ?? first.x) <= (second.lastX ?? second.x) ? [first, second] : [second, first];
  const gap = pushboxGap(left, right);
  if (!gap) return;
  if (grounded(left) && grounded(right)) {
    const clearance = Math.max(0, right.x - left.x - gap);
    if (left.walking && left.x > left.lastX) left.movementPose = Math.min(1, clearance / 52);
    if (right.walking && right.x < right.lastX) right.movementPose = Math.min(1, clearance / 52);
  }
  if (right.x - left.x >= gap) return;
  const crossing = crossingBodies(left, right);
  const pushing = !crossing && grounded(left) && grounded(right) &&
    (left.walking && left.x > left.lastX || right.walking && right.x < right.lastX);
  const leftX = left.x;
  const rightX = right.x;
  let separatedLeft = (left.x + right.x - gap) / 2;
  // During a passive leap, resolve contact on the moving fighter before shifting a grounded opponent.
  if (jumpAgainstGround(left, right) && right.x === right.lastX) separatedLeft = right.x - gap;
  else if (jumpAgainstGround(right, left) && left.x === left.lastX) separatedLeft = left.x;
  else if (proneRiseProgress(left) && right.x === right.lastX) separatedLeft = right.x - gap;
  else if (proneRiseProgress(right) && left.x === left.lastX) separatedLeft = left.x;
  left.x = clamp(separatedLeft, stageBounds.left, stageBounds.right - gap);
  right.x = left.x + gap;
  if (pushing) {
    left.bodyPushed = left.x !== leftX;
    right.bodyPushed = right.x !== rightX;
  }
}

function blinkFighter(fighter, strike) {
  const { face, move } = strike;
  const other = fighters[1 - fighter.index];
  const distance = (other.x - fighter.x) * face;
  const gap = bodyGap(fighter, other);
  const room = face > 0 ? stageBounds.right - fighter.x : fighter.x - stageBounds.left;
  let travel = Math.min(move.distance, room);
  if (distance >= 0 && distance <= move.distance && room >= distance + gap) {
    travel = distance + gap;
  } else if (distance >= 0 && travel > distance - gap && travel < distance + gap) {
    travel = Math.max(0, distance - gap);
  }
  if (fighter.model.id === 'sanya') fighter.sanyaEchoUntil = combatTime + 1;
  blinkTo(fighter, strike, fighter.x + face * travel);
}

function blinkTo(fighter, strike, destination) {
  const other = fighters[1 - fighter.index];
  const from = fighter.x;
  const face = fighter.face;
  fighter.x = destination;
  fighter.lastX = fighter.x;
  fighter.face = other.x >= fighter.x ? 1 : -1;
  strike.face = fighter.face;
  effects.push({ model: fighter.model, x: from, y: fighter.y, arrival: fighter.x, face,
    color: fighter.model.spark, life: .32, blink: true });
  playSound('blink');
}

function clearReturnPosition(fighter, other, position) {
  const x = clamp(position, stageBounds.left, stageBounds.right);
  const gap = standingBodyGap(fighter, other);
  const side = Math.sign(x - other.x) || -fighter.face;
  const near = other.x + side * gap;
  const far = other.x - side * gap;
  const clear = near >= stageBounds.left && near <= stageBounds.right ? near : clamp(far, stageBounds.left, stageBounds.right);
  return Math.abs(x - other.x) >= gap ? x : clear;
}

function returnFromWetRitual(fighter, other) {
  const ritual = fighter.wetRitual;
  if (!ritual) return;
  const x = clamp(ritual.lastX ?? fighter.x, stageBounds.left, stageBounds.right);
  fighter.x = fighter.lastX = clearReturnPosition(fighter, other, x);
  fighter.face = other.x >= fighter.x ? 1 : -1;
  fighter.wetRitual = null;
  fighter.wetReturnAt = combatTime;
  if (Math.abs(x - fighter.x) > 3) {
    effects.push({ x, arrival: fighter.x, y: floor - 3, life: .24, wetTrail: true });
  }
  effects.push({ x: fighter.x, y: floor, life: .72, wetPool: true });
  playSound('mire');
}

function prepareAbility(fighter, move) {
  if (move.visual === 'feedback' && fighter.sanyaEchoUntil > combatTime) {
    return { ...move, startup: move.startup / 2 };
  }
  return edPrepareAbility(fighter, move);
}

function inSanyaSmoke(fighter) {
  return fighter.sanyaSmoke?.until > combatTime && Math.abs(fighter.x - fighter.sanyaSmoke.x) <= sanyaSmokeRadius;
}

function rewindSanya(fighter, strike, other) {
  const mark = fighter.sanyaMark;
  if (!mark || mark.until <= combatTime) {
    fighter.sanyaMark = { x: fighter.x, face: fighter.face, until: combatTime + 4, ability: strike.ability };
    playSound('bell');
    return;
  }
  fighter.sanyaMark = null;
  fighter.cooldowns.set(strike.ability, combatTime + 6);
  const destination = clampFighterTravel(mark.x, other.x, stageBounds);
  blinkTo(fighter, strike, clearReturnPosition(fighter, other, destination));
}

function echoSanya(fighter, other) {
  const mark = fighter.sanyaMark;
  if (!mark || mark.until <= combatTime) return;
  fighter.sanyaMark = null;
  fighter.cooldowns.set(mark.ability, combatTime + 6);
  const face = Math.sign(other.x - mark.x) || mark.face;
  const x = mark.x + face * 55;
  const y = floor - 105 * fighterScale;
  const move = { visual: 'bass', projectile: 680, projectileBand: 16, level: 'mid', damage: 7, force: 135, chip: 0 };
  const attempt = battleTelemetry.attempt(fighter, 'sanya:echo', '1722 · Второй голос');
  projectiles.push({ owner: fighter.index, x, start: x, end: mark.x + face * 215, y, releaseY: y, face, move,
    color: '#ffc080', attempt, elapsed: 0, delay: .34, echoX: mark.x, micY: floor - 185 });
}

function abilityEffect(fighter, strike, other) {
  const { move, face, ability, attempt } = strike;
  if (!potAbilityAvailable(fighter, move)) {
    showLines([[fighter.index, 'Провал памяти']], .65);
    return;
  }
  if (move.spawn?.startsWith('pot')) {
    potAbilityEffect(fighter, strike, other);
    return;
  }
  if (move.spawn === 'edTea') {
    edDrinkTea(fighter);
    return;
  }
  if (move.visual === 'apple') {
    edLaunchApples(fighter, strike);
    return;
  }
  if (move.spawn?.startsWith('kosyak')) {
    kosyakAbilityEffect(fighter, strike, other);
    return;
  }
  const owner = fighter.index;
  const x = fighter.x + face * 48;
  const color = fighter.model.spark;
  let hit;
  if (move.lowSpit && move.damage <= 6 && other.downed && grounded(other) && Math.abs(other.x - fighter.x) <= proneSpitRange) {
    const mouth = posePoint(fighter, [.658, .124]);
    const start = mouth?.x ?? x;
    const y = mouth?.y ?? fighter.y - move.projectileHeight * fighterScale;
    const end = clamp(other.x, arenaBounds.left, arenaBounds.right);
    const time = .105;
    const riseSpeed = -320;
    const lob = { riseSpeed, gravity: 2 * (floor - 17 - y + riseSpeed * time) / time ** 2 };
    projectiles.push({ owner, x: start, start, end, releaseY: y, y, face: Math.sign(end - start) || face,
      move: { ...move, projectile: Math.abs(end - start) / time, lob }, color, attempt, elapsed: 0, landingTime: time });
  } else if (move.projectile) {
    const useEdge = move.projectileToEdge || move.lob;
    const release = move.pose === 'katana-throw' ? katanaReleasePoint(fighter) :
      move.visual === 'swamp-spit' ? posePoint(fighter, [.658, .124]) :
      move.visual === 'wood' ? posePoint(fighter, [.78, .43]) :
      move.visual === 'bass' ? posePoint(fighter, [.71, .21]) : null;
    const origin = release?.x ?? x;
    const start = useEdge ? clamp(origin, arenaBounds.left, arenaBounds.right) : origin;
    const end = useEdge ? (face > 0 ? arenaBounds.right : arenaBounds.left) : x + face * (move.projectileRange ?? arenaViewport.width);
    const y = move.visual === 'bass' ? fighter.y - move.projectileHeight * fighterScale :
      release?.y ?? fighter.y - move.projectileHeight * fighterScale;
    const amplified = move.visual === 'bass' && inSanyaSmoke(fighter);
    if (move.visual === 'bass') {
      echoSanya(fighter, other);
      if (amplified) {
        effects.push({ x: fighter.sanyaSmoke.x, y: floor, face, life: .32, smokeDraw: fighter.sanyaSmoke });
        fighter.sanyaSmoke = null;
      }
    }
    const shotMove = amplified ? { ...move, damage: move.damage + 5, launch: 360 } : move;
    projectiles.push({ owner, x: start, start, end, releaseY: y, y, face, move: shotMove, color, launched: false, attempt,
      elapsed: 0, micY: move.visual === 'bass' ? release?.y : undefined });
  } else if (move.spawn === 'sanyaSmoke') {
    const mouth = posePoint(fighter, [.65, .125]) ?? { x: fighter.x + face * 20, y: fighter.y - 202 };
    fighter.sanyaSmoke = { x: fighter.x, face, mouth, until: combatTime + 5 };
  } else if (move.spawn === 'sanyaRewind') {
    rewindSanya(fighter, strike, other);
  } else if (move.spawn === 'cloud') {
    playSound('mire');
    hazards.push({ type: 'cloud', owner, x, y: floor, life: 2.48, age: 0, wait: .27, radius: 31, face, color: '#b9cb59', attempt });
  } else if (move.spawn === 'ouroboros') {
    playSound('serpent');
    const hand = posePoint(fighter, [.947, .657]);
    const drop = Math.max(0, floor - (hand ? hand.y + 29 * serpentScale : floor - 35));
    const release = clamp(hand?.x ?? fighter.x + face * 98 * fighterScale, arenaBounds.left, arenaBounds.right);
    const distance = clamp((other.x - release) * face, 60, 410);
    hazards.push({ type: 'ouroboros', owner, x: release, y: floor - drop, drop, face, life: 1.65, phaseTime: 0, rotation: 0,
      goal: clamp(release + face * distance, arenaBounds.left, arenaBounds.right),
      phase: 'roll', color: '#ffac57', attempt });
  } else if (move.spawn === 'anchor') {
    playSound('anchor');
    const end = face > 0 ? stageBounds.right : stageBounds.left;
    const release = clamp(fighter.x + face * 15, stageBounds.left, stageBounds.right);
    const distance = Math.abs(end - release);
    const speed = strike.raging ? Math.max(1650, distance / .65) : Math.max(1120, distance / .9);
    hazards.push({ type: 'anchor', owner, x: release, end, speed, y: fighter.y - anchorHeight, face,
      life: distance / speed + .1, color, settled: false, attempt });
  } else if (move.spawn === 'rage') {
    fighter.rageCharge = 0;
    fighter.rageUntil = combatTime + move.duration;
    playSound('rage');
    playFighterReaction(fighter, 'rage', 1);
    effects.push({ x: fighter.x, y: fighter.y - 78 * fighterScale, color: '#ffc082', life: .26, rageBurst: true,
      reach: move.burst?.reach ?? 82, wide: Boolean(move.burst?.disorientation) });
    const burst = move.burst;
    if (burst && other) {
      const direction = Math.sign(other.x - fighter.x) || face;
      if (burst.disorientation) disorientFromShout(other, direction, burst.disorientation);
      const clearance = standingBodyGap(fighter, other) - baseBodyGap(fighter, other);
      if (grounded(other) && Math.abs(other.x - fighter.x) <= burst.reach + clearance) {
        hit = { target: other, source: fighter, strike, face: direction,
          move: { damage: burst.damage, pushDistance: burst.pushDistance, fixedDamage: true } };
      }
    }
  } else if (move.spawn === 'arthur') {
    playSound(strike.raging ? 'arthurRage' : 'arthur');
    hazards.push({ type: 'arthur', owner, x, start: x, y: floor, face,
      life: 1.01, wait: .11, gait: 0, color: '#f5bc79', settled: false, attempt, raging: strike.raging });
  } else if (move.spawn === 'portal') {
    playSound('stone');
    hazards.push({ type: 'portal', owner, x: strike.portalX ?? other.x,
      y: floor, face, life: .64, age: 0, radius: portalRadius, color: '#b88aff', touched: false, attempt });
  } else if (move.spawn === 'blink') {
    blinkFighter(fighter, strike);
  } else if (move.spawn === 'wetAnchor') {
    playSound('mire');
    const aim = strike.wetAnchorAim;
    const edge = aim.side < 0 ? arenaBounds.left : arenaBounds.right;
    const start = edge + aim.side * wetAnchorEntryOffset;
    other.wetAnchorMark = aim;
    delete strike.wetAnchorAim;
    hazards.push({ type: 'wetAnchor', owner, aim, start, x: start, y: floor, face: -aim.side,
      age: 0, life: wetAnchorArrival + .72, holding: false, color: '#b7dec5', attempt });
  } else if (move.spawn === 'wetBrood') {
    playSound('mire');
    effects.push({ x: fighter.x, y: floor, life: .72, wetPool: true });
    const ritual = { remaining: wetChildPaths.length };
    fighter.wetRitual = ritual;
    fighter.strike = null;
    fighter.guard = fighter.crouch = fighter.walking = fighter.running = false;
    fighter.knock = 0;
    clearCombatBuffer(fighter);
    for (const path of wetChildPaths) {
      const start = clamp(fighter.x + face * 23, stageBounds.left, stageBounds.right);
      hazards.push({ ...path, type: 'wetChild', owner, start, x: start, y: floor, face, life: 2.45,
        age: 0, gait: path.wait * 5, color: '#b7dec5', attempt, airborne: false, ritual });
    }
  } else {
    playSound('mire');
    for (let index = 0; index < 5; index++) {
      hazards.push({ type: 'summon', owner, x: x - face * index * 17, y: floor, life: 2.8,
        wait: index * .16, face, color: '#a9dbca', gait: index * .9, attempt });
    }
  }
  showLines([[owner, ability.name]], .92);
  return hit;
}

function emitHiccup(fighter, strike) {
  const pulse = strike.pulses ?? 0;
  const random = fighter.random ?? Math.random;
  const jitter = amount => (random() - .5) * amount;
  const forward = strike.face === 1 ? 0 : Math.PI;
  const angles = [jitter(.055), -.44 + jitter(.23), .39 + jitter(.20), -.92 + jitter(.22),
    2.35 + jitter(.52), -2.54 + jitter(.45)].map(angle => forward + strike.face * angle);
  const x = fighter.x + strike.face * (pulse % 2 ? 18 : 29) * fighterScale;
  const y = fighter.y - (pulse % 2 ? 116 : 127) * fighterScale;
  hazards.push({ type: 'hiccup', owner: fighter.index, x, y, angles, radius: 5,
    speed: 740 + jitter(106), range: hiccupRange, life: .77, touched: false, color: '#e8a7f8', attempt: strike.attempt });
  if (!pulse) showLines([[fighter.index, strike.ability.name]], 1.05);
  effects.push({ x, y, color: '#f5cbff', face: strike.face, life: .22, pulse: true });
  fighter.knock -= strike.face * 42;
  strike.pulses = pulse + 1;
  playSound(pulse === 1 ? 'hiccupLow' : 'hiccup');
}

function advanceStrike(fighter, dt) {
  const strike = fighter.strike;
  if (!strike) return;
  const { move } = strike;
  strike.elapsed += dt;
  advancePotRap(strike);
  if (move.potKick && !strike.potKickCue && strike.elapsed >= move.startup * .45) {
    strike.potKickCue = true;
    playSound('potKickWhoosh');
  }
  if (move.charge && !strike.chargeReady) {
    if (fighter.attackHeld?.[strike.key]) strike.heldCharge = (strike.heldCharge ?? 0) + dt;
    if (fighter.attackHeld?.[strike.key] && strike.heldCharge < move.charge.max) return;
    const fraction = clamp(((strike.heldCharge ?? 0) - .08) / (move.charge.max - .08), 0, 1);
    const scale = (from, to) => from + (to - from) * fraction;
    strike.move = { ...move, startup: Math.max(move.startup, strike.elapsed),
      damage: Math.round(scale(move.damage, move.charge.damage)), projectile: scale(move.projectile, move.charge.projectile),
      lob: { riseSpeed: scale(move.lob.riseSpeed, move.charge.lob.riseSpeed), gravity: scale(move.lob.gravity, move.charge.lob.gravity) },
      poisonTicks: fraction < .5 ? 1 : 2 };
    strike.chargeReady = true;
    return;
  }
  if (strike.spitTarget && strike.elapsed >= strike.spitAt) launchSpitFollowUp(fighter, strike);
  if (move.edBikeObstacle && !strike.edObstacle && strike.elapsed >= move.startup + move.active + .12) {
    strike.edObstacle = true;
    spawnBikeObstacle(fighter, strike);
  }
  if (move.cat && !strike.catCue && strike.elapsed >= move.startup) {
    playSound('cat' + move.cat);
    strike.catCue = true;
  }
  if (strike.linkTarget && strike.elapsed >= strike.followUpUntil) closeCombo(strike);
  if (strike.elapsed >= move.startup + move.active + move.recovery) {
    if (move.potLinkSetup && strike.connected && strike.comboTarget) {
      openRecoveryWindow(strike.comboTarget);
    }
    if (strike.comboTarget && !strike.landed) openRecoveryWindow(strike.comboTarget);
    battleTelemetry.finishSeries(strike, fighter.index);
    fighter.strike = null;
    discardComboBuffer(fighter);
  }
}

function strikeHit(fighter, other) {
  const strike = fighter.strike;
  if (!strike) return;
  const { move, face } = strike;
  if (move.charge && !strike.chargeReady) return;
  if (move.spawn === 'hiccup') {
    const pulse = strike.pulses ?? 0;
    if (pulse < 3 && strike.elapsed >= move.startup + pulse * hiccupBeat) emitHiccup(fighter, strike);
    return;
  }
  if (strike.landed || strikePhase(strike) !== 'active') return;
  if (move.edProneFollow && !grounded(other)) return;
  if (!isContactMove(move)) {
    strike.landed = true;
    return abilityEffect(fighter, strike, other);
  }
  if (!strike.announced && (strike.ability || (strike.combo && move.visual))) {
    if (strike.ability) showLines([[fighter.index, strike.ability.name]], .80);
    strike.announced = true;
    if (move.pose === 'verdict') {
      playSound('verdict');
      effects.push({ x: fighter.x + face * 66, y: fighter.y - 81, color: fighter.model.spark,
        face, life: .22, pulse: true });
    } else if (move.visual === 'shag' || move.visual === 'shoulder') {
      playSound('shag');
    } else if (move.visual === 'hiccup' || move.visual === 'serpent') {
      playSound(move.visual === 'hiccup' ? 'hiccupLow' : 'serpentFire');
      effects.push({ x: fighter.x + face * 42, y: fighter.y - move.height, face,
        color: fighter.model.spark, life: .24, pulse: true });
    } else if (move.visual === 'feedback') {
      if (strike.ability) echoSanya(fighter, other);
      playSound('stageFeedback');
      const mic = posePoint(fighter, [.71, .21]);
      const x = mic?.x ?? fighter.x + face * 55;
      effects.push({ x, y: mic?.y ?? fighter.y - 185, targetY: fighter.y - move.height * fighterScale,
        face, reach: Math.max(20, move.reach * fighterScale - Math.abs(x - fighter.x)),
        color: fighter.model.spark, life: .27, feedback: true });
    } else if (move.visual === 'microphone') {
      playSound('micLift');
      const mic = posePoint(fighter, [.78, .06]);
      effects.push({ x: mic?.x ?? fighter.x + face * 66, y: mic?.y ?? fighter.y - move.height, face, life: .27, micSweep: true });
    }
    else if (move.pose === 'katana-slash') playSound('katana');
    else if (move.visual === 'bottle') playSound('heavy');
    else if (move.visual === 'spine') playSound('shag');
    else if (move.visual === 'bike') playSound('dash');
  }
  const contact = meleeContact(fighter, other, strike);
  if (contact === null || strike.contactResult) return;
  if (!contact) {
    strike.contactResult = 'Удар прошёл мимо силуэта';
    return;
  }
  strike.landed = true;
  return { target: other, move, face, ...contact, color: fighter.model.spark, source: fighter, strike };
}

function launchSpitFollowUp(fighter, strike) {
  const target = strike.spitTarget;
  strike.spitTarget = null;
  const { face, attempt } = strike;
  const gravity = gravityFor(target);
  const landingTime = (Math.sqrt(target.vy ** 2 + 2 * gravity * Math.max(0, floor - target.y)) - target.vy) / gravity;
  const time = Math.max(.22, landingTime + .065);
  const mouth = posePoint(fighter, [.658, .124]);
  const start = clamp(mouth?.x ?? fighter.x + face * 42, arenaBounds.left, arenaBounds.right);
  const y = mouth?.y ?? fighter.y - 154 * fighterScale;
  const move = { damage: swampFollowUpDamage, fixedDamage: true, damageOnly: true, visual: 'swamp-spit' };
  strike.spitPending = true;
  projectiles.push({ owner: fighter.index, source: fighter, x: start, start, end: start, y, releaseY: y,
    face, move, color: '#b7dec5', elapsed: 0, landingTime: time, strike, attempt, proneTarget: target });
}

function flySpitFollowUp(shot, dt, hits) {
  const target = shot.proneTarget;
  shot.elapsed += dt;
  const left = Math.max(0, shot.landingTime - shot.elapsed);
  const drift = target.knock * -Math.expm1(-knockDecay * left) / knockDecay;
  const aim = clamp(target.x + target.airX * left + drift, stageBounds.left, stageBounds.right);
  const progress = Math.min(1, shot.elapsed / shot.landingTime);
  shot.x = shot.start + (aim - shot.start) * progress;
  shot.face = Math.sign(aim - shot.start) || shot.face;
  shot.y = shot.releaseY + (floor - 17 - shot.releaseY) * progress - 300 * progress * (1 - progress);
  if (left > 0) return true;
  shot.strike.spitPending = false;
  if (target.hp && target.downed && grounded(target)) {
    hits.push({ target, move: shot.move, owner: shot.owner, source: shot.source, strike: shot.strike,
      attempt: shot.attempt, face: shot.face, color: shot.color, x: shot.x, y: shot.y });
  } else {
    effects.push({ x: shot.x, y: shot.y, color: shot.color, life: .24, swampSplash: true });
    battleTelemetry.finishSeries(shot.strike, shot.owner);
  }
  return false;
}

function advanceSwampPoison(fighter, hits) {
  const poison = fighter.swampPoison;
  if (!poison || combatTime < poison.next) return;
  hits.push({ target: fighter, owner: poison.owner, move: swampPoisonTick, attempt: poison.attempt,
    x: fighter.x, y: fighter.y - 40, face: poison.face, color: '#adcea6' });
  poison.next += .34;
  if (!--poison.ticks) fighter.swampPoison = null;
}

function projectileContactBand(shot, from, fromY) {
  const { x, y, face, move } = shot;
  const band = move.projectileBand ?? 8;
  if (move.visual !== 'katana') {
    const halfWidth = move.visual === 'wood' ? 26 : move.visual === 'apple' ? 9 : 10;
    return { left: Math.min(from, x) - halfWidth, right: Math.max(from, x) + halfWidth,
      top: Math.min(fromY, y) - band, bottom: Math.max(fromY, y) + band };
  }
  const pommel = katanaBlade.pommel * fighterScale;
  const tip = katanaBlade.tip * fighterScale;
  return { left: Math.min(from, x) + (face > 0 ? pommel : -tip), right: Math.max(from, x) + (face > 0 ? tip : -pommel),
    top: y - katanaBlade.rise * fighterScale - band, bottom: y + band };
}

function flyProjectiles(dt, hits) {
  projectiles = projectiles.filter(shot => {
    if (shot.delay > 0) {
      shot.delay -= dt;
      return true;
    }
    if (!shot.launched) {
      shot.launched = true;
      playSound(shot.move.visual === 'bass' ? 'bass' : shot.move.visual === 'swamp-spit' ? 'swampSpit' :
        shot.move.visual === 'katana' ? 'katana' : shot.move.visual === 'rule' ? 'rule' : 'mire');
      if (shot.move.visual !== 'katana' && shot.move.visual !== 'bass') {
        effects.push({ x: shot.x, y: shot.y, color: shot.color, face: shot.face, life: .22, pulse: true });
      }
    }
    if (shot.proneTarget) return flySpitFollowUp(shot, dt, hits);
    const from = shot.x;
    const fromY = shot.y;
    if ((shot.end - from) * shot.face < 0) return false;
    const step = shot.move.projectile * dt;
    shot.elapsed += dt;
    const travelling = shot.landingTime ? shot.elapsed < shot.landingTime : (shot.end - from) * shot.face > step;
    shot.x = travelling ? from + shot.face * step : shot.end;
    if (!inArena(shot.x)) return false;
    if (shot.move.lob) {
      const { riseSpeed, gravity } = shot.move.lob;
      const time = Math.min(shot.elapsed, shot.landingTime ?? Infinity);
      shot.y = shot.releaseY - riseSpeed * time + gravity * time ** 2 / 2;
      if (shot.landingTime && travelling) return true;
    }
    if (shot.touched) return travelling;
    const target = fighters[1 - shot.owner];
    if (shot.move.level === 'high' && target.crouch) return travelling;
    const { left, right, top, bottom } = projectileContactBand(shot, from, fromY);
    const contact = hurtboxInBand(target, left, right, top, bottom);
    if (!contact) {
      if (shot.move.lob && (shot.y >= floor || !travelling)) {
        effects.push({ x: shot.x, y: Math.min(floor, shot.y), color: '#d9f4d0', life: .24, swampSplash: true });
        return false;
      }
      return travelling;
    }
    hits.push({ target, move: shot.move, face: shot.face, ...contact,
      color: shot.color, attempt: shot.attempt, owner: shot.owner, source: shot.source, strike: shot.strike });
    if (shot.move.visual === 'bass') {
      effects.push({ ...contact, face: shot.face, life: .24, bassImpact: true, color: shot.color });
    }
    shot.touched = true;
    return Boolean(shot.move.projectileToEdge && travelling);
  });
}

function serpentBlastBounds(x) {
  return { left: x - serpentRadius, right: x + serpentRadius, top: floor - serpentBlastHeight, bottom: floor + 3 };
}

function moveOuroboros(hazard, target, dt, hits) {
  hazard.phaseTime += dt;
  if (hazard.phase === 'roll') {
    const from = hazard.x;
    const step = Math.min(Math.abs(hazard.goal - from), serpentSpeed * dt);
    hazard.x += Math.sign(hazard.goal - from) * step;
    hazard.y = floor - hazard.drop * Math.max(0, 1 - hazard.phaseTime / .09);
    hazard.rotation += step / (29 * serpentScale);
    const contact = hurtboxInBand(target, Math.min(from, hazard.x) - 25 * serpentScale,
      Math.max(from, hazard.x) + 25 * serpentScale, hazard.y - 51 * serpentScale, hazard.y + 3);
    if (contact) hits.push({ target, move: serpentRollHit, face: hazard.face, ...contact,
      color: hazard.color, attempt: hazard.attempt, owner: hazard.owner });
    if (contact || Math.abs(hazard.goal - hazard.x) < 1) {
      hazard.phase = 'fuse';
      hazard.phaseTime = 0;
      hazard.y = floor;
    }
    return true;
  }
  if (hazard.phaseTime < serpentFuse) return true;
  playSound('serpentBlast');
  const bounds = serpentBlastBounds(hazard.x);
  effects.push({ x: hazard.x, y: floor, life: serpentBlastLife, serpentBlast: bounds });
  const contact = hurtboxInBand(target, bounds.left, bounds.right, bounds.top, bounds.bottom);
  if (contact) hits.push({ target, move: serpentBlast, face: Math.sign(target.x - hazard.x) || hazard.face,
    ...contact, color: hazard.color, attempt: hazard.attempt, owner: hazard.owner });
  return false;
}

function moveWetChild(child, target, dt, hits) {
  if (child.wait > 0) {
    child.wait -= dt;
    return true;
  }
  if (child.duration === undefined) {
    const crawl = child.style === 'crawl';
    const offset = child.face * (crawl ? 52 : 24);
    child.end = clamp(target.x + offset, stageBounds.left, stageBounds.right);
    child.duration = clamp(Math.abs(child.end - child.start) / child.speed, .44, 1.36);
  }
  child.age += dt;
  child.gait += dt * 19;
  const progress = clamp(child.age / child.duration, 0, 1);
  const previousX = child.x;
  child.x = child.start + (child.end - child.start) * progress;
  child.y = floor - child.rise * 4 * progress * (1 - progress);
  child.airborne = child.rise > 0 && child.y < floor - 12;
  const crawl = child.style === 'crawl';
  if (crawl && progress < 1 && (child.x - target.x) * child.face < 14) return true;
  const width = crawl ? 43 : 26;
  const contact = hurtboxInBand(target, Math.min(previousX, child.x) - width, Math.max(previousX, child.x) + width,
    child.y - (crawl ? 35 : 53), child.y + 4);
  if (contact) {
    const face = Math.sign(target.x - child.x) || child.face;
    const level = child.rise ? 'overhead' : 'low';
    const last = child.ritual.remaining === 1;
    const move = last ? { ...wetChildHit, level, lightDisorientation: wetArrivalStun, followUp: 'wetReturn' } :
      { ...wetChildHit, level };
    hits.push({ target, move, face, ...contact, color: child.color,
      attempt: child.attempt, owner: child.owner });
    return false;
  }
  return progress < 1;
}

function burstWetChild(child) {
  child.ritual.remaining--;
  child.ritual.lastX = child.x;
  effects.push({ x: child.x, y: child.y - 15, color: child.color, life: .24, swampSplash: true });
  return false;
}

function moveHiccup(wave, target, dt, hits) {
  const previous = wave.radius;
  wave.radius = Math.min(wave.range, wave.radius + wave.speed * dt);
  if (wave.touched) return;
  const body = hurtbox(target);
  const nearX = clamp(wave.x, body.left, body.right);
  const nearY = clamp(wave.y, body.top, body.bottom);
  if (Math.hypot(nearX - wave.x, nearY - wave.y) > wave.radius + 19) return;
  for (const row of body.rows) {
    const { left, right, top, bottom } = spriteRect(body, row);
    for (const column of [.1, .5, .9]) {
      const point = silhouettePoint(body, left + (right - left) * column, (top + bottom) / 2);
      const dx = point.x - wave.x;
      const dy = point.y - wave.y;
      const distance = Math.hypot(dx, dy);
      if (distance > wave.range || distance + 19 < previous || distance - 19 > wave.radius) continue;
      const angle = Math.atan2(dy, dx);
      const inArc = wave.angles.some((direction, index) =>
        Math.abs(Math.atan2(Math.sin(angle - direction), Math.cos(angle - direction))) <= (index < 4 ? .19 : .23));
      if (inArc) {
        wave.touched = true;
        hits.push({ target, move: hiccupHit, face: dx < 0 ? -1 : 1, ...point, color: wave.color, attempt: wave.attempt, owner: wave.owner });
        return;
      }
    }
  }
}

function moveAnchor(thread, target, dt, hits) {
  if (thread.settled) {
    if (thread.bound) {
      thread.x = target.x;
      thread.y = target.y - anchorHeight;
    }
    return true;
  }
  const previous = thread.x;
  const distance = Math.abs(thread.end - previous);
  thread.x += thread.face * Math.min(distance, thread.speed * dt);
  const contact = hurtboxInBand(target, Math.min(previous, thread.x) - 10, Math.max(previous, thread.x) + 10,
    thread.y - 13, thread.y + 13);
  if (contact) {
    thread.x = contact.x;
    thread.settled = true;
    thread.life = .10;
    hits.push({ target, move: anchorHit, face: thread.face, ...contact, color: thread.color, attempt: thread.attempt,
      owner: thread.owner, thread });
  }
  return thread.settled || distance > thread.speed * dt;
}

function moveArthur(cat, target, dt, hits) {
  if (cat.settled) return true;
  cat.wait = Math.max(0, cat.wait - dt);
  if (cat.wait > 0) return true;
  const previous = cat.x;
  cat.x += cat.face * (cat.raging ? 395 : 362) * dt;
  cat.gait += dt * (cat.raging ? 24 : 19);
  const contact = hurtboxInBand(target, Math.min(previous, cat.x) - 14, Math.max(previous, cat.x) + 14,
    floor - 32, floor - 9);
  if (contact) {
    cat.settled = true;
    cat.life = .18;
    hits.push({ target, move: cat.raging ? ragingArthurHit : arthurHit, face: cat.face, ...contact,
      color: cat.color, attempt: cat.attempt, owner: cat.owner });
  }
  return cat.settled || (inArena(cat.x) && Math.abs(cat.x - cat.start) <= 318);
}

function portalBounds(x, radius = portalRadius) {
  return { left: x - radius, right: x + radius, top: floor - 51, bottom: floor + 3 };
}

function movePortal(portal, target, dt, hits) {
  const before = portal.age;
  portal.age += dt;
  if (portal.age < portalWarmup || portal.touched || before >= portalWarmup + portalActive) return;
  if (before < portalWarmup) playSound('rift');
  const contact = hurtboxContact(hurtbox(target), portalBounds(portal.x, portal.radius));
  if (!contact) return;
  portal.touched = true;
  hits.push({ target, move: portal.hit ?? portalHit, face: portal.face, ...contact, color: portal.color, attempt: portal.attempt, owner: portal.owner });
}

function moveWetAnchor(hazard, target, dt) {
  if (hazard.holding) return wetAnklesHeld(target);
  hazard.age += dt;
  const { aim } = hazard;
  if (hazard.age < wetAnchorArrival) {
    hazard.x = aim.origin + (hazard.start - aim.origin) * (1 - hazard.age / wetAnchorArrival);
    return true;
  }
  if (hazard.age - dt < wetAnchorArrival) hazard.x = aim.origin;
  const finish = outcome => {
    if (target.wetAnchorMark === aim) target.wetAnchorMark = null;
    battleTelemetry.contact(target, hazard.attempt, null, outcome, 0, target.hp, target.hp, hazard.face);
  };
  if (aim.escaped || hazard.life <= 0) {
    finish('evade');
    return false;
  }
  const delta = target.x - hazard.x;
  if (Math.abs(delta) > 4) hazard.face = Math.sign(delta);
  hazard.x += clamp(delta, -960 * dt, 960 * dt);
  if (Math.abs(target.x - hazard.x) > 18 || !grounded(target) || target.downed || target.wetRitual) return true;

  finish('hit');
  target.wetAnkleUntil = combatTime + wetAnchorDuration;
  target.running = false;
  target.jumpUntil = target.takeoff = 0;
  hazard.holding = true;
  hazard.life = wetAnchorDuration;
  playSound('lock');
  return true;
}

function moveSummon(hazard, target, dt, hits, captive = false) {
  hazard.wait = Math.max(0, hazard.wait - dt);
  if (hazard.wait > 0) return true;
  const delta = target.x - hazard.x;
  const face = delta < 0 ? -1 : 1;
  hazard.face = face;
  hazard.x += face * Math.min(Math.abs(delta), 254 * dt);
  hazard.gait += dt * 15;
  const contact = hurtboxInBand(target, hazard.x - 31, hazard.x + 31, floor - 49, floor + 3);
  if (!contact) return true;
  effects.push({ x: contact.x, y: contact.y, color: hazard.color, life: .24, swampSplash: true });
  hits.push({ target, move: captive ? { ...summonHit, damageOnly: true } : summonHit, face, ...contact,
    color: hazard.color, attempt: hazard.attempt, owner: hazard.owner, released: captive });
  return false;
}

function flyHazards(dt, hits) {
  hazards = hazards.filter(hazard => {
    hazard.life -= dt;
    const target = fighters[1 - hazard.owner];
    if (hazard.type === 'wetChild') {
      return (hazard.life > 0 && moveWetChild(hazard, target, dt, hits)) || burstWetChild(hazard);
    }
    if (hazard.type === 'wetAnchor') return moveWetAnchor(hazard, target, dt);
    if (hazard.type === 'barBike') return moveBikeObstacle(hazard, target, dt, hits);
    if (hazard.life <= 0) return false;
    if (hazard.type === 'hiccup') {
      moveHiccup(hazard, target, dt, hits);
      return hazard.radius < hazard.range;
    }
    if (hazard.type === 'ouroboros') {
      return moveOuroboros(hazard, target, dt, hits);
    }
    if (hazard.type === 'anchor') return moveAnchor(hazard, target, dt, hits);
    if (hazard.type === 'arthur') return moveArthur(hazard, target, dt, hits);
    if (hazard.type === 'portal') {
      movePortal(hazard, target, dt, hits);
      return true;
    }
    if (hazard.type === 'cloud') {
      hazard.wait = Math.max(0, hazard.wait - dt);
      hazard.age += dt;
      hazard.radius = 31 + 64 * Math.min(1, hazard.age / .70);
      const contact = !hazard.wait && hurtboxInBand(target, hazard.x - hazard.radius, hazard.x + hazard.radius,
        floor - 53, floor + 3);
      if (contact) {
        hits.push({ target, move: cloudHit, face: hazard.face, ...contact, color: hazard.color, attempt: hazard.attempt, owner: hazard.owner });
        hazard.wait = .45;
      }
      return true;
    }
    return moveSummon(hazard, target, dt, hits);
  });
}

function resolveCombatHits(hits) {
  if (!hits.length) return;
  const interrupts = hits.filter(({ target, move }) =>
    move.interruptsSeries && !move.damageOnly && (target.strike?.linkTarget || target.strike?.depth > 1));
  if (!interrupts.length) {
    hits.forEach(applyHit);
    return;
  }
  const stopped = new Set();
  for (const hit of interrupts) {
    const before = hit.target.strike;
    applyHit(hit);
    if (before && hit.target.strike !== before) stopped.add(before);
  }
  for (const hit of hits) {
    if (!interrupts.includes(hit) && !stopped.has(hit.strike)) applyHit(hit);
  }
}

function applyHit({ target, move, face, x, y, color, source, strike, released, owner, thread, attempt = strike?.attempt }) {
  const proneDamage = target.downed && move.hitsProne;
  if ((activeThrow && !released) || !target.hp || target.wetRitual || (target.downed && !move.damageOnly && !proneDamage)) return;
  const katana = move.visual === 'katana';
  const pushOnly = move.pushDistance !== undefined;
  const recovering = target.breakoutPending || combatTime < target.escapeUntil;
  const evading = !move.throw && (move.level !== 'low' || move.wetChild) && target.backstep > .071;
  if (!pushOnly && !move.damageOnly && !proneDamage && (recovering || evading)) {
    if (strike) strike.contactResult = recovering ? 'Окно для выхода' : 'Соперник уклонился';
    if (!katana) effects.push({ x, y, color: '#e1d6a2', life: .17, guard: true, face });
    battleTelemetry.contact(target, attempt, strike, recovering ? 'escape' : 'evade', 0, target.hp, target.hp, face);
    return;
  }
  if ((move.pose === 'throw-grab' || move.pose === 'scruff' || move.pose === 'grabLow') && !released) {
    startGrapple({ target, move, face, x, y, color, source, strike });
    return;
  }
  if (move.edGrapple && !released) {
    startEdGrapple({ target, move, face, x, y, color, source, strike });
    return;
  }
  const guarded = !pushOnly && !move.damageOnly && !move.throw && target.guard && (move.wetChild || target.face === -face) &&
    (move.level !== 'low' || target.crouch) && (move.level !== 'overhead' || !target.crouch);
  if (move.swampDive && !guarded && !released) {
    startSwampDive({ target, move, face, x, y, color, source, strike });
    return;
  }
  const heavy = isHeavyStrike(move);
  if (strike) strike.contactResult = guarded ? 'Блок' : 'Попадание';
  const attacker = source ?? (owner === undefined ? null : fighters[owner]);
  if (!guarded && move.beerBurst && target.beer >= beerBurstCost) {
    move = { ...move, damage: move.damage + beerBurstDamage, lightDisorientation: .5 };
  }
  const multiplier = move.fixedDamage ? 1 :
    (rageActive(attacker) ? attacker.rageMove.damageMultiplier : 1) * kosyakPower(attacker) * edPower(attacker) * potPower(attacker, move, target);
  const baseDamage = guarded ? (move.chip ?? (move.projectile ? 2 : 0)) :
    Math.min(move.seriesDamageLimit ?? Infinity, Math.round(move.damage * multiplier));
  const damage = roundHealth(baseDamage * damageScale * potIncomingDamage(target, move));
  const before = target.hp;
  const minimumHp = guarded || pushOnly || move.nonlethal ? Math.min(before, 1) : 0;
  if (!target.invulnerable) target.hp = roundHealth(Math.max(minimumHp, before - damage));
  const hpAfterDamage = target.hp;
  const dealt = target.invulnerable ? damage : roundHealth(before - hpAfterDamage);
  if (!guarded && target.rageMove && !rageActive(target) && !potMemoryActive(target)) {
    target.rageCharge = Math.min(target.rageMove.damageThreshold, roundHealth(target.rageCharge + dealt));
  }
  const restored = !target.hp && target.model.reviveHealth && !revived[target.index];
  if (restored) {
    revived[target.index] = true;
    target.hp = target.model.reviveHealth;
    showLines([[target.index, 'Артефакт возрождения']], 1.6);
    effects.push({ x: target.x, y: target.y - 63, color: '#b3edd0', life: .64, guard: false, face, revive: true });
    playSound('revive');
  }
  if (potCounterTaunt(target, attacker, move, strike, guarded) ||
      kosyakArmor(target, move, guarded) || potChargeArmor(target, move, guarded)) {
    if (strike) {
      strike.connected = false;
      strike.routes = [];
    }
    battleTelemetry.contact(target, attempt, strike, 'hit', dealt, before, hpAfterDamage, face);
    if (!guarded && !move.fixedDamage && dealt) kosyakHitEffects(target, attacker, move, strike);
    return;
  }
  if (move.damageOnly || move.gentle || proneDamage) {
    battleTelemetry.contact(target, attempt, strike, guarded ? 'block' : 'hit', dealt, before, hpAfterDamage, face);
    if (!guarded && !move.fixedDamage && dealt) kosyakHitEffects(target, attacker, move, strike);
    if (strike?.spitAt !== undefined) battleTelemetry.finishSeries(strike, source.index);
    if (dealt && target.hp && !restored && target.downed && grounded(target)) {
      const budget = target.proneExtensionLeft ?? 0;
      const extra = Math.min(budget, Math.max(.09, proneHitReaction - target.downed));
      target.downed += extra;
      target.proneExtensionLeft = budget - extra;
      target.proneHitAt = combatTime;
      target.flash = .13;
      playFighterReaction(target, 'body', 1);
    }
    if (dealt && move.visual === 'swamp-spit') {
      effects.push({ x, y, color: color ?? '#cbe5bb', life: .24, swampSplash: true });
    }
    return;
  }
  if (pushOnly) {
    const edge = face > 0 ? stageBounds.right : stageBounds.left;
    const room = Math.max(0, (edge - target.x) * face);
    const distance = Math.min(move.pushDistance, room);
    target.knock = face * distance * pushImpulsePerUnit;
    battleTelemetry.contact(target, attempt, strike, 'hit', dealt, before, hpAfterDamage, face);
    return;
  }
  const airborne = !grounded(target);
  const forcesFlight = Boolean(move.launch || move.knockdown);
  const relaunch = forcesFlight && airborne && !target.jumping;
  const airLimit = relaunch && (target.airRelaunches ?? 0) >= 1;
  let pressureEnds = !guarded && airLimit;
  if (!guarded && !thread && !move.wetChild && !move.interruptsSeries && !move.potLink && !(strike?.depth > 1)) {
    const previous = target.pressure;
    const hits = previous && combatTime - previous.time <= pressureInterval ? previous.hits + 1 : 1;
    pressureEnds ||= hits >= 3;
    target.pressure = { hits, time: combatTime };
  }
  if (!guarded && (pressureEnds || move.finisher || (released && move.pose !== 'grabLow'))) openRecoveryWindow(target);
  if (strike && !guarded) {
    strike.dealt = roundHealth(strike.dealt + dealt);
    strike.connected = !pressureEnds;
    if (strike.routes.length && strike.connected) {
      strike.linkTarget = target;
      strike.followUpUntil = strike.elapsed + seriesLinkWindow;
    }
    if (strike.depth > 1 && !restored) {
      showLines([[source.index, strike.combo.name + ' · ' + strike.depth +
        (strike.depth > 4 ? ' ударов' : ' удара') + (target.invulnerable ? '' : ' · ' + formatHealth(strike.dealt) + ' HP')]], .88);
    } else if (strike.ability?.hitLines?.[target.model.id] && !restored) {
      showLines([[source.index, strike.ability.hitLines[target.model.id]]], .95);
    }
  }
  battleTelemetry.contact(target, attempt, strike, guarded ? 'block' : 'hit', dealt, before, hpAfterDamage, face);
  if (!guarded && !move.fixedDamage && dealt) kosyakHitEffects(target, attacker, move, strike);
  if (!guarded && !restored && target.hp && move.visual === 'swamp-spit') {
    target.swampPoison = { owner, attempt, face, next: combatTime + .34, ticks: move.poisonTicks ?? 2 };
  }
  if (!guarded && move.visual === 'thread-trip') {
    effects.push({ threadTrip: true, source, target, face, life: .30 });
    playSound('anchor');
  }
  if (!guarded && !restored && target.hp && move.swampFollowUp) {
    strike.spitTarget = target;
    strike.spitAt = strike.elapsed + .14;
  } else if (strike?.completedRoute) battleTelemetry.finishSeries(strike, source.index);
  if (!katana) target.flash = .12;
  const reaction = guarded ? 'guard' : move.grip ? 'grabbed' : move.knockdown && !airLimit ? 'trip' :
    move.launch || airborne ? 'launch' : 'body';
  const reactionLength = move.grip ? .38 : move.finisher ? .29 : .23;
  const cleanHit = !guarded && !restored && target.hp;
  const controlTime = move.strongDisorientation ?? move.lightDisorientation;
  const disorientation = cleanHit
    ? Math.max(target.reaction?.disoriented ? target.stun : 0,
      !pressureEnds || move.disorientsOnBreakout ? controlTime ?? 0 : 0)
    : 0;
  const disoriented = Boolean(disorientation || (cleanHit && controlTime));
  const followUp = cleanHit && !target.breakoutPending && attacker && move.followUp
    ? { owner: attacker.index, kind: move.followUp }
    : move.hazard && disoriented ? target.reaction?.followUp : undefined;
  target.reaction = {
    kind: reaction, age: 0, length: Math.max(disorientation, guarded ? .125 : move.hazard ? .095 : reactionLength),
    from: face, heavy, finisher: guarded ? 0 : move.finisher, disoriented, followUp,
    guardLevel: guarded ? (target.crouch ? 'low' : 'high') : undefined,
    strongDisorientation: Boolean(disorientation && (move.strongDisorientation || target.reaction?.strongDisorientation && target.stun))
  };
  if (target.model?.reactionPivots) target.reactionRise = 0;
  if (!guarded && move.interruptsSeries && target.strike) {
    const interrupted = target.strike;
    if (interrupted.comboTarget && !interrupted.linkTarget) openRecoveryWindow(interrupted.comboTarget);
    closeCombo(interrupted);
    target.strike = null;
    clearCombatBuffer(target);
    if (move.hazard) target.stun = Math.max(target.stun, .12);
  }
  if (move.hazard) {
    if (!guarded && move.force) target.knock = face * move.force;
  } else {
    if (guarded && (move.airOnly || move.swampDive)) source.airX = -face * 105;
    const linking = strike?.linkTarget && !source.exhausted && source.stamina >= seriesEnergy[strike.depth + 1];
    const pinned = face > 0 ? stageBounds.right - target.x < 32 : target.x - stageBounds.left < 32;
    target.knock = face * move.force * (guarded ? .34 : linking ? .52 : 1);
    const hitStun = move.hitStun ?? (move.finisher ? .20 : heavy ? .165 : .12);
    target.stun = guarded ? .078 : airLimit ? .073 : move.knockdown ? .37 : move.launch ? .285 :
      pressureEnds ? .073 : strike?.depth > 1 ? .155 : Math.min(hitStun, move.grip ? .34 : .20);
    if (disoriented) target.stun = Math.max(target.stun, disorientation);
    target.guardStun = guarded;
    if (source && pinned && !linking) source.knock = -face * (pressureEnds ? 325 : guarded ? 164 : 224);
    target.strike = null;
    discardComboBuffer(target);
    target.backstep = 0;
    if (!guarded) target.takeoff = 0;
    if (!guarded && forcesFlight && !airLimit) {
      if (target.anchorBind) target.anchorBind.pull = 0;
      target.airRelaunches = relaunch ? (target.airRelaunches ?? 0) + 1 : 0;
      target.vy = -(move.launch ?? 205);
      target.roll = 0;
      target.airX = face * (move.throwSpeed ?? (move.knockdown ? 84 : clamp(move.force * .68, 115, 215)));
      target.crouch = false;
      target.jumping = false;
      target.landing = 0;
    }
    if (katana) {
      if (!move.projectile && !guarded) hitStop = Math.max(hitStop, .025);
    } else {
      const linking = strike?.connected && strike.routes.length > 0;
      const pauseTicks = guarded || move.visual === 'hiccup' || linking ? 2 : heavy ? 6 : 3;
      hitStop = Math.max(hitStop, pauseTicks / combatStepRate);
    }
  }
  if (thread && !guarded && target.hp && !target.anchorBind) {
    thread.bound = true;
    thread.life = bindAnchor(target, attacker, face) + .13;
    showLines([[target.index, 'Под гипнозом']], anchorHypnosis);
  }
  if (!katana) {
    effects.push({ x, y, color: guarded ? '#d5efec' : color, life: .22, guard: guarded, face, pulse: Boolean(move.visual) });
  }
  playSound(guarded ? (target.crouch ? 'blockLow' : 'block') : move.knockdown ? 'trip' :
    move.launch ? 'launcher' : move.pose === 'headbutt' ? 'headbutt' : heavy ? 'heavy' : 'light');
  if (!guarded && !move.hazard) playFighterReaction(target, reaction, strike?.depth ?? 1);
}

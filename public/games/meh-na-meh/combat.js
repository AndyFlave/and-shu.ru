'use strict';

const commandWindow = .64;
const attackBufferWindow = .125;
const comboBufferWindow = .80;
const gravity = 1540;
const combatStepRate = 120;
const knockDecay = 7;
const pushImpulsePerUnit = -Math.expm1(-knockDecay / combatStepRate) * combatStepRate;
const hiccupBeat = .19;
const hiccupRange = 432;
const mobilityMax = 100;
const recoveredStamina = 24;
const seriesEnergy = [0, 0, 12, 16, 20, 24];
const seriesLinkWindow = .115;
const pressureInterval = .72;
const escapeWindow = .32;
const maxSeriesDamage = 38;
const seriesScale = [1, .83, .70, .61, .52];
const crouchMoves = { highPunch: 'upper', lowPunch: 'crouchPunch', highKick: 'knee', lowKick: 'crouchKick' };
const cloudHit = { damage: 4, force: 0, level: 'low', chip: 0, hazard: true };
const summonHit = { damage: 3, force: 55, level: 'low', chip: 0, hazard: true };
const serpentHit = { damage: 18, force: 218, level: 'low', chip: 2, visual: 'ouroboros' };
const hiccupHit = { damage: 6, force: 105, level: 'mid', chip: 1, hitStun: .1, visual: 'hiccup' };
const anchorHit = { damage: 6, force: 0, level: 'mid', chip: 0, visual: 'anchor' };
const anchorHypnosis = 1;
const arthurHit = { damage: 16, force: 185, level: 'low', chip: 1, visual: 'arthur', fixedDamage: true };
const ragingArthurHit = { ...arthurHit, damage: 20 };
const portalHit = { damage: 14, force: 184, launch: 338, level: 'low', chip: 2, visual: 'portal' };
const portalWarmup = .30;
const portalActive = .11;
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
let activeThrow = null;

function rageActive(fighter) {
  return Boolean(fighter?.rageMove && fighter.rageUntil > combatTime);
}

function attackMove(fighter, key) {
  return key === 'headbutt' ? (rageActive(fighter) ? fighter.rageMove.headbutt : undefined) : fighter.model.moves[key];
}

function openerRoutes(fighter, key) {
  const rageRoutes = rageActive(fighter) ? fighter.rageMove.combos : null;
  const routes = rageRoutes ? [...fighter.model.combos, ...rageRoutes] : fighter.model.combos;
  return routes.filter(route => route.input[0] === key);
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
    const gap = fighter.model.width + bind.source.model.width + 12;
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

function bufferAttack(fighter, attack) {
  const strike = fighter.strike;
  const first = fighter.buffer[0];
  const opener = strike || first;
  if (opener && !attack.ability && !attack.down && !fighter.exhausted && !fighter.stun) {
    const depth = strike?.depth ?? 1;
    const pending = fighter.buffer.slice(strike ? 0 : 1);
    const routes = strike?.routes ?? (!first.down && !first.ability ? openerRoutes(fighter, first.key) : []);
    const keys = [...pending, attack];
    if (routes.some(route => keys.every((queued, index) => !queued.down && !queued.ability &&
      route.input[depth + index] === queued.key))) {
      fighter.buffer.push({ ...attack, comboOnly: true, expires: combatTime + comboBufferWindow });
      battleTelemetry.buffer(fighter);
      return;
    }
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
  if (activeThrow || fighter.anchorBind) return;
  if (input.backstep) fighter.backstepUntil = combatTime + .17;
  if (input.throw) fighter.throwUntil = combatTime + .19;
  fighter.commands = fighter.commands.filter(command => combatTime - command.time <= commandWindow);
  expireAttackBuffer(fighter);
  for (const command of input.commands) {
    const previous = fighter.commands.at(-1);
    const key = command.key;
    fighter.commands.push({ key: command.key, time: combatTime });
    if (!attackMove(fighter, key)) continue;
    battleTelemetry.input(fighter, 'presses', 1);
    const ability = grounded(fighter) && fighter.model.abilities.find(candidate =>
      combatTime >= (fighter.cooldowns.get(candidate) ?? 0) &&
      candidate.input.every((key, index) => fighter.commands.at(index - candidate.input.length)?.key === key)
    );
    if (ability) {
      fighter.commands = [];
      bufferAttack(fighter, { ability, key });
    } else {
      const stepBack = input.direction === -fighter.face || (previous?.key === 'back' && combatTime - previous.time <= .13);
      const trip = key === 'lowKick' && !command.down && stepBack && grounded(fighter);
      bufferAttack(fighter, { ...command, key: trip ? 'trip' : key });
    }
  }
  if (input.jump) {
    fighter.jumpUntil = combatTime + .17;
    fighter.jumpDirection = input.direction;
  }
}

function startStrike(fighter, move, { routes = [], combo, depth = 1, dealt = 0, ability, key = move.pose } = {}) {
  if (depth === 1 && fighter.exhausted) {
    move = { ...move, startup: move.startup * 1.24, recovery: move.recovery * 1.28 };
    routes = [];
  }
  fighter.escapeUntil = 0;
  const raging = rageActive(fighter);
  const ragingArthur = raging && ability?.move.spawn === 'arthur';
  const attackKey = ability ? 'ability:' + ability.input.join('+') + (ragingArthur ? ':rage' : '') :
    depth > 1 ? 'link:' + key + ':' + move.pose : key;
  const label = ability ? ability.name + (ragingArthur ? ' · ярость' : '') :
    (depth > 1 ? 'Звено · ' : '') + (combatAttackLabels[key] ?? key);
  const attempt = battleTelemetry.attempt(fighter, attackKey, label);
  fighter.strike = { move, elapsed: 0, face: fighter.face, landed: false, connected: false, routes, combo, depth, dealt, ability, attempt, raging };
  fighter.guard = false;
  if (ability) fighter.cooldowns.set(ability, combatTime + move.cooldown);
}

function startBufferedStrike(fighter) {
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
      startStrike(fighter, attack.ability.move, { ability: attack.ability });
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
    fighter.airSpent = true;
    startStrike(fighter, moves[key], { key });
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
    (raging || !fighter.rageMove?.combos?.includes(route)));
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
  const overrides = { ...arthurAssists[cat], ...finish?.finish };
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
  if (move.pose === 'trip' || move.pose === 'sweep') move.level = 'low';
  if (finish) {
    move.finisher = depth;
    move.force = Math.max(move.force, depth < 4 ? 320 : 355);
    if (!move.knockdown && !move.launch) {
      if (depth >= 4) move.launch = depth === 5 ? 465 : 355;
      else if (depth === 3) move.knockdown = true;
    }
  }
  const reserve = finish ? 0 : (Math.min(...routes.map(route => route.input.length)) - depth + 1) * 3;
  move.seriesDamageLimit = Math.max(0, maxSeriesDamage - strike.dealt - reserve);
  move.damage = clamp(Math.round(move.damage * seriesScale[depth - 1]), 0, move.seriesDamageLimit);
  spendStamina(fighter, cost, 'combo');
  target.stun = Math.max(target.stun, move.startup + .061);
  fighter.buffer.shift();
  startStrike(fighter, move, { routes: finish ? [] : routes, combo: routes[0], depth, dealt: strike.dealt, key: attack.key });
  battleTelemetry.link(fighter, strike, fighter.strike, finish, cost);
  fighter.strike.comboTarget = target;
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
    openRecoveryWindow(fighter);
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
    fighter.x -= fighter.face * 415 * dt;
  } else if (fighter.takeoff > 0) {
    fighter.jumpDirection ||= input.direction;
    fighter.takeoff = Math.max(0, fighter.takeoff - dt);
    if (!fighter.takeoff) launchJump(fighter);
  } else if (!fighter.strike && (!fighter.stun || fighter.guardStun) && !fighter.landing && !fighter.downed) {
    fighter.face = other.x >= fighter.x ? 1 : -1;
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
    } else if (!fighter.guard && !fighter.stun && fighter.jumpUntil > combatTime && grounded(fighter) && !fighter.crouch) {
      startJump(fighter, input.direction || fighter.jumpDirection);
    }
    if (!fighter.guard && !fighter.stun && !fighter.takeoff && !fighter.backstep && !fighter.strike && fighter.buffer.length) startBufferedStrike(fighter);
    if (!fighter.guard && !fighter.stun && grounded(fighter) && input.direction && !fighter.crouch && !fighter.strike && !fighter.takeoff && !fighter.backstep) {
      fighter.running = input.run && input.direction === fighter.face && !fighter.exhausted && fighter.stamina > 0;
      if (fighter.running) {
        spendStamina(fighter, dt * 86, 'run');
      }
      const speed = fighter.model.speed * (rageActive(fighter) ? fighter.rageMove.speedMultiplier : 1);
      fighter.x += speed * input.direction * dt * (fighter.running ? 1.77 : 1);
      fighter.walking = true;
      fighter.stride += dt * (fighter.running ? 23 : 13) * input.direction * fighter.face;
    }
  } else if (!fighter.stun) {
    tryCombo(fighter);
  }
  if (combatTime >= fighter.staminaRegenAt && !fighter.strike && !fighter.stun && !fighter.downed && grounded(fighter)) {
    fighter.stamina = Math.min(mobilityMax, fighter.stamina + dt * 38);
  }
  const strike = fighter.strike;
  if (strike?.move.travel && strike.elapsed < strike.move.startup + strike.move.active) {
    const duration = strike.move.startup + strike.move.active;
    const ease = progress => progress * progress * (3 - 2 * progress);
    const from = strike.elapsed / duration;
    const to = Math.min(1, (strike.elapsed + dt) / duration);
    fighter.x += strike.face * strike.move.travel * (ease(to) - ease(from));
  }
  integrateAir(fighter, dt);
  fighter.x = clamp(fighter.x + fighter.knock * dt, stageBounds.left, stageBounds.right);
  fighter.knock *= Math.exp(-knockDecay * dt);
}

function bodyTop(fighter) {
  const fraction = fighter.downed ? .35 : fighter.crouch ? .58 : !grounded(fighter) && fighter.roll ? .65 : .92;
  return fighter.y - fighter.model.height * fraction;
}

function strikePhase(strike) {
  if (strike.elapsed < strike.move.startup) return 'startup';
  return strike.elapsed < strike.move.startup + strike.move.active ? 'active' : 'recovery';
}

function isContactMove(move) {
  return !move.projectile && !move.spawn;
}

function meleeHitbox(fighter, strike) {
  const { move, face } = strike;
  const reach = contactReach(fighter.model, move);
  if (!Number.isFinite(reach)) return null;
  const near = fighter.x + face * 12;
  const far = fighter.x + face * reach;
  const y = fighter.y - move.height;
  return { left: Math.min(near, far), right: Math.max(near, far), top: y - move.band, bottom: y + move.band };
}

function meleeMissReason(fighter, other, strike, attack, target) {
  const { move, face } = strike;
  if (other.downed) return 'Соперник упал';
  if ((move.groundOnly || move.throw) && !grounded(other)) return 'Соперник в воздухе';
  if (move.throw && other.backstep > 0) return 'Соперник отскочил';
  if ((other.x - fighter.x) * face <= 0) return 'Соперник за спиной';
  if (move.pose === 'throw-grab' && Math.abs(other.x - fighter.x) > fighter.model.width + other.model.width + 29) return 'Слишком далеко';
  if (attack.right < target.left || attack.left > target.right) return 'Слишком далеко';
  if (move.level === 'high' && other.crouch) return 'Соперник пригнулся';
  if (attack.bottom < target.top || attack.top > target.bottom) return 'Удар прошёл по другой высоте';
  return '';
}

function startGrapple(hit) {
  const { source, target, strike, face } = hit;
  const style = throwStyles[source.model.throwStyle];
  strike.contactResult = 'Захват';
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
  activeThrow = { hit, style, elapsed: 0, arc: [[0, (target.x - source.x) * face, 0, 0], ...style.arc] };
  advanceGrapple(0);
  playSound('lock');
}

function advanceGrapple(dt) {
  const grab = activeThrow;
  const { hit, style, arc } = grab;
  const { source, target, strike, face } = hit;
  grab.elapsed += dt;
  const progress = Math.min(1, grab.elapsed / style.time);
  const segment = arc.findIndex((point, index) => index > 0 && point[0] >= progress);
  const [startTime, startX, startLift, startAngle] = arc[segment - 1];
  const [endTime, endX, endLift, endAngle] = arc[segment];
  const stretch = (progress - startTime) / (endTime - startTime);
  const ease = stretch * stretch * (3 - 2 * stretch);
  target.x = clamp(source.x + face * (startX + (endX - startX) * ease), stageBounds.left, stageBounds.right);
  target.y = floor - startLift - (endLift - startLift) * ease;
  target.throwFrame = {
    pose: progress < .24 ? 'hit-back' : 'hit-air', face: -face, held: true,
    angle: startAngle + (endAngle - startAngle) * ease
  };
  source.throwFrame = {
    pose: progress < .28 ? 'throw-grab' : progress < .74 ? style.turn : style.finish, face,
    angle: Math.sin(Math.PI * progress) * style.lean
  };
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
    target.reaction.spin = (endAngle - startAngle) * 2;
  }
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
  effects.push({ model: fighter.model, x: from, y: fighter.y, arrival: fighter.x, face,
    color: fighter.model.spark, life: .32, blink: true });
  playSound('blink');
}

function abilityEffect(fighter, strike, other) {
  const { move, face, ability, attempt } = strike;
  const owner = fighter.index;
  const x = fighter.x + face * 48;
  const color = fighter.model.spark;
  let hit;
  if (move.projectile) {
    const end = x + face * (move.projectileRange ?? canvas.width);
    projectiles.push({ owner, x, end, y: fighter.y - move.projectileHeight, face, move, color, launched: false, attempt });
  } else if (move.spawn === 'cloud') {
    playSound('mire');
    hazards.push({ type: 'cloud', owner, x, y: floor, life: 2.48, age: 0, wait: .27, radius: 31, face, color: '#b9cb59', attempt });
  } else if (move.spawn === 'ouroboros') {
    playSound('serpent');
    const target = fighters[1 - owner];
    const release = fighter.x + face * 16;
    const distance = clamp((target.x - release) * face - 101, 0, 360);
    hazards.push({ type: 'ouroboros', owner, x: release, y: floor, face, life: 1.65, age: 0, phaseTime: 0,
      goal: clamp(release + face * distance, stageBounds.left, stageBounds.right),
      phase: 'fling', color: '#ffac57', touched: false, attempt });
  } else if (move.spawn === 'anchor') {
    playSound('anchor');
    const end = face > 0 ? stageBounds.right : stageBounds.left;
    const release = clamp(fighter.x + face * 15, stageBounds.left, stageBounds.right);
    const distance = Math.abs(end - release);
    const speed = Math.max(1120, distance / .9);
    hazards.push({ type: 'anchor', owner, x: release, end, speed, y: fighter.y - 81, face,
      life: distance / speed + .1, color, settled: false, attempt });
  } else if (move.spawn === 'rage') {
    fighter.rageCharge = 0;
    fighter.rageUntil = combatTime + move.duration;
    playSound('rage');
    playFighterReaction(fighter, 'rage', 1);
    effects.push({ x: fighter.x, y: fighter.y - 78, color: '#ffc082', life: .26, rageBurst: true,
      reach: move.burst?.reach ?? 82 });
    if (move.burst && other && grounded(other) && Math.abs(other.x - fighter.x) <= move.burst.reach) {
      hit = { target: other, source: fighter, strike, face: Math.sign(other.x - fighter.x) || face,
        move: { damage: move.burst.damage, pushDistance: move.burst.pushDistance, fixedDamage: true } };
    }
  } else if (move.spawn === 'arthur') {
    playSound(strike.raging ? 'arthurRage' : 'arthur');
    hazards.push({ type: 'arthur', owner, x, start: x, y: floor, face,
      life: 1.01, wait: .11, gait: 0, color: '#f5bc79', settled: false, attempt, raging: strike.raging });
  } else if (move.spawn === 'portal') {
    playSound('stone');
    hazards.push({ type: 'portal', owner, x: clamp(fighter.x + face * 214, stageBounds.left, stageBounds.right),
      y: floor, face, life: .64, age: 0, radius: 48, color: '#b88aff', touched: false, attempt });
  } else if (move.spawn === 'blink') {
    blinkFighter(fighter, strike);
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
  const jitter = amount => (Math.random() - .5) * amount;
  const forward = strike.face === 1 ? 0 : Math.PI;
  const angles = [jitter(.055), -.44 + jitter(.23), .39 + jitter(.20), -.92 + jitter(.22),
    2.35 + jitter(.52), -2.54 + jitter(.45)].map(angle => forward + strike.face * angle);
  const x = fighter.x + strike.face * (pulse % 2 ? 18 : 29);
  const y = fighter.y - (pulse % 2 ? 116 : 127);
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
  if (move.cat && !strike.catCue && strike.elapsed >= move.startup) {
    playSound('cat' + move.cat);
    strike.catCue = true;
  }
  if (strike.linkTarget && strike.elapsed >= strike.followUpUntil) closeCombo(strike);
  if (strike.elapsed >= move.startup + move.active + move.recovery) {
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
  if (move.spawn === 'hiccup') {
    const pulse = strike.pulses ?? 0;
    if (pulse < 3 && strike.elapsed >= move.startup + pulse * hiccupBeat) emitHiccup(fighter, strike);
    return;
  }
  if (strike.landed || strikePhase(strike) !== 'active') return;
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
      playSound('stageFeedback');
      effects.push({ x: fighter.x + face * 37, y: fighter.y - move.height, face, reach: move.reach - 37,
        color: fighter.model.spark, life: .27, feedback: true });
    } else if (move.visual === 'microphone') playSound('micLift');
  }
  const attack = meleeHitbox(fighter, strike);
  if (!attack) return;
  const target = hurtbox(other);
  strike.contactResult = meleeMissReason(fighter, other, strike, attack, target);
  if (strike.contactResult) return;
  const contact = hurtboxContact(target, attack);
  if (!contact) {
    strike.contactResult = 'Удар прошёл мимо силуэта';
    return;
  }
  strike.landed = true;
  return { target: other, move, face, ...contact, color: fighter.model.spark, source: fighter, strike };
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
    if (!inArena(shot.x)) return false;
    const target = fighters[1 - shot.owner];
    if (shot.move.level === 'high' && target.crouch) return travelling;
    const band = shot.move.projectileBand ?? 8;
    const contact = hurtboxInBand(target, Math.min(from, shot.x) - 10, Math.max(from, shot.x) + 10, shot.y - band, shot.y + band);
    if (!contact) return travelling;
    hits.push({ target, move: shot.move, face: shot.face, ...contact, color: shot.color, attempt: shot.attempt, owner: shot.owner });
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
    const start = hazard.x + hazard.face * 32;
    const end = start + hazard.face * 196 * Math.min(1, hazard.phaseTime / .11);
    const y = hazard.y - 49;
    const contact = hurtboxInBand(target, Math.min(start, end), Math.max(start, end), y - 10, y + 10);
    if (contact) {
      hazard.touched = true;
      hits.push({ target, move: serpentHit, face: hazard.face, ...contact, color: hazard.color, attempt: hazard.attempt, owner: hazard.owner });
    }
  }
  return hazard.phase !== 'fire' || hazard.phaseTime < .31;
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
      thread.y = target.y - 81;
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

function movePortal(portal, target, dt, hits) {
  const before = portal.age;
  portal.age += dt;
  if (portal.age < portalWarmup || portal.touched || before >= portalWarmup + portalActive) return;
  if (before < portalWarmup) playSound('rift');
  const contact = hurtboxInBand(target, portal.x - portal.radius, portal.x + portal.radius, floor - 51, floor + 3);
  if (!contact) return;
  portal.touched = true;
  hits.push({ target, move: portalHit, face: portal.face, ...contact, color: portal.color, attempt: portal.attempt, owner: portal.owner });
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
      const contact = !hazard.wait && hurtboxInBand(target, hazard.x - hazard.radius, hazard.x + hazard.radius,
        floor - 53, floor + 3);
      if (contact) {
        hits.push({ target, move: cloudHit, face: hazard.face, ...contact, color: hazard.color, attempt: hazard.attempt, owner: hazard.owner });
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
    const contact = hurtboxInBand(target, hazard.x - 31, hazard.x + 31, floor - 49, floor + 3);
    if (!contact) return true;
    hits.push({ target, move: summonHit, face, ...contact, color: hazard.color, attempt: hazard.attempt, owner: hazard.owner });
    return false;
  });
}

function applyHit({ target, move, face, x, y, color, source, strike, released, owner, thread, attempt = strike?.attempt }) {
  if (activeThrow || !target.hp || target.downed) return;
  const pushOnly = move.pushDistance !== undefined;
  const recovering = target.breakoutPending || combatTime < target.escapeUntil;
  const evading = !move.throw && move.level !== 'low' && target.backstep > .071;
  if (!pushOnly && (recovering || evading)) {
    if (strike) strike.contactResult = recovering ? 'Окно для выхода' : 'Соперник уклонился';
    effects.push({ x, y, color: '#e1d6a2', life: .17, guard: true, face });
    battleTelemetry.contact(target, attempt, strike, recovering ? 'escape' : 'evade', 0, target.hp, target.hp, face);
    return;
  }
  if (move.pose === 'throw-grab' && !released) {
    startGrapple({ target, move, face, x, y, color, source, strike });
    return;
  }
  const guarded = !pushOnly && !move.throw && target.guard && target.face === -face &&
    (move.level !== 'low' || target.crouch) && (move.level !== 'overhead' || !target.crouch);
  const heavy = isHeavyStrike(move);
  if (strike) strike.contactResult = guarded ? 'Блок' : 'Попадание';
  const attacker = source ?? (owner === undefined ? null : fighters[owner]);
  const multiplier = !move.fixedDamage && rageActive(attacker) ? attacker.rageMove.damageMultiplier : 1;
  const damage = guarded ? (move.chip ?? (move.projectile ? 2 : 0)) :
    Math.min(move.seriesDamageLimit ?? Infinity, Math.round(move.damage * multiplier));
  const before = target.hp;
  if (!target.invulnerable) target.hp = Math.max(guarded || pushOnly ? 1 : 0, target.hp - damage);
  const hpAfterDamage = target.hp;
  const dealt = target.invulnerable ? damage : before - hpAfterDamage;
  if (!guarded && target.rageMove && !rageActive(target)) {
    target.rageCharge = Math.min(target.rageMove.damageThreshold, target.rageCharge + dealt);
  }
  const restored = !target.hp && target.model.reviveHealth && !revived[target.index];
  if (restored) {
    revived[target.index] = true;
    target.hp = target.model.reviveHealth;
    showLines([[target.index, 'Артефакт возрождения']], 1.6);
    effects.push({ x: target.x, y: target.y - 63, color: '#b3edd0', life: .64, guard: false, face, revive: true });
    playSound('revive');
  }
  if (pushOnly) {
    const edge = face > 0 ? stageBounds.right : stageBounds.left;
    const room = Math.max(0, (edge - target.x) * face);
    const distance = Math.min(move.pushDistance, room);
    target.knock = face * distance * pushImpulsePerUnit;
    battleTelemetry.contact(target, attempt, strike, 'hit', dealt, before, hpAfterDamage, face);
    return;
  }
  let pressureEnds = false;
  if (!guarded && !thread && !(strike?.depth > 1)) {
    const previous = target.pressure;
    const hits = previous && combatTime - previous.time <= pressureInterval ? previous.hits + 1 : 1;
    pressureEnds = hits >= 3;
    target.pressure = { hits, time: combatTime };
  }
  if (!guarded && (pressureEnds || move.finisher || released)) openRecoveryWindow(target);
  if (strike && !guarded) {
    strike.dealt += dealt;
    strike.connected = !pressureEnds;
    if (strike.routes.length && strike.connected) {
      strike.linkTarget = target;
      strike.followUpUntil = strike.elapsed + seriesLinkWindow;
    }
    if (strike.depth > 1 && !restored) {
      showLines([[source.index, strike.combo.name + ' · ' + strike.depth +
        (strike.depth > 4 ? ' ударов' : ' удара') + (target.invulnerable ? '' : ' · ' + strike.dealt + ' HP')]], .88);
    } else if (strike.ability?.hitLines?.[target.model.id] && !restored) {
      showLines([[source.index, strike.ability.hitLines[target.model.id]]], .95);
    }
  }
  battleTelemetry.contact(target, attempt, strike, guarded ? 'block' : 'hit', dealt, before, hpAfterDamage, face);
  if (strike?.completedRoute) battleTelemetry.finishSeries(strike, source.index);
  target.flash = .12;
  const airborne = !grounded(target);
  const reaction = guarded ? 'guard' : move.grip ? 'grabbed' : move.knockdown ? 'trip' : move.launch || airborne ? 'launch' : 'body';
  const reactionLength = move.grip ? .38 : move.finisher ? .29 : .23;
  const disoriented = Boolean(!guarded && !restored && target.hp && move.lightDisorientation);
  target.reaction = {
    kind: reaction, age: 0, length: guarded ? .125 : move.hazard ? .095 : reactionLength,
    from: face, finisher: guarded ? 0 : move.finisher, disoriented
  };
  if (move.hazard) {
    if (!guarded && move.force) target.knock = face * move.force;
  } else {
    const linking = strike?.linkTarget && !source.exhausted && source.stamina >= seriesEnergy[strike.depth + 1];
    const pinned = face > 0 ? stageBounds.right - target.x < 32 : target.x - stageBounds.left < 32;
    target.knock = face * move.force * (guarded ? .34 : linking ? .52 : 1);
    const hitStun = move.hitStun ?? (move.finisher ? .20 : heavy ? .165 : .12);
    target.stun = guarded ? .078 : move.knockdown ? .37 : move.launch ? .285 :
      pressureEnds ? .073 : strike?.depth > 1 ? .155 : Math.min(hitStun, move.grip ? .34 : .20);
    if (disoriented && !pressureEnds) target.stun = Math.max(target.stun, move.lightDisorientation);
    target.guardStun = guarded;
    if (source && pinned && !linking) source.knock = -face * (pressureEnds ? 325 : guarded ? 164 : 224);
    target.strike = null;
    discardComboBuffer(target);
    target.backstep = 0;
    if (!guarded) target.takeoff = 0;
    if (!guarded && (move.launch || move.knockdown)) {
      if (target.anchorBind) target.anchorBind.pull = 0;
      target.vy = -(move.launch ?? 205);
      target.roll = 0;
      target.airX = face * (move.throwSpeed ?? (move.knockdown ? 84 : clamp(move.force * .68, 115, 215)));
      target.crouch = false;
      target.jumping = false;
      target.landing = 0;
    }
    hitStop = Math.max(hitStop, guarded || move.visual === 'hiccup' ? .024 : heavy ? .068 : .037);
    shake = guarded ? 2 : heavy ? 7 : 3;
  }
  if (thread && !guarded && target.hp && !target.anchorBind) {
    thread.bound = true;
    thread.life = bindAnchor(target, attacker, face) + .13;
    showLines([[target.index, 'Под гипнозом']], anchorHypnosis);
  }
  effects.push({ x, y, color: guarded ? '#d5efec' : color, life: .22, guard: guarded, face, pulse: Boolean(move.visual) });
  playSound(guarded ? (target.crouch ? 'blockLow' : 'block') : move.knockdown ? 'trip' :
    move.launch ? 'launcher' : move.pose === 'headbutt' ? 'headbutt' : heavy ? 'heavy' : 'light');
  if (!guarded && !move.hazard) playFighterReaction(target, reaction, strike?.depth ?? 1);
}

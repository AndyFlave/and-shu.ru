'use strict';

const edTeaDuration = 4.5;
const edRopeTick = { damage: 2, fixedDamage: true, damageOnly: true, nonlethal: true };
const bikeObstacleHit = { damage: 5, force: 190, level: 'low', knockdown: true, chip: 0 };

function edTeaActive(fighter) {
  return Boolean(fighter?.teaUntil && fighter.teaUntil > combatTime);
}

function edPower(fighter) {
  return edTeaActive(fighter) ? 1.22 : 1;
}

function edSpeed(fighter) {
  const tea = edTeaActive(fighter) ? 1.12 : 1;
  const wedding = fighter?.weddingUntil && fighter.weddingUntil > combatTime ? .75 : 1;
  return tea * wedding;
}

function combatComboAvailable(fighter, route) {
  return kosyakComboAvailable(fighter, route) && (!route.teaOnly || edTeaActive(fighter)) && potComboAvailable(fighter, route);
}

function edStartMove(fighter, move) {
  if (move.staminaCost) spendStamina(fighter, move.staminaCost, 'ability');
  return edMoveTiming(fighter, move);
}

function edMoveTiming(fighter, move) {
  return edTeaActive(fighter) ? { ...move, startup: move.startup * .88, recovery: move.recovery * .90 } : move;
}

function edPrepareAbility(fighter, move) {
  if (move.pose === 'bike-ram' && fighter.ropeFollowUntil && fighter.ropeFollowUntil > combatTime) {
    return { ...move, startup: .16, active: .23, recovery: .28, edProneFollow: true };
  }
  return move;
}

function advanceEdState(fighter) {
  if (fighter.teaUntil && fighter.teaUntil <= combatTime) {
    fighter.teaUntil = 0;
    fighter.forgotUntil = combatTime + .45;
    showLines([[fighter.index, 'Что это было?..']], .60);
  }
}

function edDrinkTea(fighter) {
  fighter.teaUntil = combatTime + edTeaDuration;
  showLines([[fighter.index, 'Я… кажется, понял…']], 1.15);
  playSound('rage');
}

function startEdGrapple(hit) {
  const { source, target, strike, move } = hit;
  const wedding = move.edGrapple === 'wedding';
  strike.contactResult = 'Захват';
  if (target.strike) battleTelemetry.finishSeries(target.strike, target.index);
  target.strike = target.reaction = null;
  if (target.anchorBind) target.anchorBind.pull = 0;
  for (const fighter of [source, target]) {
    clearCombatBuffer(fighter);
    fighter.guard = fighter.crouch = fighter.walking = fighter.running = false;
    fighter.knock = fighter.vy = fighter.airX = fighter.takeoff = 0;
  }
  activeThrow = { hit, style: { time: wedding ? 1.64 : .69 }, elapsed: 0, edGrapple: true,
    sourceX: source.x, targetX: target.x, wedding };
  advanceEdGrapple(activeThrow, 0);
  playSound('lock');
}

function advanceEdGrapple(grab, dt) {
  const { hit, wedding } = grab;
  const { source, target, strike, face, move } = hit;
  grab.elapsed = Math.min(grab.style.time, grab.elapsed + dt);
  const progress = grab.elapsed / grab.style.time;
  const gather = easeGrapple(progress / .36);
  const release = easeGrapple((progress - .64) / .36);
  const gap = standingBodyGap(source, target);
  const room = face > 0 ? stageBounds.right - grab.sourceX : grab.sourceX - stageBounds.left;
  const shift = wedding ? Math.min(42, Math.max(0, room - gap)) * gather : 0;
  source.x = clamp(grab.sourceX + face * shift, stageBounds.left, stageBounds.right);
  const near = clamp(source.x + face * gap, stageBounds.left, stageBounds.right);
  target.x = clamp(grab.targetX + (near - grab.targetX) * gather + face * release * (wedding ? 32 : 85),
    stageBounds.left, stageBounds.right);
  target.y = floor - (wedding ? 0 : 30 * Math.sin(Math.PI * release));
  source.throwFrame = { pose: wedding && progress > .72 ? 'wedding-return' :
    progress < .20 ? 'rope-cast' : 'rope-pull', angle: -.05 * gather, face };
  target.throwFrame = { pose: progress < .65 || wedding ? 'hit-back' : 'hit-air',
    angle: wedding ? .08 : -.36 * release, face: -face, held: true };
  if (progress < 1) return;
  source.throwFrame = target.throwFrame = null;
  target.y = floor;
  activeThrow = null;
  strike.elapsed = strike.move.startup + strike.move.active;
  if (wedding) target.weddingUntil = combatTime + 3;
  if (move.edGrapple === 'ropeEx') {
    target.edRope = { owner: source.index, attempt: strike.attempt, face, ticks: 3, next: combatTime + .50 };
  }
  applyHit({ ...hit, x: target.x, y: target.y - 100, released: true,
    move: { ...move, knockdown: !wedding, launch: wedding ? undefined : 220, throwSpeed: 115,
      disorientsOnBreakout: wedding } });
  if (!wedding && target.hp) {
    source.ropeFollowUntil = combatTime + .95;
    strike.elapsed = strike.move.startup + strike.move.active + Math.max(0, strike.move.recovery - .07);
  }
  if (wedding && target.hp) showLines([[target.index, 'После свадьбы · замедление']], 1.05);
}

function advanceEdRope(fighter, hits) {
  const rope = fighter.edRope;
  if (!rope || combatTime < rope.next) return;
  hits.push({ target: fighter, owner: rope.owner, attempt: rope.attempt, move: edRopeTick,
    face: rope.face, x: fighter.x, y: fighter.y - 78, color: '#b89264' });
  rope.next += .50;
  if (--rope.ticks === 0) fighter.edRope = null;
}

function spawnBikeObstacle(fighter, strike) {
  const x = clamp(fighter.x + strike.face * 91, stageBounds.left, stageBounds.right);
  hazards.push({ type: 'barBike', owner: fighter.index, x, y: floor, face: strike.face,
    life: 3, wait: .32, color: '#b08763', attempt: strike.attempt });
}

function moveBikeObstacle(hazard, target, dt, hits) {
  hazard.wait = Math.max(0, hazard.wait - dt);
  if (!hazard.wait && !hazard.touched && grounded(target) && !target.downed &&
      Math.abs(target.x - hazard.x) <= 68) {
    hazard.touched = true;
    hits.push({ target, move: bikeObstacleHit, owner: hazard.owner, attempt: hazard.attempt,
      face: Math.sign(target.x - hazard.x) || hazard.face, x: target.x, y: floor - 17, color: hazard.color });
  }
  return hazard.life > 0;
}

function edLaunchApples(fighter, strike) {
  const { face, move, attempt } = strike;
  const hand = posePoint(fighter, [.82, .43]);
  const start = hand?.x ?? fighter.x + face * 48;
  const y = hand?.y ?? fighter.y - move.projectileHeight * fighterScale;
  for (let index = 0; index < 3; index++) {
    const height = y + (index - 1) * 22;
    projectiles.push({ owner: fighter.index, x: start, start, end: start + face * move.projectileRange,
      releaseY: height, y: height, move: { ...move, projectile: move.projectile - index * 36 },
      color: '#dc6945', attempt, face, elapsed: 0, delay: index * .085, launched: false });
  }
  playSound('pick');
  showLines([[fighter.index, strike.ability.name]], .8);
}

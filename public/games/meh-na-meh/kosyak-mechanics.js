'use strict';

const beerBurstCost = 60;
const beerBurstDamage = 8;
const beerGeyserHit = { damage: 10, force: 135, launch: 360, level: 'low', chip: 0, hazard: true, beer: 35, visual: 'beer' };

function createBarState(model, variantIndex = 0) {
  const variant = model.barVariants?.[variantIndex] ?? model.barVariants?.[0];
  return variant ? { variant, furyUntil: 0, nameUntil: 0, armorReadyAt: 0, airBottles: 0 } : undefined;
}

function kosyakFury(fighter) {
  return Boolean(fighter?.bar && (fighter.bar.furyUntil > combatTime || fighter.bar.nameUntil > combatTime));
}

function kosyakPower(fighter) {
  return kosyakFury(fighter) ? 1.2 : 1;
}

function kosyakSpeed(fighter) {
  const speed = kosyakFury(fighter) ? 1.12 : 1;
  return speed * (1 - (fighter.beer ?? 0) / 500);
}

function kosyakCanAirBottle(fighter, move) {
  if (!move.airAllowed || !fighter.bar || !fighter.jumping) return false;
  return move.secondBottle ? fighter.bar.airBottles === 1 : !fighter.airSpent;
}

function kosyakComboAvailable(fighter, route) {
  return (!route.furyOnly || kosyakFury(fighter)) &&
    (!route.respectRoute || Boolean(fighter.bar && fighter.bar.nameUntil > combatTime));
}

function kosyakStartAttack(fighter, move) {
  if (!fighter.bar) return;
  if (move.respectRush) {
    fighter.bar.nameUntil = combatTime + 4;
    fighter.bar.armorReadyAt = combatTime;
    showLines([[fighter.index, 'Алексей Николаевич!']], .9);
    playSound('rage');
  }
  if (move.airAllowed && !grounded(fighter)) fighter.bar.airBottles++;
}

function kosyakArmor(fighter, move, guarded) {
  if (!kosyakFury(fighter) || guarded || !fighter.hp || !fighter.strike || move.throw || move.knockdown || move.launch ||
      move.damageOnly || move.interruptsSeries || combatTime < fighter.bar.armorReadyAt) return false;
  fighter.bar.armorReadyAt = combatTime + 3.2;
  showLines([[fighter.index, 'Броня дебошира']], .65);
  effects.push({ x: fighter.x, y: fighter.y - 90, life: .24, color: '#ffd08a', face: fighter.face, guard: true });
  playSound('block');
  return true;
}

function enterBarFury(fighter) {
  if (kosyakFury(fighter) || potMemoryActive(fighter)) return;
  fighter.bar.furyUntil = combatTime + fighter.bar.variant.fury;
  fighter.bar.armorReadyAt = combatTime;
  effects.push({ x: fighter.x, y: fighter.y - 78, life: .26, rageBurst: true, reach: 135, color: '#ffcb65' });
  showLines([[fighter.index, 'Мохнатый дебошир!']], .95);
  playSound('rage');
}

function kosyakAbilityEffect(fighter, strike, rival) {
  if (strike.move.spawn === 'kosyakGeyser') {
    hazards.push({ type: 'portal', hit: beerGeyserHit, owner: fighter.index, x: strike.portalX, y: floor,
      face: strike.face, life: .64, age: 0, radius: portalRadius, color: '#ffcb65', attempt: strike.attempt });
    playSound('mire');
  } else if (strike.move.spawn === 'kosyakShout' &&
      (rival.strike?.move.provocation || rival.model.provocativeCostume || rival.provocationUntil > combatTime)) {
    enterBarFury(fighter);
  }
}

function advanceKosyakState(fighter) {
  if (fighter.beer && combatTime >= fighter.beerUntil) fighter.beer = 0;
  if (fighter.bar && grounded(fighter)) fighter.bar.airBottles = 0;
}

function kosyakHitEffects(target, attacker, move, strike) {
  if (!attacker?.bar || !target.hp) return;
  if (move.beer && !potMemoryActive(target)) {
    const before = target.beer ?? 0;
    target.beer = Math.min(100, before + Math.round(move.beer * attacker.bar.variant.pour));
    target.beerUntil = combatTime + 6;
    if (before < 100 && target.beer === 100) enterBarFury(attacker);
  }
  if (move.beerBurst && target.beer >= beerBurstCost) {
    target.beer -= beerBurstCost;
    effects.push({ x: target.x, y: target.y - 90, life: .24, color: '#ffbd44', swampSplash: true });
    playSound('mire');
  }
  if (move.respectRush && strike?.connected) {
    const route = attacker.model.combos.find(combo => combo.respectRoute);
    for (const key of route.input.slice(1)) bufferAttack(attacker, { key });
  }
}

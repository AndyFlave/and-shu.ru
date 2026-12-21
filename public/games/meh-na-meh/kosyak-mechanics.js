'use strict';

const drunkBuffs = ['Урон', 'Скорость', 'Защита'];
const drunkThreshold = 70;
const puddleDuration = .95;
const puddleHit = { damage: 4, force: 128, level: 'low', knockdown: true, hazard: true, chip: 0 };
const bottleBleedHit = { damage: 2, damageOnly: true, fixedDamage: true, nonlethal: true };

function createDrunkState(model, variantIndex = 0) {
  const variant = model.drunkVariants?.[variantIndex] ?? model.drunkVariants?.[0];
  if (!variant) return undefined;
  return { variant, meter: variant.initial, buff: null, furyUntil: 0, nameUntil: 0,
    armorReadyAt: 0, mishapReadyAt: 0, puddleUntil: 0, airBottles: 0 };
}

function changeDrunkMeter(fighter, amount) {
  const drunk = fighter?.drunk;
  if (!drunk) return;
  if (amount > 0 && potMemoryActive(fighter)) return;
  const before = drunk.meter;
  drunk.meter = clamp(roundHealth(before + amount), 0, 100);
  if (drunk.meter >= drunkThreshold && (before < drunkThreshold || amount >= 25 || !drunk.buff)) {
    drunk.buff = drunkBuffs[Math.floor(Math.random() * drunkBuffs.length)];
  } else if (drunk.meter < drunkThreshold) drunk.buff = null;
}

function kosyakFury(fighter) {
  return Boolean(fighter?.drunk && (fighter.drunk.furyUntil > combatTime || fighter.drunk.nameUntil > combatTime));
}

function kosyakPower(fighter) {
  const drunk = fighter?.drunk;
  if (!drunk) return 1;
  const intoxication = drunk.meter >= drunkThreshold ? 1.18 : drunk.meter >= 35 ? 1.07 : .90;
  const fury = kosyakFury(fighter) ? 1 + .26 * drunk.variant.fury : 1;
  return drunk.variant.damage * intoxication * fury * (drunk.buff === 'Урон' ? 1.08 : 1);
}

function kosyakSpeed(fighter) {
  const drunk = fighter?.drunk;
  if (!drunk) return 1;
  return (drunk.meter >= drunkThreshold ? 1.14 : drunk.meter >= 35 ? 1.05 : .92) *
    (kosyakFury(fighter) ? 1 + .18 * drunk.variant.fury : 1) * (drunk.buff === 'Скорость' ? 1.08 : 1);
}

function kosyakInPuddle(fighter) {
  return Boolean(fighter?.drunk && fighter.drunk.puddleUntil > combatTime && fighter.downed);
}

function kosyakIncomingDamage(fighter, move) {
  if (!fighter.drunk || move.fixedDamage) return 1;
  return fighter.drunk.variant.defense * (fighter.drunk.buff === 'Защита' ? .85 : 1) *
    (kosyakInPuddle(fighter) && move.level === 'low' ? .15 : 1);
}

function kosyakCanPay(fighter, move) {
  return !move.meterCost || Boolean(fighter.drunk && fighter.drunk.meter >= move.meterCost);
}

function kosyakCanAirBottle(fighter, move) {
  return Boolean(move.airAllowed && fighter.drunk && fighter.jumping &&
    (!fighter.airSpent || (move.meterCost && fighter.drunk.airBottles === 1)));
}

function kosyakComboAvailable(fighter, route) {
  return (!route.furyOnly || kosyakFury(fighter)) &&
    (!route.respectRoute || Boolean(fighter.drunk && fighter.drunk.nameUntil > combatTime));
}

function kosyakStartAttack(fighter, move, depth) {
  if (!fighter.drunk) return move;
  const { drunk } = fighter;
  if (move.meterCost) changeDrunkMeter(fighter, -move.meterCost);
  if (move.respectRush) {
    drunk.nameUntil = combatTime + 4;
    drunk.armorReadyAt = combatTime;
    showLines([[fighter.index, 'Алексей Николаевич!']], .9);
    playSound('rage');
  }
  if (move.airAllowed && !grounded(fighter)) drunk.airBottles++;
  let mishap = false;
  if (depth === 1 && drunk.meter >= drunkThreshold && !move.spawn &&
      combatTime >= drunk.mishapReadyAt && Math.random() < drunk.variant.selfHitChance) {
    drunk.mishapReadyAt = combatTime + 2.4;
    drunk.mishapUntil = combatTime + .105;
    mishap = true;
    const before = fighter.hp;
    if (!fighter.invulnerable) fighter.hp = roundHealth(Math.max(1, before - 3.6));
    battleTelemetry.selfDamage(fighter, before);
    effects.push({ x: fighter.x, y: fighter.y - 118, color: '#ffc16b', face: -fighter.face, life: .24, pulse: true });
    showLines([[fighter.index, 'Ой, сам себя!']], .65);
    playSound('light');
  }
  const timing = drunk.meter < 35 && !kosyakFury(fighter) ? 1.09 : kosyakFury(fighter) ? .89 : .97;
  return { ...move, startup: move.startup * timing + (mishap ? .105 : 0), recovery: move.recovery * timing };
}

function kosyakArmor(fighter, move, guarded) {
  const drunk = fighter.drunk;
  if (!drunk || guarded || !fighter.hp || !fighter.strike || move.throw || move.knockdown || move.launch ||
      move.damageOnly || move.interruptsSeries || combatTime < drunk.armorReadyAt ||
      (drunk.meter < drunkThreshold && drunk.nameUntil <= combatTime)) return false;
  drunk.armorReadyAt = combatTime + 3.2;
  showLines([[fighter.index, 'Пьяная броня']], .65);
  effects.push({ x: fighter.x, y: fighter.y - 90, life: .24, color: '#ffd08a', face: fighter.face, guard: true });
  playSound('block');
  return true;
}

function spawnKosyakPuddle(fighter, strike) {
  if (!fighter.drunk) return;
  fighter.drunk.puddleUntil = combatTime + puddleDuration;
  fighter.y = floor;
  fighter.vy = fighter.airX = fighter.knock = 0;
  fighter.jumping = fighter.crouch = fighter.guard = false;
  setProne(fighter, puddleDuration);
  hazards.push({ type: 'beerPuddle', owner: fighter.index, x: fighter.x + strike.face * 32,
    y: floor, face: strike.face, life: 3.2, age: 0, color: '#d3953d', radius: 105, attempt: strike.attempt });
  playSound('mire');
}

function kosyakAbilityEffect(fighter, strike, rival) {
  switch (strike.move.spawn) {
    case 'kosyakDrink':
      changeDrunkMeter(fighter, 32);
      playSound('mire');
      showLines([[fighter.index, 'Ещё глоток']], .65);
      break;
    case 'kosyakShout':
      playSound('rage');
      if (rival.strike?.move.provocation || rival.model.provocativeCostume || rival.provocationUntil > combatTime) {
        fighter.drunk.furyUntil = combatTime + 4 * fighter.drunk.variant.fury;
        changeDrunkMeter(fighter, 18);
        showLines([[fighter.index, 'ВЫКЛЮЧИТЕ ПОРНО! · ЯРОСТЬ']], .95);
      } else showLines([[fighter.index, 'Выключите порно!']], .8);
      break;
    case 'kosyakPuddle':
      spawnKosyakPuddle(fighter, strike);
      break;
  }
}

function advanceKosyakState(fighter) {
  if (!fighter.drunk) return;
  const drunk = fighter.drunk;
  if (grounded(fighter)) drunk.airBottles = 0;
  if (!kosyakInPuddle(fighter) || fighter.stun) return;
  const next = fighter.buffer[0];
  if (next?.ability?.move.pose !== 'bottle-swing') return;
  fighter.buffer.shift();
  if (!kosyakCanPay(fighter, next.ability.move)) return;
  drunk.puddleUntil = 0;
  fighter.downed = fighter.landing = 0;
  if (fighter.strike) battleTelemetry.finishSeries(fighter.strike, fighter.index);
  startStrike(fighter, { ...next.ability.move, pose: 'bottle-rise', startup: .105, height: 45, band: 38,
    hitsProne: true, reach: 120, airAllowed: false }, { ability: next.ability, key: next.key });
}

function moveBeerPuddle(hazard, target, dt, hits) {
  hazard.age += dt;
  if (hazard.life > 0 && !hazard.slipped && hazard.age >= .16 && grounded(target) && !target.downed &&
      Math.abs(target.x - hazard.x) <= hazard.radius) {
    hazard.slipped = true;
    hits.push({ target, move: puddleHit, owner: hazard.owner, face: Math.sign(target.x - hazard.x) || hazard.face,
      x: target.x, y: floor - 8, color: hazard.color, attempt: hazard.attempt });
  }
  return hazard.life > 0;
}

function kosyakHitEffects(target, attacker, move, strike, attempt, face, dealt) {
  changeDrunkMeter(target, dealt * .45);
  changeDrunkMeter(attacker, dealt * .26);
  if (move.bleed && target.hp) {
    target.bottleBleed = { owner: attacker.index, attempt, face, next: combatTime + .42, ticks: 3 };
    effects.push({ x: target.x, y: target.y - 104, life: .32, color: '#d7e3b1', face, bottleShards: true });
  }
  if (move.hangover && target.hp) {
    target.hangoverUntil = combatTime + 1.15;
    showLines([[target.index, 'Ик…!']], .8);
    playSound('hiccup');
  }
  if (move.puddleOnHit && attacker?.drunk && strike) spawnKosyakPuddle(attacker, strike);
  if (move.respectRush && strike?.connected) {
    const route = attacker.model.combos.find(combo => combo.respectRoute);
    for (const key of route.input.slice(1)) bufferAttack(attacker, { key });
  }
}

function advanceBottleBleed(fighter, hits) {
  const bleed = fighter.bottleBleed;
  if (!bleed || combatTime < bleed.next) return;
  hits.push({ target: fighter, move: bottleBleedHit, owner: bleed.owner, attempt: bleed.attempt,
    face: bleed.face, x: fighter.x, y: fighter.y - 60, color: '#bc5342' });
  bleed.next += .42;
  if (--bleed.ticks === 0) fighter.bottleBleed = null;
}

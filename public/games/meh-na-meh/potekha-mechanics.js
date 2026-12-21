'use strict';

const potCancelEnergy = 12;
const potChainCap = 42;
const potMemoryRange = 330;
const potCounterRange = 158;
const potCounterMove = { pose: 'spin-ground-5', potKick: 'ground', startup: .16, active: .115, recovery: .31,
  reach: 145, reachLimb: 'fixed', height: 135, band: 24, damage: 20, force: 290, travel: 34,
  knockdown: true, visual: 'spinKick', finisher: 3 };
const potSuppressedSpawns = new Set(['rage','edTea','kosyakDrink','kosyakShout','potBan']);

function potRageActive(fighter) {
  return Boolean(fighter?.potRageUntil && fighter.potRageUntil > combatTime);
}

function potMemoryActive(fighter) {
  return Boolean(fighter?.potMemoryUntil && fighter.potMemoryUntil > combatTime);
}

function potTauntActive(fighter) {
  return Boolean(fighter?.potTauntUntil && fighter.potTauntUntil > combatTime);
}

function potMusicBanned(fighter) {
  return Boolean(fighter?.potMusicUntil && fighter.potMusicUntil > combatTime);
}

function potAbilityAvailable(fighter, move) {
  return !(move.potRap && potMusicBanned(fighter)) &&
    !(potMemoryActive(fighter) && (potSuppressedSpawns.has(move.spawn) || move.respectRush));
}

function potLightBuild(model) {
  return model.weightKg * (175 / model.heightCm) ** 2 < 78;
}

function potPower(fighter, move, target) {
  return (potRageActive(fighter) ? 1.18 : 1) * (move?.potSlap && target?.model && potLightBuild(target.model) ? 1.25 : 1);
}

function potSpeed(fighter) {
  return potRageActive(fighter) ? 1.10 : 1;
}

function potIncomingDamage(target, move) {
  return potTauntActive(target) && !move.fixedDamage ? .60 : 1;
}

function potComboAvailable(fighter, route) {
  return !route.potMemoryOnly || Boolean(fighter.potMemoryFollowUntil && fighter.potMemoryFollowUntil > combatTime);
}

function potForget(target) {
  if (target.drunk) {
    changeDrunkMeter(target, -target.drunk.meter);
    target.drunk.furyUntil = target.drunk.nameUntil = 0;
  }
  target.rageCharge = target.rageUntil = target.teaUntil = target.potRageUntil = target.potTauntUntil = 0;
  target.potMemoryUntil = combatTime + 1;
  if (target.reaction?.disoriented && !target.downed && grounded(target)) {
    target.stun = 0;
    target.reaction = null;
    target.guardStun = false;
  }
}

function potAbilityEffect(fighter, strike, rival) {
  const { move, face, attempt } = strike;
  if (move.spawn === 'potMemory') {
    const gap = (rival.x - fighter.x) * face;
    const reached = gap > 0 && gap <= potMemoryRange && grounded(rival) && !rival.downed &&
      !rival.wetRitual && !rival.backstep && (rival.escapeUntil ?? 0) <= combatTime;
    const guarded = reached && rival.guard && rival.face === -face;
    if (reached && !guarded) {
      potForget(rival);
      fighter.potMemoryFollowUntil = combatTime + 2.4;
      showLines([[fighter.index, 'А ты кто?'], [rival.index, 'Провал памяти']], 1);
    } else showLines([[fighter.index, 'А ты кто?']], .72);
    if (reached) battleTelemetry.contact(rival, attempt, strike, guarded ? 'block' : 'hit', 0, rival.hp, rival.hp, face);
    effects.push({ x: fighter.x, y: fighter.y - 113, face, color: '#b7d9ec', life: .35, potMemoryWave: true });
    playSound('potForget');
  } else if (move.spawn === 'potTaunt') {
    fighter.potTauntUntil = combatTime + .95;
    showLines([[fighter.index, 'Ириска есть?']], 1);
    playSound('pick');
  } else if (move.spawn === 'potBan') {
    fighter.potRageUntil = combatTime + 4;
    fighter.potMusicUntil = combatTime + 5.5;
    showLines([[fighter.index, 'НАСТЯ НЕ ДАЁТ!']], .95);
    effects.push({ x:fighter.x, y:fighter.y-150* fighterScale, face:-face, life:.55, potHeadphones:true });
    playSound('potSnatch');
    playFighterReaction(fighter, 'rage', 1);
  }
}

function potChargeArmor(target, move, guarded) {
  const strike = target.strike;
  if (!strike?.move?.potRap || strike.potArmorUsed || guarded || !target.hp ||
      strikePhase(strike) !== 'startup' || move.throw || move.knockdown || move.launch ||
      move.damageOnly || move.interruptsSeries || move.hazard) return false;
  strike.potArmorUsed = true;
  showLines([[target.index, 'Броня рывка']], .58);
  effects.push({ x: target.x, y: target.y - 91, life: .24, color: '#b8dcf4', face: target.face, guard: true });
  playSound('block');
  return true;
}

function potCounterTaunt(target, attacker, move, strike, guarded) {
  if (!potTauntActive(target) || guarded || !attacker || !strike || !target.hp ||
      move.throw || move.damageOnly || move.hazard || move.projectile || !grounded(target) ||
      !grounded(attacker) || Math.abs(target.x - attacker.x) > potCounterRange) return false;
  target.potTauntUntil = 0;
  if (target.strike) battleTelemetry.finishSeries(target.strike, target.index);
  clearCombatBuffer(target);
  target.crouch = false;
  target.face = Math.sign(attacker.x - target.x) || target.face;
  startStrike(target, potCounterMove, { key:'potCounter' });
  showLines([[target.index,'ЗА ИРИСКУ!']], .95);
  return true;
}

function potAirSpinMotion(fighter, move) {
  if (!fighter.jumping || fighter.airSpent || floor - fighter.y < 24) return null;
  const height = floor - fighter.y;
  const remaining = (Math.sqrt(fighter.vy ** 2 + 2 * jumpGravity * height) - fighter.vy) / jumpGravity;
  if (remaining < .14) return null;
  return {
    startup: Math.min(move.startup, Math.max(.105, remaining - .065)),
    flight: { airX: fighter.face * 415, airSpent: true, roll: 0 }
  };
}

function advancePotRap(strike) {
  if (!strike.move.potRap) return;
  const beat = strike.potBeat ?? 0;
  if (beat >= 4 || strike.elapsed < beat * .11) return;
  strike.potBeat = beat + 1;
  playSound(beat % 2 ? 'potBeatSnare' : 'potBeatKick');
}

function tryPotCancel(fighter, rival) {
  const strike = fighter.strike;
  const attack = fighter.buffer[0];
  if (!strike?.connected || !attack?.ability || !rival.stun || rival.breakoutPending ||
      fighter.exhausted || fighter.stamina < potCancelEnergy || !potAbilityAvailable(fighter, attack.ability.move)) return false;
  const chargeToSpin = strike.move.potRap && attack.ability.move.potKick === 'ground';
  const spinToSlap = strike.move.potLinkSetup && attack.ability.move.potSlap;
  if ((!chargeToSpin && !spinToSlap) || !grounded(rival) || !grounded(fighter)) return false;
  if (strike.elapsed < strike.move.startup + .035) return false;
  const previousDamage = (strike.potChainStart ?? 0) + strike.dealt;
  fighter.buffer.shift();
  spendStamina(fighter, potCancelEnergy, 'ability');
  const move = { ...attack.ability.move, startup: chargeToSpin ? .19 : .115,
    seriesDamageLimit: Math.max(0, Math.floor((potChainCap - previousDamage) / damageScale)),
    potLink: true, ...(chargeToSpin ? { knockdown:false, force:90, hitStun:.29, level:'mid', potLinkSetup:true }
      : { knockdown:true, finisher:5 }) };
  const drift = rival.knock * -Math.expm1(-knockDecay * move.startup) / knockDecay;
  const targetX = clamp(rival.x + drift, stageBounds.left, stageBounds.right);
  move.travel = clamp((targetX - fighter.x) * strike.face - standingBodyGap(fighter,rival), 0, 105);
  rival.stun = Math.max(rival.stun, move.startup + move.active);
  battleTelemetry.finishSeries(strike, fighter.index);
  startStrike(fighter, move, { ability: attack.ability, key: attack.key });
  fighter.strike.potChainStart = previousDamage;
  fighter.strike.comboTarget = rival;
  return true;
}

'use strict';

const botAttackKeys = ['highPunch','lowPunch','highKick','lowKick','headbutt'];
const botComboCost = [0,0,12,28,48,72];
const botComboDamageScale = [1,.83,.70,.61,.52];
const botStyles = {
  pressure: { spacing: .73, reserve: 32, reaction: .105, risk: 1.08, retreat: .42 },
  neutral: { spacing: .83, reserve: 38, reaction: .123, risk: 1, retreat: .59 },
  spacing: { spacing: .92, reserve: 44, reaction: .135, risk: .94, retreat: .73 }
};

function createFightingBot(style, random) {
  const profile = botStyles[style] ?? botStyles.neutral;
  return {
    profile, random, nextAction: .12 + random()*.16, nextDash: 0, nextJump: 0,
    nextJumpAttack: 1.8, nextAirProbe: 0,
    nextSummon: 0, lastSummon: null, threat: null, threatReady: 0, sentLink: null, route: null,
    attacks: [], combos: [], seenThreats: [], guards: [], lastGuardedStrike: null
  };
}

function rememberBotChoice(history, id, family, time) {
  history.push({ id, family, time });
  if (history.length > 10) history.shift();
}

function botRepetition(history, id, family, time) {
  const recent = history.filter(choice => time - choice.time < 3.2);
  const repeats = recent.filter(choice => choice.id === id).length;
  const similar = recent.filter(choice => choice.family === family).length;
  return Math.min(15, repeats * 3.2 + (recent.at(-1)?.id === id ? 4.5 : 0) + Math.max(0, similar - 1) * 1.15);
}

function botComboValue(view, route, depth, dealt) {
  const cost = botComboCost[route.input.length] - botComboCost[depth];
  if (view.exhausted || cost>view.energy) return -Infinity;
  let damage = dealt;
  for (let index=depth;index<route.input.length;index++) {
    const key = route.input[index];
    const base = view.attacks[key === 'backHighKick' ? 'highKick' : key]?.damage ?? 8;
    const finish = index===route.input.length-1 ? route.finish?.damage : undefined;
    const assist = view.assistDamage[route.catSteps?.[index+1]];
    const scaled=Math.round((finish??assist??base)*botComboDamageScale[index]);
    damage += Math.round(scaled*view.damageMultiplier)*.9;
  }
  const followUp=route.finish?.swampFollowUp ? 5.4 : 0;
  const extra=Math.max(0,Math.min((route.damageLimit??38)*.9,damage+followUp)-dealt);
  const lethal = extra>=view.rivalHp ? 14 : 0;
  const ender = route.finish?.launch || route.finish?.knockdown ? 2 : 0;
  const efficiency = Math.max(.085,.20-view.energy*.0012);
  return Math.min(extra,view.rivalHp)+lethal+ender-cost*efficiency;
}

function botFollowUp(bot, view) {
  const { strike } = view;
  if (!strike?.confirmed || !strike.routes.length || strike.token===bot.sentLink || view.queued) return null;
  const candidates = strike.routes
    .map(route=>({
      route,
      value:botComboValue(view,route,strike.depth,strike.damage) -
        botRepetition(bot.combos,route.name,route.input.length,view.time) * .68
    }))
    .filter(option=>Number.isFinite(option.value))
    .sort((a,b)=>b.value-a.value);
  const option = candidates.find(({route})=>route===bot.route) ?? candidates[0];
  if (!option) return null;
  bot.route = option.route;
  bot.sentLink = strike.token;
  if (strike.depth === 1) rememberBotChoice(bot.combos, option.route.name, option.route.input.length, view.time);
  return {keys:[option.route.input[strike.depth]]};
}

function botDefend(bot, view) {
  const { threat,time,gap,room,energy,canGuard,ready,raging } = view;
  if (threat?.token!==bot.threat) {
    const continuous=threat && threat.kind && threat.kind===bot.threatKind;
    bot.threat=threat?.token;
    bot.threatKind=threat?.kind;
    const repetition = threat?.kind ? botRepetition(bot.seenThreats,threat.kind,threat.level,time) : 0;
    if (!continuous) {
      bot.threatSeenAt=time;
      bot.threatReady=time+Math.max(.055,bot.profile.reaction+bot.random()*.045-repetition*.003);
    }
    if (threat?.kind) rememberBotChoice(bot.seenThreats,threat.kind,threat.level,time);
  }
  if (view.airCover && canGuard && !raging && !threat?.unblockable &&
      (!threat || threat.eta <= .18)) {
    return {block:true,down:threat?.level==='low',cancel:true};
  }
  if (threat?.airborne && threat.eta<=.15 && canGuard && !raging && !threat.unblockable) {
    return {block:true,cancel:true};
  }
  if (threat?.kind==='cloud' && threat.eta<=.105 && canGuard && !raging) {
    return {block:true,down:true,cancel:true};
  }
  if (!threat || threat.eta>.20) return null;
  if (time<bot.threatReady) {
    return canGuard && !raging && !threat.unblockable && threat.eta<=.075 && time>=bot.threatSeenAt+.055
      ? {block:true,down:threat.level==='low',cancel:true} : null;
  }
  const canDash=ready && !view.wetAnchored && room>65 && energy>=24 && time>=bot.nextDash;
  const canJump=ready && !view.wetAnchored && time>=bot.nextJump && threat.eta>.08;
  const spaceDodge=canDash && threat.projectile &&
    threat.eta>.11 && room>=95 && gap>=115 && bot.random()<bot.profile.retreat*.24;
  if (canDash && threat.level!=='low' && (threat.unblockable || raging || spaceDodge)) {
    bot.nextDash=time+.48;
    return {backstep:true,cancel:true};
  }
  if (canGuard && !raging && !threat.unblockable) return {block:true,down:threat.level==='low',cancel:true};
  if (canJump && (threat.unblockable || (threat.level==='low' && (raging || threat.projectile && bot.random()<.54)))) {
    bot.nextJump=time+.7;
    return {keys:[room<75?'forward':'back','up'],spacing:0,cancel:true};
  }
  return null;
}

function botJump(bot, view, direction, escape=null) {
  bot.nextJump=view.time+1.25;
  bot.nextAction=view.time+.36;
  bot.escapeJump=escape;
  bot.crossingFrom=escape==='corner' ? view.rivalSide : 0;
  return {keys:direction ? [direction,'up'] : ['up'],spacing:0,cancel:true};
}

function botAttackScore(view, bot, move, guardPattern) {
  const { gap,rivalGuard,rivalCrouch,rivalRecovery,rivalAir,rivalHp,rivalStun } = view;
  const approximate = move.contactTime===undefined &&
    (gap<move.min || gap>move.max || (move.groundOnly && rivalAir) || (move.level==='high' && rivalCrouch));
  if (move.willWhiff || move.contactTime===null || approximate) return -Infinity;
  const startup=move.startup+(move.commandTime??0);
  const delay=move.contactTime??startup+move.travelTime;
  const punish=delay<=Math.max(rivalRecovery,rivalStun);
  const covered=rivalGuard && !move.unblockable && (move.level!=='low'||rivalCrouch) && (move.level!=='overhead'||!rivalCrouch);
  const interruptionCost=move.interruption
    ? (move.interruption.damage+7)*(move.interruption.closing?1:.55)*
      Math.min(1,Math.max(0,(move.interruption.lead-.025)/.12))/bot.profile.risk : 0;
  if (move.rage) {
    if (gap<109 || view.threat?.eta<=.32 || view.rivalRecovery>.28 && gap<154) return -Infinity;
    return 17-Math.max(0,gap-300)*.018-interruptionCost;
  }
  const reachCost=Math.max(0,gap-move.max*.78)*.10;
  const flightRisk=move.landingCommitment && !punish ? Math.max(0,delay-startup)*32 : 0;
  const commitment=startup*36+move.recovery*13+move.travelTime*12+flightRisk;
  const combo=move.opener && !covered && !rivalAir && view.energy>=28 ? 7 : 0;
  const kill=move.damage>=rivalHp && !covered ? 13 : 0;
  const utility=move.closesGap && gap>160 ? 10 : 0;
  const rangeSafety=move.ranged && gap>160 ? view.rivalApproaching ? 5 : 9 : 0;
  const spaceBonus=move.spaceTool && view.spaceRange && view.room>45 && gap>=view.spaceRange && !view.rivalApproaching ? 2 : 0;
  const wakeupSetup=view.rivalDown && move.preparesWakeup && !view.threat ? 3 : 0;
  const punishBonus=punish ? (move.contactTime!=null && delay+.016<=view.blockRecovery ? 19 : 10) : 0;
  const blockedPenalty=covered ? punish ? 6 : 14 : 0;
  if (move.reposition) {
    if (guardPattern && !rivalAir && !view.threat) return 7-interruptionCost;
    return view.room<100 || rivalRecovery>.22 ? 3-interruptionCost : -Infinity;
  }
  const mixesGuard = move.unblockable || (guardPattern==='standing' && move.level==='low') ||
    (guardPattern==='crouching' && move.level==='overhead');
  const mixUp = guardPattern && !punish ? (mixesGuard ? 12 : -7) - Math.max(0,startup-.115)*65 : 0;
  const variety=botRepetition(bot.attacks,move.id,move.family,view.time) * (kill ? .28 : punish ? .70 : 1);
  const signature=move.family==='special' && !covered ? 4 : 0;
  const controlOpportunity=move.anchorFollowUp && !covered && !move.interruption ? 5 : 0;
  return move.damage*bot.profile.risk+kill+combo+utility+rangeSafety+spaceBonus+wakeupSetup+punishBonus+move.value+signature
    +controlOpportunity-commitment-interruptionCost-reachCost-blockedPenalty-variety+mixUp+bot.random()*1.8;
}

function decideFightingBot(bot, view) {
  const strike=view.strike;
  if (!view.roomPressure) bot.cornerSince=undefined;
  else bot.cornerSince??=view.time;
  if (bot.crossingFrom && (view.ready || view.rivalSide!==bot.crossingFrom)) bot.crossingFrom=0;
  if (!view.inFlight) {
    bot.escapeJump=null;
    bot.jumpForDive=false;
    bot.jumpForSpin=false;
  }
  if (view.cloudExit && (view.threat?.kind==='cloud' || !view.threat || view.threat.eta>.16)) {
    if (view.cloudExit.walk) {
      return {walk:view.cloudExit.walk,run:view.cloudExit.walk>0 && !view.exhausted && view.energy>16,cancel:true};
    }
    if (view.time>=bot.nextJump && view.cloudExit.eta>=.105) return botJump(bot,view,view.cloudExit.direction,'cloud');
  }
  if (strike?.blocked && strike.token!==bot.lastGuardedStrike) {
    bot.lastGuardedStrike=strike.token;
    rememberBotChoice(bot.guards,strike.lowGuard?'crouching':'standing','guard',view.time);
  }
  if (strike?.blockedDive && strike.token!==bot.lastBlockedDive) {
    bot.lastBlockedDive=strike.token;
    bot.nextAirProbe=Math.max(bot.nextAirProbe,view.time+6);
  }
  if (view.counterTaunt && view.time>=bot.nextAction) {
    bot.nextAction=view.time+.24;
    return view.counterTaunt;
  }
  const defense=botDefend(bot,view);
  if (defense) return defense;
  const escape=view.wetAnchorEscape;
  if (escape && escape.token!==bot.wetAnchorSeen) {
    bot.wetAnchorSeen=escape.token;
    bot.wetAnchorReply=view.time+bot.profile.reaction;
  }
  if (escape && view.ready && view.time>=bot.wetAnchorReply) {
    if (escape.run) return {walk:1,run:true,cancel:true};
    if (escape.jump && view.time>=bot.nextJump) return botJump(bot,view,escape.jump,'wetAnchor');
  }
  if (view.rivalHidden) return {};
  if (view.specialFollowUp && !view.queued && bot.sentLink!==view.specialFollowUp.token) {
    bot.sentLink=view.specialFollowUp.token;
    return view.specialFollowUp.input;
  }
  const followUp=botFollowUp(bot,view);
  if (followUp) return followUp;
  if (view.airContact && !bot.crossingFrom && !view.cloudCovered) {
    const options=Object.entries(view.airContact).filter(([,eta])=>eta!==null)
      .sort(([a,etaA],[b,etaB])=>etaA-etaB+
        (Number(b === 'backHighKick') - Number(a === 'backHighKick')) * .055 +
        (botRepetition(bot.attacks,a,'air',view.time)-botRepetition(bot.attacks,b,'air',view.time))*.006);
    const dive=view.airDive;
    const canProbe=dive && (bot.jumpForDive || !options.length) && view.time>=bot.nextAirProbe;
    if (!bot.escapeJump && dive && (dive.punish || canProbe && dive.high) &&
      (!options.length || bot.jumpForDive || dive.eta<=options[0][1]+.15) &&
      botRepetition(bot.attacks, 'airDive', 'air', view.time) < 2) {
      if (!dive.punish) bot.nextAirProbe=view.time+3.2;
      rememberBotChoice(bot.attacks,'airDive','air',view.time);
      return {keys:dive.keys,spacing:2};
    }
    if (bot.jumpForDive && view.diveClimbing && !view.threat) return {};
    if (bot.jumpForSpin && view.spinFlight && !view.threat) {
      const spinEta=view.airContact.backHighKick;
      if (spinEta!=null) {
        rememberBotChoice(bot.attacks,'backHighKick','air',view.time);
        return {keys:['backHighKick']};
      }
      return {};
    }
    if (options.length) {
      const [[key]]=options;
      rememberBotChoice(bot.attacks,key,'air',view.time);
      return {keys:[key]};
    }
  }
  if (!view.ready || view.queued) return {};
  if (view.turning) return {};
  const { time,gap,room,energy,raging,threat,rivalDodge,rivalGuard,rivalCrouch,rivalRecovery }=view;
  if (!threat || threat.eta>.29) {
    if (view.comboReply) {
      bot.route=null;
      bot.nextAction=time+.20;
      rememberBotChoice(bot.attacks,view.comboReply.id,view.comboReply.family,time);
      return view.comboReply.input;
    }
    if (view.comboApproach) return {walk:1,run:true};
  }
  if (view.spaceExit && time>=bot.nextJump && !view.blockRecovery) return botJump(bot,view,'forward','corner');
  if (view.cornerJump && time>=bot.nextJump && time-bot.cornerSince>=.24 && (!threat || threat.eta>.18)) {
    return botJump(bot,view,'forward','corner');
  }
  const chase=view.hp+7<view.rivalHp && view.remaining<31;
  const range=!chase && !raging ? view.kitingRange : null;
  const hasRange=view.preferredMax>150;
  const lastGuard=bot.guards.at(-1)?.id;
  const guardPattern=bot.guards.filter(guard=>guard.id===lastGuard && time-guard.time<4).length>=2 ? lastGuard : null;
  const keepSpace=view.spaceRange && room>65 && view.options.some(move=>move.spaceTool &&
    gap<=move.max*.86 && gap+45>=move.min);
  const press=raging || chase || Boolean(guardPattern) || rivalRecovery>.25;
  const footworkRange=view.preferredMax*bot.profile.spacing;
  const optimum=press ? Math.min(view.preferredMax,112)*.76 :
    keepSpace ? Math.min(footworkRange+18,view.spaceRange) : footworkRange;
  const near=gap<optimum-(hasRange?17:13);
  if (!view.wetAnchored && time>=bot.nextAction && time>=bot.nextJump && !view.blockRecovery && !view.rivalAir && !rivalDodge) {
    const lowApproach=threat?.level==='low' && threat.projectile && threat.eta>.155 && threat.eta<.35 && gap<202;
    const overhead=rivalCrouch && rivalGuard && gap>98 && gap<167 && !threat;
    if (lowApproach || overhead) {
      bot.nextJump=time+.92;
      bot.nextAction=time+.4;
      return {keys:['forward','up'],spacing:0};
    }
  }
  const actionReady=time>=bot.nextAction;
  if ((actionReady || view.blockRecovery>0) && (!rivalDodge || view.rivalDown)) {
    const incoming = threat && threat.eta <= .29;
    const choices=view.options.filter(move=>{
      if (rivalDodge && !(view.rivalDown && (move.zoneControl || move.hitsProne || move.preparesWakeup))) return false;
      const counter = move.contactTime!=null && move.contactTime+.016<=view.blockRecovery;
      if (!actionReady && !counter) return false;
      if (move.landingCommitment && time<bot.nextAirProbe && !rivalCrouch &&
          !(move.contactTime!=null && move.contactTime<=Math.max(rivalRecovery,view.rivalStun))) return false;
      if (!incoming) return true;
      const eta = move.contactTime===undefined ? move.startup+move.travelTime+(move.commandTime??0) : move.contactTime;
      return !move.zoneControl && !threat.projectile && eta!==null && eta+.055<threat.eta;
    })
      .map(move=>({move,score:botAttackScore(view,bot,move,guardPattern)})).sort((a,b)=>b.score-a.score);
    const best=choices[0];
    const quickPunish=best?.move.contactTime!=null && best.move.contactTime<=.16 &&
      best.move.contactTime<=Math.max(rivalRecovery,view.rivalStun??0,view.blockRecovery??0);
    const closeOpening=best?.move.contactTime!=null && best.move.contactTime<=.17 && !rivalGuard && best.score>7;
    if (range && !press && gap<range.min && gap>=range.min-88 && room>80 && !incoming &&
        !view.rivalDown && !quickPunish && !closeOpening && time>=(bot.nextRangeReset??0)) {
      if (!view.wetAnchored && gap<range.min-28 && energy>=bot.profile.reserve && time>=bot.nextDash) {
        bot.nextDash=time+.72;
        bot.nextRangeReset=time+1.85;
        return {backstep:true};
      }
      if (!view.rivalApproaching && gap>=range.min-46 && gap<range.min-16) return {walk:-1};
    }
    const jump=view.jumpAttack;
    if (jump && actionReady && time>=bot.nextJump && time>=bot.nextJumpAttack && !incoming && !view.blockRecovery &&
        (jump.dive ? jump.punish || time>=bot.nextAirProbe && (!best || (best.move.contactTime??1)>.16 && best.score<12)
          : jump.airSpin ? !quickPunish && (!best || best.score<5 || rivalCrouch)
          : !best || best.score<4 || rivalRecovery>.30 && (best.move.contactTime??1)>.25)) {
      bot.nextJumpAttack=time+(jump.dive ? 3.5 : 5);
      bot.jumpForDive=jump.dive;
      bot.jumpForSpin=Boolean(jump.airSpin);
      return botJump(bot,view,jump.airSpin ? jump.direction : 'forward');
    }
    const summons=actionReady && time>=bot.nextSummon && !incoming && !chase
      ? choices.filter(({move})=>move.safeSummon && !move.interruption) : [];
    const summon=summons.find(({move})=>move.id!==bot.lastSummon) ?? summons[0];
    if (summon && !(best?.move.contactTime!=null && best.move.contactTime<=.16 && best.score>4)) {
      bot.nextSummon=time+4.4;
      bot.lastSummon=summon.move.id;
      bot.nextAction=time+.36;
      bot.route=null;
      rememberBotChoice(bot.attacks,summon.move.id,summon.move.family,time);
      return summon.move.input;
    }
    if (range && !incoming && !quickPunish && gap>=range.min) {
      const casts=choices.filter(({move,score})=>move.spacingCast && !move.interruption && score>-12);
      const cast=casts.find(({move})=>move.id!==bot.lastSpacingCast) ?? casts[0];
      if (cast) {
        bot.lastSpacingCast=cast.move.id;
        bot.nextAction=time+.36;
        bot.route=null;
        rememberBotChoice(bot.attacks,cast.move.id,cast.move.family,time);
        return cast.move.input;
      }
    }
    const attackThreshold=near && !press && !rivalGuard && !view.blockRecovery ? 4 : 0;
    if (best?.score>attackThreshold) {
      bot.nextAction=time+.18+bot.random()*.24;
      bot.route=null;
      rememberBotChoice(bot.attacks,best.move.id,best.move.family,time);
      return best.move.input;
    }
  }
  if (range && !press && gap>=range.min-12 && gap<=range.max && !threat &&
      (gap<=range.min+10 || view.options.some(move=>move.spacingCast || move.safeSummon))) return {};
  if (view.summonRetreat && !press && time>=bot.nextSummon && (!range || gap<range.min-16)) return {walk:-1};
  if (near && !press && room>42) {
    if (!view.wetAnchored && gap<optimum-35 && room>=68 && energy>=bot.profile.reserve+15 && time>=bot.nextDash && !threat &&
        (keepSpace && view.rivalApproaching && gap+45<optimum || bot.random()<bot.profile.retreat*.22)) {
      bot.nextDash=time+.65;
      return {backstep:true};
    }
    return {walk:-1};
  }
  if (gap>optimum+14) {
    const canClose=!threat || threat.eta>.29 || rivalRecovery>threat.eta;
    const run=canClose && !view.wetAnchored && !view.exhausted && energy>bot.profile.reserve &&
      gap>optimum+(chase||rivalRecovery>.20?27:44);
    return canClose ? {walk:1,run} : {};
  }
  return {};
}

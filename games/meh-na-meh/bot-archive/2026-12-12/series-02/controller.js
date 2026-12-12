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
    threat: null, threatReady: 0, sentLink: null, route: null
  };
}

function botComboValue(view, route, depth, dealt) {
  const cost = botComboCost[route.input.length] - botComboCost[depth];
  if (view.exhausted || cost>view.energy) return -Infinity;
  let damage = dealt;
  for (let index=depth;index<route.input.length;index++) {
    const key = route.input[index];
    const base = view.attacks[key]?.damage ?? 8;
    const finish = index===route.input.length-1 ? route.finish?.damage : undefined;
    const assist = view.assistDamage[route.catSteps?.[index+1]];
    damage += Math.max(3,Math.round((finish??assist??base)*botComboDamageScale[index]*view.damageMultiplier));
  }
  const extra = Math.min(38,damage)-dealt;
  const lethal = extra>=view.rivalHp ? 14 : 0;
  const ender = route.finish?.launch || route.finish?.knockdown ? 2 : 0;
  const efficiency = Math.max(.085,.20-view.energy*.0012);
  return Math.min(extra,view.rivalHp)+lethal+ender-cost*efficiency;
}

function botFollowUp(bot, view) {
  const { strike } = view;
  if (!strike?.confirmed || !strike.routes.length || strike.token===bot.sentLink || view.queued) return null;
  const candidates = strike.routes
    .map(route=>({route,value:botComboValue(view,route,strike.depth,strike.damage)}))
    .filter(option=>Number.isFinite(option.value))
    .sort((a,b)=>b.value-a.value);
  const option = candidates.find(({route})=>route===bot.route) ?? candidates[0];
  if (!option) return null;
  bot.route = option.route;
  bot.sentLink = strike.token;
  return {keys:[option.route.input[strike.depth]]};
}

function botDefend(bot, view) {
  const { threat,time,gap,room,energy,canGuard,ready,raging } = view;
  if (threat?.token!==bot.threat) {
    bot.threat=threat?.token;
    bot.threatReady=time+bot.profile.reaction+bot.random()*.055;
  }
  if (!threat || time<bot.threatReady || threat.eta>.155) return null;
  const canDash=ready && room>65 && energy>=24 && time>=bot.nextDash;
  const canJump=ready && time>=bot.nextJump && threat.eta>.08;
  if (canDash && threat.level!=='low' && (threat.unblockable || raging ||
      (gap>81 && energy>=bot.profile.reserve && bot.random()<bot.profile.retreat*.45))) {
    bot.nextDash=time+.48;
    return {backstep:true,cancel:true};
  }
  if (canJump && (threat.unblockable || (threat.level==='low' && (raging || threat.projectile && bot.random()<.54)))) {
    bot.nextJump=time+.7;
    return {keys:[room<75?'forward':'back','up'],spacing:0,cancel:true};
  }
  if (canGuard && !raging && !threat.unblockable) return {block:true,down:threat.level==='low',cancel:true};
  return null;
}

function botAttackScore(view, bot, move) {
  const { gap,rivalGuard,rivalCrouch,rivalRecovery,rivalAir,rivalHp,rivalStun } = view;
  if (gap<move.min || gap>move.max || (move.groundOnly && rivalAir) || (move.level==='high' && rivalCrouch)) return -Infinity;
  const delay=move.startup+move.travelTime;
  const punish=delay<=Math.max(rivalRecovery,rivalStun);
  const covered=rivalGuard && !move.unblockable && (move.level!=='low'||rivalCrouch) && (move.level!=='overhead'||!rivalCrouch);
  if (move.rage) {
    if (gap<109 || view.threat?.eta<=.32 || view.rivalRecovery>.28 && gap<154) return -Infinity;
    return 17-Math.max(0,gap-300)*.018;
  }
  const reachCost=Math.max(0,gap-move.max*.78)*.10;
  const commitment=move.startup*36+move.recovery*13+move.travelTime*12;
  const combo=move.opener && !covered && !rivalAir && view.energy>=28 ? 5 : 0;
  const kill=move.damage>=rivalHp && !covered ? 13 : 0;
  const utility=move.closesGap && gap>160 ? 10 : 0;
  const rangeSafety=move.ranged && gap>160 ? 9 : 0;
  const punishBonus=punish ? 10 : 0;
  const blockedPenalty=covered ? punish ? 6 : 14 : 0;
  return move.damage*bot.profile.risk+kill+combo+utility+rangeSafety+punishBonus+move.value
    -commitment-reachCost-blockedPenalty+bot.random()*2.2;
}

function decideFightingBot(bot, view) {
  const defense=botDefend(bot,view);
  if (defense) return defense;
  const followUp=botFollowUp(bot,view);
  if (followUp) return followUp;
  if (view.airborneAttack && !view.busy && !view.queued && view.gap<110 && view.verticalGap<100) {
    return {keys:[view.gap>66?'highKick':'highPunch']};
  }
  if (!view.ready || view.queued) return {};
  const { time,gap,room,energy,raging,threat,rivalDodge,rivalGuard,rivalCrouch,rivalRecovery }=view;
  const chase=view.hp+7<view.rivalHp && view.remaining<31;
  const hasRange=view.preferredMax>150;
  const press=raging || chase || rivalRecovery>.25;
  const optimum=press ? Math.min(view.preferredMax,112)*.76 : view.preferredMax*bot.profile.spacing;
  const near=gap<optimum-(hasRange?17:13);
  if (time>=bot.nextAction && time>=bot.nextJump && !view.rivalAir && !rivalDodge) {
    const lowApproach=threat?.level==='low' && threat.eta>.155 && threat.eta<.35 && gap<202;
    const overhead=rivalCrouch && rivalGuard && gap>98 && gap<167 && !threat;
    const cornerEscape=room<60 && gap<113 && !press && !threat;
    if (lowApproach || overhead || cornerEscape) {
      bot.nextJump=time+.92;
      bot.nextAction=time+.4;
      return {keys:['forward','up'],spacing:0};
    }
  }
  if (time>=bot.nextAction && !rivalDodge) {
    const choices=view.options.map(move=>({move,score:botAttackScore(view,bot,move)})).sort((a,b)=>b.score-a.score);
    const best=choices[0];
    if (best?.score> (near&&!press && !rivalGuard ? 4 : 0)) {
      bot.nextAction=time+.18+bot.random()*.24;
      bot.route=null;
      return best.move.input;
    }
  }
  if (near && !press && room>42) {
    if (gap<optimum-35 && energy>=bot.profile.reserve+15 && time>=bot.nextDash && !threat &&
        bot.random()<bot.profile.retreat*.22) {
      bot.nextDash=time+.65;
      return {backstep:true};
    }
    return {walk:-1};
  }
  if (gap>optimum+14) {
    const canClose=!threat || threat.eta>.29 || rivalRecovery>threat.eta;
    const run=canClose && !view.exhausted && energy>bot.profile.reserve &&
      gap>optimum+(chase||rivalRecovery>.20?27:44);
    return canClose ? {walk:1,run} : {};
  }
  return {};
}

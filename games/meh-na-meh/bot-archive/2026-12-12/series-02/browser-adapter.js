'use strict';

const botHazardRange = {
  hiccup: [104,305,15], cloud: [52,132,10], summon: [135,440,13],
  ouroboros: [150,435,18], arthur: [109,326,16], portal: [161,260,14]
};

function botThreats(actor, rival) {
  const threats=[];
  const gap = Math.abs(actor.x-rival.x);
  const strike = rival.strike;
  if (strike && (actor.x-rival.x)*strike.face>0) {
    const {move,elapsed}=strike;
    const eta=Math.max(0,move.startup-elapsed);
    if (elapsed<move.startup+move.active && !strike.landed && isContactMove(move) &&
        gap<=contactReach(rival.model,move)+(move.travel??0)+actor.model.width+1 &&
        !(move.groundOnly && !grounded(actor))) {
      threats.push({token:strike,eta,level:move.level,unblockable:Boolean(move.throw)});
    }
  }
  for (const shot of projectiles) {
    if (shot.owner===actor.index || (actor.x-shot.x)*shot.face<0 || Math.abs(actor.y-shot.y)>175) continue;
    const eta=Math.max(0,(Math.abs(actor.x-shot.x)-actor.model.width-8)/shot.move.projectile);
    if (eta<.62) threats.push({token:shot,eta,level:shot.move.level,projectile:true});
  }
  for (const hazard of hazards) {
    if (hazard.owner===actor.index || hazard.settled) continue;
    const distance=Math.abs(hazard.x-actor.x);
    switch(hazard.type) {
      case 'anchor':
      case 'arthur': {
        if ((actor.x-hazard.x)*hazard.face<0) break;
        const speed=hazard.speed??(hazard.raging?395:362);
        const eta=Math.max(0,(distance-actor.model.width-8)/speed)+(hazard.wait??0);
        if (eta<.62) threats.push({token:hazard,eta,level:hazard.type==='arthur'?'low':'mid',projectile:true});
        break;
      }
      case 'cloud':
      case 'summon': {
        const radius=hazard.radius??31;
        const eta=Math.max(0,(distance-radius-actor.model.width)/254)+(hazard.wait??0);
        if (eta<.32) threats.push({token:hazard,eta,level:'low',projectile:true});
        break;
      }
      case 'portal':
        if (distance<70 && !hazard.touched) threats.push({token:hazard,eta:Math.max(0,.3-hazard.age),level:'low'});
        break;
      case 'ouroboros':
        if (hazard.phase!=='fling' && (actor.x-hazard.x)*hazard.face>=0 && distance<211) {
          threats.push({token:hazard,eta:hazard.phase==='aim'?.25:0,level:'low',projectile:true});
        }
        break;
    }
  }
  return threats.sort((a,b)=>a.eta-b.eta)[0]??null;
}

function readBotView(actor,rival,pilot,frame) {
  const gap=Math.abs(actor.x-rival.x);
  const ranging=rageActive(actor);
  const routes=ranging && actor.rageMove.combos ? [...actor.model.combos,...actor.rageMove.combos] : actor.model.combos;
  const attacks=Object.fromEntries(botAttackKeys.flatMap(key=>{
    const move=attackMove(actor,key);
    return move ? [[key,move]] : [];
  }));
  const rivalAir=!grounded(rival);
  const width=rival.model.width*.82;
  const time=frame*balanceStep;
  const threat=botThreats(actor,rival);
  const opponentStrike=rival.strike;
  const rivalRecovery=opponentStrike && strikePhase(opponentStrike)==='recovery' ?
    opponentStrike.move.startup+opponentStrike.move.active+opponentStrike.move.recovery-opponentStrike.elapsed : 0;
  const view={
    time,gap,threat,attacks,rivalRecovery,rivalAir,rivalStun:rival.stun,
    rivalHp:rival.hp,rivalGuard:rival.guard,rivalCrouch:rival.crouch,
    rivalDodge:Boolean(rival.backstep>.071 || rival.downed || rival.breakoutPending || rival.escapeUntil>combatTime),
    verticalGap:Math.abs(actor.y-rival.y),
    energy:actor.stamina,hp:actor.hp,remaining,
    exhausted:actor.exhausted,raging:ranging,damageMultiplier:ranging?actor.rageMove.damageMultiplier:1,
    assistDamage:Object.fromEntries(Object.entries(arthurAssists).map(([key,move])=>[key,move.damage])),
    room:actor.face>0 ? actor.x-stageBounds.left : stageBounds.right-actor.x,
    ready:grounded(actor) && !actor.strike && !actor.stun && !actor.takeoff && !actor.landing &&
      !actor.backstep && !actor.downed && !actor.anchorBind && !activeThrow,
    queued:pilot.keys.length>0,
    airborneAttack:actor.jumping && !actor.airSpent && (actor.vy<0 || floor-actor.y>30),
    busy:Boolean(actor.strike || actor.stun || actor.anchorBind || activeThrow),
    canGuard:grounded(actor) && !actor.strike && (!actor.stun || actor.guardStun) &&
      !actor.backstep && !actor.takeoff && !actor.landing && !actor.downed && !actor.anchorBind && !activeThrow,
    options:[],
    strike:actor.strike ? {token:actor.strike,depth:actor.strike.depth,damage:actor.strike.dealt,
      routes:actor.strike.routes.filter(route=>ranging || !actor.rageMove?.combos?.includes(route)),
      confirmed:actor.strike.connected && Boolean(actor.strike.linkTarget?.stun) && grounded(actor) && !actor.stun &&
        !actor.strike.linkTarget?.breakoutPending && actor.strike.elapsed<actor.strike.followUpUntil} : null
  };
  const wide=actor.model.abilities.some(({move})=>move.projectile || move.spawn in botHazardRange || move.spawn==='anchor');
  view.preferredMax=Math.max(...Object.values(attacks).map(move=>contactReach(actor.model,move)+width))+(wide?30:0);
  function option(move,extra) {
    view.options.push({min:0,max:contactReach(actor.model,move)+width+(move.travel??0)*.68,
      startup:move.startup,recovery:move.recovery,travelTime:0,damage:move.damage??0,level:move.level,
      groundOnly:move.groundOnly,unblockable:move.throw,value:0,...extra});
  }
  if (!view.ready || view.queued) return view;
  for (const [key,move] of Object.entries(attacks)) {
    option(move,{opener:routes.some(route=>route.input[0]===key),value:key==='headbutt'?1.5:0,input:{keys:[key]}});
  }
  option(actor.model.moves.upper,{value:rivalAir && rival.vy>0?8:-5,input:{keys:['down','highPunch'],spacing:0}});
  option(actor.model.moves.trip,{value:view.rivalGuard?5:1,input:{keys:['back','lowKick'],spacing:1}});
  option(throwMove,{min:actor.model.width+rival.model.width,max:actor.model.width+rival.model.width+27,
    value:view.rivalGuard?14:-4,input:{throw:true}});
  for (const ability of actor.model.abilities) {
    if ((ability.onlyAgainst && rival.model.id!==ability.onlyAgainst) ||
        (actor.cooldowns.get(ability)??0)>combatTime) continue;
    const move=ability.move;
    const input={keys:ability.input,spacing:3};
    if (move.spawn==='rage' && !ranging && actor.rageCharge>=move.damageThreshold) {
      option(move,{rage:true,min:111,max:500,input});
    } else if (move.spawn==='blink') {
      if (gap>=88 && gap<=150 && view.room<100) option(move,{min:88,max:150,damage:3,value:7,input});
    } else if (move.spawn==='anchor') {
      option(move,{min:124,max:stageBounds.right-stageBounds.left,damage:6,travelTime:Math.max(0,gap-22)/1120,
        ranged:true,closesGap:true,input});
    } else if (move.spawn in botHazardRange) {
      const [min,max,damage]=botHazardRange[move.spawn];
      option(move,{min,max,damage:move.spawn==='arthur'&&ranging?20:damage,
        ranged:true,level:['arthur','summon','cloud','ouroboros'].includes(move.spawn)?'low':'mid',
        travelTime:Math.max(.06,gap*.00065),input});
    } else if (move.projectile) {
      option(move,{min:112,max:Math.min(350,move.projectileRange??350),ranged:true,
        travelTime:Math.max(0,gap-45)/move.projectile,input});
    } else if (!move.spawn) {
      option(move,{startup:move.startup+.1,value:move.launch||move.knockdown?4:0,input});
    }
  }
  return view;
}

function smartBalanceDecide(actor,rival,pilot,frame) {
  pilot.fightingBot ??= createFightingBot(pilot.style.id,pilot.random);
  const view=readBotView(actor,rival,pilot,frame);
  const intent=decideFightingBot(pilot.fightingBot,view);
  if (intent.cancel) pilot.keys.length=0;
  if (intent.keys) balanceSchedule(pilot,frame,intent.keys,intent.spacing??3);
  const buttons=[];
  const directions={down:Boolean(intent.down)};
  const move=sign=>{directions[sign>0?'right':'left']=true;};
  if (intent.walk) move(intent.walk*actor.face);
  if (intent.block) buttons[xbox.rt]=true;
  if (intent.run) buttons[xbox.rb]=true;
  if (intent.backstep) buttons[xbox.lb]=true;
  if (intent.throw) buttons[xbox.lt]=true;
  const commands={...balanceButtons,headbutt:xbox.rt};
  while (pilot.keys.length && pilot.keys[0].frame<=frame) {
    const {key}=pilot.keys.shift();
    if (key==='forward'||key==='back') move(key==='forward'?actor.face:-actor.face);
    else if (key==='up'||key==='down') directions[key]=true;
    else if (commands[key]!==undefined) buttons[commands[key]]=true;
  }
  return balancePad(pilot,buttons,directions);
}

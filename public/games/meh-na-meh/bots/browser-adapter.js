'use strict';

const botHazardRange = {
  hiccup: [104,305,15], summon: [135,440,13], wetBrood: [145,415,13],
  ouroboros: [120,475,10], arthur: [109,326,16]
};
const botSpacingSpawns = new Set(['hiccup', 'summon', 'wetBrood', 'ouroboros', 'arthur', 'cloud']);
const botSummons = new Set(['summon', 'wetBrood']);
const botHazardTravel = {
  ouroboros: gap=>serpentFuse+Math.max(0,gap-130)/serpentSpeed,
  summon: gap=>Math.max(0,gap-55)/254,
  wetBrood: gap=>.08+Math.max(0,gap-53)/327,
  arthur: gap=>.11+Math.max(0,gap-42)/362
};
const botCloudArea = { offset: 48, radius: 95, growth: 64/.70, activation: .27 };
const botPhysicsStep = balanceStep / 2;

function botProjectedPose(fighter,time,followWalk,strike=fighter.strike) {
  const launches = fighter.takeoff>0 && time>=fighter.takeoff;
  const clearsReaction = launches && fighter.model.reactionPivots && fighter.stun<=fighter.takeoff;
  const reaction = clearsReaction ? null : fighter.reaction;
  const airborne = launches || !grounded(fighter);
  const vy = launches ? -fighter.model.jump : fighter.vy;
  const acceleration = launches ? jumpGravity : gravityFor(fighter);
  const direction = fighter.jumpDirection;
  const airSpeed = launches ? direction*fighter.model.airSpeed*edSpeed(fighter)*kosyakSpeed(fighter)*potSpeed(fighter)*(direction===-fighter.face?.79:1) : fighter.airX;
  const airLeft = airborne ? (Math.sqrt(vy**2+2*acceleration*Math.max(0,floor-fighter.y))-vy)/acceleration : 0;
  const airTime = launches ? time-fighter.takeoff : time;
  const air = Math.min(airTime,airLeft);
  const landed = airborne && airTime>=airLeft;
  const sinceLanding = Math.max(0,airTime-air);
  const tripLanded = landed && reaction?.kind==='trip';
  const y = landed ? floor : Math.min(floor,fighter.y+vy*air+acceleration*air*air/2);
  const hurt = tripLanded ? Math.max(0,tripProneDuration-sinceLanding) : Math.max(0,fighter.downed-time);
  const walking = followWalk && fighter.walking && !strike && !airborne;
  const walkTime = walking ? Math.min(time,.28) : 0;
  const speed = fighter.model.speed * edSpeed(fighter) * kosyakSpeed(fighter) * potSpeed(fighter) * (rageActive(fighter)?fighter.rageMove.speedMultiplier:1);
  const walkDirection = walking ? Math.sign(fighter.x-(fighter.lastX??fighter.x)) : 0;
  const ankleScale = wetAnklesHeld(fighter) ? wetAnchorWalkScale : 1;
  const walk = walkDirection*walkTime*speed*(fighter.running?1.77:ankleScale);
  const backstep = -fighter.face*415*Math.min(time,fighter.backstep)*ankleScale;
  const drift = fighter.knock*(1-Math.exp(-7*time))/7;
  const travel = strike?.move.travel ? strike.face*strike.move.travel : 0;
  const progress = elapsed => {
    const t=clamp(elapsed/strikeTravelTime(strike),0,1);
    return t*t*(3-2*t);
  };
  const shift = travel ? travel*(progress(strike.elapsed+time)-progress(strike.elapsed)) : 0;
  const expiry = strike && strike.move.startup+strike.move.active+strike.move.recovery;
  const elapsed = strike && strike.elapsed+time;
  const reactionAge = reaction && reaction.age+time;
  const riseSince = tripLanded && !hurt ? sinceLanding-tripProneDuration : fighter.downed>0 && !hurt ? time-fighter.downed :
    landed && reaction?.kind==='launch' && !reaction.releasePose ? sinceLanding : null;
  const reactionRise = fighter.model.reactionPivots && riseSince!==null ? Math.max(0,reactionRiseDuration-riseSince) : clearsReaction ? 0 : Math.max(0,(fighter.reactionRise??0)-time);
  const proneLanding = fighter.model.reactionPivots && tripLanded ? Math.max(0,proneLandingDuration-sinceLanding) : Math.max(0,(fighter.proneLanding??0)-time);
  const jumpLanded = landed && (fighter.jumping || launches);
  const airSpent = !launches && (fighter.airSpent || fighter.jumping && Boolean(strike));
  const landing = jumpLanded ? Math.max(0,jumpLandingTime({...fighter,strike,airSpent})-(airTime-air)) : Math.max(0,fighter.landing-time);
  const projected = {...fighter,x:clamp(fighter.x+walk+backstep+drift+airSpeed*air+shift,stageBounds.left,stageBounds.right),
    y,vy:landed?0:vy+acceleration*air,airX:landed?0:airSpeed,walking,downed:hurt,airTime:launches?air:fighter.airTime+air,
    stun:Math.max(0,fighter.stun-time),proneLanding,reactionRise,
    reactionRiseFace:riseSince!==null ? (reaction?.from ? -reaction.from : fighter.face) : fighter.reactionRiseFace,
    crouch:fighter.crouch&&!airborne,guard:fighter.guard&&!airborne,
    stride:fighter.stride+walkTime*(fighter.running?23:13)*walkDirection,
    landing,jumpLanding:landing>0 && (jumpLanded || fighter.jumpLanding),
    takeoff:Math.max(0,fighter.takeoff-time),roll:landed?0:launches?direction:fighter.roll,
    jumping:!landed && (launches || fighter.jumping),airSpent,
    backstep:Math.max(0,fighter.backstep-time),
    strike:strike && elapsed>=0 && elapsed<expiry && !(landed&&airSpent) ? {...strike,elapsed} : null,
    reaction:reaction && (reactionAge<=reaction.length || hurt || y<floor) ? {...reaction,age:reactionAge} : null};
  if (projected.model.groundCombatPivots) advanceStance(projected,time);
  return projected;
}

function botTargetForecast(fighter,followWalk,strike=fighter.strike) {
  const poses=new Map();
  return time=>{
    if (!poses.has(time)) {
      const body=botProjectedPose(fighter,time,followWalk,strike);
      poses.set(time,{body,mask:hurtbox(body)});
    }
    return poses.get(time);
  };
}

function botContactTime(source,strike,targetAt) {
  if (strike.contactStep === undefined) {
    strike = {...strike};
    prepareStrikeContact(source,targetAt(0).body,strike);
  }
  const {move,elapsed}=strike;
  const first=Math.max(botPhysicsStep,Math.ceil((move.startup-elapsed-1e-8)/botPhysicsStep)*botPhysicsStep);
  const last=move.startup+move.active-elapsed;
  if (first>=last) return null;
  const lastFrame=Math.max(first,Math.floor((last-1e-8)/botPhysicsStep)*botPhysicsStep);
  const middle=Math.round((first+lastFrame)/2/botPhysicsStep)*botPhysicsStep;
  const times = move.swampDive ? Array.from({length: Math.floor((lastFrame-first)/.025)+1}, (_,index)=>first+index*.025) : [first,middle,lastFrame];
  for (const time of times) {
    const attacker=botProjectedPose(source,time,false,strike);
    if (!attacker.strike) continue;
    const {body,mask}=targetAt(time);
    const forecast=attacker.strike;
    if (strike.comboTarget && strike.comboTarget.index===body.index) forecast.comboTarget=body;
    if (meleeContact(attacker,body,forecast,mask)) return time;
  }
  return null;
}

function botKatanaContactTime(actor,shot) {
  const targetAt=botTargetForecast(actor,false);
  const lead=(katanaBlade.tip+actor.model.width)*fighterScale;
  const first=Math.max(0,((actor.x-shot.x)*shot.face-lead)/shot.move.projectile);
  for (const time of [first,first+.07,first+.14]) {
    if (time>=.62) return null;
    const x=shot.x+shot.face*shot.move.projectile*time;
    if ((shot.end-x)*shot.face<0) return null;
    const {body,mask}=targetAt(time);
    if (!body.crouch && hurtboxContact(mask,projectileContactBand({...shot,x},x,shot.y))) return time;
  }
  return null;
}

function botThreats(actor, rival) {
  const threats=[];
  const strike = rival.strike;
  if (strike && !strike.landed && isContactMove(strike.move)) {
    const {move}=strike;
    const eta=botContactTime(rival,strike,botTargetForecast(actor,false));
    if (eta!==null) {
      threats.push({token:strike,eta,level:move.level,unblockable:Boolean(move.throw),kind:strike.ability?.name??move.pose,
        airborne:rival.jumping && move.level==='overhead'});
    }
  }
  for (const shot of projectiles) {
    if (shot.touched || shot.proneTarget || shot.owner===actor.index || (actor.x-shot.x)*shot.face<0) continue;
    let eta=shot.move.visual==='katana' ? botKatanaContactTime(actor,shot) :
      Math.abs(actor.y-shot.y)>175 ? null : Math.max(0,(Math.abs(actor.x-shot.x)-actor.model.width-8)/shot.move.projectile);
    if (shot.move.visual==='bass') {
      if (shot.move.level==='high' && actor.crouch) continue;
      const band=projectileContactBand(shot,shot.end,shot.y);
      if (!hurtboxInBand(actor,band.left,band.right,band.top,band.bottom)) continue;
      eta=Math.min(eta,Math.abs(shot.end-shot.x)/shot.move.projectile);
    }
    const arrival=eta===null?null:eta+Math.max(0,shot.delay??0);
    if (arrival!==null && arrival<.62) threats.push({token:shot,eta:arrival,level:shot.move.level,projectile:true,kind:shot.move.visual??'projectile'});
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
        if (eta<.62) threats.push({token:hazard,eta,level:hazard.type==='arthur'?'low':'mid',projectile:true,kind:hazard.type});
        break;
      }
      case 'cloud': {
        const edge = distance-actor.model.width;
        if (edge>botCloudArea.radius || actor.y<floor-53) break;
        const eta = Math.max(hazard.wait,(edge-hazard.radius)/botCloudArea.growth,0);
        if (eta<.32) threats.push({token:hazard,eta,level:'low',kind:hazard.type});
        break;
      }
      case 'barBike':
        if (!hazard.touched && distance<112 && grounded(actor)) {
          threats.push({token:hazard,eta:Math.max(hazard.wait,(distance-68)/Math.max(1,actor.model.speed),0),level:'low',kind:'barBike'});
        }
        break;
      case 'summon': {
        const radius=hazard.radius??31;
        const eta=Math.max(0,(distance-radius-actor.model.width)/254)+(hazard.wait??0);
        if (eta<.32) threats.push({token:hazard,eta,level:'low',projectile:true,kind:hazard.type});
        break;
      }
      case 'wetChild': {
        const eta=Math.max(0,(distance-actor.model.width-18)/hazard.speed)+Math.max(0,hazard.wait);
        if (eta<.35 && Math.abs(actor.y-hazard.y)<126) threats.push({token:hazard,eta,level:hazard.rise?'overhead':'low',
          projectile:true,kind:'wetChild'});
        break;
      }
      case 'portal': {
        const eta=Math.max(0,portalWarmup-hazard.age);
        const body=botProjectedPose(actor,eta,true);
        if (!hazard.touched && hazard.age<portalWarmup+portalActive &&
            hurtboxContact(hurtbox(body),portalBounds(hazard.x,hazard.radius))) {
          threats.push({token:hazard,eta,level:'low',kind:'portal'});
        }
        break;
      }
      case 'ouroboros':
        if (hazard.phase==='fuse') {
          const eta=Math.max(0,serpentFuse-hazard.phaseTime);
          const projected=botProjectedPose(actor,eta,false);
          if (hurtboxContact(hurtbox(projected),serpentBlastBounds(hazard.x))) {
            threats.push({token:hazard,eta,level:'mid',projectile:true,kind:'ouroboros'});
          }
        } else if (hazard.phase==='roll' && distance<210 && (actor.x-hazard.x)*hazard.face>0 && actor.y>=floor-53) {
          threats.push({token:hazard,eta:Math.max(0,(distance-actor.model.width-25*serpentScale)/serpentSpeed),
            level:'low',projectile:true,kind:'ouroboros'});
        }
        break;
      case 'hiccup': {
        const reach = Math.hypot(actor.x-hazard.x,actor.y-103-hazard.y);
        const eta = (reach-hazard.radius-actor.model.width)/hazard.speed;
        if (eta>-.08 && eta<.24 && reach<hazard.range+30 && !hazard.touched) {
          threats.push({token:hazard,eta:Math.max(0,eta),level:'mid',projectile:true,kind:'hiccup'});
        }
        break;
      }
    }
  }
  return threats.sort((a,b)=>a.eta-b.eta)[0]??null;
}

function botVisibleRangedRelease(actor,rival) {
  const strike=rival.strike;
  if (!strike || strike.landed || strike.pulses || !grounded(actor) || (actor.x-rival.x)*strike.face<=0) return Infinity;
  const {move}=strike;
  const gap=Math.abs(actor.x-rival.x);
  const speed=move.projectile ??
    (move.spawn==='hiccup' ? 740 : move.spawn==='anchor' ? 1120 : move.spawn==='ouroboros' ? serpentSpeed : 0);
  if (!speed || move.level==='high' && actor.crouch) return Infinity;
  const range=move.spawn==='hiccup' ? hiccupRange : move.projectileToEdge || move.spawn==='anchor' ? arenaViewport.width :
    move.projectileRange ?? (move.lob || move.spawn==='ouroboros' ? 485 : 360);
  if (gap>range+42) return Infinity;
  return Math.max(0,move.startup-strike.elapsed)+Math.max(0,gap-54)/speed;
}

function needsAirCover(actor, rival) {
  if (grounded(rival) || !rival.jumping || rival.airTime < .10 || actor.y - rival.y > 152) return false;
  const across = rival.x - actor.x;
  const gap = Math.abs(across);
  const crossing = across * rival.airX < 0 && gap < 120 && gap < Math.abs(rival.airX) * .27;
  const behind = gap < 82 && across * actor.face < 0;
  const attacking = rival.strike && !rival.strike.landed && strikePhase(rival.strike) !== 'recovery';
  if (rival.airSpent && !attacking) return false;
  return Boolean(crossing || behind || (attacking && gap < 105));
}

function botCloudExit(actor,rival) {
  const width=actor.model.width*fighterScale;
  let closest=null;
  for (const hazard of hazards) {
    if (hazard.type!=='cloud' || hazard.owner===actor.index) continue;
    const edge=Math.abs(actor.x-hazard.x)-width;
    if (edge>botCloudArea.radius) continue;
    const eta=Math.max(hazard.wait,(edge-hazard.radius)/botCloudArea.growth,0);
    if (eta>.45 || eta>=hazard.life || closest && closest.eta<=eta) continue;
    closest={hazard,eta};
  }
  if (!closest) return null;
  const {hazard,eta}=closest;
  const clearance=botCloudArea.radius+width+6;
  const walkSpeed=actor.model.speed*(rageActive(actor)?actor.rageMove.speedMultiplier:1);
  const collisionGap=grounded(rival) ? bodyGap(actor,rival) : 0;
  const paths=[-1,1].map(sign=>{
    const edge=hazard.x+sign*clearance;
    const room=sign>0 ? stageBounds.right-edge : edge-stageBounds.left;
    const distance=Math.max(0,(edge-actor.x)*sign);
    const speed=actor.model.airSpeed*(sign===-actor.face?.79:1);
    const rivalAhead=(rival.x-actor.x)*sign;
    const walkRoom=collisionGap && rivalAhead>0 ? Math.max(0,rivalAhead-collisionGap) : Infinity;
    const run=sign===actor.face && !actor.exhausted && actor.stamina>16;
    return {sign,room,distance,walkRoom,walkTime:distance/(walkSpeed*(run?1.77:1)),flight:distance/speed};
  }).filter(path=>path.room>=0);
  const walk=paths.filter(path=>path.distance<=path.walkRoom && path.walkTime+.035<eta).sort((a,b)=>a.walkTime-b.walkTime)[0];
  if (walk) return {walk:walk.sign*actor.face,eta};
  const jump=paths.filter(path=>path.flight<2*actor.model.jump/jumpGravity-.09).sort((a,b)=>a.flight-b.flight)[0];
  return jump ? {direction:jump.sign===actor.face?'forward':'back',eta} : null;
}

function botAirDive(actor,dive,targetAt,guardDelay) {
  const commandTime=(dive.input.length-1)*2*balanceStep;
  const origin=botProjectedPose(actor,commandTime,false);
  if (!origin.jumping || floor-origin.y<55) return null;
  const face=Math.sign(targetAt(commandTime).body.x-origin.x) || origin.face;
  const motion=swampDiveMotion({...origin,face});
  const source={...origin,face,...motion.flight};
  const contact=botContactTime(source,{move:{...dive.move,startup:motion.startup},face,elapsed:0}, time=>targetAt(time+commandTime));
  if (contact===null) return null;
  const eta=contact+commandTime;
  return {keys:dive.input,eta,high:motion.impact>0,punish:eta+.02<=guardDelay};
}

function botJumpAttack(actor,targetAt,dive,allowNormal,guardDelay,canProbe) {
  const takeoff={...actor,takeoff:jumpTakeoffTime(actor.model),jumpDirection:actor.face,knock:0,airSpent:false};
  let normal=false;
  const attackTimes=actor.model.jumpPivots ? [.19,.33,.49,.59,.79] : [.19,.33,.49,.59];
  for (const time of attackTimes) {
    const source=botProjectedPose(takeoff,time,false);
    const target=timeAhead=>targetAt(time+timeAhead);
    const drop=dive && botAirDive(source,dive,target,guardDelay-time);
    if (drop?.high && (drop.punish || canProbe)) return {dive:true,punish:drop.punish};
    normal ||= allowNormal && botContactTime(source,{move:actor.model.moves.flipKick,face:actor.face,elapsed:0},target)!==null;
    if (normal && !dive) break;
  }
  const spin = actor.model.abilities.find(candidate=>candidate.move.potKick==='air' &&
    (actor.cooldowns.get(candidate)??0)<=combatTime);
  if (spin) {
    // A vertical jump preserves enough separation for the heel to reach a grounded rival on descent.
    for (const direction of [0, actor.face]) {
      const start={...takeoff,jumpDirection:direction};
      for (const fraction of [.65,.73,.81,.88]) {
        const time=takeoff.takeoff+fraction*2*actor.model.jump/jumpGravity;
        const source=botProjectedPose(start,time,false);
        const target=timeAhead=>targetAt(time+timeAhead);
        if (botAirSpin(source,target)!==null) return {dive:false,airSpin:true,direction:direction?'forward':null};
      }
    }
  }
  return normal ? {dive:false} : null;
}

function botAirSpin(actor,targetAt) {
  const ability=actor.model.abilities.find(candidate=>candidate.move.potKick==='air' &&
    (actor.cooldowns.get(candidate)??0)<=combatTime);
  if (!ability) return null;
  const motion=potAirSpinMotion(actor,ability.move);
  if (!motion) return null;
  return botContactTime({...actor,...motion.flight},
    {move:{...ability.move,startup:motion.startup},face:actor.face,elapsed:0},targetAt);
}

function botReplyPlans(actor,rival,readyIn,reaction) {
  const face=Math.sign(actor.x-rival.x);
  if (!face || rival.anchorBind || !grounded(rival) || rival.takeoff || rival.downed || readyIn>.30) return [];
  const closing=rival.walking && (rival.x-rival.lastX)*face>0;
  const gap=Math.abs(actor.x-rival.x);
  if (gap>(closing?320:215)) return [];
  const startsAt=Math.max(reaction,readyIn);
  const starts=closing ? [startsAt,startsAt+.09,startsAt+.18] : [startsAt];
  return starts.map(start=>{
    const origin=botProjectedPose(rival,start,closing);
    return {start,closing,source:{...origin,face,crouch:false,guard:false,walking:false,knock:rival.knock*Math.exp(-7*start)}};
  });
}

function botOpeningRisk(source,strike,deadline,replies) {
  if (deadline<.245 || !replies.length) return null;
  const targetAt=botTargetForecast(source,false,strike);
  let answer=null;
  for (const {start,closing,source:rival} of replies) {
    if (start+.06>=deadline) break;
    for (const key of ['lowPunch','highPunch','lowKick','highKick']) {
      const normal=rival.model.moves[key];
      const move=rival.exhausted ? {...normal,startup:normal.startup*1.24,recovery:normal.recovery*1.28} : normal;
      if (start+move.startup>=deadline || (answer && start+move.startup>=answer.at)) continue;
      const eta=botContactTime(rival,{move,face:rival.face,elapsed:0},time=>targetAt(start+time));
      if (eta===null || start+eta>=deadline || (answer && start+eta>=answer.at)) continue;
      answer={at:start+eta,lead:deadline-start-eta,damage:move.damage,closing};
    }
  }
  return answer;
}

function readBotView(actor,rival,pilot,frame) {
  const gap=Math.abs(actor.x-rival.x);
  const ranging=rageActive(actor);
  const routes=(ranging && actor.rageMove.combos ? [...actor.model.combos,...actor.rageMove.combos] : actor.model.combos)
    .filter(route=>combatComboAvailable(actor,route));
  const attacks=Object.fromEntries(botAttackKeys.flatMap(key=>{
    const move=attackMove(actor,key);
    return move ? [[key,move]] : [];
  }));
  const rivalAir=!grounded(rival);
  const width=rival.model.width*.82;
  const time=frame*balanceStep;
  const anchorRemaining=Math.max(0,(rival.wetAnkleUntil??0)-combatTime);
  const threat=botThreats(actor,rival);
  const rangedRelease=botVisibleRangedRelease(actor,rival);
  const opponentStrike=rival.strike;
  const strikeRecovery=opponentStrike && (strikePhase(opponentStrike)==='recovery' ||
      opponentStrike.landed && !opponentStrike.linkTarget) ?
    opponentStrike.move.startup+opponentStrike.move.active+opponentStrike.move.recovery-opponentStrike.elapsed : 0;
  const rivalRecovery=Math.max(rival.landing,strikeRecovery);
  const guardDelay=Math.max(rivalRecovery,rival.guardStun?0:rival.stun,
    opponentStrike ? opponentStrike.move.startup+opponentStrike.move.active+opponentStrike.move.recovery-opponentStrike.elapsed : 0,
    rival.backstep);
  const rivalSide=Math.sign(rival.x-actor.x);
  const approachSpeed=rival.walking ? Math.max(0,(rival.lastX-rival.x)*actor.face/botPhysicsStep) : 0;
  const wetAnchored=wetAnklesHeld(actor);
  const view={
    time,gap,threat,rangedRelease,attacks,rivalRecovery,rivalAir,rivalStun:rival.stun,airCover:needsAirCover(actor,rival),
    blockRecovery:actor.reaction?.kind==='guard' && opponentStrike?.landed ? strikeRecovery : 0,
    rivalSide,turning:gap>2 && rivalSide!==actor.face,inFlight:actor.takeoff>0 || actor.jumping,
    rivalHp:rival.hp,rivalGuard:rival.guard,rivalCrouch:rival.crouch,rivalDown:rival.downed>0,rivalHidden:Boolean(rival.wetRitual),
    rivalDodge:Boolean(rival.backstep>.071 || rival.downed || rival.breakoutPending || rival.escapeUntil>combatTime),
    verticalGap:Math.abs(actor.y-rival.y),
    energy:actor.stamina,hp:actor.hp,remaining,rivalApproaching:approachSpeed>30,
    exhausted:actor.exhausted,wetAnchored,raging:ranging,damageMultiplier:(ranging?actor.rageMove.damageMultiplier:1)*kosyakPower(actor)*edPower(actor)*potPower(actor),
    assistDamage:Object.fromEntries(Object.entries(arthurAssists).map(([key,move])=>[key,move.damage])),
    room:actor.face>0 ? actor.x-stageBounds.left : stageBounds.right-actor.x,
    ready:grounded(actor) && !actor.strike && !actor.stun && !actor.takeoff && !actor.landing &&
      !actor.backstep && !actor.downed && !actor.anchorBind && !actor.wetRitual && !activeThrow,
    queued:pilot.keys.length>0 || Boolean(pilot.charge && !actor.strike),
    airborneAttack:actor.jumping && !actor.airSpent && (actor.vy<0 || floor-actor.y>30),
    busy:Boolean(actor.strike || actor.stun || actor.anchorBind || actor.wetRitual || activeThrow),
    canGuard:grounded(actor) && !actor.strike && (!actor.stun || actor.guardStun) &&
      !actor.backstep && !actor.takeoff && !actor.landing && !actor.downed && !actor.anchorBind && !actor.wetRitual && !activeThrow,
    options:[],
    strike:actor.strike ? {token:actor.strike,depth:actor.strike.depth,damage:actor.strike.dealt,
      routes:actor.strike.routes.filter(route=>(ranging || !actor.rageMove?.combos?.includes(route)) &&
        combatComboAvailable(actor,route)),
      blocked:isContactMove(actor.strike.move) && actor.strike.landed && rival.guardStun && actor.strike.contactResult==='Блок',
      blockedDive:actor.strike.move.swampDive && actor.strike.contactResult==='Блок',
      lowGuard:rival.crouch,
      confirmed:actor.strike.connected && Boolean(actor.strike.linkTarget?.stun) && grounded(actor) && !actor.stun &&
        !actor.strike.linkTarget?.breakoutPending && actor.strike.elapsed<actor.strike.followUpUntil} : null
  };
  const wide=actor.model.abilities.some(({move})=>move.projectile || move.spawn in botHazardRange || move.spawn==='anchor');
  view.preferredMax=Math.max(...Object.values(attacks).map(move=>contactReach(actor.model,move)+width))+(wide?30:0);
  const spin=actor.model.abilities.find(ability=>ability.move.potKick==='ground');
  if(spin) view.preferredMax=Math.max(view.preferredMax,spin.move.reach*fighterScale+width*.5);
  const spaceRanges=actor.model.abilities.flatMap(({move})=>{
    if (move.charge) return [245];
    if (move.spawn==='cloud') return [188];
    if (!botSpacingSpawns.has(move.spawn)) return [];
    const [min,max]=botHazardRange[move.spawn];
    return [min+(max-min)*.47];
  });
  if (spaceRanges.length>=2) {
    const average=spaceRanges.reduce((sum,range)=>sum+range,0)/spaceRanges.length;
    view.spaceRange=Math.min(average,view.preferredMax+12);
  }
  const targetAt=botTargetForecast(rival,true);
  const dive=actor.model.abilities.find(ability=>ability.move.swampDive && (actor.cooldowns.get(ability)??0)<=combatTime);
  const canDive=!wetAnchored && dive && !rivalAir && !view.rivalDodge && (!view.rivalGuard || view.rivalCrouch);
  const wetAim=actor.wetAnchorMark ?? rival.strike?.wetAnchorAim;
  if (wetAim && !wetAim.escaped && !wetAnchored) {
    const forwardRoom=stageBounds.right-stageBounds.left-view.room;
    const need=side=>Math.max(0,wetAnchorEscapeDistance-side*actor.face*wetAim.fastOffset,
      wetAnchorEscapeDistance-side*actor.face*(actor.x-wetAim.origin));
    const clearance=Math.min(forwardRoom, gap-bodyGap(actor,rival));
    view.wetAnchorEscape={token:wetAim,
      run:clearance>=need(1)+4 && !actor.exhausted && actor.stamina>=need(1)*86/(actor.model.speed*1.77),
      jump:view.room>=need(-1)+4 ? 'back' : forwardRoom>=need(1)+4 ? 'forward' : null};
  }
  view.diveClimbing=Boolean(canDive && actor.vy<0 && floor-actor.y<170 && gap<280);
  let replies;
  function option(move,extra) {
    const timed=edMoveTiming(actor,move);
    const timings=actor.exhausted ? {...timed,startup:timed.startup*1.24,recovery:timed.recovery*1.28} : timed;
    const commandTime=extra.commandTime??0;
    const directions=commandTime ? extra.input.keys.slice(0,-1) : [];
    const steps=directions.reduce((total,key)=>total+(key==='forward'?1:key==='back'?-1:0),0);
    const walkSpeed=actor.model.speed*edSpeed(actor)*kosyakSpeed(actor)*potSpeed(actor)*(ranging?actor.rageMove.speedMultiplier:1)*(wetAnchored?wetAnchorWalkScale:1);
    const source=steps ? {...actor,x:clamp(actor.x+actor.face*steps*walkSpeed*balanceStep,stageBounds.left,stageBounds.right)} : actor;
    const strike={move:timings,face:actor.face,elapsed:-commandTime};
    let contactTime=isContactMove(move) && !move.swampDive ? botContactTime(source,strike,targetAt) : undefined;
    if (move.swampDive) {
      const origin=botProjectedPose(source,commandTime,false);
      const motion=swampDiveMotion(origin);
      const landing=botContactTime({...origin,...motion.flight},{...strike,elapsed:0},
        time=>targetAt(time+commandTime));
      contactTime=landing===null ? null : landing+commandTime;
    }
    const release=contactTime??commandTime+timings.startup;
    let interruption=null;
    const slowSetup=move.spawn && release>=.32 && view.rivalApproaching;
    if (slowSetup && gap>=(extra.min??0) && gap<=(extra.max??Infinity)) {
      const rivalBusy=opponentStrike
        ? opponentStrike.move.startup+opponentStrike.move.active+opponentStrike.move.recovery-opponentStrike.elapsed : 0;
      const replyReaction=pilot.fightingBot?.profile.reaction??.123;
      replies??=botReplyPlans(actor,rival,Math.max(rivalBusy,rival.stun,rival.landing,rival.backstep),replyReaction);
      interruption=botOpeningRisk(source,strike,release,replies);
    }
    view.options.push({min:0,max:contactReach(actor.model,move)+width+(move.travel??0)*.68,
      startup:timings.startup,recovery:timings.recovery,travelTime:0,damage:move.damage??0,level:move.level,
      groundOnly:move.groundOnly,unblockable:move.throw,hitsProne:move.hitsProne,value:0,contactTime,interruption,...extra});
  }
  const canSpin=actor.model.abilities.some(candidate=>candidate.move.potKick==='air' &&
    (actor.cooldowns.get(candidate)??0)<=combatTime);
  view.spinFlight=canSpin && actor.jumping && !actor.airSpent && floor-actor.y>45;
  if (view.airborneAttack && !view.busy && !view.queued && gap<(canDive || canSpin ? 280 : 210)) {
    const {moves}=actor.model;
    const face=rivalSide || actor.face;
    view.airContact={
      highPunch:botContactTime(actor,{move:actor.roll?moves.flipPunch:moves.airPunch,face,elapsed:0},targetAt),
      highKick:botContactTime(actor,{move:actor.roll?moves.flipKick:moves.airKick,face,elapsed:0},targetAt),
      backHighKick:botAirSpin({...actor,face},targetAt)
    };
    if (canDive) view.airDive=botAirDive(actor,dive,targetAt,guardDelay);
  }
  view.roomPressure=view.room<83 && gap<225 && !view.rivalDown;
  const chargeMove=actor.model.abilities.find(({move})=>move.charge)?.move;
  if (pilot.fightingBot?.escapeJump==='cloud') {
    view.cloudCovered=view.inFlight && hazards.some(zone=>zone.type==='cloud' && zone.owner!==actor.index &&
      Math.abs(actor.x-zone.x)<botCloudArea.radius+actor.model.width*fighterScale+6);
  }
  if (view.ready && !wetAnchored) view.cloudExit=botCloudExit(actor,rival);
  if(actor.strike?.connected && rival.stun && !rival.breakoutPending && !actor.stun && actor.stamina>=potCancelEnergy && !actor.exhausted){
    const current=actor.strike;
    const follow=actor.model.abilities.find(ability=>
      ((current.move.potRap&&ability.move.potKick==='ground')||(current.move.potLinkSetup&&ability.move.potSlap)) &&
      potAbilityAvailable(actor,ability.move) && (actor.cooldowns.get(ability)??0)<=combatTime);
    if(follow&&!rivalAir&&gap<185){
      view.specialFollowUp={token:current,input:{keys:follow.input,spacing:2}};
    }
  }
  const taunt=actor.model.abilities.find(ability=>ability.move.spawn==='potTaunt' && (actor.cooldowns.get(ability)??0)<=combatTime);
  if(taunt&&view.ready&&!view.queued&&threat&&!threat.projectile&&!rivalAir&&gap<=potCounterRange+30){
    const commandTime=(taunt.input.length-1)*2*balanceStep;
    if(threat.eta>=taunt.move.startup+commandTime+.04&&threat.eta<=.58){
      view.counterTaunt={keys:taunt.input,spacing:2};
    }
  }
  if (!view.ready || view.queued || view.rivalHidden) return view;
  const bot=pilot.fightingBot;
  if (!wetAnchored && !view.turning && !rivalAir && !view.rivalDown && time>=(bot?.nextJump??0)) {
    const speed=actor.model.airSpeed;
    const clearance=stageBounds.right-stageBounds.left-view.room-gap;
    const approach=Math.max(0,(rival.x-rival.lastX)*actor.face/balanceStep);
    view.cornerJump=view.roomPressure && clearance>bodyGap(actor,rival) &&
      gap<Math.max(0,speed-approach)*.65 && (!threat || threat.eta>.18);
    if (chargeMove && view.room<120 && !view.cornerJump && clearance>=120 && gap<248 &&
        Math.min(threat?.eta??Infinity,rangedRelease)>.20) {
      const takeoff={...actor,takeoff:jumpTakeoffTime(actor.model),jumpDirection:actor.face,knock:0};
      view.spaceExit=[.43,.57,.72].some(at=>{
        const jumper=botProjectedPose(takeoff,at,false);
        const target=targetAt(at).body;
        return (jumper.x-target.x)*actor.face>35 && jumper.y<target.y-target.model.height*fighterScale*.90;
      });
    }
    const allowNormal=rivalRecovery>.23 || view.rivalCrouch;
    const opening=allowNormal || rival.stun>.14 || view.rivalApproaching ||
      canSpin && !rivalAir && !rival.guard && !threat && gap>150 ||
      canDive && gap>=180 && gap<=268 && !rival.guard && !threat;
    if (time>=Math.max(bot?.nextAction??0,bot?.nextJumpAttack??0) && !view.cornerJump && !view.rivalDodge && !view.blockRecovery &&
        gap>bodyGap(actor,rival)+8 && gap<268 && (!threat || threat.eta>.29) && opening) {
      view.jumpAttack=botJumpAttack(actor,targetAt,canDive ? dive : null,allowNormal,guardDelay,time>=(bot?.nextAirProbe??0));
    }
  }
  for (const [key,move] of Object.entries(attacks)) {
    option(move,{id:key,family:key.endsWith('Kick')?'kick':'hand',
      opener:routes.some(route=>route.input[0]===key),value:key==='headbutt'?1.5:0,input:{keys:[key]}});
  }
  const followUp=rival.reaction?.followUp;
  const replyTime=Math.max(rival.stun,view.blockRecovery);
  const ownOpening=followUp?.owner===actor.index && rival.stun>0 &&
    (followUp.kind!=='wetReturn' || actor.wetReturnAt!==undefined && combatTime-actor.wetReturnAt<=wetArrivalStun);
  if (view.ready && !view.rivalDodge && !view.rivalGuard && !rivalAir && (ownOpening || view.blockRecovery>0)) {
    const openers=view.options.filter(move=>move.opener && actor.stamina>=botComboCost[2] && !actor.exhausted);
    const contact=openers.filter(move=>move.contactTime!=null && move.contactTime+balanceStep<=replyTime)
      .sort((a,b)=>a.contactTime-b.contactTime)[0];
    if (contact) view.comboReply=contact;
    else if (ownOpening && !wetAnchored) {
      for (const time of [.08,.16,.24,.32]) {
        if (time>=replyTime || !openers.length) break;
        const {body:target}=targetAt(time);
        const x=actor.x+actor.face*Math.min(actor.model.speed*1.77*time,
          Math.max(0,(target.x-actor.x)*actor.face-bodyGap(actor,target)));
        if (Math.abs(x-actor.x)<6 || actor.stamina<86*time+botComboCost[2]) continue;
        const runner={...actor,x:clamp(x,stageBounds.left,stageBounds.right),walking:false,running:false};
        const fits=openers.some(({id})=>{
          const eta=botContactTime(runner,{move:attacks[id],face:actor.face,elapsed:0},future=>targetAt(time+future));
          return eta!==null && time+eta+balanceStep<=replyTime;
        });
        if (fits) {
          view.comboApproach=true;
          break;
        }
      }
    }
  }
  option(actor.model.moves.upper,{id:'upper',family:'upper',value:rivalAir?12:-5,input:{keys:['down','highPunch'],spacing:0}});
  option(actor.model.moves.crouchPunch,{id:'crouchPunch',family:'hand',value:view.rivalCrouch?4:-2,input:{keys:['down','lowPunch'],spacing:0}});
  option(actor.model.moves.crouchKick,{id:'crouchKick',family:'kick',value:view.rivalGuard&&!view.rivalCrouch?5:-2,input:{keys:['down','lowKick'],spacing:0}});
  option(actor.model.moves.trip,{id:'trip',family:'kick',commandTime:balanceStep,value:view.rivalGuard?5:1,input:{keys:['back','lowKick'],spacing:1}});
  option(throwMove,{id:'throw',family:'throw',min:actor.model.width+rival.model.width,max:throwRange(actor,rival),
    value:view.rivalGuard?14:-4,input:{throw:true}});
  const hasSummons=hazards.some(hazard=>hazard.owner===actor.index && (hazard.type==='summon' || hazard.type==='wetChild'));
  const rivalReach=contactReach(rival.model,rival.model.moves.highKick)*fighterScale+actor.model.width*.40;
  if (chargeMove) {
    const min=clamp(rivalReach+44,242,282);
    view.kitingRange={min,max:min+125};
  }
  for (const ability of actor.model.abilities) {
    if (ability.move.airOnly || wetAnchored && ability.move.swampDive || (ability.onlyAgainst && rival.model.id!==ability.onlyAgainst) ||
        (actor.cooldowns.get(ability)??0)>combatTime ||
        ability.move.staminaCost>actor.stamina || !potAbilityAvailable(actor,ability.move)) continue;
    const move=prepareAbility(actor,ability.move);
    const special={id:ability.name,family:'special',
      commandTime:(ability.input.length-1)*3*balanceStep,input:{keys:ability.input,spacing:3}};
    if(move.spawn==='potMemory'){
      const vulnerable=kosyakFury(rival) || (rival.rageCharge??0)>=18 ||
        rageActive(rival)||edTeaActive(rival)||potRageActive(rival);
      if(vulnerable&&!rivalAir&&!view.rivalGuard&&gap>=100&&gap<=potMemoryRange&&!threat){
        option(move,{...special,min:100,max:potMemoryRange,damage:0,value:28,ranged:true});
      }
    }else if(move.spawn==='potTaunt'){
      const visibleAttack=threat && !threat.projectile && threat.eta>=.27 && threat.eta<=.58;
      const bait=!threat&&(view.rivalApproaching&&gap<178||gap<140&&!view.rivalGuard&&rivalRecovery<.12);
      if(!rivalAir&&!rival.downed&&gap<=200&&(visibleAttack||bait)){
        option(move,{...special,min:75,max:200,damage:0,value:visibleAttack?24:19,ranged:true});
      }
    }else if(move.spawn==='potBan'){
      if(!potRageActive(actor)&&gap>=235&&!view.rivalApproaching&&Math.min(threat?.eta??Infinity,rangedRelease)>.56){
        option(move,{...special,min:235,max:900,damage:0,value:25,ranged:true,unblockable:true});
      }
    }else if(move.potKick==='ground'||move.potKick==='low'){
      option(move,{...special,value:4});
    }else if(move.potSlap){
      option(move,{...special,damage:move.damage*(potLightBuild(rival.model)?1.25:1)});
    }else if (move.spawn==='edTea') {
      if (!edTeaActive(actor) && gap>=230 && (!threat || threat.eta>.48)) {
        option(move,{...special,min:230,max:900,damage:0,value:38,ranged:true,unblockable:true});
      }
    } else if (move.spawn==='kosyakShout') {
      if (rival.strike?.move.provocation || rival.provocationUntil>combatTime || rival.model.provocativeCostume) {
        option(move,{...special,min:0,max:900,damage:0,value:35,ranged:true,unblockable:true});
      }
    } else if (move.spawn==='rage' && !ranging && actor.rageCharge>=move.damageThreshold) {
      option(move,{...special,rage:true,min:111,max:stageBounds.right-stageBounds.left});
    } else if (move.spawn==='sanyaSmoke') {
      if (!threat && !inSanyaSmoke(actor)) option(move,{...special,min:280,max:540,value:21});
    } else if (move.spawn==='sanyaRewind') {
      const mark=actor.sanyaMark;
      if (mark?.until>combatTime && Math.abs(mark.x-rival.x)>gap+130) {
        option(move,{...special,reposition:true,max:200,value:16});
      } else if (!threat && !(mark?.until>combatTime)) {
        option(move,{...special,min:300,max:540,value:7});
      }
    } else if (move.spawn==='blink') {
      option(move,{...special,reposition:true,min:88,max:move.distance});
    } else if (move.spawn==='anchor') {
      option(ranging ? {...move,startup:.20,recovery:.24} : move,{...special,min:124,max:stageBounds.right-stageBounds.left,
        damage:6,travelTime:Math.max(0,gap-22)/(ranging?1650:1120),
        ranged:true,closesGap:true});
    } else if (move.spawn==='wetAnchor') {
      if (!rival.jumping && rival.downed<.55 && !anchorRemaining) {
        option(move,{...special,min:rivalReach+24,max:540,damage:0,unblockable:true,ranged:true,
          travelTime:wetAnchorArrival,value:rival.guard || rivalRecovery>.25 ? 28 : 18});
      }
    } else if (move.spawn==='portal' || move.spawn==='kosyakGeyser') {
      const release=special.commandTime+move.startup;
      const mark=targetAt(special.commandTime).body.x;
      const eta=release+portalWarmup;
      const {mask}=targetAt(eta);
      if (hurtboxContact(mask,portalBounds(mark))) {
        option(move,{...special,min:0,max:stageBounds.right-stageBounds.left,damage:move.spawn==='kosyakGeyser' ? beerGeyserHit.damage : portalHit.damage,
          ranged:true,level:'low',travelTime:portalWarmup,value:gap>320 ? 9 : 1});
      }
    } else if (move.spawn==='cloud') {
      const {offset,radius,activation}=botCloudArea;
      const approach=(rival.lastX-rival.x)*actor.face;
      const rivalRoom=actor.face>0 ? stageBounds.right-rival.x : rival.x-stageBounds.left;
      const closesOnZone=gap>126 && approach>.5 &&
        (rivalRoom<radius || actor.knock*actor.face< -45);
      const canPlace = !rivalAir && (rival.downed || closesOnZone);
      if (canPlace) option(move,{...special,min:offset,max:offset+radius+width,
        damage:4,level:'low',travelTime:activation,zoneControl:true,
        value:rival.downed?25:20});
    } else if (move.spawn in botHazardRange) {
      const [min,max,damage]=botHazardRange[move.spawn];
      const keeper=botSpacingSpawns.has(move.spawn);
      const travelTime=botHazardTravel[move.spawn]?.(gap) ?? Math.max(.06,gap*.00065);
      const afterWakeup=move.startup+special.commandTime+travelTime-rival.downed;
      const release=move.startup+special.commandTime;
      const gapAtRelease=gap-approachSpeed*Math.max(0,release-guardDelay);
      const wantsSummon=botSummons.has(move.spawn) && !hasSummons && !rivalAir && !view.blockRecovery;
      const summonRange=Math.max(235,rivalReach+24+approachSpeed*Math.max(0,release-guardDelay));
      const safeSummon=wantsSummon && gap>=summonRange && gap<=max &&
        Math.min(threat?.eta??Infinity,rangedRelease)>release+.11;
      if (wantsSummon && !view.rivalApproaching && !threat && gap<235 && gap>=187 && view.room>100) {
        view.summonRetreat=true;
      }
      option(move,{...special,min,max,damage:move.spawn==='arthur'&&ranging?20:damage,
        ranged:true,spaceTool:keeper,safeSummon,
        anchorFollowUp:anchorRemaining>release+travelTime+.08 && gapAtRelease>rivalReach+18 &&
          Math.min(threat?.eta??Infinity,rangedRelease)>release+.09 &&
          (move.spawn==='ouroboros' || move.spawn==='summon' && wantsSummon),
        spacingCast:keeper && gap>=view.kitingRange?.min && gap<=max && !rivalAir && !hasSummons &&
          gapAtRelease>rivalReach+14 && Math.min(threat?.eta??Infinity,rangedRelease)>release+.08,
        preparesWakeup:keeper && gap>=min+25 && afterWakeup>=-.04 && afterWakeup<=.50,
        level:['arthur','summon'].includes(move.spawn)?'low':'mid',
        travelTime,value:move.spawn==='wetBrood' && gap>235 ? 5 : 0});
    } else if (move.charge) {
      const proneTime=special.commandTime+.10+.105;
      if (rival.downed>proneTime && gap<=proneSpitRange) {
        option({...move,startup:.10},{...special,min:54,max:proneSpitRange,damage:move.damage,
          travelTime:.105,hitsProne:true,value:8});
        continue;
      }
      const power=clamp((gap-158)/284,0,1);
      const chargeTime=.08+(move.charge.max-.08)*power;
      const speed=move.projectile+(move.charge.projectile-move.projectile)*power;
      const damage=move.damage+(move.charge.damage-move.damage)*power;
      const startup=Math.max(move.startup,chargeTime);
      const release=special.commandTime+startup;
      const travelTime=Math.max(.09,(gap-45)/speed);
      const anchorFollowUp=anchorRemaining>release+travelTime+.08;
      const min=anchorFollowUp ? Math.max(rivalReach+34,view.kitingRange.min-42) : view.kitingRange.min;
      const safeCharge=gap>=min && gap-approachSpeed*Math.max(0,release-guardDelay)>rivalReach+18 &&
        Math.min(threat?.eta??Infinity,rangedRelease)>release+.09 && time>=(bot?.nextCharge??0);
      if (safeCharge) {
        option({...move,startup},{...special,min,max:475,ranged:true,spaceTool:true,spacingCast:true,
          anchorFollowUp,damage,travelTime,value:5,input:{...special.input,hold:chargeTime}});
      }
      if (rivalAir || guardDelay>=special.commandTime+move.startup+.16 || gap>=view.kitingRange.min) {
        option(move,{...special,min:95,max:222,ranged:true,damage:move.damage,
          travelTime:Math.max(.09,(gap-45)/move.projectile),value:rivalAir?8:0});
      }
    } else if (move.projectile) {
      const range=move.projectileToEdge ? stageBounds.right-stageBounds.left : move.projectileRange??350;
      const amplified=move.visual==='bass' && inSanyaSmoke(actor);
      option(move,{...special,min:112,max:range,ranged:true,damage:move.visual==='apple'?move.damage*3:move.damage+(amplified?5:0),
        travelTime:Math.max(0,gap-45)/move.projectile});
    } else if (move.swampDive) {
      const opening=view.rivalCrouch || rivalRecovery>.18 || rival.stun>.14 ||
        view.rivalApproaching && gap>=205 && !threat;
      if (opening && canDive && gap>=bodyGap(actor,rival)+10 && gap<=280) {
        option(move,{...special,landingCommitment:true,value:0});
      }
    } else if (!move.spawn) {
      const charged=move.beerBurst && rival.beer>=beerBurstCost;
      option(move,{...special,damage:move.damage+(charged?beerBurstDamage:0),
        value:move.edProneFollow&&view.rivalDown?18:move.launch||move.knockdown?4:0});
    }
  }
  return view;
}

function smartBalanceDecide(actor,rival,pilot,frame) {
  pilot.fightingBot ??= createFightingBot(pilot.style.id,pilot.random);
  const view=readBotView(actor,rival,pilot,frame);
  if (pilot.shown) {
    for (const option of view.options) {
      if (option.family === 'special' && !pilot.shown.has(option.id)) option.value += 18;
    }
  }
  const intent=decideFightingBot(pilot.fightingBot,view);
  if (intent.cancel) {
    pilot.keys.length=0;
    pilot.charge=null;
  }
  if (intent.hold && intent.keys) {
    const from=frame+(intent.keys.length-1)*(intent.spacing??3);
    pilot.charge={key:intent.keys.at(-1),from,hold:intent.hold,
      expires:from+Math.ceil(.23/balanceStep),started:false};
  }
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
    if (key==='backHighKick') {
      move(-actor.face);
      buttons[xbox.y]=true;
    } else if (key==='forward'||key==='back') move(key==='forward'?actor.face:-actor.face);
    else if (key==='up'||key==='down') directions[key]=true;
    else if (commands[key]!==undefined) buttons[commands[key]]=true;
  }
  if (pilot.charge && frame>pilot.charge.from) {
    const charge=pilot.charge;
    const matchingStrike=actor.strike?.key===charge.key && actor.strike.move.charge;
    if (matchingStrike) {
      charge.started=true;
      const held=actor.strike.heldCharge??0;
      const incoming=Math.min(view.threat?.eta??Infinity,view.rangedRelease);
      if (actor.strike.chargeReady ||
          held>=charge.hold ||
          held>=.17 && incoming+.05<charge.hold-held) pilot.charge=null;
      else buttons[commands[charge.key]]=true;
    } else if (charge.started || frame>=charge.expires) {
      pilot.charge=null;
      if (charge.started) pilot.fightingBot.nextCharge=view.time+1.05;
    } else {
      buttons[commands[charge.key]]=true;
    }
  }
  return balancePad(pilot,buttons,directions);
}

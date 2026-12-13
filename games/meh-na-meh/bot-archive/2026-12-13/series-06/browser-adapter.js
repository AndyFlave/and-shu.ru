'use strict';

const botHazardRange = {
  hiccup: [104,305,15], summon: [135,440,13],
  ouroboros: [150,435,18], arthur: [109,326,16], portal: [161,260,14]
};
const botCloudArea = { offset: 48, radius: 95, growth: 64/.70, activation: .27 };
const botPhysicsStep = balanceStep / 2;

function botProjectedPose(fighter,time,followWalk,strike=fighter.strike) {
  const launches = fighter.takeoff>0 && time>=fighter.takeoff;
  const airborne = launches || !grounded(fighter);
  const vy = launches ? -fighter.model.jump : fighter.vy;
  const acceleration = launches ? jumpGravity : gravityFor(fighter);
  const direction = fighter.jumpDirection;
  const airSpeed = launches ? direction*fighter.model.airSpeed*(direction===-fighter.face?.79:1) : fighter.airX;
  const airLeft = airborne ? (Math.sqrt(vy**2+2*acceleration*Math.max(0,floor-fighter.y))-vy)/acceleration : 0;
  const airTime = launches ? time-fighter.takeoff : time;
  const air = Math.min(airTime,airLeft);
  const landed = airborne && airTime>=airLeft;
  const y = landed ? floor : Math.min(floor,fighter.y+vy*air+acceleration*air*air/2);
  const hurt = Math.max(0,fighter.downed-time);
  const walking = followWalk && fighter.walking && !strike && !airborne;
  const walkTime = walking ? Math.min(time,.28) : 0;
  const speed = fighter.model.speed * (rageActive(fighter)?fighter.rageMove.speedMultiplier:1);
  const walkDirection = walking ? Math.sign(fighter.x-(fighter.lastX??fighter.x)) : 0;
  const walk = walkDirection*walkTime*speed*(fighter.running?1.77:1);
  const backstep = -fighter.face*415*Math.min(time,fighter.backstep);
  const drift = fighter.knock*(1-Math.exp(-7*time))/7;
  const travel = strike?.move.travel ? strike.face*strike.move.travel : 0;
  const progress = elapsed => {
    const t=clamp(elapsed/strikeTravelTime(strike),0,1);
    return t*t*(3-2*t);
  };
  const shift = travel ? travel*(progress(strike.elapsed+time)-progress(strike.elapsed)) : 0;
  const expiry = strike && strike.move.startup+strike.move.active+strike.move.recovery;
  const elapsed = strike && strike.elapsed+time;
  const reaction = fighter.reaction;
  const reactionAge = reaction && reaction.age+time;
  return {...fighter,x:clamp(fighter.x+walk+backstep+drift+airSpeed*air+shift,stageBounds.left,stageBounds.right),
    y,vy:landed?0:vy+acceleration*air,walking,downed:hurt,airTime:launches?air:fighter.airTime+air,
    crouch:fighter.crouch&&!airborne,guard:fighter.guard&&!airborne,
    stride:fighter.stride+walkTime*(fighter.running?23:13)*walkDirection,
    landing:landed && (fighter.jumping||launches) ? Math.max(0,(fighter.airSpent?.093:.058)-(airTime-air)) : Math.max(0,fighter.landing-time),
    takeoff:Math.max(0,fighter.takeoff-time),roll:landed?0:launches?direction:fighter.roll,
    jumping:!landed && (launches || fighter.jumping),
    backstep:Math.max(0,fighter.backstep-time),
    strike:strike && elapsed>=0 && elapsed<expiry && !(landed&&fighter.airSpent) ? {...strike,elapsed} : null,
    reaction:reaction && (reactionAge<=reaction.length || hurt || y<floor) ? {...reaction,age:reactionAge} : null};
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
  const {move,elapsed}=strike;
  const first=Math.max(botPhysicsStep,Math.ceil((move.startup-elapsed-1e-8)/botPhysicsStep)*botPhysicsStep);
  const last=move.startup+move.active-elapsed;
  if (first>=last) return null;
  const lastFrame=Math.max(first,Math.floor((last-1e-8)/botPhysicsStep)*botPhysicsStep);
  const middle=Math.round((first+lastFrame)/2/botPhysicsStep)*botPhysicsStep;
  for (const time of [first,middle,lastFrame]) {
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
      threats.push({token:strike,eta,level:move.level,unblockable:Boolean(move.throw),kind:strike.ability?.name??move.pose});
    }
  }
  for (const shot of projectiles) {
    if (shot.touched || shot.owner===actor.index || (actor.x-shot.x)*shot.face<0) continue;
    const eta=shot.move.visual==='katana' ? botKatanaContactTime(actor,shot) :
      Math.abs(actor.y-shot.y)>175 ? null : Math.max(0,(Math.abs(actor.x-shot.x)-actor.model.width-8)/shot.move.projectile);
    if (eta!==null && eta<.62) threats.push({token:shot,eta,level:shot.move.level,projectile:true,kind:shot.move.visual??'projectile'});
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
      case 'summon': {
        const radius=hazard.radius??31;
        const eta=Math.max(0,(distance-radius-actor.model.width)/254)+(hazard.wait??0);
        if (eta<.32) threats.push({token:hazard,eta,level:'low',projectile:true,kind:hazard.type});
        break;
      }
      case 'portal':
        if (distance<70 && !hazard.touched) threats.push({token:hazard,eta:Math.max(0,.3-hazard.age),level:'mid',kind:'portal'});
        break;
      case 'ouroboros':
        if (hazard.phase!=='fling' && (actor.x-hazard.x)*hazard.face>=0 && distance<211) {
          threats.push({token:hazard,eta:hazard.phase==='aim'?.25:0,level:'low',projectile:true,kind:'ouroboros'});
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
  const strikeRecovery=opponentStrike && (strikePhase(opponentStrike)==='recovery' ||
      opponentStrike.landed && !opponentStrike.linkTarget) ?
    opponentStrike.move.startup+opponentStrike.move.active+opponentStrike.move.recovery-opponentStrike.elapsed : 0;
  const rivalRecovery=Math.max(rival.landing,strikeRecovery);
  const view={
    time,gap,threat,attacks,rivalRecovery,rivalAir,rivalStun:rival.stun,airCover:needsAirCover(actor,rival),
    blockRecovery:actor.reaction?.kind==='guard' && opponentStrike?.landed ? strikeRecovery : 0,
    turning:gap>2 && (rival.x-actor.x)*actor.face<0,
    rivalHp:rival.hp,rivalGuard:rival.guard,rivalCrouch:rival.crouch,rivalDown:rival.downed>0,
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
      blocked:isContactMove(actor.strike.move) && actor.strike.landed && rival.guardStun && actor.strike.contactResult==='Блок',
      lowGuard:rival.crouch,
      confirmed:actor.strike.connected && Boolean(actor.strike.linkTarget?.stun) && grounded(actor) && !actor.stun &&
        !actor.strike.linkTarget?.breakoutPending && actor.strike.elapsed<actor.strike.followUpUntil} : null
  };
  const wide=actor.model.abilities.some(({move})=>move.projectile || move.spawn in botHazardRange || move.spawn==='anchor');
  view.preferredMax=Math.max(...Object.values(attacks).map(move=>contactReach(actor.model,move)+width))+(wide?30:0);
  const targetAt=botTargetForecast(rival,true);
  let replies;
  function option(move,extra) {
    const timings=actor.exhausted ? {...move,startup:move.startup*1.24,recovery:move.recovery*1.28} : move;
    const commandTime=extra.commandTime??0;
    const directions=commandTime ? extra.input.keys.slice(0,-1) : [];
    const steps=directions.reduce((total,key)=>total+(key==='forward'?1:key==='back'?-1:0),0);
    const walkSpeed=actor.model.speed*(ranging?actor.rageMove.speedMultiplier:1);
    const source=steps ? {...actor,x:clamp(actor.x+actor.face*steps*walkSpeed*balanceStep,stageBounds.left,stageBounds.right)} : actor;
    const strike={move:timings,face:actor.face,elapsed:-commandTime};
    const contactTime=isContactMove(move) ? botContactTime(source,strike,targetAt) : undefined;
    const release=contactTime??commandTime+timings.startup;
    let interruption=null;
    const slowSetup=move.spawn && move.startup>=.38 && rival.walking && (rival.x-rival.lastX)*actor.face<0;
    if (slowSetup && gap>=(extra.min??0) && gap<=(extra.max??Infinity)) {
      const rivalBusy=opponentStrike
        ? opponentStrike.move.startup+opponentStrike.move.active+opponentStrike.move.recovery-opponentStrike.elapsed : 0;
      const replyReaction=pilot.fightingBot?.profile.reaction??.123;
      replies??=botReplyPlans(actor,rival,Math.max(rivalBusy,rival.stun,rival.landing,rival.backstep),replyReaction);
      interruption=botOpeningRisk(source,strike,release,replies);
    }
    view.options.push({min:0,max:contactReach(actor.model,move)+width+(move.travel??0)*.68,
      startup:timings.startup,recovery:timings.recovery,travelTime:0,damage:move.damage??0,level:move.level,
      groundOnly:move.groundOnly,unblockable:move.throw,value:0,contactTime,interruption,...extra});
  }
  if (view.airborneAttack && !view.busy && !view.queued && gap<210) {
    const {moves}=actor.model;
    view.airContact={
      highPunch:botContactTime(actor,{move:actor.roll?moves.flipPunch:moves.airPunch,face:actor.face,elapsed:0},targetAt),
      highKick:botContactTime(actor,{move:actor.roll?moves.flipKick:moves.airKick,face:actor.face,elapsed:0},targetAt)
    };
    const dive=actor.model.abilities.find(ability=>ability.move.airOnly && (actor.cooldowns.get(ability)??0)<=combatTime);
    if (dive && !view.rivalAir && !view.rivalDodge && (!view.rivalGuard || view.rivalCrouch)) {
      const commandTime=(dive.input.length-1)*2*balanceStep;
      const origin=botProjectedPose(actor,commandTime,false);
      if (floor-origin.y>85) {
        const source={...origin,roll:0,vy:Math.max(570,origin.vy),airX:actor.face*415};
        const contact=botContactTime(source,{move:dive.move,face:actor.face,elapsed:0}, time=>targetAt(time+commandTime));
        if (contact!==null) view.airDive={keys:dive.input,eta:contact+commandTime};
      }
    }
  }
  if (!view.ready || view.queued) return view;
  for (const [key,move] of Object.entries(attacks)) {
    option(move,{id:key,family:key.endsWith('Kick')?'kick':'hand',
      opener:routes.some(route=>route.input[0]===key),value:key==='headbutt'?1.5:0,input:{keys:[key]}});
  }
  option(actor.model.moves.upper,{id:'upper',family:'upper',value:rivalAir?12:-5,input:{keys:['down','highPunch'],spacing:0}});
  option(actor.model.moves.crouchPunch,{id:'crouchPunch',family:'hand',value:view.rivalCrouch?4:-2,input:{keys:['down','lowPunch'],spacing:0}});
  option(actor.model.moves.crouchKick,{id:'crouchKick',family:'kick',value:view.rivalGuard&&!view.rivalCrouch?5:-2,input:{keys:['down','lowKick'],spacing:0}});
  option(actor.model.moves.trip,{id:'trip',family:'kick',commandTime:balanceStep,value:view.rivalGuard?5:1,input:{keys:['back','lowKick'],spacing:1}});
  option(throwMove,{id:'throw',family:'throw',min:actor.model.width+rival.model.width,max:throwRange(actor,rival),
    value:view.rivalGuard?14:-4,input:{throw:true}});
  for (const ability of actor.model.abilities) {
    if (ability.move.airOnly || (ability.onlyAgainst && rival.model.id!==ability.onlyAgainst) ||
        (actor.cooldowns.get(ability)??0)>combatTime) continue;
    const move=ability.move;
    const special={id:ability.name,family:'special',
      commandTime:(ability.input.length-1)*3*balanceStep,input:{keys:ability.input,spacing:3}};
    if (move.spawn==='rage' && !ranging && actor.rageCharge>=move.damageThreshold) {
      option(move,{...special,rage:true,min:111,max:stageBounds.right-stageBounds.left});
    } else if (move.spawn==='blink') {
      option(move,{...special,reposition:true,min:88,max:move.distance});
    } else if (move.spawn==='anchor') {
      option(ranging ? {...move,startup:.20,recovery:.24} : move,{...special,min:124,max:stageBounds.right-stageBounds.left,
        damage:6,travelTime:Math.max(0,gap-22)/(ranging?1650:1120),
        ranged:true,closesGap:true});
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
      option(move,{...special,min,max,damage:move.spawn==='arthur'&&ranging?20:damage,
        ranged:true,level:['arthur','summon','cloud','ouroboros'].includes(move.spawn)?'low':'mid',
        travelTime:Math.max(.06,gap*.00065)});
    } else if (move.projectile) {
      const range=move.projectileToEdge ? stageBounds.right-stageBounds.left : Math.min(350,move.projectileRange??350);
      option(move,{...special,min:112,max:range,ranged:true,
        travelTime:Math.max(0,gap-45)/move.projectile});
    } else if (!move.spawn) {
      option(move,{...special,value:move.launch||move.knockdown?4:0});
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

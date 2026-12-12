'use strict';

const botHazardRange = {
  hiccup: [104,305,15], summon: [135,440,13],
  ouroboros: [150,435,18], arthur: [109,326,16], portal: [161,260,14]
};
const botCloudArea = { offset: 48, radius: 95, growth: 64/.70, activation: .27 };

function botThreats(actor, rival) {
  const threats=[];
  const gap = Math.abs(actor.x-rival.x);
  const strike = rival.strike;
  if (strike) {
    const {move,elapsed}=strike;
    const eta=Math.max(0,move.startup-elapsed);
    const approach=Math.min(.25,eta);
    const actorX=actor.x+actor.airX*approach;
    const rivalX=rival.x+rival.airX*approach;
    const atImpact=(actorX-rivalX)*strike.face;
    if (elapsed<move.startup+move.active && !strike.landed && isContactMove(move) &&
        (atImpact>0 || (actor.x-rival.x)*strike.face>0) &&
        Math.min(gap,Math.abs(atImpact))<=contactReach(rival.model,move)+(move.travel??0)+actor.model.width+2 &&
        !(move.groundOnly && !grounded(actor))) {
      threats.push({token:strike,eta,level:move.level,unblockable:Boolean(move.throw),kind:strike.ability?.name??move.pose});
    }
  }
  for (const shot of projectiles) {
    if (shot.owner===actor.index || (actor.x-shot.x)*shot.face<0 || Math.abs(actor.y-shot.y)>175) continue;
    const eta=Math.max(0,(Math.abs(actor.x-shot.x)-actor.model.width-8)/shot.move.projectile);
    if (eta<.62) threats.push({token:shot,eta,level:shot.move.level,projectile:true,kind:shot.move.visual??'projectile'});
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

function botAirWhiff(actor,rival,move) {
  if (grounded(rival) || !isContactMove(move) || !Number.isFinite(move.height)) return false;
  const contains = time => {
    const y = Math.min(floor, rival.y+rival.vy*time+gravity*time*time*.5);
    const offset = rival.x+rival.airX*time-actor.x;
    const reach = contactReach(actor.model,move)+rival.model.width+(move.travel??0);
    const height=actor.y-move.height;
    return offset*actor.face>=0 && Math.abs(offset)<=reach &&
      height+move.band>=y-rival.model.height*.93 && height-move.band<=y+2;
  };
  return !contains(move.startup) && !contains(move.startup+move.active*.75);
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
  const strikeRecovery=opponentStrike && strikePhase(opponentStrike)==='recovery' ?
    opponentStrike.move.startup+opponentStrike.move.active+opponentStrike.move.recovery-opponentStrike.elapsed : 0;
  const rivalRecovery=Math.max(rival.landing,strikeRecovery);
  const view={
    time,gap,threat,attacks,rivalRecovery,rivalAir,rivalStun:rival.stun,airCover:needsAirCover(actor,rival),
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
  function option(move,extra) {
    view.options.push({min:0,max:contactReach(actor.model,move)+width+(move.travel??0)*.68,
      startup:move.startup,recovery:move.recovery,travelTime:0,damage:move.damage??0,level:move.level,
      groundOnly:move.groundOnly,unblockable:move.throw,value:0,willWhiff:botAirWhiff(actor,rival,move),...extra});
  }
  if (!view.ready || view.queued) return view;
  for (const [key,move] of Object.entries(attacks)) {
    option(move,{id:key,family:key.endsWith('Kick')?'kick':'hand',
      opener:routes.some(route=>route.input[0]===key),value:key==='headbutt'?1.5:0,input:{keys:[key]}});
  }
  option(actor.model.moves.upper,{id:'upper',family:'upper',value:rivalAir?12:-5,input:{keys:['down','highPunch'],spacing:0}});
  option(actor.model.moves.crouchPunch,{id:'crouchPunch',family:'hand',value:view.rivalCrouch?4:-2,input:{keys:['down','lowPunch'],spacing:0}});
  option(actor.model.moves.crouchKick,{id:'crouchKick',family:'kick',value:view.rivalGuard&&!view.rivalCrouch?5:-2,input:{keys:['down','lowKick'],spacing:0}});
  option(actor.model.moves.trip,{id:'trip',family:'kick',value:view.rivalGuard?5:1,input:{keys:['back','lowKick'],spacing:1}});
  option(throwMove,{id:'throw',family:'throw',min:actor.model.width+rival.model.width,max:actor.model.width+rival.model.width+27,
    value:view.rivalGuard?14:-4,input:{throw:true}});
  for (const ability of actor.model.abilities) {
    if ((ability.onlyAgainst && rival.model.id!==ability.onlyAgainst) ||
        (actor.cooldowns.get(ability)??0)>combatTime) continue;
    const move=ability.move;
    const special={id:ability.name,family:'special',
      commandTime:(ability.input.length-1)*3*balanceStep,input:{keys:ability.input,spacing:3}};
    if (move.spawn==='rage' && !ranging && actor.rageCharge>=move.damageThreshold) {
      option(move,{...special,rage:true,min:111,max:500});
    } else if (move.spawn==='blink') {
      option(move,{...special,reposition:true,min:88,max:move.distance});
    } else if (move.spawn==='anchor') {
      option(move,{...special,min:124,max:stageBounds.right-stageBounds.left,damage:6,travelTime:Math.max(0,gap-22)/1120,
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
      option(move,{...special,min:112,max:Math.min(350,move.projectileRange??350),ranged:true,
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

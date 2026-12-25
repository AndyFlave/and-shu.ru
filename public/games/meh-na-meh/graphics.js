'use strict';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const snow = Array.from({ length: 68 }, (_, index) => ({
  x: (index * 307 + (index % 7) * 29) % 1100,
  y: (index * 163) % 510,
  speed: 10 + index % 20,
  size: index % 11 === 0 ? 2 : 1,
  alpha: .2 + (index % 7) * .075
}));

function shape(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx, color, x, y, wide, tall) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, wide, tall, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawEdProp(ctx, name, x, y, width, verticalScale = 1) {
  const image = edProps[name];
  if (!image?.naturalWidth) return;
  const height = width * image.naturalHeight / image.naturalWidth * verticalScale;
  ctx.drawImage(image, x - width / 2, y - height / 2, width, height);
}

function drawEdHalo(ctx, x, y) {
  ctx.save();
  ctx.strokeStyle = '#ffdb83';
  ctx.lineWidth = 2.7;
  ctx.shadowColor = '#ffcf68';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawEdGrapple(ctx, grab, viewportLeft, viewportWidth = arenaViewport.width) {
  const { source, target } = grab.hit;
  const progress = grab.elapsed / grab.style.time;
  ctx.save();
  if (grab.wedding) {
    const curtain = easeGrapple((progress - .15) / .16) * (1 - easeGrapple((progress - .62) / .22));
    ctx.fillStyle = 'rgba(7,6,9,' + curtain * .94 + ')';
    ctx.fillRect(viewportLeft, 0, viewportWidth, arenaViewport.height);
    if (curtain > .52) {
      ctx.globalAlpha = curtain;
      ctx.fillStyle = '#e9dcb6';
      ctx.font = 'bold 22px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('За сараем…', viewportLeft + viewportWidth / 2, floor - 205);
    }
  } else {
    const hand = posePoint(source, [.69, .43]);
    const body = posePoint(target, [.49, .43]);
    if (hand && body) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#b28a5c';
      ctx.beginPath();
      ctx.moveTo(hand.x, hand.y);
      ctx.quadraticCurveTo((hand.x + body.x) / 2, Math.max(hand.y, body.y) + 10, body.x, body.y);
      ctx.ellipse(body.x, body.y, 26, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const spritePoses = {
  idle: .50, guard: .49, jab: .42, kick: .27, cast: .43,
  'body-punch': .43, 'low-kick': .24, 'crouch-punch': .50, 'crouch-knee': .45, 'crouch-kick': .38,
  'trip-windup': .60, 'guard-high': .50, 'guard-low': .50, 'throw-grab': .38,
  hook: .48, sweep: .25, tuck: .50, land: .50,
  'block-stand': .50, 'block-crouch': .49, 'hit-back': .53, 'hit-air': .51, upper: .49, trip: .29,
  'hiccup-ready': .49, 'hiccup-gasp': .50, 'hiccup-out': .45, 'hiccup-recoil': .50,
  'serpent-guide': .44, 'serpent-lift': .43, 'serpent-toss': .38,
  'serpent-pull': .50, 'serpent-backswing': .47, 'serpent-roll': .46,
  soaked: .50, 'swamp-melt': .46, 'swamp-pool': .47,
  'rage-shout': .50, 'headbutt-windup': .50, headbutt: .50, 'headbutt-recover': .50,
  'low-grip-back-right': .43, 'low-grip-back-left': .43, 'low-grip-held': .47, 'low-grip-shaken': .48,
  'spit-up': .50, 'swamp-dive': .44, 'swamp-grab': .43, 'swamp-stomp': .52,
  'katana-reach': .4633, 'katana-draw': .4618, 'katana-load': .5303, 'katana-release': .4092,
  'katana-swing': .4699, 'katana-raise': .4484, 'katana-chop': .4744, 'katana-cut': .4986,
  'prone-rest': .52, 'prone-compress': .52, 'prone-twist': .52, 'swamp-plant': .50, 'swamp-rebound': .50,
  anchor: .43, verdict: .38, scruff: .40, shoulder: .50, stone: .45, clipboard: .45,
  blink: .50, microphone: .44, inhale: .50, exhale: .50,
  'bottle-windup': .50, 'bottle-swing': .37, 'bottle-recover': .50,
  'point-shout': .37, drink: .50, 'puddle-fall': .48, 'puddle-prone': .50,
  'bottle-rise': .42, 'hangover-hook': .42,
  'spine-draw': .51, 'spine-swing': .35, 'spine-turn': .65,
  'tea-drink': .51, 'tea-reveal': .49, 'rope-coil': .43, 'rope-cast': .31, 'rope-pull': .39,
  'wood-toss': .46, 'apple-toss': .45, 'tea-sit': .49, 'wedding-return': .50,
  'bike-mount': .44, 'bike-ram': .44, 'bike-skid': .48,
  'memory-wipe': .50, 'taunt-turn': .50, 'taunt-back': .50,
  'coach-windup': .37, 'coach-slap': .45, 'coach-recover': .53,
  headphones: .50, 'headphones-lost': .50, 'pot-rage': .50, 'rap-charge': .4872,
  candy: .50, 'friendly-turn': .50,
  'spin-ground-1': 0.4839,
  'spin-ground-2': 0.4839,
  'spin-ground-3': 0.4764,
  'spin-ground-4': 0.4201,
  'spin-ground-5': 0.255,
  'spin-ground-6': 0.2295,
  'spin-ground-7': 0.3306,
  'spin-ground-8': 0.4921,
  'spin-air-1': 0.5164,
  'spin-air-2': 0.4779,
  'spin-air-3': 0.6312,
  'spin-air-4': 0.5527,
  'spin-air-5': 0.2982,
  'spin-air-6': 0.3333,
  'spin-air-7': 0.5274,
  'spin-air-8': 0.4946,
  'spin-low-1': 0.4768,
  'spin-low-2': 0.498,
  'spin-low-3': 0.3952,
  'spin-low-4': 0.2936,
  'spin-low-5': 0.4457,
  'spin-low-6': 0.5609,
  'spin-rush-hit': 0.2449,
  'spin-rush-recover': 0.3808
};
const potKickFrames = {
  ground: { windup: ['spin-ground-1','spin-ground-2','spin-ground-3','spin-ground-4'],
    hit: 'spin-ground-5', recover: ['spin-ground-6','spin-ground-7','spin-ground-8'] },
  air: { windup: ['spin-air-2','spin-air-3','spin-air-4'],
    hit: 'spin-air-5', recover: ['spin-air-6','spin-air-7'] },
  low: { windup: ['spin-low-1','spin-low-2','spin-low-3'],
    hit: 'spin-low-4', recover: ['spin-low-5','spin-low-6'] },
  rush: { windup: ['rap-charge','spin-ground-4'],
    hit: 'spin-rush-hit', recover: ['spin-rush-recover','spin-ground-8'] }
};
const potKickContactPoints = {
  'spin-ground-5': [[0.6782,0.2687],[0.9653,0.2445]],
  'spin-air-5': [[0.6892,0.4622],[0.9574,0.3625]],
  'spin-low-4': [[0.6802,0.6594],[0.9642,0.6377]],
  'spin-rush-hit': [[0.6641,0.3241],[0.9697,0.2911]]
};

function kickSequencePose(poses, progress) {
  return poses[Math.min(poses.length - 1, Math.max(0, Math.floor(progress * poses.length)))];
}

function potKickPose(strike) {
  const {move, elapsed} = strike;
  const frames = potKickFrames[move.potKick];
  if (elapsed < move.startup) return kickSequencePose(frames.windup, elapsed / move.startup);
  if (elapsed < move.startup + move.active) return frames.hit;
  return kickSequencePose(frames.recover, (elapsed - move.startup - move.active) / move.recovery);
}

function potKickHitbox(fighter, strike) {
  const activeStrike = { ...strike, elapsed: strike.move.startup + Math.min(.01, strike.move.active / 2) };
  const view = combatFighterFrame({ ...fighter, strike: activeStrike });
  const points = potKickContactPoints[view?.pose];
  if (!points) return null;
  const contact = points.map(([u, v]) => framePoint(view, u, v));
  const pad = 10 * fighterScale;
  return {
    left: Math.min(...contact.map(point => point.x)) - pad,
    right: Math.max(...contact.map(point => point.x)) + pad,
    top: Math.min(...contact.map(point => point.y)) - pad,
    bottom: Math.max(...contact.map(point => point.y)) + pad
  };
}
const commonPoses = ['idle', 'guard', 'jab', 'kick', 'cast', 'hook', 'sweep', 'tuck', 'land',
  'block-stand', 'block-crouch', 'hit-back', 'hit-air', 'upper', 'trip',
  'body-punch', 'low-kick', 'crouch-punch', 'crouch-knee', 'crouch-kick', 'trip-windup', 'guard-high', 'guard-low', 'throw-grab',
  'prone-rest', 'prone-compress', 'prone-twist'];
const headbuttPoses = { startup: 'headbutt-windup', active: 'headbutt', recovery: 'headbutt-recover' };
const lowGripPose = face => face > 0 ? 'low-grip-back-right' : 'low-grip-back-left';
const lowGripHands = { 'low-grip-back-right': [.94, .56], 'low-grip-back-left': [.936, .558] };
const lowGripSocket = [.43, .60];
const fighterSprites = new Map(fighterRoster.map(fighter => [
  fighter.id,
  Object.fromEntries([...commonPoses, ...(fighter.specialPoses ?? []),
    ...fighterLocomotionClips(fighter).flatMap(clip =>
      [...clip.frames, ...(clip.settle ?? [])].map(frame => frame.pose)),
    ...Object.keys(fighter.jumpPivots ?? {}),
    ...Object.keys(fighter.groundCombatPivots ?? {}),
    ...Object.keys(fighter.reactionPivots ?? {}),
    ...(fighter.stanceTransitions ? [...fighter.stanceTransitions.crouch, fighter.stanceTransitions.turn].map(frame => frame.pose) : [])].map(pose => {
    const image = createFighterArtImage(fighter, pose);
    return [pose, image];
  }))
]));
const fighterCollisionSprites = new Map(fighterRoster.map(model => {
  const sprites = fighterSprites.get(model.id);
  const canonical = model.artVariant === undefined ? { ...sprites } : Object.fromEntries(Object.keys(sprites).map(pose => [pose,
    createFighterResource(model.id, 'assets/' + (model.art ?? model.id) + '-' + pose + '.webp')]));
  return [model.id, canonical];
}));
const potFriendSprites = new Map(fighterRoster.filter(model => model.id !== 'potekha').map(model=>{
  const image = createFighterArtImage(model, 'friend-back', model.id);
  return [model.id,image];
}));
const ouroborosSprite = createFighterResource('shushun', 'assets/ouroboros-beast.webp');
const wetRunFrames = ['run-one', 'run-two', 'run-three', 'run-four'];
const wetChildSprites = Object.fromEntries([...wetRunFrames, 'high', 'leap', 'crawl', 'rise'].map(pose => {
  const image = createFighterResource('shushun', 'assets/wet-child-' + pose + '.webp');
  return [pose, image];
}));
const arthurSprites = Object.fromEntries(Object.keys(arthurAssists).map(action => {
  const image = createFighterResource('katyukha', 'assets/arthur-' + action + '.webp');
  return [action, image];
}));
const ragingArthurSprite = createFighterResource('katyukha', 'assets/arthur-rage.webp');
const katanaSprite = createFighterResource('tanya', 'assets/tanya-katana-weapon.webp');
const katanaScabbard = createFighterResource('tanya', 'assets/tanya-katana-scabbard.webp');
const edProps = Object.fromEntries(['bike', 'wood', 'apple', 'tea'].map(name => {
  const image = createFighterResource('eluardo', 'assets/eluardo-prop-' + name + '.webp');
  return [name, image];
}));

function abilityPose(strike) {
  const pose = strike.move.pose;
  const phase = strikePhase(strike);
  if (strike.move.spawn === 'sanyaSmoke') {
    if (phase === 'startup') return 'inhale';
    return strike.elapsed < strike.move.startup + .29 ? 'exhale' : 'idle';
  }
  if (strike.move.potKick) return potKickPose(strike);
  if (pose === 'coach-slap') return phase === 'startup' ? 'coach-windup' : phase === 'active' ? 'coach-slap' : 'coach-recover';
  if (pose === 'taunt-back') return phase === 'startup' && strike.elapsed < strike.move.startup * .55 ? 'taunt-turn' : 'taunt-back';
  if (pose === 'headphones') return phase === 'startup' ? 'headphones' : phase === 'active' ? 'headphones-lost' : 'pot-rage';
  if (pose === 'memory-wipe') return pose;
  if (pose === 'spine-swing' || pose === 'spine-turn') {
    if (phase === 'startup') return pose === 'spine-turn' ? 'spine-turn' : 'spine-draw';
    return phase === 'active' ? 'spine-swing' : strike.elapsed < strike.move.startup + strike.move.active + .10 ? 'spine-turn' : 'spine-draw';
  }
  if (pose === 'tea-drink') return phase === 'recovery' ? 'tea-reveal' : 'tea-drink';
  if (pose === 'rope-cast' || pose === 'rope-pull') return phase === 'startup' ? 'rope-coil' : pose;
  if (pose === 'bike-ram' || pose === 'bike-skid') {
    return phase === 'startup' ? 'bike-mount' : phase === 'active' ? pose :
      strike.elapsed < strike.move.startup + strike.move.active + .13 ? 'bike-skid' : 'land';
  }
  if (pose === 'wood-toss' || pose === 'apple-toss') {
    return phase === 'startup' ? 'tea-reveal' : phase === 'active' ? pose : 'idle';
  }
  if (strike.move.pose === 'bottle-swing') {
    const phase = strikePhase(strike);
    return phase === 'startup' ? 'bottle-windup' : phase === 'active' ? 'bottle-swing' : 'bottle-recover';
  }
  if (['point-shout','drink','puddle-fall','bottle-rise','hangover-hook'].includes(strike.move.pose)) {
    return strike.move.pose;
  }
  if (strike.move.pose === 'grabLow' && strike.elapsed >= strike.move.startup * .82 &&
      strike.elapsed < strike.move.startup + strike.move.active) return lowGripPose(strike.face);
  if (strike.move.pose === 'spit-up' || (strike.spitAt !== undefined &&
      strike.elapsed >= strike.spitAt - .075 && strike.elapsed < strike.spitAt + .16)) return 'spit-up';
  if (strike.move.pose === 'swamp-dive') return 'swamp-dive';
  if (strike.move.pose === 'hiccup') {
    const time = strike.elapsed - strike.move.startup;
    if (time < -.085) return 'hiccup-ready';
    if (time < 0) return 'hiccup-gasp';
    if (time >= hiccupBeat * 2 + .14) return 'hiccup-recoil';
    const beat = time % hiccupBeat;
    return beat < .068 ? 'hiccup-out' : beat < .123 ? 'hiccup-recoil' : 'hiccup-gasp';
  }
  if (strike.move.pose === 'ouroboros') {
    if (strike.elapsed < strike.move.startup * .41) return 'serpent-pull';
    if (strike.elapsed < strike.move.startup) return 'serpent-backswing';
    return strike.elapsed < strike.move.startup + .29 ? 'serpent-roll' : null;
  }
  if (strike.move.pose === 'wet-ritual') {
    const time = strike.elapsed;
    if (time < .23) return 'soaked';
    return time < .46 ? 'swamp-melt' : 'swamp-pool';
  }
  if (strike.move.pose === 'anchor' && strike.elapsed >= .10 && strike.elapsed <= .51) return 'anchor';
  if (strike.move.pose === 'rage-shout' && strike.elapsed >= strike.move.startup * .45) return 'rage-shout';
  return null;
}

function fighterSpriteSize(model, idle, frame) {
  const scale = fighterScale * model.heightCm * (182 / 175) / idle.naturalHeight;
  const weightAtReferenceHeight = model.weightKg * (175 / model.heightCm) ** 2;
  const widthScale = (weightAtReferenceHeight / 80) ** .35;
  return {
    width: frame.naturalWidth * scale * widthScale,
    height: frame.naturalHeight * scale
  };
}

function strikeTransition(fighter, phase) {
  const { move, elapsed } = fighter.strike;
  const windingUp = phase === 'startup';
  const duration = windingUp ? move.startup : move.recovery;
  const progress = clamp((windingUp ? elapsed : elapsed - move.startup - move.active) / Math.max(.001, duration), 0, 1);
  const weight = isHeavyStrike(move) ? 1 : .6;
  const bend = windingUp ? -(progress ** 2) : (1 - progress) ** 2;
  const low = fighter.crouch || move.pose === 'sweep' || move.pose === 'upper';
  const braced = grounded(fighter) && (windingUp ? progress >= .38 : progress < .44);
  if (move.pose === 'trip') {
    const pose = windingUp ? (progress >= .28 ? 'trip-windup' : null) : progress < .46 ? 'crouch-kick' : 'guard';
    return { pose, angle: bend * .13 };
  }
  return {
    pose: braced ? (low ? 'guard' : 'block-stand') : null,
    angle: bend * weight * (windingUp ? .12 : .14)
  };
}

function locomotionFrame(fighter) {
  if (!canAnimateLocomotion(fighter) || fighter.walkFacing !== fighter.face) return null;
  const transition = fighter.walkTransition;
  if (transition) {
    const poses = transition.clip.settle;
    const index = Math.min(poses.length - 1, Math.floor(transition.elapsed / transition.duration * poses.length));
    return poses[transition.mode === 'start' ? poses.length - 1 - index : index];
  }
  const clip = fighter.walkClip;
  const distance = fighter.walkDistance;
  if (!clip || !fighter.walkDirection || !fighter.walking || distance == null) return null;
  let frame = clip.frames[0];
  for (let index = 1; index < clip.frames.length; index++) {
    const next = clip.frames[index];
    if (distance < (frame.distance + next.distance) / 2) break;
    frame = next;
  }
  if (distance >= (frame.distance + clip.cycleDistance) / 2) {
    frame = clip.frames[0];
  }
  // The frame selects a pose; its position follows the simulated movement continuously.
  return { pose: frame.pose, pivot: frame.pivot ?? clip.pivot };
}

function stanceFrame(fighter) {
  const transitions = fighter.model.stanceTransitions;
  if (!transitions || !canAnimateStance(fighter)) return null;
  const progress = fighter.stanceCrouch;
  if (progress > 0 && progress < 1) {
    const index = Math.floor(progress * transitions.crouch.length);
    return transitions.crouch[index];
  }
  if (!fighter.crouch && fighter.stanceTurn > 0) return transitions.turn;
  return null;
}

function renderLocomotionX(fighter, fraction) {
  const reacting = fighter.model.reactionPivots && (fighter.reaction || fighter.downed || fighter.reactionRise);
  if (fraction === 1 || fighter.previousTickX === undefined ||
      (!fighter.jumping && !reacting && !locomotionFrame(fighter) && !(fighter.bodyPushed && canAnimateLocomotion(fighter)))) return fighter.x;
  return fighter.previousTickX + (fighter.x - fighter.previousTickX) * fraction;
}

function renderFlightY(fighter, fraction) {
  const launched = fighter.model.reactionPivots && fighter.reaction && !grounded(fighter);
  if ((!fighter.jumping && !launched) || fighter.previousTickY === undefined || fraction === 1) return fighter.y;
  return fighter.previousTickY + (fighter.y - fighter.previousTickY) * fraction;
}

function jumpTurnAngle(fighter) {
  const progress = fighter.airTime / (2 * fighter.model.jump / jumpGravity);
  const turn = clamp((progress - .14) / .70, 0, 1);
  return fighter.roll * fighter.face * Math.PI * 2 * turn * turn * (3 - 2 * turn);
}

function jumpMotionPose(fighter, progress) {
  if (!fighter.model.jumpPivots) return null;
  if (fighter.takeoff) return fighter.takeoff > jumpTakeoffTime(fighter.model) * .46 ? 'jump-anticipate' : 'jump-push';
  if (fighter.jumpLanding && fighter.landing) return fighter.landing > .055 ? 'jump-land' : 'jump-anticipate';
  if (!fighter.jumping) return null;
  if (progress < .075) return 'jump-push';
  if (progress < .28) return 'jump-rise';
  if (progress < .73) return 'jump-apex';
  return 'jump-fall';
}

function groundAttackPose(fighter, phase) {
  const { model, strike } = fighter;
  if (!model.groundCombatPivots || !phase || !grounded(fighter) || strike.ability || strike.move.potKick) return null;
  const { move, elapsed } = strike;
  if (move.pose !== 'jab' && move.pose !== 'kick') return null;
  if (phase === 'active') return move.pose;
  if (phase === 'startup') {
    const early = elapsed < move.startup * .42;
    return move.pose === 'jab' ? (early ? 'jab-windup' : 'jab-extend') : (early ? 'kick-shift' : 'kick-chamber');
  }
  const progress = (elapsed - move.startup - move.active) / move.recovery;
  if (progress < .44) return move.pose + '-retract';
  if (progress < .86) return move.pose + '-settle';
  return 'idle';
}

function kickSupportOffset(fighter, pose, phase, idle) {
  const { model, strike } = fighter;
  if (!model.kickSupportShift || strike.move.pose !== 'kick' || phase === 'active') return 0;
  const { move, elapsed } = strike;
  const progress = phase === 'startup' ? easeGrapple(elapsed / move.startup) :
    1 - easeGrapple((elapsed - move.startup - move.active) / move.recovery);
  const celProgress = pose === 'idle' ? 0 : pose === 'kick-shift' || pose === 'kick-settle' ? .5 : 1;
  const travel = model.kickSupportShift * fighterSpriteSize(model, idle, idle).width;
  return strike.face * (progress - celProgress) * travel;
}

function guardMotionPose(fighter) {
  if (!fighter.model.groundCombatPivots || !fighter.hp || !grounded(fighter) || fighter.downed ||
      fighter.strike || fighter.throwFrame || fighter.anchorBind) return null;
  const level = fighter.crouch ? 'low' : 'high';
  if (fighter.reaction?.kind === 'guard' && fighter.reaction.age < .075) {
    return 'guard-' + (fighter.reaction.guardLevel ?? level) + '-impact';
  }
  if (fighter.stanceCrouch > 0 && fighter.stanceCrouch < 1) {
    if (!fighter.guard) return null;
    const poses = fighter.model.stanceTransitions?.crouch;
    if (poses?.length) return poses[Math.floor(fighter.stanceCrouch * poses.length)].pose;
  }
  const motion = fighter.guardMotion;
  if (!motion || motion.level !== level) return null;
  if (fighter.guard ? motion.progress < 1 : motion.progress > 0 && canAnimateStance(fighter) && !fighter.walking) {
    return 'guard-' + level + '-enter';
  }
  return null;
}

function reactionMotionPose(fighter) {
  const { model, reaction } = fighter;
  if (!model.reactionPivots || !fighter.hp || fighter.throwFrame || fighter.wetRitual) return null;
  if (fighter.downed && grounded(fighter)) {
    if (fighter.proneLanding > 0 || fighter.downed > proneRiseWindow) return null;
    return fighter.downed > proneRiseWindow * .52 ? 'reaction-getup-seated' : 'reaction-getup-kneel';
  }
  if (!grounded(fighter)) {
    if (!reaction || reaction.releasePose || reaction.kind === 'guard' || reaction.kind === 'grabbed') return null;
    if (reaction.kind === 'trip') return reaction.age < .05 && fighter.vy < 0 ? 'reaction-heavy' : 'reaction-trip-drop';
    return fighter.vy < 0 ? 'reaction-air-rise' : 'reaction-air-fall';
  }
  if (fighter.strike || fighter.guard || fighter.takeoff || fighter.anchorBind) return null;
  if (fighter.walking || fighter.backstep || (fighter.crouch && !fighter.stun)) {
    return reaction && reaction.kind !== 'guard' ? (fighter.crouch ? 'guard' : 'idle') : null;
  }
  if (fighter.reactionRise > 0) return 'reaction-rise';
  if (!reaction || reaction.kind === 'guard' || reaction.kind === 'grabbed' || reaction.releasePose) return null;
  const heavy = reaction.heavy || reaction.finisher;
  if (reaction.age < (heavy ? .09 : .055)) return heavy ? 'reaction-heavy' : 'reaction-light';
  if (fighter.stun || reaction.age < (heavy ? .205 : .145)) return heavy ? 'reaction-heavy-recover' : 'reaction-light-recover';
  return fighter.crouch ? 'guard' : 'idle';
}

function fighterFrame(fighter, staggerTime = null, sprites = fighterSprites.get(fighter.model.id)) {
  if (fighter.wetRitual) return null;
  const { model, strike, reaction, throwFrame } = fighter;
  if (!sprites?.idle.naturalWidth) return null;
  const moving = fighter.walking && fighter.hp > 0;
  const fallen = grounded(fighter) && (fighter.downed || !fighter.hp);
  const proneRecoil = fighter.proneHitAt === undefined ? Infinity : combatTime - fighter.proneHitAt;
  const floorPose = fighter.downed && fighter.proneLanding > 0 ? 'prone-compress' : reaction?.prone && fighter.downed && reaction.age < .34
    ? (reaction.age < .13 ? 'prone-compress' : 'prone-twist')
    : 'prone-rest';
  const movementPose = fighter.movementPose ?? 1;
  const stride = moving ? Math.sin(fighter.stride) * movementPose : 0;
  const jumpProgress = fighter.airTime / (2 * model.jump / jumpGravity);
  const contactPhase = strike && isContactMove(strike.move) ? strikePhase(strike) : null;
  const headbutt = strike?.move.pose === 'headbutt';
  const tucked = fighter.jumping && jumpProgress > .14 && jumpProgress < .84;
  const recoveryAge = contactPhase === 'recovery' ? strike.elapsed - strike.move.startup - strike.move.active : 0;
  const followThroughTime = contactPhase === 'recovery' ? Math.min(.058, strike.move.recovery * .20) : 0;
  const followThrough = followThroughTime > recoveryAge && !fighter.jumping;
  const jumpMotion = jumpMotionPose(fighter, jumpProgress);
  let pose = jumpMotion ?? (fighter.takeoff || fighter.landing ? 'land' : tucked ? 'tuck' : fighter.crouch ? 'guard' : 'idle');
  if (fighter.takeoff && model.id === 'potekha') pose = 'spin-air-1';
  if (fighter.landing && fighter.potLandingUntil > combatTime) pose = 'spin-air-8';
  const delivery = strike && (contactPhase ? contactPhase === 'active' || followThrough :
    strike.elapsed > strike.move.startup * .62 &&
    strike.elapsed < strike.move.startup + strike.move.active + strike.move.recovery * .36);
  const katana = strike && katanaAnimation(strike);
  const special = katana?.pose ?? (strike && abilityPose(strike));
  const airLimb = jumpMotion && fighter.jumping && strike && !strike.ability && !special &&
    (strike.move.pose === 'jab' || strike.move.pose === 'kick');
  const groundAttack = !special && groundAttackPose(fighter, contactPhase);
  const guardMotion = guardMotionPose(fighter);
  const reactionMotion = reactionMotionPose(fighter);
  const transition = contactPhase && !headbutt && !delivery && !special && !airLimb && !groundAttack ? strikeTransition(fighter, contactPhase) : null;
  if (staggerTime !== null) pose = 'hit-back';
  else if (throwFrame) pose = sprites[throwFrame.pose]?.naturalWidth ? throwFrame.pose :
    (throwFrame.held ? 'hit-air' : 'throw-grab');
  else if (!strike && !fighter.stun && !fallen && fighter.forgotUntil && fighter.forgotUntil > combatTime) pose = 'tea-reveal';
  else if (fallen && reactionMotion) pose = reactionMotion;
  else if (fallen && proneRecoil < .18) pose = proneRecoil < .086 ? 'prone-compress' : 'prone-twist';
  else if (fallen && sprites[floorPose]?.naturalWidth) pose = floorPose;
  else if (headbutt) {
    const phasePose = headbuttPoses[contactPhase];
    pose = sprites[phasePose]?.naturalWidth ? phasePose : 'idle';
  }
  else if (special) pose = special;
  else if (airLimb) {
    if (delivery) pose = strike.move.pose === 'kick' ? 'jump-kick' : 'jump-punch';
    else if (contactPhase === 'startup' || recoveryAge < strike.move.recovery * .40) pose = 'jump-windup';
  }
  else if (groundAttack) pose = groundAttack;
  else if (delivery) {
    if (fighter.jumping) pose = strike.move.pose === 'kick' ? 'crouch-kick' : 'crouch-punch';
    else if (strike.move.pose === 'grabLow') pose = 'idle';
    else pose = { drive: 'cast', reek: 'guard', summon: 'cast', trip: 'sweep' }[strike.move.pose] ?? strike.move.pose;
  } else if (transition?.pose) {
    pose = transition.pose;
  } else if (guardMotion) {
    pose = guardMotion;
  } else if (fighter.guard) {
    const guardPose = fighter.crouch ? 'guard-low' : 'guard-high';
    pose = sprites[guardPose]?.naturalWidth ? guardPose : fighter.crouch ? 'block-crouch' : 'block-stand';
  } else if (!strike && !fighter.stun && fighter.wetReturnAt !== undefined && combatTime - fighter.wetReturnAt < .16) {
    pose = 'soaked';
  } else if (fighter.hp && reaction?.kind === 'grabbed') {
    const grabbedPose = fighter.stun && reaction.strongDisorientation ? 'low-grip-shaken' : model.grabbedPose;
    pose = grabbedPose && sprites[grabbedPose]?.naturalWidth ? grabbedPose : 'hit-back';
  } else if (fighter.hp && fighter.anchorBind && !fighter.downed && grounded(fighter)) {
    pose = fighter.anchorBind.pull > 0 ? 'hit-back' : 'idle';
  } else if (reactionMotion) {
    pose = reactionMotion;
  } else if (!fighter.hp || fighter.downed || (reaction?.kind !== 'guard' && reaction && !strike && !fighter.takeoff)) {
    pose = !fighter.hp || fighter.downed || !grounded(fighter) ? 'hit-air' : 'hit-back';
  }
  const stance = !strike && staggerTime === null && (pose === 'idle' || pose === 'guard') ? stanceFrame(fighter) : null;
  const walkCandidate = stance ?? (pose === 'idle' ? locomotionFrame(fighter) : null);
  const walk = walkCandidate && sprites[walkCandidate.pose]?.naturalWidth ? walkCandidate : null;
  if (walk) pose = walk.pose;
  if (!sprites[pose]?.naturalWidth) pose = 'idle';
  let frame = sprites[pose];
  if (rageActive(fighter)) {
    const rageFrame = sprites[pose === 'block-stand' ? 'rage-idle' : 'rage-' + pose];
    if (rageFrame?.naturalWidth) frame = rageFrame;
  }
  const { width, height } = fighterSpriteSize(model, sprites.idle, frame);
  const step = moving && !walk ? Math.abs(stride) * 2 : 0;
  const released = pose === 'hit-air' && !fighter.downed && !grounded(fighter) ? reaction?.releasePose : null;
  const reactionPivot = model.reactionPivots?.[pose];
  const recoiling = pose === 'hit-back' || pose === 'hit-air' || reactionPivot !== undefined || reaction?.kind === 'grabbed';
  const lying = pose.startsWith('prone-') || pose === 'puddle-prone';
  const onFloor = lying || pose === 'reaction-getup-seated' || pose === 'reaction-getup-kneel';
  const face = throwFrame?.face ?? released?.face ??
    (lying && reaction ? reaction.from : pose === 'reaction-rise' ? fighter.reactionRiseFace ?? fighter.face :
      recoiling && reaction ? -reaction.from : strike?.face ?? fighter.face);
  const swordPose = katana?.pose === pose;
  const guardStancePivot = guardMotion === pose ? model.stanceTransitions?.crouch.find(frame => frame.pose === pose)?.pivot : undefined;
  const motionPivot = model.jumpPivots?.[pose] ?? model.groundCombatPivots?.[pose] ?? reactionPivot ?? guardStancePivot;
  let x = swordPose || walk || fighter.jumping || motionPivot !== undefined || groundAttack || canAnimateLocomotion(fighter) ? fighter.x : Math.round(fighter.x);
  let y = swordPose || fighter.jumping || motionPivot !== undefined ? fighter.y - step : Math.round(fighter.y - step);
  x += throwFrame?.offsetX ?? 0;
  if (strike?.contactStep || strike?.contactStepFrom) x += contactStepOffset(strike);
  if (groundAttack === pose) x += kickSupportOffset(fighter, pose, contactPhase, sprites.idle);
  y += throwFrame?.offsetY ?? 0;
  let angle = 0;
  const prone = onFloor ? 1 : throwFrame?.prone ?? (fallen ? 1 : 0);
  if (staggerTime !== null) {
    angle = reducedMotion.matches ? -.13 : -.13 + Math.sin(staggerTime * 6) * .10;
  } else if (throwFrame || released) {
    angle = throwFrame?.angle ?? released.angle + reaction.spin * Math.min(.30, reaction.age);
    if (!onFloor && (throwFrame?.held || released)) {
      const pivot = height * .48;
      x -= Math.sin(angle) * pivot * face;
      y += (Math.cos(angle) - 1) * pivot;
    }
  } else if (headbutt && pose === 'idle') {
    const { startup, active, recovery } = strike.move;
    if (contactPhase === 'startup') {
      const progress = strike.elapsed / startup;
      angle = -.11 * Math.sin(Math.PI * progress) + .29 * progress ** 4;
    } else if (contactPhase === 'active') {
      angle = .29 + .09 * Math.sin(Math.PI * (strike.elapsed - startup) / active);
    } else {
      angle = .29 * (1 - clamp((strike.elapsed - startup - active) / recovery, 0, 1)) ** 2;
    }
    const pivot = height * .44;
    x -= Math.sin(angle) * pivot * face;
    y += (Math.cos(angle) - 1) * pivot;
  } else if (fallen && !onFloor) {
    x += 17 * face;
    y += 7;
    angle = reaction?.prone ? -1.43 : -1.24;
  } else if (pose === 'hit-air' && reaction?.kind === 'trip') angle = -.22;
  else if (reaction?.kind === 'grabbed') angle = .21;
  else if (pose === 'hit-back') {
    angle = (reaction?.finisher ? -.22 : -.055) * (reaction ? Math.max(0, 1 - reaction.age / reaction.length) : 1);
  }
  else if (pose === 'reaction-trip-drop') {
    angle = -.16 - .50 * easeGrapple((.19 - airTimeRemaining(fighter)) / .19);
    const pivot = height * .50;
    x -= Math.sin(angle) * pivot * face;
    y += (Math.cos(angle) - 1) * pivot;
  }
  else if (reactionPivot !== undefined) angle = 0;
  else if (airLimb) {
    const lean = strike.move.pose === 'jab' ? .22 : .105;
    if (contactPhase === 'startup') {
      const from = strike.airTurnFrom ?? 0;
      angle = from + (lean - from) * easeGrapple(strike.elapsed / strike.move.startup);
    } else if (contactPhase === 'active') angle = lean;
    else angle = lean * (1 - easeGrapple(recoveryAge / strike.move.recovery));
    const pivot = height * .50;
    x -= Math.sin(angle) * pivot * face;
    y += (Math.cos(angle) - 1) * pivot;
  }
  else if (tucked && !delivery && fighter.roll && (!model.jumpPivots || !fighter.airSpent && !strike)) {
    const pivot = height * .50;
    angle = jumpTurnAngle(fighter);
    x -= Math.sin(angle) * pivot * face;
    y += (Math.cos(angle) - 1) * pivot;
  }
  else if (delivery && strike.move.pose === 'upper') {
    const progress = clamp((strike.elapsed - strike.move.startup) / strike.move.active, 0, 1);
    angle = .24 - .285 * easeGrapple(progress);
  }
  else if (delivery && pose === 'crouch-knee') angle = .12;
  else if (pose === 'low-grip-shaken') {
    angle = .085 * (easeGrapple(reaction.age / .13) - .8 * easeGrapple((reaction.age - .23) / .32));
  }
  else if (delivery && strike.move.pose === 'hook') angle = .075;
  else if (delivery && strike.move.pose === 'drive') angle = model.poseRotation?.drive ?? -.12;
  else if (delivery && strike.move.pose === 'verdict') angle = .10;
  else if (delivery && strike.move.pose === 'trip') {
    angle = .06 * clamp((strike.elapsed - strike.move.startup) / strike.move.active, 0, 1);
  }
  else if (delivery && fighter.jumping && pose === 'crouch-kick') angle = .12;
  else if (pose === 'swamp-dive') angle = .18;
  else if (pose === 'spit-up' && strike?.move.lowSpit && strike.move.damage <= 6) angle = .12;
  else if (transition) angle = transition.angle;
  else if (fighter.guard && reaction?.kind === 'guard' && !guardMotion) angle = -.035 * Math.min(1, (reaction.length - reaction.age) * 10);
  else if (fighter.running && !walk) angle = .18 * movementPose + stride * .045;
  else if (fighter.backstep) angle = -.17;
  else if (moving && !walk) angle = stride * .045;
  if (followThrough && !special && !headbutt && !groundAttack) {
    const recoil = clamp(recoveryAge / followThroughTime, 0, 1);
    x -= face * (1 + recoil * 8);
    angle += recoil * .075;
  }
  const view = { frame, pose, x, y, face, angle, width, height, drawX: -width * (motionPivot ?? walk?.pivot ?? spritePoses[pose]), drawY: 3 - height,
    katana: katana?.pose === pose ? katana : null };
  if (delivery && grounded(fighter) && (strike.move.pose === 'upper' || pose === 'crouch-knee')) {
    view.y += floor + 3 - frameBottom(view);
  }
  if (prone) lowerProneFrame(view, prone);
  if (pose === 'reaction-trip-drop') view.y += fighter.y + 2 - frameBottom(view);
  if (model.reactionPivots && !throwFrame && (reactionPivot !== undefined || lying || released)) {
    if (!grounded(fighter)) view.y -= Math.max(0, frameBottom(view) - floor - 2);
    view.reactionEdgeOffset = keepReactionInArena(view);
  }
  if (pose === 'low-grip-shaken') view.y += floor + 3 - frameBottom(view);
  if (fighter.jumping) keepJumpInFrame(view);
  return view;
}

function combatFighterFrame(fighter) {
  return fighterFrame(fighter, null, fighterCollisionSprites.get(fighter.model.id));
}

function posePoint(fighter, [u, v]) {
  const view = combatFighterFrame(fighter);
  if (!view) return null;
  return framePoint(view, u, v);
}

function framePoint(view, u, v) {
  const body = { ...view, cos: Math.cos(view.angle), sin: Math.sin(view.angle) };
  return silhouettePoint(body, view.drawX + u * view.width, view.drawY + v * view.height);
}

function proneSupport(fighter, u, pose) {
  const view = combatFighterFrame(pose ? { ...fighter, throwFrame: { ...fighter.throwFrame, pose } } : fighter);
  if (!view) return null;
  const row = spriteSilhouette(view.frame)?.rows.find(({left,right}) => u >= left && u <= right);
  return framePoint(view, u, (row?.top ?? .50) + .05);
}

function proneHalfWidth(model) {
  const sprites = fighterCollisionSprites.get(model.id);
  if (!sprites?.idle.naturalWidth) return 88;
  const poses = ['prone-rest', 'prone-compress', 'prone-twist'];
  return Math.max(...poses.map(pose => {
    const frame = sprites[pose];
    return frame?.naturalWidth ? fighterSpriteSize(model, sprites.idle, frame).width * .53 : 88;
  }));
}

function gripPoint(fighter) {
  const initialGrip = {
    nikitos: [.82, .25], shushun: [.83, .20], katyukha: [.83, .18],
    tanya: [.84, .19], lyokha: [.82, .19], sanya: [.84, .21]
  };
  const turnGrip = { 'trip-windup': [.66,.38], scruff: [.82,.28], 'swamp-grab': [.79,.66], 'swamp-dive': [.84,.41] };
  const pose = fighter.throwFrame?.pose;
  return turnGrip[pose] ?? initialGrip[fighter.model.id] ?? [.81,.22];
}

function transformFighterFrame(ctx, view) {
  ctx.translate(view.x, view.y);
  ctx.scale(view.face, 1);
  if (view.angle) ctx.rotate(view.angle);
}

const katanaBlade = { tip: 92, pommel: -12, guard: 15, rise: 8, depth: 8 };
const katanaGripPoints = {
  'katana-reach': [.3700, .0970], 'katana-draw': [.3887, .0348], 'katana-load': [.2030, .0886],
  'katana-swing': [.8671, .0896], 'katana-release': [.8983, .2245],
  'katana-raise': [.3156, .0364], 'katana-chop': [.8038, .0965], 'katana-cut': [.9251, .3700]
};
const scabbardAngle = 2.08;
const katanaCutContactAngle = -.55;
const katanaCutEndAngle = .09;
const katanaThrowAngles = [[0, scabbardAngle], [.56, scabbardAngle], [.70, 1.34], [.85, .42], [1, 0]];
const katanaCutAngles = [[0, -1.92], [.59, -1.92], [.83, -1.23], [1, katanaCutContactAngle]];

function katanaAngleAt(keys, progress) {
  const t = clamp(progress, 0, 1);
  const next = Math.max(1, keys.findIndex(([at]) => at >= t));
  const [startTime, startAngle] = keys[next - 1];
  const [endTime, endAngle] = keys[next];
  return startAngle + (endAngle - startAngle) * (t - startTime) / (endTime - startTime);
}

function katanaAnimation(strike) {
  const { move, elapsed } = strike;
  const { pose, startup, active, recovery } = move;
  const progress = elapsed / startup;
  if (pose === 'katana-throw') {
    if (progress >= 1) return { pose: elapsed < startup + active + .08 ? 'katana-release' : 'idle' };
    const frame = progress < .20 ? 'katana-reach' : progress < .38 ? 'katana-draw' : progress < .57 ? 'katana-raise' :
      progress < .73 ? 'katana-load' : progress < .88 ? 'katana-swing' : 'katana-release';
    return { pose: frame, angle: katanaAngleAt(katanaThrowAngles, progress),
      exposed: clamp((progress - .20) / .37, 0, 1), behind: progress < .70 };
  }
  if (pose !== 'katana-slash') return null;
  if (progress < .23) return { pose: 'katana-reach', angle: scabbardAngle, exposed: 0, behind: true };
  if (progress < 1) return { pose: progress < .68 ? 'katana-raise' : 'katana-chop',
    angle: katanaAngleAt(katanaCutAngles, progress), exposed: 1 };
  const afterContact = elapsed - startup;
  const swing = 1 - (1 - clamp(afterContact / (active * .72), 0, 1)) ** 2;
  const afterSwing = afterContact - active;
  if (afterSwing < recovery * .78) return { pose: 'katana-cut',
    angle: katanaCutContactAngle + (katanaCutEndAngle - katanaCutContactAngle) * swing, exposed: 1 };
  return { pose: 'katana-reach', angle: scabbardAngle, exposed: 0, behind: true };
}

function drawKatana(ctx, exposed = 1) {
  if (!katanaSprite.naturalWidth) return;
  const { tip, pommel, guard, rise, depth } = katanaBlade;
  const visibleTip = guard + (tip - guard) * exposed;
  if (exposed < 1) {
    ctx.beginPath();
    ctx.rect(pommel, -rise, visibleTip - pommel, rise + depth);
    ctx.clip();
  }
  ctx.drawImage(katanaSprite, pommel, -rise, tip - pommel, rise + depth);
}

function katanaReleasePoint(fighter) {
  const view = combatFighterFrame(fighter);
  if (view?.pose !== 'katana-release') return null;
  return framePoint(view, ...katanaGripPoints[view.pose]);
}

function heldKatana(view) {
  const { katana } = view;
  if (katana?.angle === undefined) return null;
  const [u,v] = katanaGripPoints[view.pose];
  return { ...katana, x: view.drawX + u * view.width, y: view.drawY + v * view.height };
}

function drawScabbard(ctx, fighter, view) {
  if (!view.katana || !katanaScabbard.naturalWidth) return;
  const sprites = fighterSprites.get(fighter.model.id);
  const reach = sprites['katana-reach'];
  if (!reach?.naturalWidth) return;
  const { width, height } = fighterSpriteSize(fighter.model, sprites.idle, reach);
  const [u,v] = katanaGripPoints['katana-reach'];
  const x = (u - spritePoses['katana-reach']) * width;
  const y = 3 + (v - 1) * height;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(scabbardAngle);
  ctx.scale(fighterScale, fighterScale);
  ctx.drawImage(katanaScabbard, katanaBlade.guard, -4.5, 86, 9);
  ctx.restore();
}

function drawHeldKatana(ctx, blade) {
  ctx.save();
  ctx.translate(blade.x, blade.y);
  ctx.rotate(blade.angle);
  ctx.scale(fighterScale, fighterScale);
  ctx.filter = 'none';
  ctx.shadowBlur = 0;
  drawKatana(ctx, blade.exposed);
  ctx.restore();
}

function drawFighter(ctx, fighter, mirror, staggerTime = null, handOnly = false, view = fighterFrame(fighter, staggerTime)) {
  if (!view) return;
  ctx.save();
  transformFighterFrame(ctx, view);
  if (handOnly) {
    const [u,v] = gripPoint(fighter);
    ctx.beginPath();
    ctx.ellipse(view.drawX + u * view.width, view.drawY + v * view.height, 19, 17, 0, 0, Math.PI * 2);
    ctx.clip();
  }
  if (fighter.shadow) {
    ctx.filter = 'brightness(0)';
    ctx.drawImage(view.frame, view.drawX, view.drawY, view.width, view.height);
    ctx.restore();
    return;
  }
  const filters = [];
  const blade = heldKatana(view);
  drawScabbard(ctx, fighter, view);
  if (blade?.behind) drawHeldKatana(ctx, blade);
  if (rageActive(fighter) || kosyakFury(fighter) || potRageActive(fighter)) {
    ctx.shadowColor = '#f47143';
    ctx.shadowBlur = 17;
  }
  else if (edTeaActive(fighter)) {
    ctx.shadowColor = '#f9d984';
    ctx.shadowBlur = 17;
  }
  else if (fighter.beer >= 60) {
    ctx.shadowColor = '#e6b15c';
    ctx.shadowBlur = 7;
  }
  if (fighter.swampPoison) filters.push('sepia(.20)', 'saturate(1.12)');
  if (mirror && fighter.index === 1) filters.push('hue-rotate(35deg)', 'saturate(.76)');
  if (filters.length) ctx.filter = filters.join(' ');
  ctx.drawImage(view.frame, view.drawX, view.drawY, view.width, view.height);
  if (fighter.flash > 0 && !fighter.throwFrame && !fighter.guard && fighter.reaction?.kind !== 'guard') {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= .23 * clamp(fighter.flash / .12, 0, 1);
    ctx.drawImage(view.frame, view.drawX, view.drawY, view.width, view.height);
    ctx.restore();
  }
  if (view.pose === 'inhale' || view.pose === 'exhale') {
    const inhaling = view.pose === 'inhale';
    const x = view.drawX + view.width * (inhaling ? .69 : .595);
    const y = view.drawY + view.height * (inhaling ? .155 : .212);
    const glow = inhaling ? Math.sin(Math.PI * fighter.strike.elapsed / fighter.strike.move.startup) : .15;
    ctx.save();
    ctx.globalAlpha = .45 + .55 * glow;
    ctx.shadowColor = '#ff5a14';
    ctx.shadowBlur = 3 + 9 * glow;
    ellipse(ctx, '#ffb339', x, y, 1.6 + glow, 1.6 + glow);
    ctx.restore();
  }
  if (fighter.strike && strikePhase(fighter.strike) === 'startup' &&
      ['wood-toss','apple-toss'].includes(fighter.strike.move.pose)) {
    const wood = fighter.strike.move.pose === 'wood-toss';
    drawEdProp(ctx, wood ? 'wood' : 'apple', view.drawX + view.width * .76,
      view.drawY + view.height * .38, wood ? 45 : 17);
  }
  if (fighter.strike?.combo && strikePhase(fighter.strike) === 'active' &&
      ['wood','apple'].includes(fighter.strike.move.visual)) {
    const wood = fighter.strike.move.visual === 'wood';
    drawEdProp(ctx, fighter.strike.move.visual, view.drawX + view.width * .91,
      view.drawY + view.height * .34, wood ? 47 : 20);
  }
  if (edTeaActive(fighter)) {
    ctx.shadowBlur = 0;
    drawEdHalo(ctx, 0, view.drawY - 5);
    if (['idle','guard','tea-reveal','tea-drink','block-stand'].includes(view.pose)) {
      ctx.shadowColor = '#ffe5a0';
      ctx.shadowBlur = 9;
      ellipse(ctx, '#fff0bd', view.drawX + view.width * .64, view.drawY + view.height * .12, 2.4, 1.7);
      ctx.shadowBlur = 0;
    }
  }
  if (fighter.edRope) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#b28b5b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -view.height * .57, 25, 9, -.06, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (blade && !blade.behind) {
    drawHeldKatana(ctx, blade);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(blade.x, blade.y, 7 * fighterScale, 5 * fighterScale, blade.angle, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(view.frame, view.drawX, view.drawY, view.width, view.height);
    ctx.restore();
  }
  if (fighter.stun && fighter.reaction?.disoriented) {
    ctx.filter = 'none';
    ctx.shadowBlur = 0;
    const turn = reducedMotion.matches ? 0 : fighter.reaction.age * 22;
    for (let index = 0; index < 3; index++) {
      const orbit = turn + index * Math.PI * 2 / 3;
      const x = 19 * Math.cos(orbit);
      const y = view.drawY - 11 + 6 * Math.sin(orbit);
      ellipse(ctx, '#503419c0', x, y, 6, 6);
      shape(ctx, '#ffe3a1', [[x - 4, y], [x, y - 4], [x + 4, y], [x, y + 4]]);
    }
  }
  if (fighter.anchorBind && !fighter.anchorBind.pull) {
    ctx.filter = 'none';
    ctx.strokeStyle = '#ffc579';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(6, view.drawY - 5, 23, 7, -.16, 0, Math.PI * 2);
    ctx.stroke();
    ellipse(ctx, '#fff1bb', 24, view.drawY - 9, 2.5, 2.5);
  }
  ctx.restore();
}


function drawPotHeadphones(ctx,x,y,angle) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.strokeStyle='#293038';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(0,1,13,Math.PI,0);ctx.stroke();
  ellipse(ctx,'#151c25',-12,5,4.7,8);
  ellipse(ctx,'#151c25',12,5,4.7,8);
  ctx.fillStyle='#bd7653';ctx.fillRect(-14,1,3,7);ctx.fillRect(11,1,3,7);ctx.restore();
}

function drawPotCandy(ctx,x,y,angle=0) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  shape(ctx,'#c68b45',[[-13,-6],[-5,-2],[-5,2],[-13,6]]);
  shape(ctx,'#c68b45',[[13,-6],[5,-2],[5,2],[13,6]]);
  ellipse(ctx,'#e7ab59',0,0,7,5);
  ellipse(ctx,'#f8d9a1',-1,-1,3,1.7);
  ctx.restore();
}

function drawOuroboros(ctx, hazard) {
  const fused = hazard.phase === 'fuse';
  const heat = fused ? Math.min(1, hazard.phaseTime / serpentFuse) : 0;
  ellipse(ctx, '#1b231a84', 0, floor - hazard.y, 30, 5);
  if (fused) {
    ctx.strokeStyle = heat > .62 ? '#db985bc0' : '#db985b70';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, serpentRadius, 5 + heat * 4, 0, 0, 2 * Math.PI);
    ctx.stroke();
  }
  if (ouroborosSprite.naturalWidth) {
    ctx.save();
    ctx.translate(0, -29 * serpentScale);
    ctx.scale(hazard.face * serpentScale, serpentScale);
    if (!reducedMotion.matches) ctx.rotate(hazard.rotation);
    ctx.drawImage(ouroborosSprite, -30, -29, 60, 58);
    ctx.restore();
  }
  if (fused) ellipse(ctx, '#ffd48694', 0, -26, 4 + 8 * heat, 3 + 6 * heat);
}

function drawSerpentBlast(ctx, effect) {
  const { x, y, life, serpentBlast: area } = effect;
  const width = area.right - area.left;
  const radius = width / 2;
  const height = y - area.top;
  const phase = 1 - life / serpentBlastLife;
  ctx.save();
  const glow = ctx.createLinearGradient(0, area.top, 0, y);
  glow.addColorStop(0, '#ffbb6c00');
  glow.addColorStop(.85, '#da764e72');
  glow.addColorStop(1, '#ffc78525');
  ctx.globalAlpha = (1 - phase) ** 2;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, height, 0, Math.PI, 2 * Math.PI);
  ctx.fill();
  ellipse(ctx, '#c17949a2', x, y - 2, radius, 10 + phase * 7);
  ctx.strokeStyle = '#ffc989';
  ctx.lineWidth = 2;
  for (const layer of [.70, .91, 1]) {
    ctx.beginPath();
    ctx.ellipse(x, y - 3, radius * layer, 6 + layer * 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ellipse(ctx, '#ffe29db0', x, y - 16, 22 * (1 - phase) + 4, 10 * (1 - phase) + 3);
  ctx.globalAlpha = 1 - phase;
  for (let index = 0; index < 14; index++) {
    const side = index % 2 ? -1 : 1;
    const spread = .65 + (index % 7) * .058;
    const lift = .36 + (index % 5) * .17;
    const travel = reducedMotion.matches ? .63 : 1 - (1 - phase) ** 3;
    ctx.save();
    ctx.translate(x + side * radius * spread * travel, y - 12 - height * lift * Math.sin(travel * Math.PI));
    if (!reducedMotion.matches) ctx.rotate(index + phase * side * 4);
    shape(ctx, index % 3 ? '#514332' : '#879356', [[-9,1],[-5,-5],[4,-4],[8,0],[1,6]]);
    shape(ctx, index % 3 ? '#d5a267' : '#decd86', [[-6,0],[-4,-4],[4,-3],[2,1]]);
    ctx.restore();
  }
  ctx.restore();
}

function drawWetChild(ctx, child) {
  ellipse(ctx, '#81926760', 0, floor - child.y + 2, 26, 4);
  if (child.wait > .11) return;
  const emerging = child.wait > 0;
  const pose = emerging ? 'rise' : child.airborne ? child.style :
    child.style === 'crawl' ? 'crawl' : wetRunFrames[Math.floor(child.gait) % wetRunFrames.length];
  const sprite = wetChildSprites[pose];
  if (!sprite?.naturalWidth) return;
  ctx.globalAlpha = emerging ? .65 * (1 - child.wait / .11) : Math.min(.95, child.life * 2.8);
  ctx.scale(child.face, 1);
  const scale = child.type === 'wetChild' ? .42 * 1.025 : .42;
  const width = sprite.naturalWidth * scale;
  const height = sprite.naturalHeight * scale;
  ctx.drawImage(sprite, -width * .53, -height + 2, width, height);
}

function drawWetAnchorMark(ctx, x) {
  ellipse(ctx, '#a9dbca36', x, floor + 1, 33, 7);
  ellipse(ctx, '#a9dbca69', x, floor + 1, 16, 3);
}

function drawWetAnchorChildren(ctx, hazard, target) {
  for (const side of [-1, 1]) {
    ctx.save();
    const holding = hazard.holding;
    const x = holding ? target.x + side * 34 * fighterScale : hazard.x + side * 19;
    const y = holding ? target.y + side * 2 : floor + side * 3;
    ctx.translate(x, y);
    ctx.scale(holding ? .74 : .88, holding ? .74 : .88);
    drawWetChild(ctx, { type: 'wetChild', y, face: holding ? -side : hazard.face,
      life: hazard.life, style: holding ? 'crawl' : 'run', gait: hazard.age * 21 + side + 1 });
    ctx.restore();
  }
}

function drawSwampSpit(ctx, shot) {
  const progress = shot.landingTime ? Math.min(1, shot.elapsed / shot.landingTime) : 0;
  const vy = shot.landingTime
    ? (floor - 17 - shot.releaseY - 300 * (1 - 2 * progress)) / shot.landingTime
    : shot.elapsed * shot.move.lob.gravity - shot.move.lob.riseSpeed;
  ctx.rotate(Math.atan2(vy, shot.move.projectile ?? 480));
  const drag = Math.sin(shot.elapsed * 27);
  ctx.fillStyle = '#aabc9fd0';
  ctx.beginPath();
  ctx.moveTo(-60, 9 + drag * 6);
  ctx.bezierCurveTo(-31, 12, -16, -14, 3, -9);
  ctx.bezierCurveTo(17, -11, 20, -1, 15, 5);
  ctx.bezierCurveTo(8, 14, -4, 5, -19, 9);
  ctx.bezierCurveTo(-38, 17, -49, 11, -60, 9 + drag * 6);
  ctx.fill();
  ctx.fillStyle = '#e6ead1';
  ctx.beginPath();
  ctx.moveTo(-34, 3);
  ctx.quadraticCurveTo(-10, -5, 5, -6);
  ctx.quadraticCurveTo(16, -6, 13, 0);
  ctx.quadraticCurveTo(3, -1, -3, 3);
  ctx.quadraticCurveTo(-20, 1, -34, 3);
  ctx.fill();
  ctx.strokeStyle = '#d7e5b075';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(6, 7);
  ctx.quadraticCurveTo(-16, 23 + drag * 8, -54, 18);
  ctx.stroke();
  for (let i = 0; i < 4; i++) ellipse(ctx, '#cae2a99e', -20 - 11 * i, 8 + i * 5 + drag * 3, 4 - .6 * i, 1.6);
}

function drawHiccupWave(ctx, wave) {
  const opacity = clamp((wave.range - wave.radius) / 95, 0, 1) * (1 - wave.radius / 940);
  ctx.globalAlpha = opacity;
  for (const [index, angle] of wave.angles.entries()) {
    const span = index === 0 ? .19 : .23;
    for (const [echo, offset] of [0, 13, 26].entries()) {
      const radius = wave.radius - offset;
      if (radius <= 0) continue;
      ctx.lineWidth = echo ? 2 : 3.2;
      ctx.strokeStyle = ['#fae2ff', '#efa0dfa5', '#a96db784'][echo];
      ctx.beginPath();
      ctx.arc(0, 0, radius, angle - span, angle + span);
      ctx.stroke();
    }
  }
}

function drawAnchor(ctx, thread, owner, clock) {
  const startX = owner.x + thread.face * 31 * fighterScale - thread.x;
  const startY = owner.y - 133 * fighterScale - thread.y;
  ctx.globalAlpha = thread.settled ? Math.min(1, thread.life * 9) : 1;
  for (let index = 0; index < 7; index++) {
    const lane = index - 3;
    const ripple = Math.sin(clock * 15 + index) * 5;
    ctx.strokeStyle = index % 2 ? '#eea492d9' : '#f9d1b3';
    ctx.lineWidth = index === 3 ? 2.5 : 1.15;
    ctx.beginPath();
    ctx.moveTo(startX, startY + lane * 1.4);
    ctx.quadraticCurveTo(startX * .55, startY * .48 + lane * 8 + ripple, 0, lane * 2.8);
    ctx.stroke();
  }
  ellipse(ctx, '#eb936547', 0, 0, thread.settled ? 17 : 11, 12);
  ellipse(ctx, '#ffe2bd', 0, 0, 3.2, 3.2);
}

const arthurWidths = { dash: 94, swipe: 83, leap: 94, roll: 62 };

function drawArthurPose(ctx, action, raging = false) {
  const sprite = raging && ragingArthurSprite.naturalWidth ? ragingArthurSprite : arthurSprites[action];
  if (!sprite.naturalWidth) return;
  const width = arthurWidths[action];
  const height = width * sprite.naturalHeight / sprite.naturalWidth;
  ctx.drawImage(sprite, -width * .53, -height, width, height);
}

function drawArthur(ctx, cat) {
  ctx.scale(cat.face, 1);
  ctx.globalAlpha = Math.min(1, cat.life * 8);
  const travelled = Math.abs(cat.x - cat.start);
  for (let index = 1; index <= 4 && index * 22 < travelled; index++) {
    const x = -index * 22;
    const y = index % 2 ? -2 : 3;
    ellipse(ctx, '#eab27c86', x, y, 4.3, 2.3);
    for (const toe of [-3, 0, 3]) ellipse(ctx, '#ffe2b498', x + toe + 3, y - 2.8, 1, 1);
  }
  if (cat.wait > 0) return;
  ctx.translate(0, -Math.abs(Math.sin(cat.gait)) * 4);
  if (cat.raging) {
    ctx.rotate(cat.settled ? -.12 : Math.sin(cat.gait) * .075);
    ctx.shadowColor = '#f77943';
    ctx.shadowBlur = 7;
  }
  drawArthurPose(ctx, cat.settled ? 'swipe' : 'dash', cat.raging);
  if (cat.raging && cat.settled) {
    ctx.strokeStyle = '#ffc281';
    ctx.lineWidth = 2;
    for (const y of [-27, -21, -15]) {
      ctx.beginPath();
      ctx.moveTo(23, y - 10);
      ctx.lineTo(47, y + 3);
      ctx.stroke();
    }
  }
}

function drawCatAssist(ctx, fighter) {
  const strike = fighter.strike;
  const action = strike?.move.cat;
  if (!action) return;
  const { startup, active, reach } = strike.move;
  const duration = startup + active + .18;
  if (strike.elapsed >= duration) return;
  const progress = clamp(strike.elapsed / startup, 0, 1);
  const release = clamp((strike.elapsed - startup) / (duration - startup), 0, 1);
  const x = fighter.x + strike.face * (25 + progress * (reach - 59) + release * 19);
  const hop = action === 'leap' ? 63 * Math.sin((progress * .5 + release * .5) * Math.PI) : 0;
  ctx.save();
  ctx.translate(x, fighter.y - hop);
  ctx.scale(strike.face, 1);
  ctx.globalAlpha = Math.min(1, progress * 5, (1 - release) * 5);
  if (action === 'roll') {
    ctx.translate(0, -22);
    ctx.rotate(.6 + (progress + release) * 2.8);
    ctx.translate(0, 22);
  }
  drawArthurPose(ctx, action, strike.raging);
  ctx.restore();
}

function drawShagArc(ctx, fighter) {
  const { move, elapsed, face } = fighter.strike;
  const progress = (elapsed - move.startup + .035) / (move.active + .08);
  if (progress < 0 || progress > 1) return;
  ctx.save();
  ctx.translate(fighter.x + face * 23 * fighterScale, fighter.y - move.height * fighterScale);
  ctx.scale(face * fighterScale, fighterScale);
  ctx.globalAlpha = Math.sin(Math.PI * progress) * .68;
  ctx.strokeStyle = '#ed9bbf';
  ctx.lineWidth = 3;
  for (const offset of [-8, 0, 9]) {
    ctx.beginPath();
    ctx.moveTo(12, -32 + offset);
    ctx.quadraticCurveTo(move.reach * .64, -35 + offset, (move.reach - 22) * (.8 + progress * .2), 8 + offset);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPortal(ctx, portal) {
  const open = portal.age >= portalWarmup;
  const progress = open ? Math.max(0, 1 - (portal.age - portalWarmup) / .34) : portal.age / portalWarmup;
  const width = portal.radius * (.45 + progress * .55);
  ctx.globalAlpha = open ? Math.min(1, progress * 2) : .42 + progress * .4;
  if (portal.hit?.beer) {
    ellipse(ctx, '#fbbf4799', 0, -4, width + 7, 9);
    ellipse(ctx, '#713a0a', 0, -4, width, 6);
    if (!open) return;
    const height = 96 * progress;
    ellipse(ctx, '#ffb52e', 0, -height * .5, width * .7, height * .5);
    ellipse(ctx, '#ffdf83', 0, -height * .5, width * .32, height * .5);
    for (let i = -3; i <= 3; i++) {
      const x = i * width / 4;
      ellipse(ctx, '#fff3ce', x, -height + Math.abs(i) * 4, 11, 8);
      ellipse(ctx, '#fff9dc', x * 1.6, -height - 22 * Math.sin(progress * Math.PI) + Math.abs(i) * 6, 3, 4);
    }
    return;
  }
  ellipse(ctx, '#b88aff9c', 0, -4, width + 7, 9);
  ellipse(ctx, '#332444', 0, -4, width, 6);
  ctx.strokeStyle = '#dab6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-width, -4);
  ctx.lineTo(-width * .53, -8);
  ctx.lineTo(-width * .15, -3);
  ctx.lineTo(width * .36, -10);
  ctx.lineTo(width, -4);
  ctx.stroke();
  if (!open) return;
  for (const offset of [-1, 0, 1]) {
    shape(ctx, offset ? '#a879ec9e' : '#e8caffc9', [[offset * 31 - 11, -7], [offset * 24 - 8, -31 * progress],
      [offset * 21 - 13, -(52 - Math.abs(offset) * 13) * progress], [offset * 20 + 6, -34 * progress],
      [offset * 25 + 10, -5]]);
  }
}

function drawRuleWave(ctx, shot) {
  const fade = clamp(Math.abs(shot.end - shot.x) / 44, 0, 1);
  const growth = clamp(shot.elapsed / .13, 0, 1);
  const wake = ctx.createLinearGradient(-115, 0, 12, 0);
  wake.addColorStop(0, '#ffb33a00');
  wake.addColorStop(.78, '#ffb33a42');
  wake.addColorStop(1, '#fff0b8d0');
  ctx.globalAlpha = fade;
  shape(ctx, wake, [[-115, -3], [-69, -11], [-37, -8], [-15, -20], [12, -9], [18, 0],
    [11, 10], [-12, 16], [-44, 9], [-79, 10]]);
  for (let wave = 0; wave < 4; wave++) {
    ctx.globalAlpha = fade * (1 - wave * .20);
    ctx.strokeStyle = wave === 0 ? '#fff1be' : shot.color;
    ctx.lineWidth = wave === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.ellipse(6 - wave * 20, 0, 10 + wave * 3, 11 + growth * 8 + wave * 3, 0, -1.36, 1.36);
    ctx.stroke();
  }
  ctx.globalAlpha = fade * .78;
  ellipse(ctx, '#fff5ce', -17, 0, 29, 2.6);
}

const echoFrames = new WeakMap();

function prepareEchoFrame(sprite, pose) {
  if (echoFrames.has(sprite) || !sprite.naturalWidth) return;
  const ghost = pose !== 'blink';
  const padding = ghost ? 24 : 0;
  const frame = document.createElement('canvas');
  frame.width = sprite.naturalWidth + padding * 2;
  frame.height = sprite.naturalHeight + padding * 2;
  const ctx = frame.getContext('2d');
  if (!ctx) return;
  ctx.filter = ghost ? 'sepia(.9) saturate(1.7) brightness(1.3)' : 'brightness(1.7) sepia(.4) hue-rotate(155deg) saturate(1.6)';
  if (ghost) {
    ctx.shadowColor = '#fda052';
    ctx.shadowBlur = 10;
  }
  ctx.drawImage(sprite, padding, padding);
  echoFrames.set(sprite, { frame, padding });
}

function drawSanyaGhost(ctx, fighter, x, face, singing, opacity) {
  const sprites = fighterSprites.get(fighter.model.id);
  if (!sprites?.idle.naturalWidth) return;
  const pose = singing ? 'cast' : 'idle';
  const sprite = sprites[pose];
  if (!sprite.naturalWidth) return;
  const { width, height } = fighterSpriteSize(fighter.model, sprites.idle, sprite);
  const echo = echoFrames.get(sprite);
  const padX = echo ? echo.padding * width / sprite.naturalWidth : 0;
  const padY = echo ? echo.padding * height / sprite.naturalHeight : 0;
  ctx.save();
  ctx.translate(x, floor);
  ctx.scale(face, 1);
  ctx.globalAlpha = opacity;
  ctx.drawImage(echo?.frame ?? sprite, -width * spritePoses[pose] - padX, 3 - height - padY, width + 2 * padX, height + 2 * padY);
  ctx.restore();
}

function drawSanyaSmoke(ctx, smoke, age, strength) {
  ctx.save();
  ctx.translate(smoke.x, floor);
  ctx.scale(smoke.face, 1);
  const originX = (smoke.mouth.x - smoke.x) * smoke.face;
  const originY = smoke.mouth.y - floor;
  const reach = Math.min(1, age * 2.8);
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const drift = Math.sin(i * 3.2 + age * 1.8);
    const px = originX + reach * (drift * 38 - t * 106) + Math.sin(reach * Math.PI) * (18 + 46 * t);
    const radius = 5 + reach * (33 + 15 * Math.cos(i * 2 + age));
    const py = Math.min(-radius, originY + reach * (t * 142 - 25 * Math.sin(i * 1.8 + age)));
    const plume = ctx.createRadialGradient(px, py, 1, px, py, radius);
    plume.addColorStop(0, i % 2 ? '#f5e8b3a8' : '#679382cc');
    plume.addColorStop(.4, '#a4b89d70');
    plume.addColorStop(1, '#5d8a7000');
    ctx.globalAlpha = strength * (.64 + .26 * drift);
    ellipse(ctx, plume, px, py, radius, radius);
  }
  ctx.restore();
}

function drawSanyaBreath(ctx, smoke) {
  const age = 5 - (smoke.until - combatTime);
  if (age < 0 || age > .36) return;
  ctx.save();
  ctx.translate(smoke.mouth.x, smoke.mouth.y);
  ctx.scale(smoke.face, 1);
  const length = Math.min(64, age * 390);
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = t * length;
    const y = t * (Math.sin(t * 8 - age * 19) * 8 - 7);
    const radius = 3 + t * (9 + 5 * Math.cos(i * 3 + age * 12));
    const wisp = ctx.createRadialGradient(x, y, 0, x, y, radius);
    wisp.addColorStop(0, '#eee7d9bb');
    wisp.addColorStop(1, '#b9cbb800');
    ctx.globalAlpha = (1 - age / .36) * (.8 - t * .35);
    ellipse(ctx, wisp, x, y, radius, radius);
  }
  ctx.restore();
}

function drawSanyaStage(ctx, fighter) {
  const { sanyaSmoke: smoke, sanyaMark: mark } = fighter;
  if (smoke?.until > combatTime) {
    const left = smoke.until - combatTime;
    drawSanyaSmoke(ctx, smoke, 5 - left, Math.min(1, left));
  }
  if (mark?.until > combatTime) {
    drawSanyaGhost(ctx, fighter, mark.x, mark.face, false, .65 * Math.min(1, (mark.until - combatTime) * 2));
  }
}

function drawSoundPressure(ctx, reach, height, color, phase) {
  const glow = ctx.createLinearGradient(-reach, 0, 0, 0);
  glow.addColorStop(0, color + '00');
  glow.addColorStop(.72, color + '70');
  glow.addColorStop(1, '#fff4d7ec');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(-reach, 0);
  ctx.quadraticCurveTo(-reach * .3, -height * .22, -9, -height);
  ctx.quadraticCurveTo(12, 0, -9, height);
  ctx.quadraticCurveTo(-reach * .3, height * .22, -reach, 0);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const x = -i * reach * .14;
    const h = height * (1 - i * .12);
    ctx.lineWidth = i === 0 ? 2.8 : 1.4;
    ctx.strokeStyle = i === 0 ? '#fffbe9' : color;
    ctx.beginPath();
    ctx.moveTo(x - 11, -h);
    ctx.quadraticCurveTo(x + 13, Math.sin(phase + i) * 4, x - 11, h);
    ctx.stroke();
  }
  for (let i = 0; i < 15; i++) {
    const t = (i * .71 + phase * .09) % 1;
    const y = Math.sin(i * 4.1 + phase * .32) * height * (1 - t * .6);
    shape(ctx, i % 2 ? '#ffe7b5' : color, [[-t * reach, y], [-t * reach - 11, y + 1], [-t * reach - 3, y - 2]]);
  }
}

function drawStageFeedback(ctx, effect) {
  const progress = 1 - effect.life / .27;
  ctx.save();
  ctx.translate(effect.x, effect.y);
  ctx.scale(effect.face, 1);
  ctx.globalAlpha = Math.min(1, (1 - progress) * 2);
  const reach = 20 + (effect.reach - 20) * Math.min(1, progress * 2.5);
  ctx.rotate(Math.atan2(effect.targetY - effect.y, effect.reach));
  ctx.translate(reach, 0);
  drawSoundPressure(ctx, reach, 14 + reach * .32, effect.color, progress * 12);
  ctx.restore();
}

function drawSanyaImpact(ctx, effect) {
  const progress = 1 - effect.life / (effect.micSweep ? .27 : .24);
  ctx.save();
  ctx.translate(effect.x, effect.y);
  ctx.scale(effect.face, 1);
  ctx.globalAlpha = 1 - progress;
  if (effect.micSweep) {
    ctx.strokeStyle = '#ffdb99';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-28, 1, 42, .94 - progress * 2.2, 1.72 - progress * 2.2);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.38;
    const spread = (10 + 64 * progress) * (.6 + .4 * Math.sin(i * 9));
    const x = Math.cos(angle) * spread;
    const y = Math.sin(angle) * spread;
    shape(ctx, i % 3 ? '#ffcc7f' : '#fff3d4', [[x,y], [x * 1.6,y * 1.6], [x + 2,y - 3]]);
  }
  ctx.restore();
}

function drawBlinkEcho(ctx, effect) {
  const { blink, idle } = fighterSprites.get(effect.model.id);
  if (!idle.naturalHeight) return;
  const sprite = blink?.naturalWidth ? blink : idle;
  const { width, height } = fighterSpriteSize(effect.model, idle, sprite);
  const fade = effect.life / .32;
  ctx.save();
  ctx.translate(effect.x, effect.y);
  ctx.scale(effect.face, 1);
  ctx.globalAlpha = fade * .64;
  const frame = echoFrames.get(sprite)?.frame ?? sprite;
  for (let strip = 0; strip < 4; strip++) {
    const sourceHeight = sprite.naturalHeight / 4;
    const offset = (strip % 2 ? -1 : 1) * (1 - fade) * 18;
    ctx.drawImage(frame, 0, strip * sourceHeight, sprite.naturalWidth, sourceHeight,
      -width * spritePoses.blink + offset, -height + strip * height / 4, width, height / 4);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = effect.color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(effect.arrival, effect.y - 6, 11 + (1 - fade) * 20, 2 + (1 - fade) * 3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHazard(ctx, hazard, clock, fighters) {
  if (hazard.type === 'wetAnchor') {
    if (!hazard.holding) {
      drawWetAnchorMark(ctx, hazard.aim.origin);
      drawWetAnchorChildren(ctx, hazard, fighters[1 - hazard.owner]);
    }
    return;
  }
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  if (hazard.type === 'hiccup') {
    drawHiccupWave(ctx, hazard);
  } else if (hazard.type === 'barBike') {
    ctx.globalAlpha = Math.min(1, hazard.life / .35);
    ctx.scale(hazard.face, 1);
    ctx.rotate(.10);
    drawEdProp(ctx, 'bike', 0, -25, 152, .63);
  } else if (hazard.type === 'cloud') {
    ctx.globalAlpha = Math.min(1, hazard.life / .48);
    ellipse(ctx, '#a18f409b', 0, 0, hazard.radius, 8);
    ctx.globalAlpha *= Math.min(1, hazard.age / .41);
    for (let index = 0; index < 9; index++) {
      const ripple = Math.sin(clock * 4 + index * 1.3);
      const x = (index - 4) / 5 * hazard.radius + ripple * 7;
      const y = Math.sin(index * 2 + clock * 3) * 12 - (15 + index % 3 * 9);
      const width = 22 + ripple * 7;
      const fog = ctx.createRadialGradient(x, y, 0, x, y, width);
      fog.addColorStop(0, index % 2 ? '#c2cb6194' : '#879e4aa0');
      fog.addColorStop(1, '#7e974300');
      ellipse(ctx, fog, x, y, width, width);
      ellipse(ctx, '#dde98b83', x + ripple * 3, y - 9, 1.8, 2.8);
    }
  } else if (hazard.type === 'ouroboros') {
    drawOuroboros(ctx, hazard);
  } else if (hazard.type === 'anchor') {
    drawAnchor(ctx, hazard, fighters[hazard.owner], clock);
  } else if (hazard.type === 'arthur') {
    drawArthur(ctx, hazard);
  } else if (hazard.type === 'portal') {
    drawPortal(ctx, hazard);
  } else if (hazard.type === 'summon' || hazard.type === 'wetChild') {
    drawWetChild(ctx, hazard);
  }
  ctx.restore();
}

function drawCollisionBoxes(ctx, fighters, effects, viewportLeft = arenaBounds.left, viewportWidth = arenaViewport.width) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.4;
  const [first, second] = fighters;
  const [left, right] = (first.lastX ?? first.x) <= (second.lastX ?? second.x) ? fighters : [second, first];
  const gap = pushboxGap(left, right);
  if (gap > 0) {
    ctx.strokeStyle = '#d7e694';
    ctx.fillStyle = '#d7e694';
    ctx.beginPath();
    ctx.moveTo(left.x, floor + 12);
    ctx.lineTo(left.x + gap, floor + 12);
    for (const x of [left.x, left.x + gap]) {
      ctx.moveTo(x, floor + 7);
      ctx.lineTo(x, floor + 17);
    }
    ctx.stroke();
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PUSH ' + Math.round(gap), left.x + gap / 2, floor + 28);
  }
  for (const fighter of fighters) {
    if (!fighter.hp || fighter.downed || fighter.wetRitual) continue;
    const body = hurtbox(fighter);
    ctx.save();
    transformFighterFrame(ctx, body);
    ctx.fillStyle = '#50c7f766';
    ctx.beginPath();
    for (const row of body.rows) {
      const { left, right, top, bottom } = spriteRect(body, row);
      ctx.rect(left, top, right - left, bottom - top);
    }
    ctx.fill();
    ctx.restore();
  }
  for (const fighter of fighters) {
    const strike = fighter.strike;
    if (!strike || !isContactMove(strike.move)) continue;
    const phase = strikePhase(strike);
    const active = phase === 'active' && !strike.landed;
    const preview = phase === 'active' ? strike : { ...strike, elapsed: strike.move.startup + .001 };
    const attack = meleeHitbox(fighter, preview);
    if (!attack) continue;
    ctx.strokeStyle = active ? '#ff6764' : '#ffd186';
    ctx.setLineDash(active ? [] : [5, 3]);
    ctx.fillStyle = '#ff534940';
    if (attack.rows) {
      ctx.save();
      transformFighterFrame(ctx, attack);
      ctx.beginPath();
      for (const row of attack.rows) {
        const { left, right, top, bottom } = spriteRect(attack, row);
        ctx.rect(left, top, right - left, bottom - top);
      }
      if (active) ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      const width = attack.right - attack.left;
      const height = attack.bottom - attack.top;
      if (active) ctx.fillRect(attack.left, attack.top, width, height);
      ctx.strokeRect(attack.left, attack.top, width, height);
    }
    const phaseLabel = { startup: 'Замах', active: 'Активная фаза', recovery: 'Восстановление' }[phase];
    const label = (fighter.index + 1) + 'P · ' + phaseLabel + (strike.contactResult ? ' · ' + strike.contactResult : '');
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    const labelWidth = ctx.measureText(label).width + 12;
    const center = clamp((attack.left + attack.right) / 2, viewportLeft + labelWidth / 2, viewportLeft + viewportWidth - labelWidth / 2);
    const top = Math.max(16, Math.min(attack.top, bodyTop(fighter) - 24));
    ctx.fillStyle = '#121713e8';
    ctx.fillRect(center - labelWidth / 2, top - 16, labelWidth, 15);
    ctx.fillStyle = '#fff4db';
    ctx.fillText(label, center, top - 5);
  }
  for (const effect of effects) {
    if (!effect.serpentBlast) continue;
    const area = effect.serpentBlast;
    const active = effect.life >= serpentBlastLife - 1 / 60;
    ctx.strokeStyle = active ? '#ff6764' : '#ffd186';
    ctx.setLineDash(active ? [] : [5, 3]);
    ctx.strokeRect(area.left, area.top, area.right - area.left, area.bottom - area.top);
  }
  ctx.restore();
}

function shadowSupport(view) {
  if (!view?.frame?.naturalWidth) return null;
  const mask = spriteSilhouette(view.frame);
  if (!mask) return null;
  const body = { ...view, cos: Math.cos(view.angle), sin: Math.sin(view.angle) };
  if (view.pose.startsWith('prone-') || view.pose === 'puddle-prone') return silhouetteRowBounds(body, mask.bounds);
  let left = Infinity;
  let right = -Infinity;
  const threshold = mask.bounds.bottom - .10;
  for (let index = mask.rows.length - 1; index >= 0; index--) {
    const row = mask.rows[index];
    if (row.bottom < threshold) break;
    const area = silhouetteRowBounds(body, row);
    left = Math.min(left, area.left);
    right = Math.max(right, area.right);
  }
  return { left, right };
}

function drawContactShadow(ctx, fighter, view, shadowX, renderX, floor, distance) {
  const support = distance < .025 && !fighter.throwFrame?.held ? shadowSupport(view) : null;
  const center = support ? (support.left + support.right) / 2 + renderX - fighter.x : shadowX;
  const radius = support ? Math.max(12, (support.right - support.left) / 2) + 7 : (46 + distance * 8) * fighterScale;
  ctx.save();
  ctx.globalAlpha *= 1 - distance * .60;
  ellipse(ctx, '#1c100b28', center, floor + 2, radius * 1.17, 10 + distance * 3);
  ellipse(ctx, '#1c100b50', center, floor + 2, radius, 7 + distance * 2);
  ellipse(ctx, '#170c09a0', center, floor + 1, radius * .85, 4);
  ctx.restore();
}

function drawFight(ctx, viewport, floor, fighters, projectiles, hazards, effects, clock, snowing, finale = null, showCollisionBoxes = false,
  viewportLeft = typeof cameraLeft === 'number' ? cameraLeft : arenaBounds.left, renderFraction = 1, contactShadows = false) {
  ctx.clearRect(0, -arenaJumpHeadroom, viewport.width, viewport.height + arenaJumpHeadroom);
  ctx.save();
  if (reducedMotion.matches) clock = 0;
  if (snowing) {
    for (const flake of snow) {
      const x = (flake.x * viewport.width / baseArenaWidth + clock * flake.speed * .72) % viewport.width;
      const y = (flake.y + clock * flake.speed) % viewport.height;
      ctx.fillStyle = '#d8ebe0';
      ctx.globalAlpha = flake.alpha;
      ctx.fillRect(Math.floor(x), Math.floor(y), flake.size, flake.size);
    }
  }
  ctx.globalAlpha = 1;
  ctx.translate(-viewportLeft, 0);
  if (finale?.executing) {
    drawFatality(ctx, fighters, floor, finale, viewportLeft, viewport.width);
    ctx.restore();
    return;
  }
  const drawPositions = fighters.map(fighter => renderLocomotionX(fighter, renderFraction));
  const frames = contactShadows ? fighters.map(fighter =>
    fighterFrame(fighter, finale && fighter.index !== finale.winner ? finale.elapsed : null)) : null;
  for (const fighter of fighters) {
    if (fighter.strike?.wetAnchorAim) drawWetAnchorMark(ctx, fighter.strike.wetAnchorAim.origin);
    if (fighter.strike?.portalX !== undefined && !fighter.strike.landed) {
      ctx.save();
      const color = fighter.strike.move.spawn === 'kosyakGeyser' ? '#ffcb6580' : '#b88aff68';
      ellipse(ctx, color, fighter.strike.portalX, floor - 4, portalRadius, 4);
      ctx.restore();
    }
  }
  for (const hazard of hazards) drawHazard(ctx, hazard, clock, fighters);
  for (const fighter of fighters) drawSanyaStage(ctx, fighter);
  for (const fighter of fighters) {
    if (fighter.wetRitual) continue;
    const height = floor - renderFlightY(fighter, renderFraction) - (fighter.throwFrame?.held ? fighter.throwFrame.offsetY ?? 0 : 0);
    const distance = clamp(height / 140, 0, 1);
    const strike = fighter.strike;
    const reactingAtEdge = fighter.model.reactionPivots && (fighter.reaction || fighter.downed || fighter.reactionRise) &&
      (fighter.x - arenaBounds.left < 220 || arenaBounds.right - fighter.x < 220);
    const reactionOffset = reactingAtEdge ? (frames ? frames[fighter.index] : fighterFrame(fighter))?.reactionEdgeOffset ?? 0 : 0;
    const shadowX = drawPositions[fighter.index] + (strike?.contactStep || strike?.contactStepFrom ? contactStepOffset(strike) : 0) + reactionOffset;
    if (contactShadows) drawContactShadow(ctx, fighter, frames[fighter.index], shadowX, drawPositions[fighter.index], floor, distance);
    else {
      ellipse(ctx, '#10171091', shadowX, floor + 1, (52 - distance * 19) * fighterScale, 9 - distance * 3);
      ellipse(ctx, '#0f100f5c', shadowX, floor + 2, (35 - distance * 14) * fighterScale, 6);
    }
  }
  const mirror = fighters[0].model.id === fighters[1].model.id;
  const grabInProgress = fighters[0].strike?.move.grip && fighters[1].reaction?.kind === 'grabbed';
  const grab = activeThrow;
  const firstHolding = fighters[0].throwFrame && !fighters[0].throwFrame.held;
  const order = grab ? (grab.swampDive || grab.lowGrip ? [grab.hit.target, grab.hit.source] : [grab.hit.source, grab.hit.target]) :
    grabInProgress || firstHolding ? [fighters[1], fighters[0]] : fighters;
  for (const fighter of order) {
    if (fighter.wetRitual) continue;
    if (grab?.wedding && fighter === grab.hit.target && grab.elapsed / grab.style.time > .66 &&
        grab.elapsed / grab.style.time < .87) continue;
    ctx.save();
    ctx.translate(drawPositions[fighter.index] - fighter.x, renderFlightY(fighter, renderFraction) - fighter.y);
    drawFighter(ctx, fighter, mirror, finale && fighter.index !== finale.winner ? finale.elapsed : null, false, frames?.[fighter.index]);
    if (!fighter.shadow && fighter.sanyaSmoke) drawSanyaBreath(ctx, fighter.sanyaSmoke);
    if (mirror && fighter.hp && !fighter.shadow) {
      ctx.fillStyle = fighter.index ? '#a1d9cf' : '#ebcb79';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText((fighter.index + 1) + 'P', fighter.x, floor + 18 + fighter.y - renderFlightY(fighter, renderFraction));
    }
    ctx.restore();
  }
  if (grab?.showHands) drawFighter(ctx, grab.hit.source, mirror, null, true);
  if (grab?.edGrapple && !grab.hit.source.shadow) drawEdGrapple(ctx, grab, viewportLeft, viewport.width);
  for (const hazard of hazards) {
    if (hazard.type !== 'wetAnchor' || !hazard.holding) continue;
    const target = fighters[1 - hazard.owner];
    if (!target.wetRitual) drawWetAnchorChildren(ctx, hazard, target);
  }
  for (const fighter of fighters) {
    drawCatAssist(ctx, fighter);
    if (fighter.strike?.move.visual === 'shag') drawShagArc(ctx, fighter);
  }
  for (const shot of projectiles) {
    if (shot.delay > 0) {
      if (shot.echoX !== undefined) drawSanyaGhost(ctx, fighters[shot.owner], shot.echoX, shot.face, true, .86);
      continue;
    }
    ctx.save();
    ctx.translate(shot.x, shot.y);
    ctx.scale(shot.face, 1);
    if (shot.move.visual === 'swamp-spit') {
      drawSwampSpit(ctx, shot);
    } else if (shot.move.visual === 'katana') {
      ctx.scale(fighterScale, fighterScale);
      drawKatana(ctx);
    } else if (shot.move.visual === 'rule') {
      drawRuleWave(ctx, shot);
    } else if (shot.move.visual === 'bass') {
      const boosted = shot.move.launch;
      const color = boosted ? '#acd8ad' : shot.color;
      ctx.translate(0, ((shot.micY ?? shot.y) - shot.y) * Math.max(0, 1 - shot.elapsed * 7));
      drawSoundPressure(ctx, Math.min(84, 32 + shot.elapsed * 240), boosted ? 34 : 24, color, shot.elapsed * 28);
    } else if (shot.move.visual === 'beer') {
      ellipse(ctx, '#ffb52e', -12, 2, 37, 15);
      for (let i = 0; i < 5; i++) {
        const wave = Math.sin(shot.elapsed * 24 + i);
        ellipse(ctx, '#fff3ce', 13 - i * 10, -5 + wave * 3, 11, 9);
        ellipse(ctx, '#ffe6a3', -45 - i * 7, wave * 12, 5 - i * .7, 3);
      }
    } else if (shot.move.visual === 'wood' || shot.move.visual === 'apple') {
      ctx.rotate((shot.move.visual === 'wood' ? .9 : 6) * shot.elapsed);
      drawEdProp(ctx, shot.move.visual, 0, 0, shot.move.visual === 'wood' ? 55 : 22);
    } else {
      shape(ctx, '#344c39ad', [[-58, 12], [-40, 4], [-27, 8], [-15, 0], [-2, 4], [4, -14], [18, -9], [24, 7], [11, 13]]);
      shape(ctx, shot.color, [[-31, 8], [-10, 4], [-1, -6], [8, -15], [20, -8], [26, 3], [15, -3], [6, 8]]);
      ellipse(ctx, '#d8e9ba9c', -16, 8, 24, 2);
    }
    ctx.restore();
  }
  for (const effect of effects) {
    if (effect.micSweep || effect.bassImpact) {
      drawSanyaImpact(ctx, effect);
      continue;
    }
    if (effect.smokeDraw) {
      drawSanyaSmoke(ctx, effect.smokeDraw, 5, effect.life / .32);
      continue;
    }
    if (effect.potMemoryWave) {
      ctx.save();
      const progress=1-effect.life/.35;
      ctx.globalAlpha=(1-progress)*.72;
      ctx.strokeStyle='#c4e5f7';ctx.lineWidth=2;
      for(let index=0;index<4;index++){
        const x=effect.x+effect.face*potMemoryRange* Math.max(0,progress-index*.12);
        ctx.beginPath();ctx.ellipse(x,effect.y,11+index*3,45+index*4,0,0,Math.PI*2);ctx.stroke();
      }
      ctx.restore();
      continue;
    }
    if (effect.potHeadphones) {
      const progress=1-effect.life/.55;
      ctx.save();ctx.globalAlpha=Math.max(0,1-progress);
      drawPotHeadphones(ctx,effect.x+effect.face*120*progress,effect.y-80*progress,progress*3);
      ctx.restore();continue;
    }
    if (effect.wetTrail) {
      ctx.save();
      const progress = 1 - effect.life / .24;
      const end = effect.x + (effect.arrival - effect.x) * Math.min(1, progress * 4);
      ctx.globalAlpha = (1 - progress) * .8;
      ctx.fillStyle = '#9baf62';
      ctx.beginPath();
      ctx.moveTo(effect.x, effect.y);
      ctx.quadraticCurveTo((effect.x + end) / 2, effect.y - 15, end, effect.y);
      ctx.quadraticCurveTo((effect.x + end) / 2, effect.y + 7, effect.x, effect.y);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (effect.serpentBlast) {
      drawSerpentBlast(ctx, effect);
      continue;
    }
    if (effect.wetPool) {
      ctx.save();
      const progress = 1 - effect.life / .72;
      ctx.globalAlpha = Math.min(1, effect.life * 5);
      const spread = 47 + 12 * progress;
      ellipse(ctx, '#687644a6', effect.x, effect.y + 7, spread, 8 + 5 * progress);
      for (let index = 0; index < 12; index++) {
        const x = effect.x + Math.cos(index * 2.4) * spread;
        const y = effect.y - Math.sin(Math.PI * progress) * (18 + index * 6);
        ellipse(ctx, '#9aae69', x, y, 2 + index % 4, 2 + progress * 5);
      }
      ctx.restore();
      continue;
    }
    if (effect.threadTrip) {
      const { source, target, face, life } = effect;
      for (const offset of [-14, 14]) {
        const x = target.x + offset;
        const y = target.y - 27 * fighterScale;
        ctx.save();
        ctx.translate(x, y);
        drawAnchor(ctx, { x, y, face, life, settled: true }, source, clock);
        ctx.restore();
      }
      continue;
    }
    if (effect.swampSplash) {
      const progress = 1 - effect.life / .24;
      ctx.globalAlpha = (1 - progress) * .75;
      ellipse(ctx, effect.color, effect.x, effect.y + 2, 10 + progress * 43, 3 + progress * 5);
      for (let drop = -2; drop <= 2; drop++) {
        ellipse(ctx, '#eef4da', effect.x + drop * (6 + 13 * progress),
          effect.y - (3 + Math.sin(progress * Math.PI) * (26 - 5 * Math.abs(drop))), 3, 5);
      }
      continue;
    }
    if (effect.feedback) {
      drawStageFeedback(ctx, effect);
      continue;
    }
    if (effect.blink) {
      drawBlinkEcho(ctx, effect);
      continue;
    }
    if (effect.dust) {
      ctx.globalAlpha = effect.life / .24 * .62;
      const spread = 8 + (.24 - effect.life) * 100;
      ellipse(ctx, effect.color, effect.x - spread, effect.y - spread * .16, spread * .55, 3);
      ellipse(ctx, effect.color, effect.x + spread, effect.y - spread * .21, spread * .49, 3);
      continue;
    }
    if (effect.revive) {
      ctx.globalAlpha = effect.life / .64;
      const rise = (1 - effect.life / .64) * 80;
      ellipse(ctx, '#a8e7c85c', effect.x, floor - rise, 57, 14);
      ellipse(ctx, '#c7ffdb83', effect.x, floor - rise - 33, 38, 6);
      continue;
    }
    if (effect.rageBurst) {
      const progress = 1 - effect.life / .26;
      const spread = 26 + progress * (effect.reach - 26);
      ctx.globalAlpha = (1 - progress) * .78;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3 - progress * 2;
      ctx.beginPath();
      ctx.ellipse(effect.x, effect.y, spread, spread * .44, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (effect.wide) {
        const left = effect.x + (arenaBounds.left - effect.x) * progress;
        const right = effect.x + (arenaBounds.right - effect.x) * progress;
        ctx.globalAlpha = (1 - progress) * .53;
        ctx.beginPath();
        ctx.moveTo(left, effect.y + 26);
        ctx.quadraticCurveTo(effect.x, effect.y - spread * .52, right, effect.y + 26);
        ctx.stroke();
      }
      continue;
    }
    ctx.globalAlpha = effect.life / .24;
    const spread = 12 + (.24 - effect.life) * 150;
    if (effect.pulse) {
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = effect.color;
      ctx.beginPath();
      ctx.ellipse(effect.x, effect.y, spread * .61, spread, effect.face * .15, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let ray = 0; ray < 7; ray++) {
      const angle = (ray - 3) * .60 + (effect.face > 0 ? 0 : Math.PI);
      const x = Math.cos(angle) * spread;
      const y = Math.sin(angle) * spread;
      shape(ctx, effect.color, [[effect.x + x, effect.y + y], [effect.x + x * 1.55, effect.y + y * 1.55],
        [effect.x + x + 3, effect.y + y + 5]]);
    }
    if (effect.guard) ellipse(ctx, '#eaf7eb85', effect.x, effect.y, 13, 17);
  }
  if (showCollisionBoxes) drawCollisionBoxes(ctx, fighters, effects, viewportLeft, viewport.width);
  ctx.restore();
}

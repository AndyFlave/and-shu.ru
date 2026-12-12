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

const spritePoses = {
  idle: .50, guard: .49, jab: .42, kick: .27, cast: .43,
  'body-punch': .43, 'low-kick': .24, 'crouch-punch': .50, 'crouch-knee': .45, 'crouch-kick': .38,
  'trip-windup': .60, 'guard-high': .50, 'guard-low': .50, 'throw-grab': .38,
  hook: .48, sweep: .25, tuck: .50, land: .50,
  'block-stand': .50, 'block-crouch': .49, 'hit-back': .53, 'hit-air': .51, upper: .49, trip: .29,
  'hiccup-ready': .49, 'hiccup-gasp': .50, 'hiccup-out': .45, 'hiccup-recoil': .50,
  'serpent-guide': .44, 'serpent-lift': .43, 'serpent-toss': .38,
  'rage-shout': .50, 'headbutt-windup': .50, headbutt: .50, 'headbutt-recover': .50,
  anchor: .43, verdict: .38, scruff: .40, shoulder: .50, stone: .45, clipboard: .45,
  blink: .50, microphone: .44
};
const commonPoses = ['idle', 'guard', 'jab', 'kick', 'cast', 'hook', 'sweep', 'tuck', 'land',
  'block-stand', 'block-crouch', 'hit-back', 'hit-air', 'upper', 'trip',
  'body-punch', 'low-kick', 'crouch-punch', 'crouch-knee', 'crouch-kick', 'trip-windup', 'guard-high', 'guard-low', 'throw-grab'];
const headbuttPoses = { startup: 'headbutt-windup', active: 'headbutt', recovery: 'headbutt-recover' };
const fighterSprites = new Map(fighterRoster.map(fighter => [
  fighter.id,
  Object.fromEntries([...commonPoses, ...(fighter.specialPoses ?? [])].map(pose => {
    const image = new Image();
    image.src = 'assets/' + (fighter.art ?? fighter.id) + '-' + pose + '.webp';
    return [pose, image];
  }))
]));
const ouroborosSprite = new Image();
ouroborosSprite.src = 'assets/ouroboros-beast.webp';
const arthurSprites = Object.fromEntries(Object.keys(arthurAssists).map(action => {
  const image = new Image();
  image.src = 'assets/arthur-' + action + '.webp';
  return [action, image];
}));
const ragingArthurSprite = new Image();
ragingArthurSprite.src = 'assets/arthur-rage.webp';

function abilityPose(strike) {
  if (strike.move.pose === 'hiccup') {
    const time = strike.elapsed - strike.move.startup;
    if (time < -.085) return 'hiccup-ready';
    if (time < 0) return 'hiccup-gasp';
    if (time >= hiccupBeat * 2 + .14) return 'hiccup-recoil';
    const beat = time % hiccupBeat;
    return beat < .068 ? 'hiccup-out' : beat < .123 ? 'hiccup-recoil' : 'hiccup-gasp';
  }
  if (strike.move.pose === 'ouroboros') {
    return strike.elapsed < .30 ? 'serpent-lift' : strike.elapsed < strike.move.startup ? 'serpent-toss' : 'serpent-guide';
  }
  if (strike.move.pose === 'anchor' && strike.elapsed >= .10 && strike.elapsed <= .51) return 'anchor';
  if (strike.move.pose === 'rage-shout' && strike.elapsed >= strike.move.startup * .45) return 'rage-shout';
  return null;
}

function fighterSpriteSize(model, idle, frame) {
  const scale = model.heightCm * (182 / 175) / idle.naturalHeight;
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
    return { pose, angle: reducedMotion.matches ? 0 : bend * .13 };
  }
  return {
    pose: braced ? (low ? 'guard' : 'block-stand') : null,
    angle: reducedMotion.matches ? 0 : bend * weight * (windingUp ? .12 : .14)
  };
}

function fighterFrame(fighter, staggerTime = null) {
  const { model, strike, reaction, throwFrame } = fighter;
  const sprites = fighterSprites.get(model.id);
  if (!sprites?.idle.naturalWidth) return null;
  const moving = fighter.walking && fighter.hp > 0;
  const stride = moving ? Math.sin(fighter.stride) : 0;
  const rollTime = fighter.airTime / (2 * model.jump / gravity);
  const contactPhase = strike && isContactMove(strike.move) ? strikePhase(strike) : null;
  const headbutt = strike?.move.pose === 'headbutt';
  const rolling = fighter.roll && (!strike || contactPhase === 'startup') && rollTime > .12 && rollTime < .77;
  let pose = fighter.takeoff || fighter.landing ? 'land' : rolling ? 'tuck' : fighter.crouch ? 'guard' : 'idle';
  const delivery = strike && (contactPhase ? contactPhase === 'active' :
    strike.elapsed > strike.move.startup * .62 &&
    strike.elapsed < strike.move.startup + strike.move.active + strike.move.recovery * .36);
  const special = strike && abilityPose(strike);
  const transition = contactPhase && !headbutt && !delivery && !special ? strikeTransition(fighter, contactPhase) : null;
  if (staggerTime !== null) pose = 'hit-back';
  else if (throwFrame) pose = throwFrame.pose;
  else if (headbutt) {
    const phasePose = headbuttPoses[contactPhase];
    pose = sprites[phasePose]?.naturalWidth ? phasePose : 'idle';
  }
  else if (special) pose = special;
  else if (delivery) {
    pose = { drive: 'cast', reek: 'guard', summon: 'cast', grabLow: 'anchor', trip: 'sweep' }[strike.move.pose] ?? strike.move.pose;
  } else if (transition?.pose) {
    pose = transition.pose;
  } else if (fighter.guard) {
    const guardPose = fighter.crouch ? 'guard-low' : 'guard-high';
    pose = sprites[guardPose]?.naturalWidth ? guardPose : fighter.crouch ? 'block-crouch' : 'block-stand';
  } else if (fighter.hp && reaction?.kind === 'grabbed') {
    const grabbedPose = model.grabbedPose;
    pose = grabbedPose && sprites[grabbedPose]?.naturalWidth ? grabbedPose : 'hit-back';
  } else if (fighter.hp && fighter.anchorBind && !fighter.downed && grounded(fighter)) {
    pose = fighter.anchorBind.pull > 0 ? 'hit-back' : 'idle';
  } else if (!fighter.hp || fighter.downed || (reaction?.kind !== 'guard' && reaction && !strike && !fighter.takeoff)) {
    pose = !fighter.hp || fighter.downed || !grounded(fighter) ? 'hit-air' : 'hit-back';
  }
  if (!sprites[pose]?.naturalWidth) pose = 'idle';
  let frame = sprites[pose];
  if (rageActive(fighter)) {
    const rageFrame = sprites[pose === 'block-stand' ? 'rage-idle' : 'rage-' + pose];
    if (rageFrame?.naturalWidth) frame = rageFrame;
  }
  const { width, height } = fighterSpriteSize(model, sprites.idle, frame);
  const step = moving ? Math.abs(stride) * 2 : 0;
  const released = pose === 'hit-air' && !fighter.downed && !grounded(fighter) ? reaction?.releasePose : null;
  const recoiling = pose === 'hit-back' || pose === 'hit-air' || reaction?.kind === 'grabbed';
  const face = throwFrame?.face ?? released?.face ?? (recoiling && reaction ? -reaction.from : strike?.face ?? fighter.face);
  let x = Math.round(fighter.x);
  let y = Math.round(fighter.y - step);
  let angle = 0;
  if (staggerTime !== null) {
    angle = reducedMotion.matches ? -.13 : -.13 + Math.sin(staggerTime * 6) * .10;
  } else if (throwFrame || released) {
    angle = throwFrame?.angle ?? released.angle + reaction.spin * Math.min(.30, reaction.age);
    if (throwFrame?.held || released) {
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
  } else if ((!fighter.hp && grounded(fighter)) || fighter.downed) {
    x += 17 * face;
    y += 7;
    angle = -.80;
  } else if (pose === 'hit-air' && reaction?.kind === 'trip') angle = -.22;
  else if (reaction?.kind === 'grabbed') angle = .21;
  else if (pose === 'hit-back') {
    angle = (reaction?.finisher ? -.22 : -.055) * (reaction ? Math.max(0, 1 - reaction.age / reaction.length) : 1);
  }
  else if (rolling && !reducedMotion.matches) {
    const turn = clamp((rollTime - .12) / .65, 0, 1);
    const pivot = model.height * .45;
    angle = fighter.roll * face * Math.PI * 2 * turn * turn * (3 - 2 * turn);
    x -= Math.sin(angle) * pivot * face;
    y += (Math.cos(angle) - 1) * pivot;
  }
  else if (delivery && strike.move.pose === 'upper') angle = -.045;
  else if (delivery && strike.move.pose === 'grabLow') angle = .17;
  else if (delivery && strike.move.pose === 'hook') angle = .075;
  else if (delivery && strike.move.pose === 'drive') angle = model.poseRotation?.drive ?? -.12;
  else if (delivery && strike.move.pose === 'verdict') angle = .10;
  else if (delivery && strike.move.pose === 'trip' && !reducedMotion.matches) {
    angle = .06 * clamp((strike.elapsed - strike.move.startup) / strike.move.active, 0, 1);
  }
  else if (delivery && !grounded(fighter) && pose === 'kick') angle = .21;
  else if (transition) angle = transition.angle;
  else if (fighter.guard && reaction?.kind === 'guard') angle = -.035 * Math.min(1, (reaction.length - reaction.age) * 10);
  else if (fighter.running) angle = .18 + stride * .045;
  else if (fighter.backstep) angle = -.17;
  else if (moving) angle = stride * .045;
  return { frame, x, y, face, angle, width, height, drawX: -width * spritePoses[pose], drawY: 3 - height };
}

function transformFighterFrame(ctx, view) {
  ctx.translate(view.x, view.y);
  ctx.scale(view.face, 1);
  if (view.angle) ctx.rotate(view.angle);
}

function drawFighter(ctx, fighter, mirror, staggerTime = null) {
  const view = fighterFrame(fighter, staggerTime);
  if (!view) return;
  ctx.save();
  transformFighterFrame(ctx, view);
  const filters = [];
  if (rageActive(fighter)) {
    ctx.shadowColor = '#f47143';
    ctx.shadowBlur = 17;
  }
  if (fighter.flash > .02 && !fighter.guard && fighter.reaction?.kind !== 'guard') filters.push('brightness(1.38)');
  if (mirror && fighter.index === 1) filters.push('hue-rotate(35deg)', 'saturate(.76)');
  if (filters.length) ctx.filter = filters.join(' ');
  ctx.drawImage(view.frame, view.drawX, view.drawY, view.width, view.height);
  if (fighter.stun && fighter.reaction?.disoriented) {
    ctx.filter = 'none';
    ctx.shadowBlur = 0;
    const turn = reducedMotion.matches ? 0 : fighter.reaction.age * 22;
    for (let index = 0; index < 3; index++) {
      const orbit = turn + index * Math.PI * 2 / 3;
      const x = 14 * Math.cos(orbit);
      const y = view.drawY - 8 + 5 * Math.sin(orbit);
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

function drawOuroboros(ctx, hazard) {
  const flight = hazard.phase === 'fling';
  const fire = hazard.phase === 'fire';
  const fireLength = 196 * Math.min(1, hazard.phaseTime / .11);
  ellipse(ctx, '#8bae6a6b', 0, floor - hazard.y, 43, 6);
  ctx.save();
  ctx.scale(hazard.face, 1);
  if (ouroborosSprite.naturalWidth) {
    ctx.save();
    if (flight && !reducedMotion.matches) {
      ctx.translate(0, -31);
      ctx.rotate(Math.PI * 2 * clamp(hazard.phaseTime / .49, 0, 1));
      ctx.translate(0, 31);
    }
    if (fire && hazard.phaseTime > .22) ctx.globalAlpha = clamp((.31 - hazard.phaseTime) / .09, 0, 1);
    ctx.drawImage(ouroborosSprite, -47, -83, 94, 86);
    ctx.restore();
  }
  if (!flight) {
    const heat = fire ? 1 : Math.min(1, hazard.phaseTime / .29);
    ellipse(ctx, '#f2723f55', 31, -52, 4 + heat * 13, 3 + heat * 9);
    ellipse(ctx, '#fff0b9', 34, -52, 2 + heat * 3, 1 + heat * 2);
  }
  if (fire) {
    const flicker = Math.sin(hazard.phaseTime * 90);
    for (const [index, origin] of [[34, -52], [30, -46]].entries()) {
      const [x, y] = origin;
      const end = x + fireLength;
      const rise = index ? 1.5 : -1;
      shape(ctx, '#e44b2aa6', [[x - 7, y], [x + 24, y - 7], [end, y - 5 + flicker], [end, y + 6], [x + 21, y + 7]]);
      shape(ctx, '#ffd36e', [[x, y - 2], [end - 3, y + rise], [end, y + rise + 2], [x, y + 2]]);
      ellipse(ctx, '#fff0aa89', end, y + rise, 6, 3);
    }
  }
  ctx.restore();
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
  const startX = owner.x + thread.face * 31 - thread.x;
  const startY = owner.y - 133 - thread.y;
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
  ctx.translate(fighter.x + face * 23, fighter.y - move.height);
  ctx.scale(face, 1);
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
  ctx.lineWidth = 2.5;
  const remaining = clamp(Math.abs(shot.end - shot.x) / 42, 0, 1);
  for (let wave = 0; wave < 3; wave++) {
    ctx.globalAlpha = remaining * (.86 - wave * .19);
    ctx.strokeStyle = shot.color;
    ctx.beginPath();
    ctx.ellipse(-wave * 16, 0, 8 + wave * 2, 14 + wave * 5, 0, -1.32, 1.32);
    ctx.stroke();
  }
}

function drawStageFeedback(ctx, effect) {
  const progress = 1 - effect.life / .27;
  ctx.save();
  ctx.translate(effect.x, effect.y);
  ctx.scale(effect.face, 1);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = effect.color;
  for (const delay of [0, .13, .25]) {
    const arc = clamp((progress - delay) / (.65 - delay), 0, 1);
    if (!arc) continue;
    ctx.globalAlpha = (1 - progress) * (.93 - delay);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 + (effect.reach - 9) * arc, 8 + 36 * arc, 0, -.99, .99);
    ctx.stroke();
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
  ctx.filter = 'brightness(1.7) sepia(.4) hue-rotate(155deg) saturate(1.6)';
  for (let strip = 0; strip < 4; strip++) {
    const sourceHeight = sprite.naturalHeight / 4;
    const offset = (strip % 2 ? -1 : 1) * (1 - fade) * 18;
    ctx.drawImage(sprite, 0, strip * sourceHeight, sprite.naturalWidth, sourceHeight,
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
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  if (hazard.type === 'hiccup') {
    drawHiccupWave(ctx, hazard);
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
  } else {
    ctx.globalAlpha = Math.min(.88, hazard.life);
    ellipse(ctx, '#91bca183', 0, 1, 25 + Math.sin(clock * 8) * 3, 4);
    if (hazard.wait > 0) {
      ctx.restore();
      return;
    }
    const step = Math.sin(hazard.gait) * 8;
    ctx.scale(hazard.face, 1);
    ellipse(ctx, '#74958063', 0, 1, 21, 4);
    shape(ctx, '#2e514d', [[-11, -25], [-4, -26], [-7 + step, -5], [-2 + step, -1], [-13 + step, 0]]);
    shape(ctx, '#426b5f', [[2, -24], [8, -24], [9 - step, -3], [15 - step, -1], [4 - step, 1]]);
    shape(ctx, '#628d7c', [[-7, -47], [9, -47], [14, -36], [24, -31], [20, -27], [13, -29], [16, -18], [-14, -19], [-11, -37]]);
    shape(ctx, '#779c8b', [[-13, -53], [-8, -66], [3, -70], [12, -65], [16, -54], [7, -46], [-8, -48]]);
    shape(ctx, '#203835', [[-1, -60], [11, -63], [16, -54], [7, -49], [0, -50]]);
    ellipse(ctx, '#daf3d7', 9, -56, 2, 1);
    ellipse(ctx, '#80b9b37c', -step - 14, -3, 9, 2);
  }
  ctx.restore();
}

function drawCollisionBoxes(ctx, fighters) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.4;
  for (const fighter of fighters) {
    if (!fighter.hp || fighter.downed) continue;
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
    const attack = meleeHitbox(fighter, strike);
    if (!attack) continue;
    const phase = strikePhase(strike);
    const active = phase === 'active' && !strike.landed;
    const width = attack.right - attack.left;
    const height = attack.bottom - attack.top;
    ctx.strokeStyle = active ? '#ff6764' : '#ffd186';
    ctx.setLineDash(active ? [] : [5, 3]);
    if (active) {
      ctx.fillStyle = '#ff534940';
      ctx.fillRect(attack.left, attack.top, width, height);
    }
    ctx.strokeRect(attack.left, attack.top, width, height);
    const phaseLabel = { startup: 'Замах', active: 'Активная фаза', recovery: 'Восстановление' }[phase];
    const label = (fighter.index + 1) + 'P · ' + phaseLabel + (strike.contactResult ? ' · ' + strike.contactResult : '');
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    const labelWidth = ctx.measureText(label).width + 12;
    const center = clamp((attack.left + attack.right) / 2, arenaBounds.left + labelWidth / 2, arenaBounds.right - labelWidth / 2);
    const top = Math.max(16, Math.min(attack.top, bodyTop(fighter) - 24));
    ctx.fillStyle = '#121713e8';
    ctx.fillRect(center - labelWidth / 2, top - 16, labelWidth, 15);
    ctx.fillStyle = '#fff4db';
    ctx.fillText(label, center, top - 5);
  }
  ctx.restore();
}

function drawFight(ctx, canvas, floor, fighters, projectiles, hazards, effects, clock, shake, snowing, finale = null, showCollisionBoxes = false) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (reducedMotion.matches) clock = 0;
  else ctx.translate(Math.sin(clock * 113) * shake, 0);
  if (snowing) {
    for (const flake of snow) {
      const x = (flake.x * canvas.width / baseArenaWidth + clock * flake.speed * .72) % canvas.width;
      const y = (flake.y + clock * flake.speed) % canvas.height;
      ctx.fillStyle = '#d8ebe0';
      ctx.globalAlpha = flake.alpha;
      ctx.fillRect(Math.floor(x), Math.floor(y), flake.size, flake.size);
    }
  }
  ctx.globalAlpha = 1;
  ctx.translate(-arenaBounds.left, 0);
  if (finale?.executing) {
    drawFatality(ctx, fighters, floor, finale);
    ctx.restore();
    return;
  }
  for (const hazard of hazards) drawHazard(ctx, hazard, clock, fighters);
  for (const fighter of fighters) {
    const distance = Math.min(1, (floor - fighter.y) / 140);
    ellipse(ctx, '#10171091', fighter.x, floor + 1, 52 - distance * 19, 9 - distance * 3);
    ellipse(ctx, '#0f100f5c', fighter.x, floor + 2, 35 - distance * 14, 6);
  }
  const mirror = fighters[0].model.id === fighters[1].model.id;
  const grabInProgress = fighters[0].strike?.move.grip && fighters[1].reaction?.kind === 'grabbed';
  const firstHolding = fighters[0].throwFrame && !fighters[0].throwFrame.held;
  for (const fighter of grabInProgress || firstHolding ? [fighters[1], fighters[0]] : fighters) {
    drawFighter(ctx, fighter, mirror, finale && fighter.index !== finale.winner ? finale.elapsed : null);
    if (mirror && fighter.hp) {
      ctx.fillStyle = fighter.index ? '#a1d9cf' : '#ebcb79';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText((fighter.index + 1) + 'P', fighter.x, floor + 18);
    }
  }
  for (const fighter of fighters) {
    drawCatAssist(ctx, fighter);
    if (fighter.strike?.move.visual === 'shag') drawShagArc(ctx, fighter);
  }
  for (const shot of projectiles) {
    ctx.save();
    ctx.translate(shot.x, shot.y);
    ctx.scale(shot.face, 1);
    if (shot.move.visual === 'rule') {
      drawRuleWave(ctx, shot);
      ctx.restore();
      continue;
    }
    shape(ctx, '#344c39ad', [[-58, 12], [-40, 4], [-27, 8], [-15, 0], [-2, 4], [4, -14], [18, -9], [24, 7], [11, 13]]);
    shape(ctx, shot.color, [[-31, 8], [-10, 4], [-1, -6], [8, -15], [20, -8], [26, 3], [15, -3], [6, 8]]);
    ellipse(ctx, '#d8e9ba9c', -16, 8, 24, 2);
    ctx.restore();
  }
  for (const effect of effects) {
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
  if (showCollisionBoxes) drawCollisionBoxes(ctx, fighters);
  ctx.restore();
}

'use strict';

const finishers = {
  nikitos: {
    name: 'Икота в три такта', input: ['down', 'down', 'highPunch'],
    description: 'Три приступа адской икоты подбрасывают соперника. Последняя волна сносит его с ног.',
    duration: 2.85, beats: [[.24, 'hiccup'], [.41, 'hiccupLow'], [.58, 'hiccup'], [.88, 'fall']],
    draw: drawHiccupFinale
  },
  shushun: {
    name: 'Два глаза из тины', input: ['down', 'back', 'highKick'],
    description: 'Шушун перебрасывает уробороса вперёд. Двойной луч из глаз змея сносит соперника.',
    duration: 3.15, beats: [[.19, 'serpent'], [.52, 'serpentFire'], [.87, 'fall']],
    draw: drawSerpentFinale
  },
  katyukha: {
    name: 'Тридцать семь нитей', input: ['forward', 'down', 'lowPunch'],
    description: 'Катюха поднимает соперника на нитях душ. Артур прыгает, перерезает их, и соперник падает.',
    duration: 3.02, beats: [[.2, 'anchor'], [.55, 'catleap'], [.68, 'catswipe'], [.87, 'fall']],
    draw: drawThreadFinale
  },
  tanya: {
    name: 'За шкирку с Эммафеста', input: ['back', 'forward', 'lowKick'],
    description: 'Танюха поднимает соперника за шкирку и швыряет его через арену.',
    duration: 2.72, beats: [[.24, 'shag'], [.5, 'launcher'], [.81, 'fall']],
    draw: drawScruffFinale
  },
  lyokha: {
    name: 'Протокол закрыт', input: ['down', 'forward', 'highPunch'],
    description: 'Лёха отмечает место блокнотом. Камень открывает там разлом, и соперник проваливается.',
    duration: 3.02, beats: [[.16, 'lock'], [.38, 'stone'], [.56, 'rift'], [.85, 'verdict']],
    draw: drawProtocolFinale
  },
  sanya: {
    name: 'Конец эфира', input: ['back', 'down', 'highKick'],
    description: 'Саня орёт в микрофон. Помехи рвут сигнал, и соперник исчезает в обрывках изображения.',
    duration: 2.94, beats: [[.19, 'blink'], [.41, 'stageFeedback'], [.63, 'blink'], [.83, 'lock']],
    draw: drawBroadcastFinale
  }
};

function finaleEase(p) {
  return p * p * (3 - 2 * p);
}

function finaleBeat(time, start, end) {
  return clamp((time - start) / (end - start), 0, 1);
}

function drawFinaleActor(ctx, actor, face) {
  const sprites = fighterSprites.get(actor.fighter.model.id);
  const frame = sprites[actor.pose]?.naturalWidth ? sprites[actor.pose] : sprites.idle;
  if (!sprites.idle.naturalHeight || !frame.naturalWidth || actor.opacity <= 0) return;
  const { width, height } = fighterSpriteSize(actor.fighter.model, sprites.idle, frame);
  ctx.save();
  ctx.translate(actor.x, actor.y);
  ctx.scale(face, 1);
  ctx.globalAlpha = actor.opacity;
  if (actor.filter) ctx.filter = actor.filter;
  if (actor.turn) {
    ctx.translate(0, -height * .40);
    ctx.rotate(actor.turn);
    ctx.translate(0, height * .32);
  }
  ctx.drawImage(frame, -width * spritePoses[actor.pose], -height + 3, width, height);
  ctx.restore();
}

function drawFinaleDuel(ctx, { winner, loser, face, floor }) {
  for (const actor of [winner, loser]) {
    if (actor.opacity <= 0) continue;
    const height = Math.abs(actor.y - floor);
    ellipse(ctx, '#080d0c77', actor.x, floor + 1, Math.max(19, 51 - height * .13), 7);
  }
  drawFinaleActor(ctx, loser, -face);
  drawFinaleActor(ctx, winner, face);
}

function throwFinaleLoser(scene, start, end, distance, height) {
  const { loser, face, time, floor } = scene;
  const progress = finaleBeat(time, start, end);
  if (time < start) return;
  loser.pose = 'hit-air';
  loser.x += face * distance * finaleEase(progress);
  loser.y = floor - Math.sin(Math.PI * progress) * height + 24 * progress;
  loser.turn = -1.16 * progress;
}

function drawHiccupFinale(ctx, scene) {
  const { winner, loser, face, time } = scene;
  const hiccups = [.24, .41, .58];
  if (time > .15 && time < .78) {
    winner.pose = hiccups.some(hit => time >= hit && time < hit + .07) ? 'hiccup-out' : 'hiccup-gasp';
  }
  if (time >= .27 && time < .60) {
    loser.pose = 'hit-air';
    const lift = finaleBeat(time, .27, .60);
    loser.y -= Math.sin(lift * Math.PI) * (37 + Math.abs(Math.sin(lift * 9)) * 26);
  }
  throwFinaleLoser(scene, .60, .89, 190, 103);
  drawFinaleDuel(ctx, scene);
  for (const hit of hiccups) {
    if (time < hit || time >= hit + .23) continue;
    ctx.save();
    ctx.translate(winner.x + face * 30, winner.y - 115);
    ctx.scale(face, 1);
    drawHiccupWave(ctx, { angles: [-.64, -.32, 0, .34, .68], radius: 25 + (time - hit) * 1570, range: 390 });
    ctx.restore();
  }
}

function drawSerpentFinale(ctx, scene) {
  const { winner, face, time, floor } = scene;
  const airborne = time < .40;
  const firing = time >= .52;
  const move = finaleEase(finaleBeat(time, .19, .40));
  if (time >= .12 && time < .74) winner.pose = airborne ? 'serpent-lift' : 'serpent-guide';
  throwFinaleLoser(scene, .57, .88, 186, 58);
  drawFinaleDuel(ctx, scene);
  if (time < .18 || time > .93) return;
  const y = floor - Math.sin(Math.PI * move) * 88;
  ctx.save();
  ctx.translate(winner.x + face * (34 + move * 47), y);
  ctx.scale(1.48, 1.48);
  drawOuroboros(ctx, { face, y, phase: airborne ? 'fling' : firing ? 'fire' : 'aim',
    phaseTime: airborne ? move * .49 : firing ? (time - .52) * .68 : .29 });
  ctx.restore();
}

function drawThreadFinale(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  const lift = finaleEase(finaleBeat(time, .25, .48));
  const sever = finaleBeat(time, .68, .87);
  if (time > .15 && time < .76) winner.pose = 'anchor';
  if (lift) {
    loser.pose = 'hit-air';
    loser.y -= 115 * lift * (1 - sever ** 2) - 25 * sever;
    loser.turn = -.24 - sever * .96;
  }
  drawFinaleDuel(ctx, scene);
  if (time > .18 && time < .76) {
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * finaleBeat(time, .18, .76)) * .96;
    for (let lane = -18; lane <= 18; lane++) {
      ctx.strokeStyle = lane % 4 === 0 ? '#ffeac8' : '#f29874';
      ctx.lineWidth = lane % 4 === 0 ? 1.6 : .65;
      ctx.beginPath();
      ctx.moveTo(winner.x + face * 56, winner.y - 104 + lane * .38);
      ctx.quadraticCurveTo((winner.x + loser.x) / 2, loser.y - 120 + lane * 4.5,
        loser.x + face * lane * 1.36, loser.y - 38 - Math.abs(lane) * 3);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (time >= .49 && time < .83) {
    const jump = finaleBeat(time, .49, .83);
    ctx.save();
    ctx.translate(winner.x + face * (44 + jump * 248), floor - Math.sin(jump * Math.PI) * 105);
    ctx.scale(face * 1.2, 1.2);
    drawArthurPose(ctx, jump < .66 ? 'leap' : 'swipe');
    ctx.restore();
  }
}

function drawScruffFinale(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  const step = finaleEase(finaleBeat(time, .13, .32));
  winner.x += face * (96 * step - 33 * finaleEase(finaleBeat(time, .61, .84)));
  if (time >= .13 && time < .52) winner.pose = 'scruff';
  if (time >= .52 && time < .73) winner.pose = 'shoulder';
  if (time > .25 && time < .52) {
    loser.pose = 'hit-air';
    loser.x -= face * 34 * finaleEase(finaleBeat(time, .25, .4));
    loser.y -= 58 * finaleEase(finaleBeat(time, .29, .45));
    loser.turn = -.35;
  }
  if (time >= .52) {
    const progress = finaleBeat(time, .52, .81);
    throwFinaleLoser(scene, .52, .81, 278, 116);
    loser.x -= face * 34 * (1 - progress);
    loser.y -= 58 * (1 - progress);
    loser.turn -= .35 * (1 - progress);
  }
  drawFinaleDuel(ctx, scene);
  if (time > .80 && time < .95) {
    const impact = finaleBeat(time, .80, .95);
    ctx.save();
    ctx.globalAlpha = (1 - impact) * .7;
    ellipse(ctx, '#ec9bbb', loser.x, floor + 3, 19 + impact * 103, 3 + impact * 4);
    ellipse(ctx, '#fce4c5', loser.x, floor + 2, 12 + impact * 63, 2);
    ctx.restore();
  }
}

function drawProtocolFinale(ctx, scene) {
  const { winner, loser, time, floor } = scene;
  const sink = finaleEase(finaleBeat(time, .53, .86));
  winner.pose = time < .30 ? 'clipboard' : time < .78 ? 'stone' : 'idle';
  if (sink) {
    loser.pose = 'hit-air';
    loser.y += sink * 130;
    loser.turn = -sink * .8;
    loser.opacity = 1 - sink;
  }
  const open = finaleBeat(time, .34, .59) * (1 - finaleBeat(time, .88, 1));
  if (open) {
    ctx.save();
    ctx.translate(loser.x, floor);
    ellipse(ctx, '#a471f892', 0, 1, 66 * open + 8, 8 + open * 4);
    ellipse(ctx, '#211433', 0, 0, 59 * open + 8, 6 + open * 3);
    ctx.strokeStyle = '#d7bcf4';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(-70 * open, 0);
    ctx.lineTo(-27 * open, -11);
    ctx.lineTo(3 * open, 1);
    ctx.lineTo(42 * open, -12);
    ctx.lineTo(74 * open, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, ctx.canvas.width, floor + 4);
  ctx.clip();
  drawFinaleDuel(ctx, scene);
  ctx.restore();
}

function drawBroadcastFinale(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  const scramble = finaleBeat(time, .42, .84);
  if (time > .35 && time < .81) winner.pose = 'cast';
  loser.opacity = 1 - scramble;
  if (scramble) {
    loser.pose = 'hit-air';
    loser.x += face * scramble * 75;
    loser.y -= Math.sin(scramble * Math.PI) * 59;
    loser.turn = -.87 * scramble;
  }
  drawFinaleDuel(ctx, scene);
  if (time > .17 && time < .62) {
    const flicker = Math.sin(finaleBeat(time, .17, .62) * Math.PI);
    const echo = { ...winner, pose: 'blink', opacity: .43 * flicker, filter: 'sepia(.75) hue-rotate(135deg) brightness(1.55)' };
    drawFinaleActor(ctx, { ...echo, x: winner.x - face * 59 }, face);
    drawFinaleActor(ctx, { ...echo, x: winner.x + face * 53 }, face);
  }
  if (scramble > 0 && scramble < 1) {
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * scramble) * .91;
    for (let line = 0; line < 20; line++) {
      ctx.fillStyle = ['#7dfcef', '#d999fd', '#98bddc'][line % 3];
      const width = 8 + (line * 17 % 38) + scramble * 28;
      const x = loser.x - width * .5 + face * (line % 2 ? 1 : -1) * ((line * 13 % 76) + 60 * scramble);
      ctx.fillRect(x, floor - 157 + line * 7 - Math.sin(scramble * 7 + line) * 12, width, line % 5 ? 2 : 5);
    }
    ctx.restore();
  }
}

function drawFatality(ctx, fighters, floor, finale) {
  const time = Math.min(1, finale.elapsed / finale.script.duration);
  const winner = fighters[finale.winner];
  const loser = fighters[1 - finale.winner];
  const face = finale.face;
  const center = ctx.canvas.width * .5;
  const slide = finaleEase(finaleBeat(time, 0, .14));
  const winnerX = winner.x + (center - face * 108 - winner.x) * slide;
  const loserX = loser.x + (center + face * 82 - loser.x) * slide;
  const tint = ctx.createRadialGradient(center, floor - 101, 82, center, floor - 94, 440);
  tint.addColorStop(0, '#0a0c0d26');
  tint.addColorStop(1, '#080b10b9');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  finale.script.draw(ctx, { floor, face, time,
    winner: { fighter: winner, x: winnerX, y: floor, opacity: 1, turn: 0, pose: 'idle' },
    loser: { fighter: loser, x: loserX, y: floor, opacity: 1, turn: 0, pose: 'hit-back' }
  });
}

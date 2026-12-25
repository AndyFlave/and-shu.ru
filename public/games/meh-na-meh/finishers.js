'use strict';

const finisherAnimations = {
  hiccup: drawHiccupFinale,
  serpent: drawSerpentFinale,
  thread: drawThreadFinale,
  scruff: drawScruffFinale,
  protocol: drawProtocolFinale,
  broadcast: drawBroadcastFinale,
  kosyakFatality: drawKosyakFatality,
  kosyakKeg: drawKosyakKeg,
  kosyakBrutality: drawKosyakBrutality,
  kosyakFriendship: drawKosyakFriendship,
  edFatality: drawEdFatality,
  edBrutality: drawEdBrutality,
  edFriendship: drawEdFriendship,
  potFatality: drawPotFatality,
  potBrutality: drawPotBrutality,
  potFriendship: drawPotFriendship,
  nikBrutality: drawNikBrutality, nikFriendship: drawNikFriendship,
  shuBrutality: drawShuBrutality, shuFriendship: drawShuFriendship,
  katBrutality: drawKatBrutality, katFriendship: drawKatFriendship,
  tanBrutality: drawTanBrutality, tanFriendship: drawTanFriendship,
  lyoBrutality: drawLyoBrutality, lyoFriendship: drawLyoFriendship,
  sanBrutality: drawSanBrutality, sanFriendship: drawSanFriendship,
  animality: drawAnimality,
  babality: drawBabality
};

const finishers = Object.fromEntries(fighterRoster.map(({ id, finisher }) => [
  id, { ...finisher, draw: finisherAnimations[finisher.animation] }
]));

function finisherOptions(fighter) {
  return [finishers[fighter.id], ...(fighter.alternateFinishers ?? []).map(finisher =>
    ({ ...finisher, draw: finisherAnimations[finisher.animation] }))];
}

function finaleEase(p) {
  return p * p * (3 - 2 * p);
}

function finaleBeat(time, start, end) {
  return clamp((time - start) / (end - start), 0, 1);
}

function drawFinaleActor(ctx, actor, face) {
  const sprites = fighterSprites.get(actor.fighter.model.id);
  const response = finaleFriendshipResponses.get(actor.fighter.model.id)?.[actor.pose];
  const friendship = finaleFriendshipSprites.get(actor.fighter.model.id)?.[actor.pose];
  const friend = actor.pose==='friendly-turn' ? potFriendSprites.get(actor.fighter.model.id) : null;
  const customFriend = Boolean(friendship?.naturalWidth);
  const customResponse = Boolean(response?.naturalWidth);
  const frame = customResponse ? response : customFriend ? friendship : friend?.naturalWidth ? friend :
    sprites[actor.pose]?.naturalWidth ? sprites[actor.pose] : sprites.idle;
  if (!sprites.idle.naturalHeight || !frame.naturalWidth || actor.opacity <= 0) return;
  const { width, height } = fighterSpriteSize(actor.fighter.model, sprites.idle, frame);
  const anchor = customResponse ? friendshipResponseAnchors[actor.fighter.model.id][friendshipResponsePoses.indexOf(actor.pose)] : customFriend
    ? finaleFriendshipAnchors[actor.fighter.model.id][newFriendshipPoses.indexOf(actor.pose)]
    : spritePoses[actor.pose] ?? spritePoses.idle;
  const drawX = -width * anchor, drawY = 3 - height;
  ctx.save();
  ctx.translate(actor.x, actor.y);
  const scale = actor.scale ?? 1;
  ctx.scale(face * scale, scale);
  ctx.globalAlpha = actor.opacity;
  if (actor.fighter.shadow) ctx.filter = "brightness(0)";
  else if (actor.filter) ctx.filter = actor.filter;
  if (actor.turn) {
    ctx.translate(0, -height * .40);
    ctx.rotate(actor.turn);
    ctx.translate(0, height * .32);
  }
  const blade = actor.katana && heldKatana({ pose:actor.pose, katana:actor.katana, width, height, drawX, drawY });
  if (blade?.behind) drawHeldKatana(ctx, blade);
  ctx.drawImage(frame, drawX, drawY, width, height);
  if (blade && !blade.behind) drawHeldKatana(ctx, blade);
  ctx.restore();
}

function drawFinaleDuel(ctx, { winner, loser, face, floor }) {
  for (const actor of [winner, loser]) {
    if (actor.opacity <= 0) continue;
    const height = Math.abs(actor.y - floor);
    const scale = actor.scale ?? 1;
    ellipse(ctx, '#080d0c77', actor.x, floor + 1, Math.max(19, 51 - height * .13) * scale, 7 * scale);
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
  ctx.rect(scene.viewportLeft ?? arenaBounds.left, 0, scene.viewportWidth ?? arenaViewport.width, floor + 4);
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

function drawBeerBottle(ctx, x, y, angle = 0) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  const glass=ctx.createLinearGradient(-7,0,9,0);
  glass.addColorStop(0,'#372916');glass.addColorStop(.4,'#a56522');glass.addColorStop(.72,'#e3ac50');glass.addColorStop(1,'#402817');
  ctx.fillStyle=glass;
  ctx.fillRect(-8,-28,16,30);
  ctx.fillRect(-4,-41,8,15);
  ctx.fillStyle='#ddcba0';ctx.fillRect(-5,-44,10,5);
  ctx.fillStyle='#dec79f';ctx.fillRect(-7,-17,14,9);
  ctx.restore();
}

function drawKosyakFatality(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  const swing = time >= .40 && time < .66;
  winner.pose = swing ? (time < .52 ? 'bottle-windup' : 'bottle-swing') :
    time >= .78 ? 'drink' : 'point-shout';
  if (time >= .54) throwFinaleLoser(scene, .54, .82, 152, 72);
  else loser.pose='hit-back';
  drawFinaleDuel(ctx,scene);
  const tvX = loser.x - face * 18;
  if (time >= .13 && time < .62) {
    ctx.save();ctx.translate(tvX, floor - 149);
    ctx.fillStyle='#2d2521';ctx.fillRect(-43,-32,86,60);
    ctx.fillStyle='#242931';ctx.fillRect(-36,-25,67,44);
    ctx.fillStyle='#d2c7b1';ctx.font='bold 14px monospace';ctx.textAlign='center';ctx.fillText('18+ ×',-2,2);
    ctx.strokeStyle='#705d4b';ctx.strokeRect(-43,-32,86,60);
    ctx.restore();
  }
  if (time >= .54 && time < .88) {
    const burst = finaleBeat(time,.54,.88);
    for(let i=0;i<22;i++){
      const direction=(i%2?1:-1)*face;
      const x=tvX+direction*(12+i*4)*burst;
      const y=floor-149-(35+i%7*9)*Math.sin(Math.PI*burst)+92*burst**2;
      ctx.fillStyle=i%3?'#b45430':'#e9b65f';
      ctx.fillRect(x,y,3+i%4,3);
    }
  }
}

const kegArt = {
  barrel: createFighterResource('kosyak', 'assets/kosyak-keg.webp'),
  push: createFighterResource('kosyak', 'assets/kosyak-keg-push.webp')
};

function drawKegSplash(ctx, x, surface, time, start, strength) {
  const age = finaleBeat(time, start, start + .21);
  if (!age || age === 1) return;
  ctx.save();
  ctx.translate(x, surface);
  ctx.globalAlpha = Math.min(1, (1 - age) * 3);
  for (let i = 0; i < 38; i++) {
    const direction = i % 2 ? -1 : 1;
    const reach = 25 + (i * 43) % 126;
    const height = 25 + (i * 37) % 115;
    const px = direction * (18 + reach * age + 9 * Math.sin(i));
    const py = strength * (age * age * 145 - height * Math.sin(Math.PI * age));
    const radius = (3 + i % 6) * (1 - age * .55);
    ellipse(ctx, i % 3 ? '#ffebbd' : '#dc8429', px, py, radius, radius * (1.2 + i % 4 * .2));
    ellipse(ctx, '#fff8e4', px, py - radius, radius * .55, radius * .45);
  }
  ctx.restore();
}

function drawKegGuest(ctx, loser, face, time, x, surface) {
  const sprites = fighterSprites.get(loser.fighter.model.id);
  const sprite = sprites['hit-back'];
  const { width, height } = fighterSpriteSize(loser.fighter.model, sprites.idle, sprite);
  const lift = finaleEase(finaleBeat(time, .19, .43));
  const shove = finaleEase(finaleBeat(time, .43, .56));
  const struggle = finaleBeat(time, .55, .74);
  const sink = finaleEase(finaleBeat(time, .70, .84));
  const kick = Math.sin(struggle * Math.PI) * Math.sin(struggle * 5 * Math.PI);
  const angle = -Math.PI * lift + kick * .13;
  const entry = surface - height * .5 - 8;
  const y = loser.y - height * .5;
  const centerY = y + (entry - y) * lift - 62 * Math.sin(Math.PI * lift)
    + height * (.78 * shove + .24 * sink) + 8 * shove + 10 * kick;
  const centerX = loser.x + (x - loser.x) * lift + face * (22 * lift + 8 * kick);
  const rim = finaleEase(finaleBeat(time, .30, .43));
  const clipY = loser.y + 4 + (surface - loser.y - 4) * rim;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 340, surface - 340, 680, clipY - surface + 340);
  ctx.clip();
  ctx.translate(centerX, centerY);
  ctx.scale(-face, 1);
  ctx.rotate(angle);
  if (loser.fighter.shadow) ctx.filter = "brightness(0)";
  ctx.drawImage(sprite, -width / 2, -height / 2, width, height);
  ctx.restore();
}

function drawKosyakKeg(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  const { barrel, push } = kegArt;
  const center = scene.viewportLeft + scene.viewportWidth * .5;
  const rise = finaleEase(finaleBeat(time, .06, .23));
  const width = 218, height = 150;
  const x = center + face * 143;
  const top = floor - height * rise;
  const surface = floor - height * .845;
  const grab = finaleEase(finaleBeat(time, .16, .33));
  const shove = finaleEase(finaleBeat(time, .33, .51));
  const release = finaleEase(finaleBeat(time, .70, .86));
  winner.x += face * (grab * 85 + shove * 72 - release * 108);
  winner.pose = time < .15 ? 'idle' : time < .33 ? 'throw-grab' : 'keg-push';
  if (time >= .78) winner.pose = time < .89 ? 'bottle-recover' : 'drink';
  loser.x -= face * 30 * rise;
  ellipse(ctx, '#080d0c77', winner.x, floor + 1, 71, 8);
  if (rise) {
    ellipse(ctx, '#080d0c8c', x, floor + 1, width * .51, 10);
    ctx.drawImage(barrel, x - width / 2, top, width, height * rise);
  }
  if (time < .19) {
    drawFinaleActor(ctx, loser, -face);
  } else if (time < .84) {
    drawKegGuest(ctx, loser, face, time, x, surface);
  }
  if (winner.pose === 'keg-push') {
    const { width: w, height: h } = fighterSpriteSize(winner.fighter.model, fighterSprites.get('kosyak').idle, push);
    ctx.save();
    ctx.translate(winner.x, floor - 18 * (1 - shove));
    ctx.scale(face, 1);
    ctx.rotate(-.16 + .17 * shove);
    ctx.drawImage(push, -w * .46, -h + 3, w, h);
    ctx.restore();
  } else drawFinaleActor(ctx, winner, face);
  drawKegSplash(ctx, x, surface, time, .45, 1);
  drawKegSplash(ctx, x, surface, time, .66, .72);
  if (time > .48) {
    const foam = finaleEase(finaleBeat(time, .48, .64));
    const spill = finaleEase(finaleBeat(time, .49, .78));
    for (const [offset, length] of [[-66, 34], [-48, 19], [34, 41], [62, 26]]) {
      const drip = length * spill;
      ellipse(ctx, '#eac488', x + offset, surface + 15 + drip * .5, 5, drip * .5 + 2);
      ellipse(ctx, '#fff1cb', x + offset - 1, surface + 15 + drip * .5, 3, drip * .5 + 1);
    }
    for (let i = 0; i < 22; i++) {
      const px = (i - 10.5) * 7.6;
      const py = 14 * Math.sqrt(1 - (px / 92) ** 2);
      const size = foam * (5 + i % 6);
      ellipse(ctx, '#f4d492', x + px, surface + py, size, size * .72);
      ellipse(ctx, '#fff1cb', x + px, surface + py - 2, size * .85, size * .6);
    }
  }
  for (const [start, offset] of [[.78, -24], [.84, 17], [.9, -5]]) {
    const bubble = finaleBeat(time, start, start + .09);
    if (!bubble || bubble === 1) continue;
    const radius = 3 + bubble * 8;
    const y = surface - 30 * bubble;
    ctx.save();
    ctx.globalAlpha = 1 - bubble;
    ellipse(ctx, '#f0d7a782', x + offset, y, radius, radius);
    ellipse(ctx, '#fff9df', x + offset - radius * .36, y - radius * .4, 2, 1.6);
    ctx.restore();
  }
}

function drawKosyakBrutality(ctx, scene) {
  const { winner, loser, time, floor } = scene;
  winner.pose = time < .24 ? 'bottle-windup' : time < .42 ? 'bottle-swing' : 'point-shout';
  if (time >= .30) throwFinaleLoser(scene, .30, .52, 110, 30);
  drawFinaleDuel(ctx, scene);
  const foam = finaleEase(finaleBeat(time, .50, .79));
  if (!foam) return;
  ellipse(ctx, '#ca7b21', loser.x, floor - 6, 90 * foam, 12);
  for (let i = -4; i <= 4; i++) {
    const height = foam * (54 - Math.abs(i) * 7);
    ellipse(ctx, '#fff0c9', loser.x + i * 18 * foam, floor - height / 2, 17 * foam, height / 2);
    ellipse(ctx, '#fff9e6', loser.x + i * 18 * foam, floor - height, 12 * foam, 8);
  }
}

function drawKosyakFriendship(ctx, scene) {
  const {winner,loser,face,time,floor}=scene;
  winner.pose=time<.65?'friend-react-receive':'drink';
  loser.pose=time<.24?'idle':time<.79?'friend-react-receive':'friend-react-celebrate';
  const meet=finaleEase(finaleBeat(time,.22,.52));
  winner.x+=face*24*meet;loser.x-=face*19*meet;
  drawFinaleDuel(ctx,scene);
  const winnerHand=friendshipHandPoint(winner,face), loserHand=friendshipHandPoint(loser,-face);
  if(winnerHand)drawBeerBottle(ctx,winnerHand.x,winnerHand.y,face*.34);
  if(loserHand)drawBeerBottle(ctx,loserHand.x,loserHand.y,-face*.34);
  if(time>.45&&time<.65&&winnerHand&&loserHand)friendshipSpark(ctx,(winnerHand.x+loserHand.x)/2,
    (winnerHand.y+loserHand.y)/2-25,finaleBeat(time,.45,.65),'#fce4b5');
  if(time>.68) {
    ctx.save();ctx.fillStyle='#ffe2a0';ctx.font='bold 17px system-ui';ctx.textAlign='center';
    ctx.fillText('За здоровый образ жизни',(winner.x+loser.x)/2,floor-246);ctx.restore();
  }
}

function drawEdFatality(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  winner.pose = time < .32 ? 'rope-coil' : time < .48 ? 'rope-cast' : time < .76 ? 'rope-pull' : 'tea-sit';
  loser.pose = 'hit-back';
  if (time >= .50) throwFinaleLoser(scene, .50, .79, 205, 110);
  if (time >= .82) {
    loser.pose = 'prone-rest';
    loser.y = floor;
    loser.turn = 0;
  }
  drawFinaleDuel(ctx, scene);
  if (time > .34 && time < .74) {
    ctx.save();
    ctx.strokeStyle = '#a58052';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(winner.x + face * 40, floor - 108);
    ctx.quadraticCurveTo((winner.x + loser.x) / 2, loser.y - 78, loser.x, loser.y - 105);
    ctx.ellipse(loser.x, loser.y - 105, 26, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (time > .82) {
    ctx.save(); ctx.fillStyle = '#ffe2a0'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('А я почти…', winner.x, floor - 146); ctx.restore();
  }
}

function drawEdBrutality(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  winner.pose = time < .24 ? 'spine-draw' : time < .72 ? (Math.floor((time - .24) / .09) % 2 ? 'spine-swing' : 'spine-turn') : 'spine-draw';
  loser.pose = time < .65 ? 'hit-back' : 'hit-air';
  if (time >= .65) throwFinaleLoser(scene, .65, .89, 190, 96);
  if (time >= .89) { loser.y = floor; loser.turn = 0; loser.pose = 'prone-rest'; }
  drawFinaleDuel(ctx, scene);
  for (const beat of [.33,.51,.68]) {
    const burst = finaleBeat(time, beat, beat + .15);
    if (!burst || burst === 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - burst;
    for (let i=0;i<10;i++) {
      const direction = i * Math.PI * 2 / 10;
      ellipse(ctx, i % 2 ? '#f0d7a2' : '#9d513b', loser.x + Math.cos(direction) * burst * 65,
        loser.y - 106 + Math.sin(direction) * burst * 50, 3, 3);
    }
    ctx.restore();
  }
}

function drawEdFriendship(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  winner.pose = time < .35 ? 'tea-drink' : 'tea-sit';
  loser.pose = time < .25 ? 'idle' : time < .79 ? 'friend-react-receive' : 'friend-react-celebrate';
  const sit = finaleEase(finaleBeat(time, .20, .43));
  winner.x += face * 18 * sit;
  loser.x -= face * 15 * sit;
  drawFinaleDuel(ctx, scene);
  if (time > .35) {
    drawEdProp(ctx, 'tea', (winner.x + loser.x) / 2, floor - 20, 34);
    const hand=friendshipHandPoint(loser,-face);
    if(hand)drawEdProp(ctx, 'apple', hand.x, hand.y-6, 17);
  }
  if (time > .58 && time < .83) drawEdHalo(ctx, winner.x, floor - 150);
  if (time > .63) {
    ctx.save();ctx.fillStyle = '#ffe2a0';ctx.font = 'bold 17px system-ui';ctx.textAlign = 'center';
    ctx.fillText('Только без свадеб, ладно?', (winner.x + loser.x) / 2, floor - 218);ctx.restore();
  }
}

function potFinaleKick(kind, progress) {
  const frames = potKickFrames[kind];
  if (progress < .54) return kickSequencePose(frames.windup, progress / .54);
  if (progress < .70) return frames.hit;
  return kickSequencePose(frames.recover, (progress - .70) / .30);
}

function drawPotFatality(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  winner.x += face * (26 * finaleEase(finaleBeat(time,.03,.19)) + 42 * finaleEase(finaleBeat(time,.35,.57)));
  if (time < .08) winner.pose = 'spin-ground-1';
  else if (time < .36) winner.pose = potFinaleKick('ground', finaleBeat(time,.08,.36));
  else if (time < .42) winner.pose = 'spin-air-1';
  else if (time < .73) {
    const jump = finaleBeat(time,.42,.73);
    winner.pose = potFinaleKick('air', jump);
    winner.y -= 55 * Math.sin(Math.PI * jump);
  } else winner.pose = time < .78 ? 'spin-air-8' : 'memory-wipe';
  loser.x += face * 47 * finaleEase(finaleBeat(time,.23,.38));
  if (time >= .23 && time < .39) loser.pose = 'hit-back';
  else if (time < .59) loser.pose = 'idle';
  throwFinaleLoser(scene,.59,.81,164,103);
  if (time >= .81) {
    loser.pose = 'prone-rest';
    loser.y = floor;
    loser.turn = 0;
  }
  drawFinaleDuel(ctx,scene);
  if(time>.76){
    ctx.save();ctx.fillStyle='#ffe2a0';ctx.font='bold 17px system-ui';ctx.textAlign='center';
    ctx.fillText('А ты ещё кто?',winner.x,floor-205);ctx.restore();
  }
}

function drawPotBrutality(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  if (time < .16) winner.pose = 'taunt-back';
  else if (time < .45) winner.pose = potFinaleKick('low',finaleBeat(time,.16,.45));
  else if (time < .78) winner.pose = potFinaleKick('ground',finaleBeat(time,.45,.78));
  else winner.pose = 'candy';
  winner.x += face * 42 * finaleEase(finaleBeat(time,.16,.30));
  loser.x += face * 27 * finaleEase(finaleBeat(time,.31,.43));
  if(time>.31&&time<.63) loser.pose='hit-back';
  throwFinaleLoser(scene,.63,.88,140,75);
  if (time >= .88) {
    loser.pose = 'prone-rest';
    loser.y = floor;
    loser.turn = 0;
  }
  drawFinaleDuel(ctx,scene);
}

function drawPotFriendship(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  const offer=finaleEase(finaleBeat(time,.20,.49));
  winner.x+=face*20*offer;loser.x-=face*13*offer;
  winner.pose=time<.63?'candy':'friendly-turn';
  loser.pose=time<.25?'idle':time<.63?'friend-react-receive':'friendly-turn';
  drawFinaleDuel(ctx,scene);
  const hand=friendshipHandPoint(loser,-face);
  if(time>.32&&hand)drawPotCandy(ctx,hand.x,hand.y-4,face*.30);
}

function drawFatality(ctx, fighters, floor, finale, viewportLeft = arenaBounds.left, viewportWidth = arenaViewport.width) {
  const time = Math.min(1, finale.elapsed / finale.script.duration);
  const winner = fighters[finale.winner];
  const loser = fighters[1 - finale.winner];
  const face = finale.face;
  const center = finale.center ?? (arenaBounds.left + arenaBounds.right) * .5;
  const slide = finaleEase(finaleBeat(time, 0, .14));
  const winnerX = winner.x + (center - face * 108 - winner.x) * slide;
  const loserX = loser.x + (center + face * 82 - loser.x) * slide;
  finale.script.draw(ctx, { floor, face, time, viewportLeft, viewportWidth,
    winner: { fighter: winner, x: winnerX, y: floor, opacity: 1, turn: 0, pose: 'idle' },
    loser: { fighter: loser, x: loserX, y: floor, opacity: 1, turn: 0, pose: 'hit-back' }
  });
}

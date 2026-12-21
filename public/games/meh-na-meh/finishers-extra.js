'use strict';

const finaleAnimalPhases = ['ready', 'attack', 'recover'];
const finaleAnimalSprites = new Map(fighterRoster.map(model => [
  model.id, Object.fromEntries(finaleAnimalPhases.map(phase => {
    const image = new Image();
    image.src = 'assets/' + model.id + '-animal-' + phase + '.webp';
    return [phase, image];
  }))
]));

const finaleBabyPhases = ['sit','wave'];
const finaleBabySprites = new Map(fighterRoster.map(model => [
  model.id, Object.fromEntries(finaleBabyPhases.map(phase => {
    const image = new Image();
    image.src = 'assets/' + model.id + '-baby-' + phase + '.webp';
    return [phase,image];
  }))
]));

const babyFinaleAnchors = {
  nikitos:[0.511,0.4824],
  shushun:[0.5059,0.4847],
  katyukha:[0.4952,0.4818],
  tanya:[0.485,0.5294],
  lyokha:[0.4847,0.4963],
  sanya:[0.4604,0.5013],
  kosyak:[0.4706,0.49],
  eluardo:[0.5023,0.5101],
  potekha:[0.4809,0.4691]
};

const babyFinaleProfiles = {
  nikitos: { magic:'hiccup-gasp', celebrate:'friend-celebrate', color:'#ecc783' },
  shushun: { magic:'serpent-guide', celebrate:'friend-celebrate', color:'#a1e4d6' },
  katyukha: { magic:'anchor', celebrate:'friend-celebrate', color:'#efa796' },
  tanya: { magic:'friend-prepare', celebrate:'friend-celebrate', color:'#eb8bba' },
  lyokha: { magic:'clipboard', celebrate:'friend-celebrate', color:'#ffe28f' },
  sanya: { magic:'microphone', celebrate:'friend-celebrate', color:'#91d9f6' },
  kosyak: { magic:'point-shout', celebrate:'friend-react-celebrate', color:'#e9b46b' },
  eluardo: { magic:'tea-reveal', celebrate:'friend-react-celebrate', color:'#dbbd79' },
  potekha: { magic:'memory-wipe', celebrate:'friend-react-celebrate', color:'#b5d6e8' }
};

const newFriendshipPoses = ['friend-prepare', 'friend-give', 'friend-celebrate'];
const newFriendshipFighters = ['nikitos', 'shushun', 'katyukha', 'tanya', 'lyokha', 'sanya'];
const finaleFriendshipSprites = new Map(fighterRoster.filter(model => newFriendshipFighters.includes(model.id)).map(model => [
  model.id, Object.fromEntries(newFriendshipPoses.map(pose => {
    const image = new Image();
    image.src = 'assets/' + (model.art ?? model.id) + '-' + pose + '.webp';
    return [pose, image];
  }))
]));
const friendshipResponsePoses = ['friend-react-receive','friend-react-celebrate'];
const finaleFriendshipResponses = new Map(fighterRoster.map(model => [
  model.id, Object.fromEntries(friendshipResponsePoses.map(pose => {
    const image = new Image();
    image.src = 'assets/' + (model.art ?? model.id) + '-' + pose + '.webp';
    return [pose,image];
  }))
]));
const friendshipResponseAnchors = {
  nikitos:[0.392,0.5201],
  shushun:[0.4262,0.517],
  katyukha:[0.3542,0.4967],
  tanya:[0.4309,0.5181],
  lyokha:[0.3972,0.4861],
  sanya:[0.3993,0.5061],
  kosyak:[0.3497,0.5039],
  eluardo:[0.3529,0.489],
  potekha:[0.3554,0.4924]
};
const friendshipResponseHands = {
  nikitos:[0.8858,0.2869],
  shushun:[0.8858,0.2821],
  katyukha:[0.878,0.2823],
  tanya:[0.8882,0.2338],
  lyokha:[0.878,0.2704],
  sanya:[0.875,0.2642],
  kosyak:[0.8811,0.2755],
  eluardo:[0.8791,0.288],
  potekha:[0.8815,0.2633]
};

// The anchor is at the animal's support or center of mass, measured separately in each sprite.
// Height is in arena units. The other poses retain the same scale as the ready sprite.
const animalFinaleProfiles = {
  nikitos: { height: 110, anchors:[0.5283,0.4376,0.4959], jump: 42, reach: 0.9739, contactY: 0.2827, impact: 145, lift: 54, color: '#b6d48f', pose:'hiccup-gasp' },
  shushun: { height: 168, anchors:[0.4837,0.3059,0.454], jump: 5, reach: 0.9685, contactY: 0.1985, impact: 178, lift: 78, color: '#a1e4d6', pose:'swamp-melt' },
  katyukha: { height: 142, anchors:[0.4953,0.4597,0.5149], jump: 60, reach: 0.9691, contactY: 0.8042, impact: 150, lift: 83, color: '#efb37b', pose:'rage-shout' },
  tanya: { height: 162, anchors:[0.4976,0.4258,0.5099], jump: 8, reach: 0.9613, contactY: 0.2235, impact: 192, lift: 90, color: '#e5b699', pose:'cast' },
  lyokha: { height: 126, anchors:[0.5837,0.5143,0.558], jump: 115, reach: 0.7776, contactY: 0.8712, impact: 150, lift: 62, color: '#ebd59b', pose:'stone' },
  sanya: { height: 101, anchors:[0.6543,0.6044,0.6214], jump: 125, reach: 0.9684, contactY: 0.524, impact: 158, lift: 82, color: '#a8dceb', pose:'microphone' },
  kosyak: { height: 136, anchors:[0.4514,0.4768,0.4508], jump: 6, reach: 0.9669, contactY: 0.6016, impact: 180, lift: 86, color: '#dca46f', pose:'point-shout' },
  eluardo: { height: 188, anchors:[0.5152,0.4772,0.5299], jump: 46, reach: 0.9361, contactY: 0.4299, impact: 188, lift: 95, color: '#e5ce8b', pose:'tea-reveal' },
  potekha: { height: 180, anchors:[0.6792,0.3547,0.6983], jump: 62, reach: 0.9655, contactY: 0.3776, impact: 180, lift: 88, color: '#b9def2', pose:'spin-ground-3' }
};

const finaleFriendshipAnchors = {
  nikitos: [0.5303,0.4471,0.5],
  shushun: [0.5055,0.4524,0.5047],
  katyukha: [0.4821,0.4331,0.4856],
  tanya: [0.4682,0.4785,0.4013],
  lyokha: [0.5081,0.4326,0.4039],
  sanya: [0.477,0.4173,0.4176]
};

function finaleGroundedLoser(scene, at) {
  if (scene.time < at) return;
  scene.loser.pose = 'prone-rest';
  scene.loser.y = scene.floor;
  scene.loser.turn = 0;
}

function finaleImpact(ctx, x, y, progress, color, size = 1) {
  if (progress <= 0 || progress >= 1) return;
  ctx.save();
  ctx.globalAlpha = (1 - progress) * .85;
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const distance = (12 + progress * 56) * size;
    const x0 = x + Math.cos(angle) * distance;
    const y0 = y + Math.sin(angle) * distance * .66;
    ctx.strokeStyle = i % 2 ? color : '#fff1c8';
    ctx.lineWidth = Math.max(1, (3 - progress * 2) * size);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + Math.cos(angle) * 13 * size, y0 + Math.sin(angle) * 9 * size);
    ctx.stroke();
  }
  ctx.restore();
}

function finaleImpactBeats(ctx, scene, beats, color, high = 120) {
  for (const beat of beats) {
    finaleImpact(ctx, scene.loser.x - scene.face * 26, scene.floor - high,
      finaleBeat(scene.time, beat, beat + .12), color);
  }
}

function drawNikBrutality(ctx, scene) {
  const { winner, loser, face, time, floor } = scene;
  winner.x += face * (67 * finaleEase(finaleBeat(time,.12,.28)) + 27 * finaleEase(finaleBeat(time,.35,.45)));
  winner.pose = time < .14 ? 'guard' : time < .33 ? 'cast' : time < .48 ? 'body-punch' :
    time < .74 ? 'trip' : 'hiccup-gasp';
  loser.x += face * (19 * finaleEase(finaleBeat(time,.28,.40)) + 14 * finaleEase(finaleBeat(time,.45,.54)));
  loser.pose = 'hit-back';
  throwFinaleLoser(scene,.63,.83,118,53);
  finaleGroundedLoser(scene,.83);
  drawFinaleDuel(ctx,scene);
  finaleImpactBeats(ctx,scene,[.28,.45],'#ecc783',106);
  finaleImpactBeats(ctx,scene,[.63],'#b2c18a',36);
  if(time>.70) {
    const haze=finaleBeat(time,.70,.96);
    ctx.save();ctx.globalAlpha=(1-haze)*.35;
    for(let i=0;i<9;i++)ellipse(ctx,'#849b5e',loser.x + Math.cos(i*2.4)*haze*68,floor-11-i%3*9-haze*31,23+haze*17,13+haze*7);
    ctx.restore();
  }
}

function drawShuBrutality(ctx,scene) {
  const { winner,loser,face,time,floor }=scene;
  winner.x += face * 73 * finaleEase(finaleBeat(time,.10,.26));
  winner.pose = time < .14 ? 'guard' : time < .29 ? 'swamp-grab' : 'swamp-stomp';
  loser.pose='hit-back';
  throwFinaleLoser(scene,.26,.38,23,29);
  if(time>=.38) {
    loser.x+=face*23;
    loser.y=floor;
    loser.turn=0;
    const compressed=[.49,.71].some(at=>time>=at&&time<at+.078);
    loser.pose=compressed?'prone-compress':time<.81?'prone-twist':'prone-rest';
    winner.x = loser.x - face * (time<.78?7:7+89*finaleEase(finaleBeat(time,.78,.92)));
    for(const [start,end] of [[.38,.49],[.55,.71],[.78,.92]]) {
      if(time>=start&&time<end){
        const leap=finaleBeat(time,start,end);
        winner.pose='swamp-rebound';
        winner.y=floor-Math.sin(Math.PI*leap)*(start===.55?66:44);
      }
    }
    if(time>=.92)winner.pose='idle';
  }
  drawFinaleDuel(ctx,scene);
  finaleImpactBeats(ctx,scene,[.26,.49,.71],'#b7d3b1',time<.38?110:25);
}

function drawKatBrutality(ctx,scene) {
  const { winner,loser,face,time,floor }=scene;
  const pull=finaleEase(finaleBeat(time,.20,.31));
  winner.x+=face*35*pull;
  loser.x-=face*57*pull;
  loser.pose='hit-back';
  winner.pose=time<.18?'rage-shout':time<.32?'anchor':time<.42?'headbutt-windup':
    time<.48?'headbutt':time<.61?'headbutt-windup':time<.68?'headbutt':time<.81?'verdict':'rage-idle';
  if(time>=.42&&time<.48||time>=.61&&time<.69)loser.x+=face*11;
  throwFinaleLoser(scene,.69,.84,134,79);
  finaleGroundedLoser(scene,.84);
  drawFinaleDuel(ctx,scene);
  if(time>.18&&time<.34){
    ctx.save();ctx.strokeStyle='#ed976b';ctx.lineWidth=2;
    for(let lane=-2;lane<=2;lane++){
      ctx.beginPath();ctx.moveTo(winner.x+face*44,winner.y-125+lane*3);
      ctx.quadraticCurveTo((winner.x+loser.x)/2, floor-118+lane*12,loser.x-face*21,loser.y-92+lane*8);ctx.stroke();
    }
    ctx.restore();
  }
  finaleImpactBeats(ctx,scene,[.42,.61,.69],'#f1a08f',146);
}

function drawTanBrutality(ctx,scene) {
  const { winner,loser,face,time }=scene;
  winner.x+=face*(58*finaleEase(finaleBeat(time,.13,.29))+24*finaleEase(finaleBeat(time,.38,.52)));
  const strikes=[.29,.46,.64];
  if(time<.13)winner.pose='katana-reach';
  else if(time<.79){
    const contact=strikes.find(at=>time<at+.09)??strikes.at(-1);
    const elapsed=clamp(time-(contact-.13),0,.22);
    const katana=katanaAnimation({move:{pose:'katana-slash',startup:.13,active:.055,recovery:.05},elapsed});
    winner.pose=katana.pose;
    winner.katana=katana;
  } else winner.pose='idle';
  loser.pose='hit-back';
  loser.x+=face*(24*finaleEase(finaleBeat(time,.29,.38))+20*finaleEase(finaleBeat(time,.46,.55)));
  throwFinaleLoser(scene,.64,.85,142,67);
  finaleGroundedLoser(scene,.85);
  drawFinaleDuel(ctx,scene);
  finaleImpactBeats(ctx,scene,strikes,'#e7d8c6',151);
}

function drawLyoBrutality(ctx,scene) {
  const { winner,loser,face,time }=scene;
  winner.x+=face*(73*finaleEase(finaleBeat(time,.13,.27))+18*finaleEase(finaleBeat(time,.38,.44)));
  winner.pose=time<.16?'guard':time<.32?'clipboard':time<.39?'guard-high':
    time<.51?'clipboard':time<.63?'body-punch':time<.75?'clipboard':'idle';
  loser.pose='hit-back';
  loser.x+=face*(14*finaleEase(finaleBeat(time,.28,.37))+13*finaleEase(finaleBeat(time,.44,.55)));
  throwFinaleLoser(scene,.64,.84,123,72);
  finaleGroundedLoser(scene,.84);
  drawFinaleDuel(ctx,scene);
  finaleImpactBeats(ctx,scene,[.28,.44,.64],'#ffe28f',112);
}

function drawSanBrutality(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  winner.x+=face*(70*finaleEase(finaleBeat(time,.12,.24))+24*finaleEase(finaleBeat(time,.35,.43)));
  winner.pose=time<.15?'blink':time<.28?'microphone':time<.40?'guard':time<.50?'hook':time<.75?'cast':'idle';
  loser.pose='hit-air';
  if(time>=.24&&time<.51)loser.y=floor-Math.sin(Math.PI*finaleBeat(time,.24,.51))*55;
  throwFinaleLoser(scene,.63,.84,167,84);
  finaleGroundedLoser(scene,.84);
  drawFinaleDuel(ctx,scene);
  finaleImpactBeats(ctx,scene,[.24,.43,.63],'#91d9f6',121);
  if(time>.60&&time<.82) {
    const amplitude=finaleBeat(time,.60,.82);
    ctx.save();ctx.globalAlpha=(1-amplitude)*.8;
    for(let band=0;band<3;band++) {
      ctx.strokeStyle=band%2?'#bc96ef':'#8cddf4';ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(winner.x+face*(46+amplitude*154-band*19),winner.y-111,9+amplitude*10,33+amplitude*20,0,-1.12,1.12);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function friendshipHandPoint(actor,face) {
  const {model}=actor.fighter;
  const frame=finaleFriendshipResponses.get(model.id)?.[actor.pose];
  if(actor.pose!=='friend-react-receive'||!frame?.naturalWidth)return null;
  const {width,height}=fighterSpriteSize(model,fighterSprites.get(model.id).idle,frame);
  const [u,v]=friendshipResponseHands[model.id];
  return {x:actor.x+face*(u-friendshipResponseAnchors[model.id][0])*width,
    y:actor.y+3-height+v*height};
}

function friendshipTimeline(scene, closer = 20) {
  const {winner,loser,face,time}=scene;
  const meet=finaleEase(finaleBeat(time,.12,.44));
  winner.x+=face*closer*meet;loser.x-=face*16*meet;
  winner.pose=time<.29?'friend-prepare':time<.65?'friend-give':'friend-celebrate';
  loser.pose=time<.21?'idle':time<.78?'friend-react-receive':'friend-react-celebrate';
}

function friendshipSpark(ctx,x,y,progress,color) {
  if(progress<=0||progress>=1)return;
  ctx.save();ctx.globalAlpha=Math.sin(progress*Math.PI)*.9;
  for(let i=0;i<6;i++) {
    const angle=i*Math.PI/3;
    const d=10+progress*23;
    const px=x+Math.cos(angle)*d,py=y+Math.sin(angle)*d;
    ctx.strokeStyle=color;ctx.lineWidth=1.8;
    ctx.beginPath();ctx.moveTo(px-3,py);ctx.lineTo(px+3,py);ctx.moveTo(px,py-3);ctx.lineTo(px,py+3);ctx.stroke();
  }
  ctx.restore();
}

function drawFriendGlass(ctx,x,y) {
  ctx.save();ctx.translate(x,y);
  ctx.strokeStyle='#b8d5d9';ctx.lineWidth=1.5;ctx.fillStyle='#849ea9c2';
  ctx.beginPath();ctx.moveTo(-8,-18);ctx.lineTo(8,-18);ctx.lineTo(6,0);ctx.lineTo(-6,0);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='#e7e9d8';ctx.beginPath();ctx.moveTo(-7,-12);ctx.lineTo(7,-12);ctx.stroke();ctx.restore();
}

function drawNikFriendship(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  friendshipTimeline(scene);
  drawFinaleDuel(ctx,scene);
  const hand=friendshipHandPoint(loser,-face);
  if(time>.53&&hand)drawFriendGlass(ctx,hand.x,hand.y+1);
  friendshipSpark(ctx,(winner.x+loser.x)/2,floor-134,finaleBeat(time,.50,.72),'#f4e0ac');
}

function drawShuFriendship(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  friendshipTimeline(scene);
  drawFinaleDuel(ctx,scene);
  const hand=friendshipHandPoint(loser,-face);
  if(time>.60&&hand){
    const x=hand.x, y=hand.y-3;
    ellipse(ctx,'#b3c5a5',x,y,20,7);
    ellipse(ctx,'#504c39',x,y-3,19,6);
    for(let i=0;i<4;i++)ellipse(ctx,'#ebd4a0',x-11+i*7,y-5-(i%2)*3,5,3);
  }
  friendshipSpark(ctx,(winner.x+loser.x)/2,floor-113,finaleBeat(time,.51,.79),'#e5e0b5');
}

function drawKatFriendship(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  friendshipTimeline(scene,15);
  drawFinaleDuel(ctx,scene);
  friendshipSpark(ctx,winner.x+face*30,floor-130,finaleBeat(time,.53,.74),'#f3c798');
}

function drawTanFriendship(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  friendshipTimeline(scene,20);
  if(time>.28){
    const beat=finaleBeat(time,.28,.90)*Math.PI*6;
    winner.pose=Math.sin(beat)>0?'friend-give':'friend-celebrate';
    loser.pose=Math.sin(beat)>0?'friend-react-celebrate':'friend-react-receive';
    winner.x+=Math.sin(beat)*14;
    loser.x-=Math.sin(beat)*12;
    winner.y=floor-Math.abs(Math.sin(beat))*15;
    loser.y=floor-Math.abs(Math.sin(beat))*12;
  }
  drawFinaleDuel(ctx,scene);
  friendshipSpark(ctx,(winner.x+loser.x)/2,floor-155,finaleBeat(time,.52,.76),'#f2c39e');
}

function drawLyoFriendship(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  friendshipTimeline(scene);
  drawFinaleDuel(ctx,scene);
  const hand=friendshipHandPoint(loser,-face);
  if(time>.65&&hand){
    ctx.save();ctx.translate(hand.x,hand.y-6);ctx.rotate(-face*.12);
    ctx.fillStyle='#eed89b';ctx.fillRect(-13,-8,26,16);
    ctx.fillStyle='#4b593b';ctx.fillRect(-10,-5,9,10);
    ctx.fillStyle='#88734b';ctx.fillRect(2,-4,9,2);ctx.fillRect(2,1,7,2);
    ctx.restore();
  }
  friendshipSpark(ctx,(winner.x+loser.x)/2,floor-124,finaleBeat(time,.49,.75),'#f2d879');
}

function drawSanFriendship(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  friendshipTimeline(scene,25);
  if(time>.40){
    const beat=Math.sin(time*34);
    winner.y=floor-Math.abs(beat)*9;
    loser.y=floor-Math.abs(beat)*10;
  }
  drawFinaleDuel(ctx,scene);
  if(time>.48){
    const progress=finaleBeat(time,.48,.95);
    ctx.save();ctx.globalAlpha=.7*(1-progress);
    for(let i=0;i<5;i++){
      const x=(winner.x+loser.x)/2+Math.cos(i*5.2)*progress*65;
      const y=floor-147-progress*70-i%2*13;
      ctx.fillStyle=i%2?'#c5a6ed':'#8cdef3';
      ctx.beginPath();ctx.ellipse(x,y,5,3,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x+4,y);ctx.lineTo(x+4,y-15);ctx.lineTo(x+11,y-12);ctx.stroke();
    }
    ctx.restore();
  }
}

function drawAnimalMorph(ctx,x,floor,progress,color) {
  if(progress<=0||progress>=1)return;
  const strength=Math.sin(Math.PI*progress);
  ctx.save();ctx.globalAlpha=strength*.9;
  ctx.strokeStyle=color;ctx.lineWidth=2.6;
  ctx.beginPath();ctx.ellipse(x,floor-8,43+progress*33,8+progress*8,0,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<19;i++) {
    const angle=i*2.399+progress*6;
    const radius=15+progress*55;
    const px=x+Math.cos(angle)*radius, py=floor-22-(i%7)*18-progress*51;
    ellipse(ctx,i%3===0?'#fff5ce':color,px,py,2.4+strength*3,2.4+strength*3);
  }
  ctx.restore();
}

function drawFinaleSprite(ctx,sprite,width,height,x,y,face,anchor,opacity) {
  if(!sprite?.naturalWidth||opacity<=0)return;
  ctx.save();ctx.translate(x,y);ctx.scale(face,1);ctx.globalAlpha=opacity;
  ctx.drawImage(sprite,-width*anchor,3-height,width,height);
  ctx.restore();
}

function drawAnimality(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  const profile=animalFinaleProfiles[winner.fighter.model.id];
  const frames=finaleAnimalSprites.get(winner.fighter.model.id);
  if(!profile||!frames?.ready.naturalHeight) {drawFinaleDuel(ctx,scene);return;}
  const morph=finaleEase(finaleBeat(time,.12,.38));
  const attackProgress=finaleBeat(time,.43,.61);
  const settle=finaleEase(finaleBeat(time,.65,.82));
  const phase=time<.52?0:time<.67?1:2;
  const sprite=frames[finaleAnimalPhases[phase]];
  const scale=profile.height/frames.ready.naturalHeight;
  const width=sprite.naturalWidth*scale, height=sprite.naturalHeight*scale;
  const strikeWidth=frames.attack.naturalWidth*scale;
  const anchor=profile.anchors[phase];
  const reach=strikeWidth*(profile.reach-profile.anchors[1]);
  const startX=winner.x;
  const opponentX=loser.x;
  // Meet the standing target at the attacking part of the animal's sprite.
  const approach=Math.max(0,(opponentX-startX)*face-reach-33);
  const animalX=startX+face*(approach*finaleEase(attackProgress)+24*settle);
  const animalY=floor-profile.jump*Math.sin(Math.PI*finaleBeat(time,.42,.80));
  winner.pose=profile.pose;
  winner.opacity=1-morph;
  loser.pose=time<.59?'idle':'hit-back';
  throwFinaleLoser(scene,.61,.82,profile.impact,profile.lift);
  finaleGroundedLoser(scene,.82);
  drawFinaleDuel(ctx,scene);
  if(morph>0) {
    ctx.save();ctx.globalAlpha=morph;
    ellipse(ctx,'#080d0c77',animalX,floor+1,Math.max(14,width*.32-(floor-animalY)*.11),6);
    ctx.restore();
    drawFinaleSprite(ctx,sprite,width,height,animalX,animalY,face,anchor,morph);
  }
  drawAnimalMorph(ctx,startX,floor,finaleBeat(time,.12,.41),profile.color);
  const impact=finaleBeat(time,.61,.77);
  if(impact>0&&impact<1){
    const strikeHeight=frames.attack.naturalHeight*scale;
    const impactY=floor-profile.jump*Math.sin(Math.PI*finaleBeat(.61,.42,.80))-strikeHeight*(1-profile.contactY);
    finaleImpact(ctx,opponentX-face*32,impactY,impact,profile.color,1.3);
  }
}

function drawBabyStar(ctx,x,y,radius,rotation,color) {
  ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.fillStyle=color;
  ctx.beginPath();
  for(let i=0;i<10;i++){
    const angle=Math.PI*i/5-Math.PI/2, length=i%2?radius*.38:radius;
    const px=Math.cos(angle)*length, py=Math.sin(angle)*length;
    if(i===0)ctx.moveTo(px,py);
    else ctx.lineTo(px,py);
  }
  ctx.closePath();ctx.fill();ctx.restore();
}

function drawBabyMagic(ctx,x,floor,progress,color) {
  if(progress<=0||progress>=1)return;
  const opacity=Math.sin(progress*Math.PI);
  ctx.save();ctx.globalAlpha=opacity*.75;
  // A soft flash follows the defeated adult down toward the floor as the baby appears.
  const glowY=floor-104+68*progress;
  const glow=ctx.createRadialGradient(x,glowY,8,x,glowY,55+progress*34);
  glow.addColorStop(0,'#fff8dc');
  glow.addColorStop(.24,color);
  glow.addColorStop(1,'#fff8dc00');
  ctx.fillStyle=glow;
  ctx.beginPath();ctx.arc(x,glowY,55+progress*34,0,Math.PI*2);ctx.fill();
  for(let i=0;i<12;i++){
    const angle=i*2.399+progress*3.1, radius=18+progress*(46+i%3*8);
    drawBabyStar(ctx,x+Math.cos(angle)*radius,glowY+Math.sin(angle)*radius*.75,
      (5+i%3*2)*opacity,angle, i%3===0?'#fff5ce':color);
  }
  ctx.restore();
}

function drawBabality(ctx,scene) {
  const {winner,loser,face,time,floor}=scene;
  const profile=babyFinaleProfiles[winner.fighter.model.id];
  const model=loser.fighter.model;
  const frames=finaleBabySprites.get(model.id);
  if(!profile||!frames?.sit.naturalHeight){drawFinaleDuel(ctx,scene);return;}
  const shrink=finaleEase(finaleBeat(time,.19,.39));
  const appear=finaleEase(finaleBeat(time,.28,.46));
  const babyPhase=time<.67?0:1;
  const sprite=frames[finaleBabyPhases[babyPhase]];
  winner.pose=time<.10?'idle':time<.48?profile.magic:profile.celebrate;
  winner.x+=face*19*finaleEase(finaleBeat(time,.48,.67));
  loser.pose='idle';
  loser.scale=1-shrink*.64;
  loser.opacity=1-shrink;
  drawFinaleDuel(ctx,scene);

  const scale=98*(model.heightCm/175)/frames.sit.naturalHeight;
  const grow=.68+appear*.32;
  const bounce=Math.sin(Math.PI*finaleBeat(time,.36,.53))*9;
  const width=sprite.naturalWidth*scale*grow, height=sprite.naturalHeight*scale*grow;
  if(appear>0){
    ctx.save();ctx.globalAlpha=appear;
    ellipse(ctx,'#080d0c77',loser.x,floor+1,width*.34,5);
    ctx.restore();
    drawFinaleSprite(ctx,sprite,width,height,loser.x,floor-bounce,-face,
      babyFinaleAnchors[model.id][babyPhase],appear);
  }
  drawBabyMagic(ctx,loser.x,floor,finaleBeat(time,.19,.48),profile.color);
  if(time>.64&&time<.92){
    const lift=finaleBeat(time,.64,.92);
    ctx.save();ctx.globalAlpha=Math.sin(lift*Math.PI)*.85;
    for(let i=0;i<5;i++){
      const angle=i*Math.PI*2/5+lift;
      drawBabyStar(ctx,loser.x+Math.cos(angle)*(27+lift*17),floor-height-9-lift*25+Math.sin(angle)*9,
        4+i%2,angle, i%2?'#fff3c8':profile.color);
    }
    ctx.restore();
  }
}

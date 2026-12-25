import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const gameRoot = new URL('../public/games/meh-na-meh/', import.meta.url)
const read = path => readFileSync(new URL(path, gameRoot), 'utf8')
const scripts = [...read('index.html').matchAll(/<script defer src="([^"]+)"/g)].map(([, path]) => path.split('?')[0])

function loadRoster(before = 'game.js') {
  const images = []
  const context = createContext({
    Image: class {
      naturalWidth = 100
      naturalHeight = 100
      constructor() { images.push(this) }
    },
    matchMedia: () => ({ matches: false }),
  })
  for (const script of scripts.slice(0, scripts.indexOf(before))) {
    runInContext(read(script), context, { filename: script })
  }
  const sources = runInContext('gameImageSources', context)
  for (const image of images) image.src = sources.get(image)
  return context
}

function loadCombat() {
  const context = loadRoster()
  runInContext(`
    const floor = 422;
    const grounded = fighter => fighter.y >= floor && fighter.vy >= 0;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  `, context)
  return context
}

test('art variants can override an individual pose while sharing the base art and frame cache', () => {
  const context = loadRoster()
  const result = runInContext(`
    (() => {
      const model = { ...fighterRoster[0], id: 'test-art', art: 'base',
        artVariant: 'alternate', artVariants: { alternate: { idle: 'assets/alternate-idle.webp' } } };
      return {
        alternate: fighterArtPath(model, 'idle'),
        fallback: fighterArtPath(model, 'jab'),
        sameImage: createFighterArtImage(model, 'idle') === createFighterArtImage(model, 'idle')
      };
    })()
  `, context)
  assert.equal(result.alternate, 'assets/alternate-idle.webp')
  assert.equal(result.fallback, 'assets/base-jab.webp')
  assert.equal(result.sameImage, true)
})

test('special effect textures belong only to the fighter whose moves and finishers use them', () => {
  const context = loadRoster()
  const groups = runInContext(`
    Object.entries({
      shushun: [...Object.values(wetChildSprites), ouroborosSprite],
      katyukha: [...Object.values(arthurSprites), ragingArthurSprite],
      tanya: [katanaSprite, katanaScabbard],
      kosyak: Object.values(kegArt),
      eluardo: Object.values(edProps)
    }).map(([id, effects]) => ({
      id,
      count: effects.length,
      owners: effects.map(effect => [...fighterArtImages]
        .filter(([, images]) => [...images.values()].includes(effect))
        .map(([owner]) => owner))
    }))
  `, context)
  assert.equal(groups.reduce((sum, group) => sum + group.count, 0), 22)
  for (const group of groups) {
    for (const owners of group.owners) assert.deepEqual(Array.from(owners), [group.id])
  }
})

test('preparing sprite masks yields between images, deduplicates requests and skips released images', async () => {
  const context = loadRoster()
  const timers = []
  context.setTimeout = callback => timers.push(callback)
  const jobs = runInContext(`
    const first = {naturalWidth:100}, second = {naturalWidth:100}, released = {naturalWidth:100};
    const prepared = [];
    spriteSilhouette = frame => { prepared.push(frame); spriteSilhouettes.set(frame, {}); };
    const one = prepareSpriteSilhouette(first);
    const same = prepareSpriteSilhouette(first);
    const two = prepareSpriteSilhouette(second);
    const cancelled = prepareSpriteSilhouette(released);
    released.naturalWidth=0;
    ({one,same,two,cancelled});
  `, context)
  const flush = () => new Promise(resolve => setImmediate(resolve))
  assert.equal(jobs.one,jobs.same)
  await flush()
  assert.equal(timers.length,1)
  assert.equal(runInContext('prepared.length',context),0)
  timers.shift()()
  await jobs.one
  await flush()
  assert.equal(runInContext('prepared.length',context),1)
  assert.equal(timers.length,1)
  timers.shift()()
  await Promise.all([jobs.two,jobs.cancelled])
  assert.equal(runInContext('prepared.length === 2 && spriteSilhouettes.has(first) && spriteSilhouettes.has(second) && !spriteSilhouettes.has(released)',context),true)
})

test('exported silhouette masks cover the roster and match the current sprite files', () => {
  const context = loadRoster()
  const snapshot = JSON.parse(runInContext(`JSON.stringify({
    masks:exportedSilhouettes,
    sources:[...new Set([...fighterSprites.values(),...fighterCollisionSprites.values()]
      .flatMap(sprites=>Object.values(sprites)).map(image=>gameImageSources.get(image)))].sort()
  })`, context))
  assert.deepEqual(Object.keys(snapshot.masks).sort(),snapshot.sources)
  for (const [source, entry] of Object.entries(snapshot.masks)) {
    const [width,height,hash,rows] = entry
    assert.equal(createHash('sha256').update(readFileSync(new URL(source,gameRoot))).digest('hex'),hash,
      `Regenerate silhouettes after changing ${source}`)
    assert.ok(width>0 && height>0 && rows.length%3===0,source)
    const sampleWidth=Math.max(1,Math.round(48*width/height))
    for(let index=0;index<rows.length;index+=3) {
      const [y,left,right]=rows.slice(index,index+3)
      assert.ok(y>=0 && y<48 && left>=0 && left<right && right<=sampleWidth,source)
    }
  }
})

test('fighter art packs contain exactly the registered original WebP files', () => {
  const context = loadRoster()
  const groups = JSON.parse(runInContext(`JSON.stringify([...fighterArtImages].map(([id,images])=>[id,[...images.keys()].sort()]))`,context))
  for (const [id,sources] of groups) {
    const pack=readFileSync(new URL('assets/packs/'+id+'.bin',gameRoot))
    const headerSize=pack.readUInt32LE(0)
    const start=4+headerSize
    const entries=JSON.parse(pack.subarray(4,start).toString('utf8'))
    assert.deepEqual(entries.map(entry=>entry[0]),sources,id)
    let offset=0
    for (const [source,entryOffset,length] of entries) {
      assert.equal(entryOffset,offset,source)
      const original=readFileSync(new URL(source,gameRoot))
      assert.equal(length,original.length,source)
      assert.ok(pack.subarray(start+offset,start+offset+length).equals(original),`Regenerate art pack after changing ${source}`)
      offset+=length
    }
    assert.equal(start+offset,pack.length,id)
  }
})

test('expanded arena camera follows both fighters, respects world edges and preserves the viewport width', () => {
  const context = loadCombat()
  const result = runInContext(`
    JSON.stringify((() => {
      const bounds = {left:-387.5,right:1487.5};
      const fighters = [{x:1000},{x:1200}];
      return {
        expanded: arenaWorldWidth({width:1875}, 1100),
        regular: arenaWorldWidth({}, 1100),
        wide: arenaWorldWidth({width:1875}, 1900),
        inside: followArenaCamera(bounds, 1100, [{x:400},{x:792}], 0, .1, 80),
        narrow: followArenaCamera(bounds, 850, [{x:400},{x:792}], 125, .1, 105),
        eased: followArenaCamera(bounds, 1100, fighters, 0, .1, 80),
        right: followArenaCamera(bounds, 1100, [{x:1000},{x:1407.5}], 0, Infinity, 80),
        left: followArenaCamera(bounds, 1100, [{x:-307.5},{x:0}], 0, Infinity, 80),
        separated: followArenaCamera(bounds, 1100, [{x:-100},{x:840}], 400, .02, 80)
      };
    })())
  `, context)
  const checks = JSON.parse(result)
  assert.equal(checks.expanded, 1875)
  assert.equal(checks.regular, 1100)
  assert.equal(checks.wide, 1900)
  assert.equal(checks.inside, 0)
  assert.equal(checks.narrow, 125)
  assert.ok(checks.eased > 0 && checks.eased < checks.right)
  assert.equal(checks.right, 387.5)
  assert.equal(checks.left, -387.5)
  assert.equal(checks.separated, -180)
})

test('the camera includes the visible falling silhouette at either edge without changing fighter positions', () => {
  const context = loadCombat()
  const result = runInContext(`
    const bounds = {left:-387.5,right:1487.5};
    const right = [{x:400,left:322,right:478},{x:650,left:520,right:791}];
    const left = [{x:450,left:309,right:580},{x:700,left:622,right:778}];
    const rightCamera = followArenaCamera(bounds, 1100, right, -345, 1/120, 105);
    const leftCamera = followArenaCamera(bounds, 1100, left, 345, 1/120, 105);
    const wide = [{x:200,left:130,right:270},{x:1090,left:940,right:1220}];
    const wideCamera = followArenaCamera(bounds, 1100, wide, 95, 1/120, 105);
    JSON.stringify({rightCamera,leftCamera,wideCamera,positions:[...right,...left,...wide].map(fighter=>fighter.x)});
  `, context)
  const checks=JSON.parse(result)
  assert.equal(checks.rightCamera,-309)
  assert.equal(checks.leftCamera,309)
  assert.ok(checks.wideCamera>=120 && checks.wideCamera<=130)
  assert.deepEqual(checks.positions,[400,650,450,700,200,1090])
})

test('the viewport stops outward movement at maximum separation without dragging a stationary opponent', () => {
  const context = loadCombat()
  const result = JSON.parse(runInContext(`
    JSON.stringify((() => {
      const bounds = {left:-343.5,right:1443.5,maxSeparation:940};
      const fighters = [{index:0,x:0},{index:1,x:1020}];
      keepFightersInView(fighters, [0,930], bounds);
      return {positions:fighters.map(fighter=>fighter.x),
        movingLeft:clampFighterTravel(-100,940,bounds),
        movingRight:clampFighterTravel(1500,0,bounds),
        regular:clampFighterTravel(1200,0,{left:44,right:1056})};
    })())
  `, context))
  assert.deepEqual(result.positions, [0, 940])
  assert.equal(result.movingLeft, 0)
  assert.equal(result.movingRight, 940)
  assert.equal(result.regular, 1056)
})

test('locomotion advances by constrained displacement, reverses phase, preserves phase across clips, and resets on turning', () => {
  const context = loadCombat()
  const result = JSON.parse(runInContext(`
    JSON.stringify((() => {
      const fighter = {model:fighterRoster[0], hp:125, x:100, lastX:100, y:floor, vy:0, face:1,
        walkFacing:1, walking:true, walkDirection:1, walkClip:null, walkDistance:null};
      fighter.x = 118;
      advanceLocomotion(fighter,1/120);
      const first = { distance:fighter.walkDistance, ...locomotionFrame(fighter) };
      fighter.lastX = fighter.x;
      fighter.walkDirection = -1;
      fighter.x -= 9;
      advanceLocomotion(fighter,1/120);
      const backward = { distance:fighter.walkDistance, ...locomotionFrame(fighter) };
      fighter.lastX = fighter.x;
      fighter.running = true;
      fighter.walkDirection = 1;
      fighter.x += 30;
      advanceLocomotion(fighter,1/120);
      const run = { distance:fighter.walkDistance, ...locomotionFrame(fighter) };
      fighter.lastX = fighter.x;
      fighter.running = false;
      fighter.walkDirection = -1;
      fighter.x -= 18;
      advanceLocomotion(fighter,1/120);
      const walked = { distance:fighter.walkDistance, ...locomotionFrame(fighter) };
      fighter.lastX = fighter.x;
      fighter.face = -1;
      fighter.walkDirection = 1;
      fighter.x -= 18;
      advanceLocomotion(fighter,1/120);
      const turned = { distance:fighter.walkDistance, ...locomotionFrame(fighter) };
      fighter.walkDirection = 0;
      for (let i=0;i<16;i++) advanceLocomotion(fighter,1/120);
      return {first, backward, run, walked, turned, stopped:locomotionFrame(fighter)};
    })())
  `, context))
  assert.equal(result.first.pose, 'walk-settle-2')
  assert.equal(result.first.distance, 18)
  assert.equal(result.backward.distance, 9)
  assert.equal(result.run.distance, 40)
  assert.equal(result.run.pose, 'run-settle-2')
  assert.equal(result.walked.distance, 18)
  assert.deepEqual(result.turned, result.first)
  assert.equal(result.stopped, null)
})

test('locomotion samples never snap visual root positions when the animation frame changes', () => {
  const context = loadCombat()
  const result = JSON.parse(runInContext(`
    JSON.stringify((() => {
      const model = fighterRoster[0];
      const fighter = {model, hp:125, x:100, lastX:100, y:floor, vy:0, face:1, walkFacing:1, walking:true, walkDirection:1};
      return [model.walkForward,model.runForward].map(clip => {
        const samples = clip.frames.map(({distance}) => locomotionFrame({...fighter, walkClip:clip, walkDistance:distance}));
        const beforeWrap = locomotionFrame({...fighter, walkClip:clip, walkDistance:clip.cycleDistance-1});
        const afterWrap = locomotionFrame({...fighter, walkClip:clip, walkDistance:1});
        return {samples, beforeWrap, afterWrap};
      });
    })())
  `, context))
  assert.deepEqual(result[0].samples.map(sample => sample.pose), Array.from({length:12}, (_, index) => `walk-forward-${index+1}`))
  assert.deepEqual(result[1].samples.map(sample => sample.pose), Array.from({length:8}, (_, index) => `run-forward-${index+1}`))
  for (const clip of result) {
    assert.ok(clip.samples.every(sample => Math.abs(sample.pivot - clip.samples[0].pivot) < .04 && !('offset' in sample)))
    assert.deepEqual(clip.beforeWrap, clip.afterWrap)
  }
})

test('a fighter with an authored retreat clip progresses through its own poses in either facing', () => {
  const context = loadCombat()
  const result = runInContext(`
    [1, -1].map(face => {
      const model = fighterRoster[1];
      const walkBackward = model.walkBackward;
      const fighter = {model, hp:125, x:100-30*face, lastX:100, y:floor, vy:0,
        face, walkFacing:face, walking:true, walkDirection:-1, walkClip:walkBackward, walkDistance:0};
      advanceLocomotion(fighter,1/120);
      return {pose:locomotionFrame(fighter).pose, distance:fighter.walkDistance,
        clip:fighter.walkClip === walkBackward};
    })
  `, context)
  for (const sample of result) {
    assert.equal(sample.pose, 'walk-backward-3')
    assert.equal(sample.distance, 30)
    assert.equal(sample.clip, true)
  }
})

test('locomotion uses each fighter’s own stride length and authored frame sequence', () => {
  const context = loadCombat()
  const result = runInContext(`
    (() => {
      const nikitos = fighterRoster[0];
      const shushun = fighterRoster[1];
      return [nikitos,shushun].map(model => {
        const actor = {model, hp:125, x:140, lastX:100, y:floor, vy:0, face:1,
          walkFacing:1, walking:true, walkDirection:1, walkClip:model.walkForward, walkDistance:0};
        advanceLocomotion(actor,1/120);
        return {id:model.id, cycle:actor.walkClip.cycleDistance, pose:locomotionFrame(actor).pose};
      });
    })()
  `, context)
  assert.deepEqual(JSON.parse(JSON.stringify(result)), [
    { id: 'nikitos', cycle: 216, pose: 'walk-forward-3' },
    { id: 'shushun', cycle: 192, pose: 'walk-forward-4' }
  ])
})

test('both authored fighters crouch, rise and turn without delaying input or overriding combat poses', () => {
  const context = loadCombat()
  const results = JSON.parse(runInContext(`JSON.stringify(fighterRoster.slice(0, 2).map(model => {
    const fighter = {model, hp:125, x:100, y:floor, vy:0, face:1,
      stanceFacing:1, stanceCrouch:0, stanceTurn:0, crouch:false};
    const poses = () => {
      const result = [];
      for (let i=0; i<15; i++) {
        advanceStance(fighter, 1/120);
        result.push(stanceFrame(fighter)?.pose ?? (fighter.crouch ? 'guard' : 'idle'));
      }
      return [...new Set(result)];
    };
    fighter.crouch = true;
    const down = poses();
    fighter.crouch = false;
    const up = poses();
    fighter.face = -1;
    const turn = poses();
    fighter.face = 1;
    advanceStance(fighter, 1/120);
    fighter.strike = {move:{}};
    const interrupted = stanceFrame(fighter);
    advanceStance(fighter, 1/120);
    return {down, up, turn, interrupted, turnRemaining:fighter.stanceTurn};
  }))`, context))
  for (const result of results) {
    assert.deepEqual(result.down, ['crouch-transition-1', 'crouch-transition-2', 'guard'])
    assert.deepEqual(result.up, ['crouch-transition-2', 'crouch-transition-1', 'idle'])
    assert.deepEqual(result.turn, ['stance-turn', 'idle'])
    assert.equal(result.interrupted, null)
    assert.equal(result.turnRemaining, 0)
  }
})

test('walking and running settle into the stance while blocked, resume immediately, and yield to an attack', () => {
  const context = loadCombat()
  const results = JSON.parse(runInContext(`
    JSON.stringify([false,true].map(running => {
      const model = fighterRoster[0];
      const clip = running ? model.runForward : model.walkForward;
      const fighter = {model,hp:125,x:100,lastX:100,y:floor,vy:0,face:1,walkFacing:1,
        walking:true,running,walkDirection:1,walkClip:clip,walkDistance:60};
      const poses=[];
      for(let i=0;i<24;i++) {
        advanceLocomotion(fighter,1/120);
        poses.push(locomotionFrame(fighter)?.pose ?? 'idle');
      }
      const stationary = {phase:fighter.walkDistance,transition:fighter.walkTransition};
      fighter.x += 2;
      advanceLocomotion(fighter,1/120);
      const resumed = {phase:fighter.walkDistance,pose:locomotionFrame(fighter)?.pose};
      fighter.strike = {move:{}};
      advanceLocomotion(fighter,1/120);
      return {poses:[...new Set(poses)],stationary,resumed,interrupted:locomotionFrame(fighter)};
    }))
  `, context))
  for (const [index,result] of results.entries()) {
    const kind = index === 0 ? 'walk' : 'run'
    assert.deepEqual(result.poses, [`${kind}-settle-1`, `${kind}-settle-2`, 'idle'])
    assert.deepEqual(result.stationary, {phase:null,transition:null})
    assert.equal(result.resumed.phase, 2)
    assert.equal(result.resumed.pose, `${kind}-settle-2`)
    assert.equal(result.interrupted, null)
  }
})

test('every fighter from the game entry point has loadable art and a finisher renderer', () => {
  const context = loadRoster()
  const roster = runInContext('fighterRoster', context)
  const fighterSprites = runInContext('fighterSprites', context)
  const wetChildSprites = runInContext('wetChildSprites', context)
  const potFriendSprites = runInContext('potFriendSprites', context)
  for (const sprite of potFriendSprites.values()) {
    assert.ok(existsSync(new URL(sprite.src, gameRoot)), 'Missing friend sprite: ' + sprite.src)
  }
  for (const sprite of Object.values(wetChildSprites)) {
    assert.ok(existsSync(new URL(sprite.src, gameRoot)), 'Missing sprite: ' + sprite.src)
  }
  const finishers = runInContext('finishers', context)
  const animalSprites = runInContext('finaleAnimalSprites', context)
  const babySprites = runInContext('finaleBabySprites', context)
  const friendshipSprites = runInContext('finaleFriendshipSprites', context)
  const friendshipResponses = runInContext('finaleFriendshipResponses', context)
  const profiles = scripts.filter(path => path.startsWith('fighters/'))
  assert.ok(roster.length >= 2)
  assert.equal(roster.length, profiles.length)
  for (const [index, fighter] of roster.entries()) {
    assert.equal(profiles[index], 'fighters/' + fighter.id + '.js')
    const sprites = fighterSprites.get(fighter.id)
    const portrait = 'assets/' + (fighter.art ?? fighter.id) + '-portrait.webp'
    const versusPortrait = 'assets/versus-portrait-' + fighter.id + '.webp'
    for (const path of [portrait, versusPortrait, ...Object.values(sprites).map(sprite => sprite.src)]) {
      assert.ok(existsSync(new URL(path, gameRoot)), 'Missing sprite: ' + path)
    }
    const finisher = finishers[fighter.id]
    assert.equal(typeof finisher.draw, 'function', fighter.id)
    assert.equal(finisher.name, fighter.finisher.name)
    const options = runInContext('finisherOptions', context)(fighter)
    const kinds = ['Animality','Babality','Brutality','Fatality','Friendship']
    if (fighter.id === 'kosyak') kinds.push('Fatality')
    assert.deepEqual(Array.from(options, option => option.kind ?? 'Fatality').sort(), kinds.sort())
    assert.equal(new Set(options.map(option => option.input.join('|'))).size, kinds.length)
    assert.ok(options.every(option => typeof option.draw === 'function'))
    for (const sprite of Object.values(animalSprites.get(fighter.id))) {
      assert.ok(existsSync(new URL(sprite.src, gameRoot)), 'Missing Animality sprite: '+sprite.src)
    }
    for (const sprite of Object.values(babySprites.get(fighter.id))) {
      assert.ok(existsSync(new URL(sprite.src, gameRoot)), 'Missing Babality sprite: '+sprite.src)
    }
    for (const sprite of Object.values(friendshipSprites.get(fighter.id) ?? {})) {
      assert.ok(existsSync(new URL(sprite.src, gameRoot)), 'Missing Friendship sprite: '+sprite.src)
    }
    for (const sprite of Object.values(friendshipResponses.get(fighter.id))) {
      assert.ok(existsSync(new URL(sprite.src, gameRoot)), 'Missing Friendship response: '+sprite.src)
    }
    for (const ability of fighter.abilities) {
      if (ability.onlyAgainst) assert.ok(roster.some(other => other.id === ability.onlyAgainst))
    }
  }
})

test('Potekha memory wipe clears temporary buffs and prevents meter gain for one second', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const model = fighterRoster.find(fighter=>fighter.id==='kosyak');
    const target = {model, bar:createBarState(model), beer:90, hp:125, rageCharge:60, rageUntil:3, teaUntil:4, potRageUntil:2, potTauntUntil:2};
    const host = { bar:createBarState(model) };
    target.bar.furyUntil=3;
    potForget(target);
    const wiped={meter:target.beer,fury:kosyakFury(target),tea:edTeaActive(target),rage:potRageActive(target),
      taunt:potTauntActive(target),charge:target.rageCharge,canDrink:potAbilityAvailable(target,model.abilities.find(a=>a.move.spawn==="kosyakShout").move)};
    kosyakHitEffects(target,host,{beer:30});
    const locked=target.beer;
    combatTime=1;
    kosyakHitEffects(target,host,{beer:30});
    JSON.stringify({wiped,locked,restored:target.beer,canDrink:potAbilityAvailable(target,model.abilities.find(a=>a.move.spawn==="kosyakShout").move)});
  `, context)
  assert.deepEqual(JSON.parse(result),{wiped:{meter:0,fury:false,tea:false,rage:false,taunt:false,charge:0,canDrink:false},
    locked:0,restored:30,canDrink:true})
})

test('Potekha coach strike bonuses depend on build and his music ban only prevents the rap charge', () => {
  const context = loadCombat()
  const result=runInContext(`
    let combatTime=0;
    const model=fighterRoster.find(fighter=>fighter.id==='potekha');
    const actor={model,potRageUntil:4,potMusicUntil:5.5,potTauntUntil:.95};
    const lean={model:fighterRoster.find(fighter=>fighter.id==='eluardo')};
    const heavy={model:fighterRoster.find(fighter=>fighter.id==='shushun')};
    const move=model.abilities.find(ability=>ability.move.potSlap).move;
    const rap=model.abilities.find(ability=>ability.move.potRap).move;
    const storm=model.abilities.find(ability=>ability.move.potKick==='ground').move;
    const initial={lean:potPower(actor,move,lean),heavy:potPower(actor,move,heavy),speed:potSpeed(actor),
      rap:potAbilityAvailable(actor,rap),storm:potAbilityAvailable(actor,storm),resist:potIncomingDamage(actor,move)};
    combatTime=5.5;
    JSON.stringify({initial,after:potPower(actor,move,lean),rap:potAbilityAvailable(actor,rap),resist:potIncomingDamage(actor,move)});
  `,context)
  const checks=JSON.parse(result)
  assert.ok(Math.abs(checks.initial.lean-1.475)<1e-9)
  assert.equal(checks.initial.heavy,1.18)
  assert.equal(checks.initial.speed,1.10)
  assert.equal(checks.initial.rap,false)
  assert.equal(checks.initial.storm,true)
  assert.equal(checks.initial.resist,.60)
  assert.equal(checks.after,1.25)
  assert.equal(checks.rap,true)
  assert.equal(checks.resist,1)
})

test('Potekha back plus high kick selects the ground or aerial spin and preserves a queued two-kick series', () => {
  const context = loadCombat()
  const checks=JSON.parse(runInContext(`
    const combatTime=1;
    const floorFighter = fighterRoster.find(fighter=>fighter.id==='potekha');
    const make = face => ({model:floorFighter,face,index:0,y:floor,vy:0,buffer:[],commands:[],cooldowns:new Map()});
    const press = (fighter, direction=0) => recordCombatInput(fighter,{direction,commands:[{key:'highKick'}]});
    JSON.stringify([-1,1].map(face=>{
      const ground=make(face);
      press(ground,-face);
      const groundMove=ground.buffer[0].ability.move;
      const air=make(face);
      Object.assign(air,{y:floor-100,vy:380,jumping:true});
      press(air,-face);
      const airMove=air.buffer[0].ability.move;
      const flight=potAirSpinMotion(air,airMove);
      Object.assign(air,flight.flight);
      const repeated=potAirSpinMotion(air,airMove);
      const combo=make(face);
      press(combo);press(combo);press(combo,-face);
      return {ground:groundMove.potKick,air:airMove.potKick,direction:Math.sign(flight.flight.airX),
        repeated:repeated===null,combo:combo.buffer.map(attack=>[attack.key,Boolean(attack.comboOnly)])};
    }));
  `, context))
  assert.deepEqual(checks,[-1,1].map(direction=>({ground:'ground',air:'air',direction,repeated:true,
    combo:[['highKick',false],['highKick',true],['backHighKick',true]]})))
})

test('Eluardo tea is temporary, multiplies combat power and unlocks only his tea combo', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const showLines = () => {};
    const playSound = () => {};
    const model = fighterRoster.find(fighter => fighter.id === 'eluardo');
    const fighter = { model, index:0 };
    const route = model.combos.find(combo => combo.teaOnly);
    const before = combatComboAvailable(fighter, route);
    edDrinkTea(fighter);
    const active = combatComboAvailable(fighter, route);
    const power = edPower(fighter);
    const speed = edSpeed(fighter);
    const move = edStartMove(fighter,{startup:.2,recovery:.4});
    combatTime = 4.5;
    advanceEdState(fighter);
    fighter.weddingUntil = combatTime + 3;
    JSON.stringify({before,active,power,speed,move,after:combatComboAvailable(fighter,route),
      forgotten:fighter.forgotUntil>combatTime, slowed:edSpeed(fighter)});
  `, context)
  const checks=JSON.parse(result)
  assert.equal(checks.before,false)
  assert.equal(checks.active,true)
  assert.equal(checks.power,1.22)
  assert.equal(checks.speed,1.12)
  assert.equal(checks.move.startup,.17600000000000002)
  assert.equal(checks.after,false)
  assert.equal(checks.forgotten,true)
  assert.equal(checks.slowed,.75)
})

test('Eluardo bike obstacle hits once after its warning and EX rope ticks expire', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const hazard = {wait:.32,touched:false,life:3,x:100,owner:0,face:1};
    const target = {x:100,y:floor,vy:0,edRope:{owner:0,face:1,ticks:3,next:.5}};
    const hits=[];
    moveBikeObstacle(hazard,target,.2,hits);
    const before=hits.length;
    moveBikeObstacle(hazard,target,.2,hits);
    moveBikeObstacle(hazard,target,.2,hits);
    for (const time of [.5,1,1.5,2]) {
      combatTime=time;
      advanceEdRope(target,hits);
    }
    JSON.stringify({before,hits:hits.map(hit=>hit.move.damage),touched:hazard.touched,expired:target.edRope===null});
  `, context)
  assert.deepEqual(JSON.parse(result),{before:0,hits:[5,2,2,2],touched:true,expired:true})
})

test('Kosyak serves beer to the opponent, keeps his own meter clear and can follow up in the air', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const effects = [];
    const showLines = () => {};
    const playSound = () => {};
    const model = fighterRoster.find(fighter => fighter.id === 'kosyak');
    const host = {model, bar:createBarState(model), beer:0, hp:125, jumping:true, airSpent:true, x:400, y:floor-80};
    const guest = {model:fighterRoster[0], hp:125, beer:0};
    const [first, second] = model.abilities.map(ability => ability.move);
    const before = kosyakCanAirBottle(host, second);
    kosyakStartAttack(host, first);
    const after = kosyakCanAirBottle(host, second);
    kosyakHitEffects(guest,host,first);
    kosyakHitEffects(guest,host,second);
    const meter = guest.beer;
    const speed = kosyakSpeed(guest);
    kosyakHitEffects(guest,host,{beer:40});
    const fury = kosyakFury(host);
    const full = guest.beer;
    combatTime = 6;
    advanceKosyakState(guest);
    JSON.stringify({before,after,meter,speed,fury,full,expired:guest.beer,host:host.beer,hp:host.hp,
      bursts:effects.filter(effect => effect.rageBurst).length,
      options:finisherOptions(model).map(option => [option.name,typeof option.draw])})
  `, context)
  const checks = JSON.parse(result)
  assert.deepEqual(checks, {before:false,after:true,meter:60,speed:.88,fury:true,full:100,expired:0,host:0,hp:125,bursts:1,
    options:checks.options})
  assert.equal(checks.options.length, 6)
  assert.ok(checks.options.every(([, draw]) => draw === 'function'))
})

test('Kosyak shout requires a provocation and armor absorbs one normal hit during fury', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 1;
    const effects = [];
    const showLines = () => {};
    const playSound = () => {};
    const model = fighterRoster.find(fighter => fighter.id === 'kosyak');
    const fighter = {index:0,model,hp:125,x:400,y:floor,strike:{},bar:createBarState(model,2)};
    const rival = {model:fighterRoster[0]};
    const strike = {move:{spawn:'kosyakShout'}};
    kosyakAbilityEffect(fighter,strike,rival);
    const neutral = kosyakFury(fighter);
    rival.strike = {move:{provocation:true}};
    kosyakAbilityEffect(fighter,strike,rival);
    const fury = kosyakFury(fighter);
    const first = kosyakArmor(fighter,{damage:5},false);
    const second = kosyakArmor(fighter,{damage:5},false);
    combatTime = 6;
    JSON.stringify({neutral,fury,first,second,expired:kosyakFury(fighter)})
  `, context)
  assert.deepEqual(JSON.parse(result),{neutral:false,fury:true,first:true,second:false,expired:false})
})

test('a drunken mishap is accounted for as the fighter’s self damage', () => {
  const context = loadCombat()
  const result = runInContext(`
    const fighters = [
      {index:0,model:fighterRoster.at(-1),hp:125},
      {index:1,model:fighterRoster[0],hp:125}
    ];
    battleTelemetry.enabled=true;
    battleTelemetry.beginMatch({arena:'kvartira'},true);
    battleTelemetry.beginRound(1,fighters,{},true,1100);
    fighters[0].hp=121.4;
    battleTelemetry.selfDamage(fighters[0],125);
    JSON.stringify(battleTelemetry.snapshot(fighters).matches[0].rounds[0]);
  `, context)
  const round = JSON.parse(result)
  assert.equal(round.sides[0].selfDamage, 3.6)
  assert.equal(round.sides[1].damage, 0)
  assert.equal(round.hpReconciled, true)
})

test('registration rejects duplicate ids and invalid combo buttons', () => {
  const context = loadRoster('graphics.js')
  assert.throws(() => runInContext('registerFighter(fighterRoster[0])', context), /Duplicate fighter/)
  assert.throws(() => runInContext("series('Invalid', 'AXZ', '', {})", context), /Unknown combo button: Z/)
  const count = runInContext('fighterRoster.length', context)
  runInContext("registerFighter({ ...fighterRoster[0], id: 'test-fighter' })", context)
  assert.equal(runInContext('fighterRoster.length', context), count + 1)
})

test('every fighter has distinct basic attack poses and a crouching kick without knockdown', () => {
  const context = loadRoster()
  const checks = runInContext(`
    JSON.stringify(fighterRoster.map(fighter => {
      const { highPunch, lowPunch, highKick, lowKick, crouchPunch, knee, crouchKick, trip } = fighter.moves;
      return {
        poses: new Set([highPunch, lowPunch, highKick, lowKick, crouchPunch, knee, crouchKick, trip].map(move => move.pose)).size,
        crouchKnockdown: Boolean(crouchKick.knockdown || crouchKick.launch),
        tripKnockdown: trip.knockdown, tripReachesFarther: trip.reach > lowKick.reach && trip.reach > crouchKick.reach,
        risingHook: 'risingHook' in fighter.moves
      };
    }));
  `, context)
  for (const fighter of JSON.parse(checks)) {
    assert.deepEqual(fighter, { poses: 8, crouchKnockdown: false, tripKnockdown: true, tripReachesFarther: true, risingHook: false })
  }
})

test('the roster has no repeated strings or a shorter string swallowing a longer one', () => {
  const context = loadRoster()
  const fighters = runInContext('fighterRoster', context)
  const rosterInputs = new Set()
  for (const fighter of fighters) {
    const sequences = fighter.combos.map(combo => combo.input.join('|'))
    for (const input of sequences) {
      assert.ok(!rosterInputs.has(input), fighter.name + ' repeats ' + input)
      assert.ok(!sequences.some(other => other.startsWith(input + '|')), fighter.name + ' ends ' + input + ' too soon')
      rosterInputs.add(input)
    }
  }
})

test('arm and leg lengths affect contact at the edge of reach on either side', () => {
  const context = loadCombat()
  const results = runInContext(`
    const standard = { ...fighterRoster[0], armLengthCm: 74, legLengthCm: 92 };
    const longArms = { ...standard, armLengthCm: 80 };
    const longLegs = { ...standard, legLengthCm: 98 };
    function hitsAtEdge(model, move, face) {
      const fighter = { model, x: 400, y: floor, face };
      const gap = (move.reach + standard.width * .79) * fighterScale + 1;
      const other = { model: standard, x: 400 + face * gap, y: floor, vy: 0 };
      startStrike(fighter, move);
      advanceStrike(fighter, move.startup + .01);
      return Boolean(strikeHit(fighter, other));
    }

    JSON.stringify([1, -1].map(face => ({
      punch: [standard, longArms, longLegs].map(model => hitsAtEdge(model, normalMoves.highPunch, face)),
      kick: [standard, longArms, longLegs].map(model => hitsAtEdge(model, normalMoves.lowKick, face))
    })))
  `, context)
  const expected = { punch: [false, true, false], kick: [false, false, true] }
  assert.deepEqual(JSON.parse(results), [expected, expected])
})

test('limb adjustment is capped and respects fixed reach and attacks by Arthur', () => {
  const context = loadRoster()
  const checks = runInContext(`
    const model = { ...fighterRoster[0], armLengthCm: 100, legLengthCm: 60 };
    const punch = normalMoves.highPunch;
    const kick = normalMoves.lowKick;
    JSON.stringify({
      punch: contactReach(model, punch) - punch.reach,
      kick: contactReach(model, kick) - kick.reach,
      fixed: contactReach(model, { ...punch, reachLimb: 'fixed' }) - punch.reach,
      cat: contactReach(model, { ...kick, cat: 'swipe' }) - kick.reach,
      throw: contactReach(model, { ...throwMove, reachLimb: 'arm' }) - throwMove.reach
    });
  `, context)
  assert.deepEqual(JSON.parse(checks), { punch: 6, kick: -6, fixed: 0, cat: 0, throw: 0 })
})

test('Shushun carries his extra health in the revival artifact and retains his attack timings', () => {
  const context = loadRoster('graphics.js')
  const stats = runInContext(`JSON.stringify(fighterRoster.filter(fighter => fighter.id==='shushun').map(fighter => ({
    health:fighter.maxHealth, revive:fighter.reviveHealth, upper:fighter.moves.upper.startup,
    lowKick:fighter.moves.lowKick.startup, force:fighter.moves.lowKick.force
  })))`, context)
  const [shushun] = JSON.parse(stats)
  assert.deepEqual({ ...shushun, upper: Math.round(shushun.upper * 1000), lowKick: Math.round(shushun.lowKick * 1000) },
    { health: 125, revive: 30, upper: 135, lowKick: 105, force: 205 })
})

test('invalid fighter dimensions, health and grab poses are rejected before adding a fighter', () => {
  const context = loadRoster('graphics.js')
  const count = runInContext('fighterRoster.length', context)
  for (const [field, value] of [
    ['armLengthCm', 'NaN'],
    ['legLengthCm', 'Infinity'],
    ['armLengthCm', '0'],
    ['legLengthCm', '-1'],
    ['maxHealth', '0'],
    ['maxHealth', '1.5'],
    ['maxHealth', 'Infinity'],
  ]) {
    assert.throws(() => runInContext(`registerFighter({ ...fighterRoster[0], id:'bad-profile', ${field}: ${value} })`, context),
      new RegExp('Invalid ' + field))
  }
  assert.throws(() => runInContext("registerFighter({ ...fighterRoster[0], id:'bad-profile', grabbedPose:'serpent-guide' })", context),
    /Missing grabbed pose/)
  assert.equal(runInContext('fighterRoster.length', context), count)
})

test('a contact attack with nonfinite reach cannot hit across the arena', () => {
  const context = loadCombat()
  const result = runInContext(`
    const model = fighterRoster[0];
    const other = { model, x:900, y:floor, vy:0 };
    const fighter = { model, x:200, y:floor, face:1 };
    startStrike(fighter, { ...normalMoves.highPunch, reach: NaN });
    advanceStrike(fighter, .09);
    strikeHit(fighter, other);
  `, context)
  assert.equal(result, undefined)
})

test('combo reach follows the final pose and preserves explicit overrides', () => {
  const context = loadCombat()
  const results = runInContext(`
    const combatTime = 0;
    const base = fighterRoster[0];
    const model = { ...base, armLengthCm:80, legLengthCm:86,
      moves:{...base.moves, lowPunch:{...base.moves.lowPunch, reachLimb:'arm'}} };
    function finishWith(finish) {
      const fighter = {model, x:0, y:floor, vy:0, face:1, stamina:100, buffer:[{key:'lowPunch'}]};
      const route = {name:'Test', input:['highKick','lowPunch'], finish};
      startStrike(fighter, normalMoves.highKick, {routes:[route]});
      fighter.strike.connected = true;
      fighter.strike.elapsed = fighter.strike.move.startup + .05;
      fighter.strike.linkTarget = {stun:.1};
      fighter.strike.followUpUntil = fighter.strike.elapsed + .05;
      tryCombo(fighter);
      return contactReach(model, fighter.strike.move);
    }
    JSON.stringify([
      finishWith({pose:'trip',reach:100}),
      finishWith({pose:'trip',reach:100,reachLimb:'fixed'}),
      finishWith({reach:100})
    ]);
  `, context)
  assert.deepEqual(JSON.parse(results), [95.2, 100, 104.8])
})

test('a grab uses the target fighter pose or hit recoil if the pose is unavailable', () => {
  const context = loadCombat()
  const results = runInContext(`
    const frames = [];
    const canvas = {save(){},restore(){},translate(){},scale(){},rotate(){},drawImage(sprite){frames.push(sprite.src)}};
    function drawGrab(model) {
      drawFighter(canvas, { model, hp:125, x:400, y:floor, vy:0, reaction:{kind:'grabbed',from:-1}, face:1 });
    }
    const [nikitos, shushun] = fighterRoster;
    drawGrab(nikitos);
    drawGrab(shushun);
    const custom = { ...shushun, grabbedPose:'serpent-guide' };
    drawGrab(custom);
    fighterSprites.get(shushun.id)['serpent-guide'].naturalWidth = 0;
    drawGrab(custom);
    JSON.stringify(frames);
  `, context)
  assert.deepEqual(JSON.parse(results), [
    'assets/nikitos-hiccup-ready.webp',
    'assets/shushun-hit-back.webp',
    'assets/shushun-serpent-guide.webp',
    'assets/shushun-hit-back.webp',
  ])
})

test('a contact strike shows the windup, extension and follow-through in their own phases', () => {
  const context = loadCombat()
  const frames = runInContext(`
    const seen = [];
    const canvas = {save(){},restore(){},translate(){},scale(){},rotate(){},drawImage(sprite){seen.push(sprite.src)}};
    for (const model of fighterRoster.slice(0, 2)) {
      for (const move of [model.moves.highPunch, model.moves.highKick]) {
        const fighter = {model, hp:125, x:400, y:floor, vy:0, face:1};
        startStrike(fighter, move);
        for (const elapsed of [0, move.startup - .001, move.startup, move.startup + move.active + move.recovery * .1,
          move.startup + move.active + move.recovery * .65, move.startup + move.active + move.recovery * .98]) {
          fighter.strike.elapsed = elapsed;
          drawFighter(canvas, fighter, false);
        }
      }
    }
    JSON.stringify(seen);
  `, context)
  const poses = ['jab-windup','jab-extend','jab','jab-retract','jab-settle','idle',
    'kick-shift','kick-chamber','kick','kick-retract','kick-settle','idle']
  assert.deepEqual(JSON.parse(frames), ['nikitos','shushun'].flatMap(id=>poses.map(pose=>`assets/${id}-${pose}.webp`)))
})

test('high and low guard cels enter, absorb contact and return without delaying the actual guard', () => {
  const context = loadCombat()
  const result = runInContext(`
    JSON.stringify(fighterRoster.slice(0,2).flatMap(model=>[false,true].map(crouch=>{
      const fighter = {model,hp:125,x:400,y:floor,vy:0,face:1,crouch,guard:true};
      const level = crouch ? 'low' : 'high';
      advanceGuardMotion(fighter,.01);
      const enter = fighterFrame(fighter).pose;
      const instantGuard = fighter.guard;
      advanceGuardMotion(fighter,.06);
      const hold = fighterFrame(fighter).pose;
      fighter.reaction = {kind:'guard',age:0,length:.125,guardLevel:level};
      const impact = fighterFrame(fighter).pose;
      fighter.reaction = null;
      fighter.guard = false;
      advanceGuardMotion(fighter,.01);
      const exit = fighterFrame(fighter).pose;
      advanceGuardMotion(fighter,.075);
      return {level,enter,instantGuard,hold,impact,exit,settled:fighterFrame(fighter).pose};
    })));
  `, context)
  for (const row of JSON.parse(result)) {
    assert.deepEqual(row, {level:row.level, enter:`guard-${row.level}-enter`, instantGuard:true,
      hold:`guard-${row.level}`, impact:`guard-${row.level}-impact`, exit:`guard-${row.level}-enter`,
      settled:row.level==='low'?'guard':'idle'})
  }
})

test('raising or lowering the pilot guard preserves the pushbox within the same stance', () => {
  const context = loadCombat()
  const result = runInContext(`
    JSON.stringify(fighterRoster.slice(0,2).flatMap(model=>[false,true].map(crouch=>{
      const sprites = fighterCollisionSprites.get(model.id);
      const stance = crouch ? 'guard' : 'idle';
      const block = crouch ? 'guard-low' : 'guard-high';
      const body = {left:.25,right:.75,top:.1,bottom:.9};
      const arms = {...body,right:.95};
      spriteSilhouettes.set(sprites[stance],{rows:[body],bounds:body});
      spriteSilhouettes.set(sprites[block],{rows:[arms],bounds:arms});
      const fighter = {model,hp:125,x:400,y:floor,vy:0,face:1,crouch,guard:false};
      const normal = groundProfile(fighter);
      fighter.guard = true;
      return normal === groundProfile(fighter);
    })));
  `, context)
  assert.deepEqual(JSON.parse(result), [true,true,true,true])
})

test('switching directly between standing and crouching blocks uses the intermediate stance cels', () => {
  const context = loadCombat()
  const result = runInContext(`
    JSON.stringify(fighterRoster.slice(0,2).map(model=>{
      const fighter = {model,hp:125,x:400,y:floor,vy:0,face:1,crouch:true,guard:true,stanceCrouch:0};
      const down = new Set(), up = new Set();
      for (let i=0;i<20;i++) { advanceStance(fighter,1/120); down.add(fighterFrame(fighter).pose); }
      fighter.crouch=false;
      for (let i=0;i<20;i++) { advanceStance(fighter,1/120); up.add(fighterFrame(fighter).pose); }
      return {down:[...down],up:[...up],guard:fighter.guard};
    }));
  `, context)
  for (const row of JSON.parse(result)) {
    assert.deepEqual(row.down, ['crouch-transition-1','crouch-transition-2','guard-low'])
    assert.deepEqual(row.up, ['crouch-transition-2','crouch-transition-1','guard-high'])
    assert.equal(row.guard,true)
  }
})

test('a combo buffers the next input until the first impact has had time to read', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const fighter = {model:fighterRoster[0], x:400, y:floor, vy:0, face:1, stamina:100, buffer:[{key:'highKick'}]};
    const route = {name:'Test', input:['highPunch','highKick'], finish:{}};
    startStrike(fighter, fighter.model.moves.highPunch, {routes:[route]});
    const first = fighter.strike;
    first.connected = true;
    first.elapsed = first.move.startup;
    first.linkTarget = {stun:.1};
    first.followUpUntil = first.elapsed + seriesLinkWindow;
    tryCombo(fighter);
    const held = fighter.strike === first && fighter.buffer.length === 1;
    first.elapsed += .05;
    tryCombo(fighter);
    JSON.stringify([held, fighter.strike.depth, fighter.buffer.length]);
  `, context)
  assert.deepEqual(JSON.parse(result), [true, 2, 0])
})

test('hit pauses stay short during a series and preserve the heavier final impact', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0, effects = [];
    const stageBounds = {left:44,right:1056};
    const playSound = () => {}, playFighterReaction = () => {}, showLines = () => {};
    let hitStop = 0;
    const source = {index:0, model:fighterRoster[5], x:400, y:floor, vy:0, hp:125, face:1};
    const pause = (move, routes, guard=false) => {
      hitStop = 0;
      const target = {index:1, model:fighterRoster[0], x:510, y:floor, vy:0, hp:125, face:-1, guard, buffer:[]};
      const strike = {routes, depth:1, dealt:0, elapsed:.2};
      applyHit({target, source, move, strike, face:1});
      return hitStop * combatStepRate;
    };
    const kick = source.model.moves.highKick;
    const routes = [source.model.combos.at(-1)];
    JSON.stringify([pause(kick, routes), pause({...kick,finisher:5}, []), pause(kick, [], true),
      pause(source.model.moves.highPunch, [])]);
  `, context)
  assert.deepEqual(JSON.parse(result), [2, 6, 2, 3])
})

test('Sanya can cross at contact distance and answer with a faster wave, except at the wall', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const stageBounds = {left:44, right:1056};
    const effects = [];
    const playSound = () => {};
    const model = fighterRoster.find(fighter => fighter.id === 'sanya');
    const blink = model.abilities.find(ability => ability.move.spawn === 'blink').move;
    const wave = model.abilities.find(ability => ability.move.visual === 'feedback').move;
    const run = (face, wall) => {
      combatTime = 0;
      const target = {model:fighterRoster[0], x:wall ? (face > 0 ? stageBounds.right : stageBounds.left) : 550, y:floor, vy:0};
      const actor = {index:0, model, x:550, y:floor, vy:0, face};
      const fightersAtContact = bodyGap(actor, target);
      actor.x = target.x - face * fightersAtContact;
      fighters = [actor,target];
      blinkFighter(actor,{move:blink, face});
      const fast = prepareAbility(actor,wave).startup;
      combatTime = 1;
      return [actor.face, Math.abs(actor.x-target.x) >= fightersAtContact, fast, prepareAbility(actor,wave).startup];
    };
    let fighters;
    JSON.stringify([run(1,false),run(-1,false),run(1,true),run(-1,true)]);
  `, context)
  assert.deepEqual(JSON.parse(result), [
    [-1,true,.13,.26], [1,true,.13,.26], [1,true,.13,.26], [-1,true,.13,.26]
  ])
})

test('Sanya’s second voice fires once from the marked side and expires after four seconds', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const projectiles = [];
    const playSound = () => {};
    const model = fighterRoster.find(fighter => fighter.id === 'sanya');
    const ability = model.abilities.find(ability => ability.move.spawn === 'sanyaRewind');
    const actor = {index:0, model, face:1, x:400, cooldowns:new Map()};
    const target = {x:550};
    rewindSanya(actor, {ability}, target);
    actor.x = 700;
    actor.face = -1;
    echoSanya(actor, target);
    echoSanya(actor, target);
    const shot = projectiles[0];
    const fired = [shot.echoX, shot.face, shot.delay, actor.cooldowns.get(ability), actor.sanyaMark];
    combatTime = 6;
    rewindSanya(actor, {ability}, target);
    combatTime = 10;
    echoSanya(actor, target);
    JSON.stringify([fired, projectiles.length]);
  `, context)
  assert.deepEqual(JSON.parse(result), [[400,1,.34,6,null],1])
})

test('a confirmed long-range opener steps into the next hit without letting the defender act', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const stageBounds = {left:44, right:1056};
    let fighters;
    const make = (id, x, face) => ({
      model:fighterRoster.find(model => model.id === id), hp:125, x, lastX:x, face, y:floor, vy:0,
      flash:0, knock:0, stun:0, downed:0, landing:0, stamina:100, buffer:[], escapeUntil:0
    });
    JSON.stringify([1, -1].map(face => {
      const attacker = make('tanya', 530, face);
      const defender = make('sanya', 530 + face * 208, -face);
      fighters = [attacker, defender];
      const route = attacker.model.combos.find(combo => combo.input.join('|') === 'highKick|highPunch|lowPunch|lowKick');
      const [opener, next] = route.input;
      startStrike(attacker, attacker.model.moves[opener], {routes:[route]});
      const first = attacker.strike;
      first.connected = first.landed = true;
      first.elapsed = first.move.startup + .05;
      first.linkTarget = defender;
      first.followUpUntil = first.elapsed + seriesLinkWindow;
      defender.stun = .025;
      defender.knock = face * 92;
      attacker.buffer.push({key:next});
      const origin = attacker.x;
      let countered = false;
      let hit = null;
      let clear = true;
      for (let frame = 0; frame < 30 && !hit; frame++) {
        const dt = 1 / 120;
        combatTime += dt;
        moveFighter(attacker, defender, {}, dt);
        moveFighter(defender, attacker, {block:true}, dt);
        separateFighters();
        advanceStrike(attacker, dt);
        hit = strikeHit(attacker, defender);
        countered ||= defender.guard || defender.stun <= 0;
        clear &&= (defender.x - attacker.x) * face >= standingBodyGap(attacker, defender) - .001;
      }
      return [hit?.strike.depth, (attacker.x - origin) * face > 24, countered, clear];
    }));
  `, context)
  assert.deepEqual(JSON.parse(result), [[2, true, false, true], [2, true, false, true]])
})

test('a series charges only started links, and a shortfall leaves the queued strike available', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const showLines = () => {};
    const target = {stun:.1, breakoutPending:false};
    const fighter = {model:fighterRoster[0], y:floor, vy:0, face:1, stamina:20,
      buffer:[{key:'highKick',expires:.2},{key:'lowPunch',expires:.2}]};
    const route = {name:'Test', input:['highPunch','highKick','lowPunch'], finish:{}};
    startStrike(fighter, fighter.model.moves.highPunch, {routes:[route]});
    const opener = fighter.stamina;
    const link = () => {
      fighter.strike.connected = true;
      fighter.strike.elapsed = fighter.strike.move.startup + .05;
      fighter.strike.linkTarget = target;
      fighter.strike.followUpUntil = fighter.strike.elapsed + seriesLinkWindow;
      tryCombo(fighter);
    };
    link();
    const paid = [fighter.stamina, fighter.strike.depth];
    link();
    JSON.stringify([opener, paid, [fighter.stamina, fighter.strike.depth, fighter.buffer[0].key, target.breakoutPending]]);
  `, context)
  assert.deepEqual(JSON.parse(result), [20, [8, 2], [8, 2, 'lowPunch', true]])
})

test('alternating individual strikes triggers the same escape window and protects against projectiles', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const stageBounds = {left:0,right:1100};
    const effects = [];
    let hitStop = 0;
    let shake = 0;
    const playSound = () => {};
    const playFighterReaction = () => {};
    const showLines = () => {};
    const model = fighterRoster[0];
    const target = {index:1, model, x:550, y:floor, vy:0, hp:125, buffer:[]};
    for (const move of [model.moves.highPunch, model.moves.lowPunch, model.moves.highKick]) {
      applyHit({target, move, face:1});
      combatTime += .28;
    }
    const before = target.hp;
    const stunAfterThree = target.stun;
    applyHit({target, move:{damage:15, projectile:420}, face:1});
    JSON.stringify([target.breakoutPending, stunAfterThree, before, target.hp]);
  `, context)
  assert.deepEqual(JSON.parse(result), [true, .073, 102.5, 102.5])
})

test('a missed contact reports horizontal distance or height from the actual hitbox', () => {
  const context = loadCombat()
  const results = runInContext(`
    const model = fighterRoster[0];
    const fighter = {model, x:400, y:floor, face:1};
    const other = {model, x:560, y:floor, vy:0};
    const move = normalMoves.highPunch;
    const misses = [];
    for (const x of [560, 470]) {
      other.x = x;
      other.y = x === 560 ? floor : floor - 200;
      startStrike(fighter, move);
      advanceStrike(fighter, move.startup);
      strikeHit(fighter, other);
      misses.push(fighter.strike.contactResult);
    }
    JSON.stringify(misses);
  `, context)
  assert.deepEqual(JSON.parse(results), ['Слишком далеко', 'Удар прошёл по другой высоте'])
})

test('the fighter silhouette includes a head and both feet, and excludes the gap and transparent fringe', () => {
  const context = loadCombat()
  const results = runInContext(`
    const model = fighterRoster[0];
    const fighter = { model, hp:125, x:550, y:floor, vy:0, face:1 };
    const frame = fighterFrame(fighter).frame;
    const pixels = new Uint8ClampedArray(8 * 8 * 4);
    const mark = (x, y, alpha = 255) => { pixels[(y * 8 + x) * 4 + 3] = alpha; };
    mark(3, 0); mark(4, 0); mark(2, 0, 100);
    mark(2, 3); mark(3, 3); mark(4, 3); mark(5, 3);
    mark(1, 7); mark(6, 7);
    spriteSilhouettes.set(frame, silhouetteFromPixels(pixels, 8, 8));
    function probe(body, column, row) {
      const {x,y} = silhouettePoint(body, body.drawX + body.width * (column + .5) / 8,
        body.drawY + body.height * (row + .5) / 8);
      return !!hurtboxContact(body, {left:x-1, right:x+1, top:y-1, bottom:y+1});
    }
    JSON.stringify([1, -1].map(face => {
      fighter.face = face;
      const body = hurtbox(fighter);
      return [probe(body, 3, 0), probe(body, 1, 7), probe(body, 6, 7), probe(body, 4, 7), probe(body, 2, 0)];
    }));
  `, context)
  assert.deepEqual(JSON.parse(results), [[true, true, true, false, false], [true, true, true, false, false]])
})

test('a rotated silhouette rejects a contact in the empty corner of its enclosing rectangle', () => {
  const context = loadCombat()
  const results = runInContext(`
    const model = fighterRoster[0];
    const fighter = { model, hp:125, x:550, y:floor - 100, vy:-10, face:-1,
      jumping:true, roll:1, airTime:(2 * model.jump / jumpGravity) * .32 };
    const view = fighterFrame(fighter);
    const row = {left:.15, right:.85, top:.45, bottom:.53};
    spriteSilhouettes.set(view.frame, { rows:[row], bounds:row });
    const body = hurtbox(fighter);
    const middle = silhouettePoint(body, body.drawX + body.width * .5, body.drawY + body.height * .49);
    const boxAt = (x,y) => ({left:x-.3, right:x+.3, top:y-.3, bottom:y+.3});
    const corners = [
      [body.left+.5, body.top+.5], [body.right-.5, body.top+.5],
      [body.left+.5, body.bottom-.5], [body.right-.5, body.bottom-.5]
    ];
    JSON.stringify({
      pose:view.frame.src, angle:view.angle !== 0, middle:!!hurtboxContact(body, boxAt(middle.x,middle.y)),
      hitsInCorners:corners.filter(([x,y]) => hurtboxContact(body, boxAt(x,y))).length
    });
  `, context)
  assert.deepEqual(JSON.parse(results), {pose:'assets/nikitos-jump-apex.webp', angle:true, middle:true, hitsInCorners:0})
})

test('pilot jump clips select separate anticipation, flight, landing and visible contact cels', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    JSON.stringify(fighterRoster.slice(0,2).map(model => {
      const base = {model, hp:125, x:400, y:floor, vy:0, face:1};
      const flight = 2 * model.jump / jumpGravity;
      const airborne = {...base, y:floor-120, vy:-100, jumping:true, airTime:flight*.45, roll:0};
      const moves = [model.moves.airPunch, model.moves.airKick];
      return {
        poses: [
          {...base, takeoff:jumpTakeoffTime(model)}, {...base, takeoff:.01},
          ...[.03,.15,.45,.85].map(progress=>({...airborne, airTime:flight*progress})),
          {...base, jumpLanding:true, landing:.1}, {...base, jumpLanding:true, landing:.02}, base
        ].map(fighter=>fighterFrame(fighter).pose),
        attacks: moves.map(move=>[0,move.startup+.01,move.startup+move.active+.01].map(elapsed=>
          fighterFrame({...airborne,strike:{move,elapsed,face:1}}).pose)),
        interpolation: renderFlightY({...airborne,previousTickY:floor-116}, .25)
      };
    }));
  `, context)
  for (const fighter of JSON.parse(result)) {
    assert.deepEqual(fighter.poses, ['jump-anticipate','jump-push','jump-push','jump-rise','jump-apex','jump-fall','jump-land','jump-anticipate','idle'])
    assert.deepEqual(fighter.attacks, [['jump-windup','jump-punch','jump-windup'],['jump-windup','jump-kick','jump-windup']])
    assert.equal(fighter.interpolation, 305)
  }
})

test('a spent pilot jump discards airborne repeats and consumes only the time until touchdown', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 1;
    const effects = [];
    const playSound = () => {};
    const model = fighterRoster[0];
    const fighter = {model, index:0, x:400, y:floor-8, vy:300, airX:380, face:1,
      jumping:true, airTime:.85, airSpent:true, roll:1, knock:0, jumpUntil:0,
      strike:{move:model.moves.airPunch}, buffer:[], commands:[], cooldowns:new Map()};
    recordCombatInput(fighter,{jump:true,direction:1,commands:[{key:'highPunch'}]});
    const ignored = [fighter.buffer.length,fighter.commands.length,fighter.jumpUntil];
    const flight = airTimeRemaining(fighter);
    integrateAir(fighter,.06);
    JSON.stringify({ignored,flight,x:fighter.x,y:fighter.y,landing:fighter.landing,
      jumping:fighter.jumping,strike:fighter.strike,jumpLanding:fighter.jumpLanding});
  `, context)
  const state = JSON.parse(result)
  assert.deepEqual(state.ignored, [0,0,0])
  assert.ok(Math.abs(state.x - (400 + 380 * state.flight)) < 1e-8)
  assert.ok(Math.abs(state.landing - (.15 - .06 + state.flight)) < 1e-8)
  assert.equal(state.y, 422)
  assert.equal(state.jumping, false)
  assert.equal(state.strike, null)
  assert.equal(state.jumpLanding, true)
})

test('jump pushboxes open and close continuously and leave the stationary rival in place', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const stageBounds = {left:0,right:1100};
    const model = fighterRoster[0], rival = fighterRoster[1];
    const jumper = {model,x:420,lastX:410,y:floor,vy:-model.jump,jumping:true,airTime:0,face:1};
    const target = {model:rival,x:480,lastX:480,y:floor,vy:0,face:-1};
    const fighters = [jumper,target], duration = 2*model.jump/jumpGravity;
    const gaps = Array.from({length:121},(_,i)=>{
      const time = duration*i/120;
      jumper.airTime = time;
      jumper.y = floor-model.jump*time+jumpGravity*time*time/2;
      return pushboxGap(jumper,target);
    });
    jumper.y = floor-25;
    jumper.airTime = .025;
    separateFighters();
    JSON.stringify({gaps, targetX:target.x, jumperX:jumper.x});
  `, context)
  const { gaps, targetX, jumperX } = JSON.parse(result)
  assert.equal(gaps[60], 0)
  assert.ok(Math.max(...gaps.slice(1).map((gap, i) => Math.abs(gap - gaps[i]))) < 8)
  assert.equal(targetX, 480)
  assert.ok(jumperX < 420)
})

test('a jab contacts the canonical fist in either direction and ignores cosmetic sprite changes', () => {
  const context = loadCombat()
  const results = JSON.parse(runInContext(`
    const model = fighterRoster[0];
    const sprites = fighterCollisionSprites.get(model.id);
    const pose = {left:.35,right:.65,top:.1,bottom:.85};
    const fist = {left:.65,right:.90,top:.20,bottom:.30};
    spriteSilhouettes.set(sprites.idle, {rows:[pose],bounds:pose});
    spriteSilhouettes.set(sprites.jab, {rows:[fist],bounds:fist});
    const move = model.moves.highPunch;
    const checks = [1,-1].map(face => {
      const source = {model,x:500,y:floor,vy:0,hp:125,face};
      const target = {...source,face:-face};
      const strike = {move,face,elapsed:move.startup+.01,contactStep:0};
      const area = limbHitbox(source,strike);
      const targetView = hurtbox(target);
      const touch = face > 0 ? area.right-targetView.left : targetView.right-area.left;
      target.x += face*(touch-.5);
      const hit = !!meleeContact(source,target,strike);
      target.x += face;
      const miss = !meleeContact(source,target,strike);
      return {hit,miss};
    });
    const fighter = {model,x:500,y:floor,vy:0,hp:125,face:1};
    const strike = {move,face:1,elapsed:move.startup+.01,contactStep:0};
    const before = [hurtbox(fighter), limbHitbox(fighter,strike), groundProfile(fighter)];
    const cosmetic = {naturalWidth:160,naturalHeight:70};
    Object.assign(fighterSprites.get(model.id),{idle:cosmetic,jab:cosmetic});
    const after = [hurtbox(fighter), limbHitbox(fighter,strike), groundProfile(fighter)];
    JSON.stringify({checks, cosmeticUsed:fighterFrame(fighter).frame===cosmetic,
      same:before.every((value,index)=>JSON.stringify(value)===JSON.stringify(after[index]))});
  `, context))
  assert.deepEqual(results, {checks:[{hit:true,miss:true},{hit:true,miss:true}],cosmeticUsed:true,same:true})
})

test('the visible contact step grows during startup and returns to the combat pivot in recovery', () => {
  const context = loadCombat()
  const results = JSON.parse(runInContext(`
    const model = fighterRoster[0];
    const move = model.moves.lowPunch;
    const fighter = {model,x:500,y:floor,vy:0,hp:125,face:1};
    JSON.stringify([1,-1].map(face => {
      fighter.face=face;
      return [0,move.startup/2,move.startup,move.startup+move.active+move.recovery/2,move.startup+move.active+move.recovery].map(elapsed=>{
        fighter.strike={move,face,elapsed,contactStep:36};
        return Math.round((fighterFrame(fighter).x-fighter.x)*face);
      });
    }));
  `, context))
  assert.deepEqual(results, [[0,18,36,18,0],[0,18,36,18,0]])
})

test('a rotated striking limb contacts solid rows and misses the empty corners of its bounds', () => {
  const context = loadCombat()
  const checks = JSON.parse(runInContext(`
    const row={left:0,right:1,top:0,bottom:1};
    JSON.stringify([1,-1].map(face=>{
      const attack={x:100,y:100,face,drawX:-30,drawY:-3,width:60,height:6,
        cos:Math.cos(.6),sin:Math.sin(.6),rows:[row]};
      const bounds=silhouetteRowBounds(attack,row);
      Object.assign(attack,bounds);
      const probe=(x,y)=>{
        const target={x,y,face:-face,drawX:-.3,drawY:-.3,width:.6,height:.6,
          cos:Math.cos(.2),sin:Math.sin(.2),rows:[row]};
        return !!limbContact({...target,...silhouetteRowBounds(target,row)},attack);
      };
      return {middle:probe(100,100),corner:probe(bounds.left+.5,face>0?bounds.bottom-.5:bounds.top+.5)};
    }));
  `, context))
  assert.deepEqual(checks,[{middle:true,corner:false},{middle:true,corner:false}])
})

test('a contact pose missing from the canonical art cannot fall back to invisible reach', () => {
  const context = loadCombat()
  const result = runInContext(`
    const model = fighterRoster[0];
    const sprites = fighterCollisionSprites.get(model.id);
    const row = {left:.35,right:.65,top:.1,bottom:.85};
    spriteSilhouettes.set(sprites.idle,{rows:[row],bounds:row});
    sprites.jab.naturalWidth=0;
    const move=model.moves.highPunch;
    const source={model,x:500,y:floor,vy:0,hp:125,face:1};
    const strike={move,face:1,elapsed:move.startup+.01,contactStep:0};
    meleeHitbox(source,strike)===null;
  `, context)
  assert.equal(result,true)
})

test('contact preparation accounts for linked travel and a delayed strike', () => {
  const context = loadCombat()
  const result = JSON.parse(runInContext(`
    let combatTime=1;
    const stageBounds={left:0,right:1100};
    const model=fighterRoster.find(m=>m.id==='kosyak');
    const sprites=fighterCollisionSprites.get(model.id);
    const stance={left:.32,right:.68,top:.1,bottom:1};
    const fist={left:.49,right:.65,top:.23,bottom:.31};
    for(const frame of [sprites.idle,sprites.guard,sprites['hit-back']]) {
      spriteSilhouettes.set(frame,{rows:[stance],bounds:stance});
    }
    spriteSilhouettes.set(sprites.jab,{rows:[fist],bounds:fist});
    const fighter={model,x:400,y:floor,vy:0,hp:125,face:1};
    const target={...fighter,face:-1,x:620,knock:25};
    const link={move:{...model.moves.highPunch,travel:230},face:1,elapsed:0,comboTarget:target};
    prepareStrikeContact(fighter,target,link);
    target.x=fighter.x+standingBodyGap(fighter,target);
    const base={move:{...model.moves.highPunch,startup:.21},face:1,elapsed:0};
    prepareStrikeContact(fighter,target,base);
    fighter.bar=createBarState(model);
    const delayed={move:base.move,face:1,elapsed:0};
    prepareStrikeContact(fighter,target,delayed);
    JSON.stringify({linked:link.contactStep>0,regular:base.contactStep,delayed:delayed.contactStep});
  `, context))
  assert.equal(result.linked,true)
  assert.ok(result.regular>0)
  assert.equal(result.delayed,result.regular)
})

test('the wet return uppercut plans a visible step to the recoiling target only within the close follow-up window', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1;
    const stageBounds={left:0,right:1100};
    const model=fighterRoster[1];
    const fighter={model,index:0,x:400,y:floor,vy:0,face:1,crouch:true,wetReturnAt:1};
    const target={model:fighterRoster[2],x:590,y:floor,vy:0,face:-1,stun:.5,knock:65,
      reaction:{kind:'body',age:0,length:.5,from:1,followUp:{kind:'wetReturn',owner:0}}};
    groundSilhouetteGap=()=>190;
    limbHitbox=()=>({left:430,right:550,top:200,bottom:275});
    let projected;
    hurtbox=rival=>{projected=rival;return {left:rival.x-50,right:rival.x+50,top:180,bottom:floor};};
    limbContact=(body,attack,offset)=>offset>=106?{x:body.left,y:240}:null;
    const plan=()=>{const strike={move:model.moves.upper,face:1,elapsed:0};prepareStrikeContact(fighter,target,strike);return strike.contactStep;};
    const opening=plan(),age=projected.reaction.age,drift=projected.x-target.x;
    fighter.wetReturnAt=0;
    const expired=plan();
    fighter.wetReturnAt=1;target.x=650;
    const distant=plan();
    JSON.stringify({opening,expired,distant,age,drift});
  `, context)
  const checks=JSON.parse(result)
  assert.ok(checks.opening>=106)
  assert.equal(checks.expired,0)
  assert.equal(checks.distant,0)
  assert.ok(checks.age>0 && checks.drift>0)
})

test('grounded uppercuts and knee strikes keep their supporting foot on the floor in either direction', () => {
  const context = loadCombat()
  const result = JSON.parse(runInContext(`
    const model=fighterRoster[0];
    const foot={left:.68,right:.97,top:.9,bottom:1};
    const sprites=fighterCollisionSprites.get(model.id);
    for(const frame of [sprites.upper,sprites['crouch-knee']]) {
      spriteSilhouettes.set(frame,{rows:[foot],bounds:foot});
    }
    JSON.stringify([1,-1].flatMap(face=>[model.moves.upper,model.moves.knee].map(move=>{
      const fighter={model,x:400,y:floor,vy:0,hp:125,face,crouch:true,
        strike:{move,face,elapsed:move.startup+.01,contactStep:20}};
      return Math.round(frameBottom(combatFighterFrame(fighter))-floor);
    })));
  `, context))
  assert.deepEqual(result,[3,3,3,3])
})

test('motion preferences do not change the combat pose or its rotated silhouette', () => {
  const context = loadCombat()
  const result = runInContext(`
    const model = fighterRoster[0];
    const base = {model, hp:125, x:550, y:floor, vy:0, face:1};
    const move = model.moves.highPunch;
    const fighters = [
      {...base, y:floor-100, vy:-10, jumping:true, roll:1, airTime:(2*model.jump/jumpGravity)*.32},
      {...base, strike:{move, elapsed:move.startup*.75, face:1}},
      {...base, strike:{move, elapsed:move.startup+move.active+.01, face:1}},
      {...base, strike:{move:model.moves.lowPunch, elapsed:model.moves.lowPunch.startup*.75, face:1}}
    ];
    const capture = preference => {
      reducedMotion.matches = preference;
      return fighters.map(fighter=>{
        const view = fighterFrame(fighter);
        const row = {left:.15, right:.85, top:.45, bottom:.53};
        spriteSilhouettes.set(view.frame, {rows:[row], bounds:row});
        const {left,right,top,bottom} = hurtbox(fighter);
        return {pose:view.pose,angle:view.angle,left,right,top,bottom};
      });
    };
    JSON.stringify({normal:capture(false), reduced:capture(true)});
  `, context)
  const { normal, reduced } = JSON.parse(result)
  assert.ok(normal[0].angle !== 0 && normal[3].angle !== 0)
  assert.equal(normal[1].angle, 0)
  assert.equal(normal[2].angle, 0)
  assert.deepEqual(reduced, normal)
})

test('infinite HP preserves hit reactions and prevents a lethal hit from using a revival', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const stageBounds = {left:0,right:1100};
    const effects = [];
    const revived = [false,false];
    let hitStop = 0;
    let shake = 0;
    const playSound = () => {};
    const playFighterReaction = () => {};
    const showLines = () => {};
    const target = {index:1, model:{reviveHealth:28}, x:550, y:floor, vy:0, hp:1, invulnerable:true, buffer:[]};
    const hit = {target, move:{damage:15, force:230, launch:420, pose:'upper'}, face:1};
    applyHit(hit);
    const protectedHit = [target.hp, target.reaction.kind, target.vy, revived[1]];
    target.invulnerable = false;
    applyHit(hit);
    JSON.stringify([protectedHit, target.hp, revived[1]]);
  `, context)
  assert.deepEqual(JSON.parse(result), [[1, 'launch', -420, false], 28, true])
})

test('only a real series prefix keeps multiple buffered presses and those presses cannot turn into stale standalone attacks', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const fighter = {model:fighterRoster[0], index:0, y:floor, vy:0, face:1, buffer:[], commands:[], cooldowns:new Map()};
    const press = (...keys) => recordCombatInput(fighter, {commands:keys.map(key => ({key}))});
    press(...Array(40).fill('highPunch'));
    const spamLength = fighter.buffer.length;
    combatTime = .126;
    press();
    const expiredLength = fighter.buffer.length;
    const route = fighter.model.combos.find(combo => combo.input.length === 5);
    press(...route.input);
    const planned = fighter.buffer.map(attack => [attack.key, Boolean(attack.comboOnly)]);
    startBufferedStrike(fighter);
    advanceStrike(fighter, 1);
    JSON.stringify([spamLength, expiredLength, planned, fighter.buffer.length]);
  `, context)
  const [spamLength, expiredLength, planned, remaining] = JSON.parse(result)
  assert.equal(spamLength, 1)
  assert.equal(expiredLength, 0)
  assert.equal(planned.length, 5)
  assert.deepEqual(planned.map(([, comboOnly]) => comboOnly), [false, true, true, true, true])
  assert.equal(remaining, 0)
})

test('combat report reconciles health after chip, revival and infinite HP and excludes hit-stop from control time', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const stageBounds = {left:0,right:1100};
    const effects = [];
    const revived = [false,false];
    let hitStop = 0;
    let shake = 0;
    const playSound = () => {};
    const playFighterReaction = () => {};
    const showLines = () => {};
    const a = {index:0, model:fighterRoster[0], x:460, hp:125, y:floor};
    const b = {index:1, model:fighterRoster[1], x:1090, hp:5, y:floor, vy:0, buffer:[], guard:true, face:-1};
    const fighters = [a,b];
    battleTelemetry.enabled = true;
    battleTelemetry.beginMatch({arena:'test'}, true);
    battleTelemetry.beginRound(1, fighters, {seconds:90, invulnerable:false}, true, 1100);
    const move = {damage:15, chip:4, force:100, level:'mid'};
    const ability = battleTelemetry.attempt(a, 'ability:test', 'Test');
    applyHit({target:b, face:1, move, attempt:ability});
    battleTelemetry.step(.05, fighters, true);
    battleTelemetry.step(.06, fighters);
    b.guard = false;
    applyHit({target:b, face:1, move, attempt:ability});
    battleTelemetry.step(.1, fighters);
    b.invulnerable = true;
    applyHit({target:b, face:1, move, attempt:ability});
    JSON.stringify(battleTelemetry.snapshot(fighters).matches[0].rounds[0]);
  `, context)
  const round = JSON.parse(result)
  assert.equal(round.hpReconciled, true)
  assert.deepEqual(round.contacts.map(({ damage, hpRemoved }) => [damage, hpRemoved]), [[3.6, 3.6], [1.4, 1.4], [13.5, 0]])
  assert.equal(round.sides[1].healed, 30)
  assert.equal(round.sides[1].control.totalSeconds, .16)
  assert.equal(round.sides[1].control.longestSeconds, .16)
  assert.equal(round.sides[1].control.cornerSeconds, .16)
  assert.equal(round.hitStopSeconds, .05)
  assert.deepEqual(round.sides[0].attacks['ability:test'], {
    label: 'Test', attempts: 1, hitAttempts: 1, blockedAttempts: 1, hits: 2, blocks: 1, damage: 18.5, hpRemoved: 5,
  })
})

test('all fighters use separate resting, compression and recoil sprites on the floor', () => {
  const context = loadCombat()
  const result = runInContext(`
    JSON.stringify(fighterRoster.map(model => {
      const fighter = {model, hp:125, x:400, y:floor, vy:0, face:-1, downed:.4,
        reaction:{kind:'body',from:1,age:0}};
      const get = () => fighterFrame(fighter);
      const normal = get();
      fighter.reaction.prone = true;
      const compressed = get();
      fighter.reaction.age = .18;
      const recoil = get();
      fighter.reaction.age = .35;
      const settled = get();
      return [normal,compressed,recoil,settled].map(view=>({
        pose:view.frame.src.slice(-20), uprightAxes:view.angle===0, foot:frameBottom(view)
      }));
    }));
  `, context)
  for (const [normal, compressed, recoil, settled] of JSON.parse(result)) {
    assert.ok(normal.pose.endsWith('-prone-rest.webp'))
    assert.ok(compressed.pose.endsWith('-prone-compress.webp'))
    assert.ok(recoil.pose.endsWith('-prone-twist.webp'))
    assert.deepEqual(settled, normal)
    for (const frame of [normal, compressed, recoil]) {
      assert.equal(frame.uprightAxes, true)
      assert.equal(frame.foot, 424)
    }
  }
})

test('pilot reactions distinguish impact strength, flight, floor contact and the two-step recovery', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    JSON.stringify(fighterRoster.slice(0,2).map(model=>{
      const base = {model,hp:125,x:400,y:floor,vy:0,face:-1,stun:.1};
      const motion = (kind,age,heavy,extra={})=>fighterFrame({...base,reaction:{kind,age,heavy,from:1,length:.23},...extra});
      const frames=[motion('body',.01,false),motion('body',.08,false),motion('body',.01,true),motion('body',.12,true),
        motion('launch',.07,true,{y:floor-45,vy:-180}),motion('launch',.3,true,{y:floor-40,vy:180}),
        motion('trip',.15,true,{y:floor-10,vy:150}),
        motion('trip',.25,true,{downed:.24,proneLanding:.03}),motion('trip',.30,true,{downed:.18}),
        motion('trip',.38,true,{downed:.09}),motion('trip',.43,true,{downed:.03}),
        fighterFrame({...base,stun:0,reactionRise:.05,reactionRiseFace:-1}),
        motion('body',.1,true,{stun:0,walking:true})];
      return frames.map(view=>({pose:view.pose,face:view.face,bottom:frameBottom(view)}));
    }));
  `, context)
  for (const frames of JSON.parse(result)) {
    assert.deepEqual(frames.map(frame=>frame.pose), ['reaction-light','reaction-light-recover','reaction-heavy',
      'reaction-heavy-recover','reaction-air-rise','reaction-air-fall','reaction-trip-drop','prone-compress',
      'prone-rest','reaction-getup-seated','reaction-getup-kneel','reaction-rise','idle'])
    assert.ok(frames.every(frame=>frame.bottom<=425+1e-8))
    assert.equal(frames[6].face,-1)
    assert.equal(frames[7].face,1)
    assert.equal(frames[9].face,-1)
    assert.equal(frames[10].face,-1)
    assert.equal(frames[9].bottom,424)
    assert.equal(frames[10].bottom,424)
  }
})

test('the recovery pushbox grows over the existing prone interval without delaying the next input', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const model = fighterRoster[0];
    const fighter = {model,hp:125,x:400,y:floor,vy:0,face:1,reaction:{kind:'trip',from:-1}};
    setProne(fighter,tripProneDuration);
    const duration = fighter.downed;
    const samples = [.24,.115,.08,.04,.001].map(downed=>{
      fighter.downed=downed;fighter.proneLanding=0;return proneRiseProgress(fighter);
    });
    fighter.downed=0;beginReactionRise(fighter);
    JSON.stringify({duration,samples,downed:fighter.downed,rise:fighter.reactionRise,face:fighter.reactionRiseFace});
  `, context)
  const { duration, samples, downed, rise, face } = JSON.parse(result)
  assert.equal(duration,.24)
  assert.equal(samples[0],0)
  assert.equal(samples[1],0)
  assert.ok(samples[2]>0 && samples[2]<samples[3] && samples[3]<samples[4] && samples[4]<1)
  assert.equal(downed,0)
  assert.equal(rise,.085)
  assert.equal(face,1)
})

test('a voluntary jump after hitstun discards the obsolete impact pose in simulation and bot projection', () => {
  const context = loadCombat()
  const adapter = new URL('../public/games/meh-na-meh/bots/browser-adapter.js', import.meta.url)
  runInContext(`const balanceStep = 1/60;\n${readFileSync(adapter, 'utf8')}`, context)
  const result = runInContext(`
    const combatTime = 0;
    const stageBounds = {left:44,right:1056};
    const playSound = () => {};
    JSON.stringify(fighterRoster.slice(0,2).map(model=>{
      const fighter = {model,hp:125,x:400,y:floor,vy:0,face:1,stun:0,takeoff:.02,jumpDirection:0,
        reaction:{kind:'body',age:.19,length:.23,from:-1},reactionRise:.05,
        airTime:0,airX:0,knock:0,backstep:0,downed:0,landing:0,stride:0};
      const projected = botProjectedPose(fighter,.03,false);
      fighter.takeoff=0;launchJump(fighter);fighter.y-=10;
      return {pose:fighterFrame(fighter).pose,projectedPose:fighterFrame(projected).pose,
        reaction:fighter.reaction,projectedReaction:projected.reaction,rise:fighter.reactionRise,projectedRise:projected.reactionRise};
    }));
  `, context)
  for (const fighter of JSON.parse(result)) {
    assert.deepEqual(fighter,{pose:'jump-push',projectedPose:'jump-push',reaction:null,projectedReaction:null,rise:0,projectedRise:0})
  }
})

test('a hit on the floor still allows the seated and kneeling phases when the prone interval ends', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = .12;
    JSON.stringify(fighterRoster.slice(0,2).map(model=>{
      const fighter = {model,hp:125,x:500,y:floor,vy:0,face:1,stun:0,proneHitAt:0,
        reaction:{kind:'trip',age:.3,length:.23,from:-1}};
      return [.18,.09,.03].map(downed=>fighterFrame({...fighter,downed}).pose);
    }));
  `, context)
  assert.deepEqual(JSON.parse(result),Array.from({length:2},()=>['prone-twist','reaction-getup-seated','reaction-getup-kneel']))
})

test('a knockdown at either wall keeps the visible falling silhouette within the arena and above the floor', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const arenaBounds = {left:0,right:1100};
    JSON.stringify([1,-1].map(from=>{
      const fighter = {model:fighterRoster[0],hp:125,x:from>0?995:105,y:floor-3,vy:190,face:-from,
        reaction:{kind:'trip',from,age:.22,length:.23,heavy:true},previousTickY:floor-5};
      const before=fighter.x;
      const bounds={left:0,right:1,top:0,bottom:1};
      spriteSilhouettes.set(fighterCollisionSprites.get(fighter.model.id)['reaction-trip-drop'],{rows:[bounds],bounds});
      const body=hurtbox(fighter);
      const areas=body.rows.map(row=>silhouetteRowBounds(body,row));
      return {pose:body.pose,left:Math.min(...areas.map(r=>r.left)),right:Math.max(...areas.map(r=>r.right)),
        bottom:Math.max(...areas.map(r=>r.bottom)),unchanged:fighter.x===before,renderY:renderFlightY(fighter,.5)};
    }));
  `, context)
  for (const row of JSON.parse(result)) {
    assert.equal(row.pose, 'reaction-trip-drop')
    assert.ok(row.left >= -1e-8 && row.right <= 1100 + 1e-8 && row.bottom <= 424 + 1e-8)
    assert.equal(row.unchanged,true)
    assert.equal(row.renderY,418)
  }
})

test('contact shadow uses the visible sole silhouette and mirrors its support correctly', () => {
  const context = loadRoster()
  const result = runInContext(`
    (() => {
      const frame = {naturalWidth:100,naturalHeight:200};
      const rows = [
        {left:.05,right:.95,top:.2,bottom:.25},
        {left:.18,right:.36,top:.94,bottom:.98},
        {left:.64,right:.85,top:.94,bottom:.98}
      ];
      spriteSilhouettes.set(frame,silhouetteFromRows(rows));
      const view = {frame,pose:'idle',x:500,y:422,face:1,angle:0,width:100,height:200,drawX:-50,drawY:-197};
      const right = shadowSupport(view);
      const left = shadowSupport({...view,face:-1});
      const prone = shadowSupport({...view,pose:'prone-rest'});
      return {right,left,prone:{left:prone.left,right:prone.right},missing:shadowSupport(null)};
    })()
  `, context)
  assert.equal(result.right.left, 468)
  assert.equal(result.right.right, 535)
  assert.equal(result.left.left, 465)
  assert.equal(result.left.right, 532)
  assert.equal(result.prone.left, 455)
  assert.equal(result.prone.right, 545)
  assert.equal(result.missing, null)
})

test('body collisions keep fighters apart on the ground and allow clear jumps', () => {
  const context = loadCombat()
  const result = runInContext(`
    const stageBounds = {left:44, right:1056};
    const first = {model:fighterRoster[0], x:480, lastX:480, y:floor};
    const second = {model:fighterRoster[1], x:520, lastX:560, y:floor};
    const fighters = [first, second];
    separateFighters();
    const middle = [first.x, second.x];
    Object.assign(first, {x:1049, lastX:1000});
    Object.assign(second, {x:1056, lastX:1056});
    separateFighters();
    const corner = [first.x, second.x];
    Object.assign(first, {x:540, lastX:500, y:floor - 170, roll:1});
    Object.assign(second, {x:520, lastX:520});
    separateFighters();
    JSON.stringify([middle, corner, [first.x, second.x]]);
  `, context)
  const [middle, corner, crossing] = JSON.parse(result)
  assert.ok(Math.abs((middle[1] - middle[0]) - 92.664) < 1e-9)
  assert.equal((middle[0] + middle[1]) / 2, 500)
  assert.equal(corner[1], 1056)
  assert.ok(Math.abs((corner[1] - corner[0]) - 92.664) < 1e-9)
  assert.deepEqual(crossing, [540, 520])
})

test('walking pushes a standing opponent in either direction, but retreat leaves the opponent in place', () => {
  const context = loadCombat()
  const result = JSON.parse(runInContext(`
    const stageBounds = {left:44, right:1056};
    const left = {model:fighterRoster[0], x:455, lastX:420, y:floor, vy:0, walking:true};
    const right = {model:fighterRoster[1], x:520, lastX:520, previousTickX:520, hp:125, y:floor, vy:0, walking:false};
    const fighters = [left,right];
    const gap = bodyGap(left,right);
    separateFighters();
    const fromLeft = [left.x,right.x];
    const renderedPush = renderLocomotionX(right,.5);
    const pushedFrameX = fighterFrame(right).x;
    Object.assign(left,{lastX:left.x,x:left.x-10,walking:true});
    right.lastX = right.x;
    separateFighters();
    const retreatLeft = [left.x,right.x];
    right.bodyPushed = false;
    const stoppedFrameX = fighterFrame(right).x;
    Object.assign(left,{x:420,lastX:420,walking:false});
    Object.assign(right,{x:485,lastX:520,walking:true});
    separateFighters();
    const fromRight = [left.x,right.x];
    left.lastX = left.x;
    Object.assign(right,{lastX:right.x,x:right.x+10,walking:true});
    separateFighters();
    const retreatRight = [left.x,right.x];
    Object.assign(left,{x:455,lastX:420,walking:true});
    Object.assign(right,{x:485,lastX:520,walking:true});
    separateFighters();
    JSON.stringify({gap,fromLeft,fromRight,renderedPush,pushedFrameX,stoppedFrameX,retreatLeft,retreatRight,both:[left.x,right.x]});
  `, context))
  assert.ok(result.fromLeft[1] > 520)
  assert.equal(result.renderedPush, (520 + result.fromLeft[1]) / 2)
  assert.equal(result.pushedFrameX, result.fromLeft[1])
  assert.equal(result.stoppedFrameX, result.fromLeft[1])
  assert.ok(result.fromRight[0] < 420)
  assert.ok(Math.abs(result.fromLeft[1] - result.fromLeft[0] - result.gap) < 1e-8)
  assert.ok(Math.abs(result.fromRight[1] - result.fromRight[0] - result.gap) < 1e-8)
  assert.ok(Math.abs((result.both[0]+result.both[1])/2-470)<1e-8)
  assert.deepEqual(result.retreatLeft, [result.fromLeft[0] - 10, result.fromLeft[1]])
  assert.deepEqual(result.retreatRight, [result.fromRight[0], result.fromRight[1] + 10])
})

test('ground collisions separate the front edges of the sprites down to the boots', () => {
  const context = loadCombat()
  const [gap, expected, after] = JSON.parse(runInContext(`
    const stageBounds = {left:44, right:1056};
    const model = fighterRoster[1];
    const frame = fighterSprites.get(model.id).idle;
    spriteSilhouettes.set(frame, { rows: [
      {left:.25, right:.70, top:.1, bottom:.5},
      {left:.32, right:.50, top:.9, bottom:1},
      {left:.75, right:.94, top:.9, bottom:1}
    ] });
    const first = {model, x:440, lastX:420, y:floor, vy:0};
    const second = {model, x:480, lastX:495, y:floor, vy:0};
    const fighters = [first, second];
    const { width } = fighterSpriteSize(model, frame, frame);
    separateFighters();
    JSON.stringify([bodyGap(first, second), 2 * (.94 - spritePoses.idle) * width + stanceClearance, second.x - first.x]);
  `, context))
  assert.ok(Math.abs(gap - expected) < 1e-9)
  assert.ok(Math.abs(after - expected) < 1e-9)
})

test('natural jumps clear the tallest stance without slowing knockback flights', () => {
  const context = loadCombat()
  const result = runInContext(`
    const tallest = Math.max(...fighterRoster.map(model => model.heightCm)) * fighterScale * 182 / 175;
    const jumps = fighterRoster.map(model => {
      const jumper = { jumping:true };
      const acceleration = gravityFor(jumper);
      return { tucked: Boolean(model.jumpPivots), headroom: model.jump ** 2 / (2 * acceleration) - tallest,
        airtime: 2 * model.jump / acceleration };
    });
    JSON.stringify({ jumps, knockbackGravity: gravityFor({ jumping:false }) });
  `, context)
  const { jumps, knockbackGravity } = JSON.parse(result)
  // The calibrated tuck cels lift their soles above the simulated root.
  assert.ok(jumps.every(({ tucked, headroom, airtime }) => headroom >= (tucked ? 0 : 25) && airtime <= 1.05))
  assert.equal(knockbackGravity, 1540)
})

test('anchor pulls to body contact and keeps a separate full hypnosis timer', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const stageBounds = {left:44, right:1056};
    const source = {index:0, model:fighterRoster[2], x:64};
    const target = {index:1, model:fighterRoster[0], x:1044, y:floor, buffer:[{key:'highPunch'}],
      commands:[{key:'down'}], throwUntil:2};
    const pull = bindAnchor(target, source, 1);
    advanceAnchorBinding(target, pull);
    const arrival = [target.x - source.x, target.anchorBind.hypnosis, target.buffer.length, target.commands.length, target.throwUntil];
    recordCombatInput(target, {commands:[{key:'highPunch'}], throw:true});
    advanceAnchorBinding(target, .9);
    const almost = [Boolean(target.anchorBind), target.buffer.length, target.throwUntil];
    advanceAnchorBinding(target, .11);
    JSON.stringify([arrival, almost, target.anchorBind, target.breakoutPending]);
  `, context)
  const [arrival, almost, ended, recovery] = JSON.parse(result)
  assert.ok(Math.abs(arrival[0] - 81.081) < 1e-9)
  assert.deepEqual(arrival.slice(1), [1, 0, 0, 0])
  assert.deepEqual([almost, ended, recovery], [[true, 0, 0], null, true])
})

test('rage charges from landed damage and increases impact damage within the series cap', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const stageBounds = {left:44,right:1056};
    const effects = [];
    let hitStop = 0;
    let shake = 0;
    const playSound = () => {};
    const playFighterReaction = () => {};
    const showLines = () => {};
    const [normal,,model] = fighterRoster;
    const rageMove = model.abilities.find(ability => ability.move.spawn === 'rage').move;
    const kat = {index:0, model, rageMove, rageUntil:0, rageCharge:0, x:400, y:floor, vy:0,
      hp:125, buffer:[], face:1};
    const other = {index:1, model:normal, x:460, y:floor, vy:0, hp:125, buffer:[], face:-1};
    const move = {damage:17, force:0, chip:2};
    kat.guard = true;
    applyHit({target:kat, source:other, move, face:-1});
    const afterBlock = kat.rageCharge;
    kat.guard = false;
    for (let i=0; i<2; i++) {
      applyHit({target:kat, source:other, move, face:-1});
      combatTime += .8;
    }
    const partiallyCharged = kat.rageCharge;
    applyHit({target:kat, source:other, move, face:-1});
    const charged = kat.rageCharge;
    abilityEffect(kat, {move:rageMove, ability:{name:'Rage'}, face:1});
    const duration = kat.rageUntil - combatTime;
    applyHit({target:other, source:kat, move:{damage:15, force:0, seriesDamageLimit:16}, face:1});
    const capped = roundHealth(125 - other.hp);
    applyHit({target:kat, source:other, move, face:-1});
    const whileActive = kat.rageCharge;
    combatTime = kat.rageUntil;
    applyHit({target:other, source:kat, move:{damage:10, force:0}, face:1});
    JSON.stringify([afterBlock, partiallyCharged, charged, Math.round(duration * 1000), capped,
      whileActive, roundHealth(125 - capped - other.hp)]);
  `, context)
  assert.deepEqual(JSON.parse(result), [0, 30.6, 34, 4000, 14.4, 0, 9])
})

test('rage headbutt and its routes are available only while rage is active', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const model = fighterRoster.find(fighter => fighter.id === 'katyukha');
    const fighter = {index:0, model, rageMove:model.abilities.find(ability => ability.move.spawn === 'rage').move,
      rageUntil:0, y:floor, x:400, vy:0, face:1, stamina:100, buffer:[], commands:[], cooldowns:new Map()};
    const foe = {x:480, y:floor, vy:0, stun:.2};
    const press = (...keys) => recordCombatInput(fighter, {commands:keys.map(key => ({ key }))});
    press('headbutt');
    const outside = [fighter.buffer.length, openerRoutes(fighter, 'headbutt').length];
    fighter.rageUntil = .1;
    press('headbutt', 'lowPunch', 'lowKick');
    const queued = fighter.buffer.map(attack => [attack.key, Boolean(attack.comboOnly)]);
    startBufferedStrike(fighter);
    Object.assign(fighter.strike, { elapsed:.24, connected:true, linkTarget:foe, followUpUntil:.35 });
    combatTime = .1;
    tryCombo(fighter);
    const expired = [fighter.strike.depth, fighter.stamina];
    advanceStrike(fighter, 1);
    JSON.stringify([outside, queued, expired, fighter.buffer.length]);
  `, context)
  assert.deepEqual(JSON.parse(result), [
    [0, 0], [['headbutt', false], ['lowPunch', true], ['lowKick', true]], [1, 100], 0,
  ])
})

test('a rage headbutt briefly disorients on hit and respects guards and the pressure limit', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 1;
    const stageBounds = { left: 44, right: 1056 };
    const effects = [];
    let hitStop = 0;
    let shake = 0;
    const playSound = () => {};
    const playFighterReaction = () => {};
    const [, shushun, katyukha] = fighterRoster;
    const rageMove = katyukha.abilities.find(({ move }) => move.spawn === 'rage').move;
    const source = { index: 0, model: katyukha, rageMove, rageUntil: 5, x: 400, y: floor, face: 1 };

    function headbutt(guard, pressure, escapeUntil = 0) {
      const target = { index: 1, model: shushun, x: 470, y: floor, vy: 0, face: -1,
        hp: 125, guard, pressure, escapeUntil, stun: 0, downed: 0, buffer: [] };
      applyHit({ target, source, move: attackMove(source, 'headbutt'), face: 1 });
      return {
        hp: target.hp, stun: target.stun, state: combatControlState(target), vy: target.vy, downed: target.downed,
        breakout: Boolean(target.breakoutPending)
      };
    }

    JSON.stringify([headbutt(false), headbutt(true), headbutt(false, { hits: 2, time: combatTime }),
      headbutt(false, null, 2)]);
  `, context)
  const standing = { vy: 0, downed: 0 }
  assert.deepEqual(JSON.parse(result), [
    { hp: 114.2, stun: .21, state: 'lightDisorientation', breakout: false, ...standing },
    { hp: 125, stun: .078, state: 'blockStun', breakout: false, ...standing },
    { hp: 114.2, stun: .073, state: 'lightDisorientation', breakout: true, ...standing },
    { hp: 125, stun: 0, state: null, breakout: false, ...standing },
  ])
})

test('the buffered spit uses the actual final button to charge, and releases at the cap', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 0;
    const model = fighterRoster.find(fighter => fighter.id==='shushun');
    const ability = model.abilities.find(({move}) => move.charge);
    const make = held => ({model, face:1, y:floor, vy:0, cooldowns:new Map(),
      buffer:[{ability,key:'lowKick'}],attackHeld:{lowKick:held}});
    const tap = make(false);
    startBufferedStrike(tap);
    advanceStrike(tap, .01);
    const hold = make(true);
    startBufferedStrike(hold);
    advanceStrike(hold, .25);
    const waiting = !hold.strike.chargeReady;
    advanceStrike(hold, .35);
    JSON.stringify([tap.strike.move.damage,tap.strike.move.projectile,waiting,
      hold.strike.chargeReady,hold.strike.move.damage,hold.strike.move.projectile]);
  `, context)
  assert.deepEqual(JSON.parse(result), [5, 268, true, true, 13, 745])
})

test('one re-launch is allowed before recovery protection prevents another juggle', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime=1,hitStop=0,shake=0;
    const stageBounds={left:44,right:1056},effects=[];
    const playSound=()=>{},playFighterReaction=()=>{};
    const source={index:0,model:fighterRoster[0],x:950,face:1};
    const target={index:1,model:fighterRoster[1],x:1056,y:floor,vy:0,hp:125,buffer:[],stun:0,escapeUntil:0,airRelaunches:0};
    const move=source.model.moves.upper;
    const hit=()=>applyHit({target,source,move,face:1,x:1010,y:floor-58,color:'#fff'});
    hit();
    const launched=target.vy<0;
    target.y=floor-75;
    target.vy=190;
    combatTime+=.40;
    hit();
    const relaunch=[target.vy<0,target.airRelaunches,target.breakoutPending??false];
    target.vy=230;
    combatTime+=.40;
    hit();
    const stop=[target.vy,target.breakoutPending,target.stun];
    const before=target.hp;
    hit();
    JSON.stringify([launched,relaunch,stop,before===target.hp]);
  `, context)
  assert.deepEqual(JSON.parse(result), [true,[true,1,false],[230,true,.073],true])
})

test('a quick reply keeps the exit window through startup and a slower reply is exposed', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1;
    const fighter={model:fighterRoster[0],escapeUntil:1.32,face:1,index:0};
    startStrike(fighter,{...fighter.model.moves.lowPunch,startup:.09});
    const fast=fighter.escapeUntil;
    fighter.escapeUntil=1.32;
    startStrike(fighter,{...fighter.model.moves.highKick,startup:.28});
    const slow=fighter.escapeUntil;
    JSON.stringify([fast>1.09,fast<1.12,slow===1.16]);
  `, context)
  assert.deepEqual(JSON.parse(result), [true,true,true])
})

test('the follow-up spit resolves only against a grounded prone target', () => {
  const context = loadCombat()
  const result = runInContext(`
    const stageBounds={left:44,right:1056};
    const arenaBounds={left:0,right:1100};
    const effects=[],projectiles=[];
    const source={model:fighterRoster[1],index:0,hp:125,x:470,y:floor,vy:0,face:1};
    const target={hp:97,x:720,y:floor,vy:0,airX:0,knock:0,downed:.16};
    JSON.stringify([true,false].map(prone => {
      const strike={face:1,spitTarget:target};
      target.downed=prone?.16:0;
      launchSpitFollowUp(source,strike);
      const shot=projectiles.pop();
      const hits=[];
      const waiting=flySpitFollowUp(shot,shot.landingTime-.02,hits);
      const before=strike.spitPending && !hits.length;
      const finished=!flySpitFollowUp(shot,.021,hits);
      return [waiting,before,finished,strike.spitPending,hits[0]?.move.damage??0,hits[0]?.move.damageOnly??false];
    }));
  `, context)
  assert.deepEqual(JSON.parse(result), [[true, true, true, false, 6, true], [true, true, true, false, 0, false]])
})

test('damage on a prone opponent produces floor reactions and cannot keep delaying recovery', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime=1;
    const effects=[], playSound=()=>{}, playFighterReaction=()=>{};
    const target={model:fighterRoster[0],hp:125,x:610,y:floor,vy:0,face:-1,index:1,escapeUntil:2};
    const fighters=[{index:0},target];
    setProne(target,.03);
    applyHit({target,owner:0,move:{damage:5,hitsProne:true,visual:'swamp-spit'},face:1,x:610,y:floor-17});
    const compressed=fighterFrame(target).pose;
    const afterSpit=[target.hp,target.y,roundHealth(target.downed * 100),compressed,effects.length];
    combatTime+=.12;
    const twisted=fighterFrame(target).pose;
    for(let i=0;i<8;i++) {
      target.downed-=.02;
      applyHit({target,owner:0,move:{damage:1,damageOnly:true},face:1,x:610,y:floor-17});
    }
    JSON.stringify([afterSpit,twisted,roundHealth(target.downed*100),target.proneExtensionLeft]);
  `, context)
  assert.deepEqual(JSON.parse(result), [[120.5, 422, 20, 'prone-compress', 1], 'prone-twist', 7, 0])
})

test('the swamp dive has two separate stomps, with an extra contact from high altitude', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1, effects=[];
    let shake=0;
    const arenaBounds={left:0,right:1100},stageBounds={left:44,right:1056};
    const playSound=()=>{},playFighterReaction=()=>{};
    const make = (model,index,x,y,face) => ({model,index,x,y,face,hp:125,vy:0,buffer:[],commands:[],escapeUntil:0});
    JSON.stringify([80,180].map(height=>{
    const source=make(fighterRoster[1],0,490,floor-height,1);
    const target=make(fighterRoster[0],1,635,floor,-1);
    const move={...source.model.abilities.find(entry=>entry.move.swampDive).move,diveImpact:swampDiveMotion(source).impact};
    const strike={move};
    source.strike=strike;
    startSwampDive({source,target,face:1,move,strike,color:'#aabbcc'});
    const initial=roundHealth(125-target.hp);
    const beats=[];
    let jumping=0,rebounded=false;
    while(activeThrow){
      const hp=target.hp;
      advanceSwampDive(activeThrow,1/120);
      if(source.throwFrame?.pose==='swamp-stomp')jumping++;
      rebounded ||= source.throwFrame?.pose==='swamp-rebound';
      if(hp!==target.hp)beats.push([roundHealth(hp-target.hp),target.throwFrame?.pose]);
    }
    return [beats,roundHealth(125-target.hp),initial,jumping>0,rebounded,target.downed>0];
    }));
  `, context)
  const stomps = [[9, 'prone-compress'], [9.9, 'prone-compress']]
  assert.deepEqual(JSON.parse(result), [[stomps, 18.9, 0, true, true, true], [stomps, 23.4, 4.5, true, true, true]])
})

test('ordinary wet children move and hit during a swamp dive without breaking the grab', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1,effects=[];
    let shake=0;
    const arenaBounds={left:0,right:1100},stageBounds={left:44,right:1056};
    const playSound=()=>{},playFighterReaction=()=>{};
    const source={model:fighterRoster[1],index:0,x:490,y:floor-80,face:1,hp:125,buffer:[],commands:[]};
    const target={model:fighterRoster[0],index:1,x:635,y:floor,face:-1,hp:125,flash:.12,buffer:[],commands:[]};
    const fighters=[source,target];
    const child={type:'summon',owner:0,x:554,y:floor,life:2,wait:.44,face:1,gait:0,color:'#acd'};
    const other={type:'summon',owner:1,x:850,y:floor,life:2,wait:.44,face:-1,gait:0};
    let hazards=[child,other];
    const move=source.model.abilities.find(entry=>entry.move.swampDive).move;
    const strike=source.strike={move};
    startSwampDive({source,target,face:1,move,strike,color:'#aabbcc'});
    for(let i=0;i<60;i++) advanceGrapple(1/120);
    const moved=child.x>554;
    const flashesExpired=target.flash===0;
    while(hazards.includes(child)&&activeThrow) advanceGrapple(1/120);
    const midGrab=[Boolean(activeThrow),effects.some(effect=>effect.swampSplash),target.hp,child.x>554];
    while(activeThrow) advanceGrapple(1/120);
    JSON.stringify([moved,flashesExpired,midGrab,target.hp,target.downed,other.x,other.wait]);
  `, context)
  assert.deepEqual(JSON.parse(result), [true, true, [true, true, 113.3, true], 103.4, .43, 850, .44])
})

test('a bowling contact leaves the attack running, while the blast interrupts and disorients', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1, effects=[];
    const stageBounds={left:44,right:1056};
    let hitStop=0, shake=0;
    const playSound=()=>{}, playFighterReaction=()=>{};
    const target={hp:125,x:610,y:floor,vy:0,stun:0,index:1,buffer:[],strike:{move:{}},escapeUntil:0};
    const source={index:0};
    const fighters=[source,target];
    const hit=move=>applyHit({target,move,owner:0,face:1,x:580,y:floor-25,color:'#fff'});
    hit(serpentRollHit);
    const roll=[target.hp,Boolean(target.strike),target.stun];
    hit(serpentBlast);
    const blast=[target.hp,target.strike,target.reaction.disoriented,target.knock,target.stun,target.reaction.length];
    target.pressure={hits:2,time:combatTime};
    hit(wetChildHit);
    JSON.stringify([roll,blast,[target.reaction.disoriented,target.stun,target.pressure.hits]]);
  `, context)
  assert.deepEqual(JSON.parse(result), [[122.3, true, 0], [114.2, null, true, 550, .66, .66], [true, .66, 2]])
})

test('a clean serpent blast keeps its disorientation on the third hit and leaves the escape window pending', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1,effects=[],stageBounds={left:44,right:1056};
    let hitStop=0,shake=0;
    const playSound=()=>{},playFighterReaction=()=>{};
    const hit=guard=>{
      const target={hp:125,x:610,y:floor,vy:0,stun:0,index:1,buffer:[],face:-1,guard,
        pressure:{hits:2,time:combatTime},escapeUntil:0};
      applyHit({target,move:serpentBlast,face:1,x:580,y:floor-25,color:'#fff'});
      return [target.hp,target.stun,target.reaction.disoriented,Boolean(target.breakoutPending)];
    };
    JSON.stringify([serpentBlastBounds(580),hit(false),hit(true)]);
  `, context)
  assert.deepEqual(JSON.parse(result), [
    {left:452, right:708, top:326, bottom:425}, [116.9, .66, true, true], [125, .078, false, false]
  ])
})

test('a wet summon stops a pending combo link on the same step and leaves an escape window', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1,effects=[],stageBounds={left:44,right:1056};
    let hitStop=0;
    const playSound=()=>{},playFighterReaction=()=>{};
    const make=(index,face)=>({hp:125,x:500+index*136,y:floor,vy:0,stun:0,index,face,buffer:[],commands:[],escapeUntil:0});
    const caster=make(0,1), enemy=make(1,-1), fighters=[caster,enemy];
    const link={depth:3,routes:[],comboTarget:caster,dealt:8,connected:true};
    enemy.strike=link;
    enemy.buffer=[{comboOnly:true}];
    const child={target:enemy,move:summonHit,owner:0,face:1,x:620,y:floor-25,color:'#fff'};
    resolveCombatHits([{target:caster,move:{damage:15,level:'mid'},source:enemy,strike:link,face:-1,x:520,y:floor-65},child]);
    const stopped=[caster.hp,caster.breakoutPending,enemy.hp,enemy.stun,enemy.strike,enemy.buffer.length];
    enemy.guard=enemy.crouch=true;
    enemy.strike=link;
    resolveCombatHits([child]);
    JSON.stringify([stopped,[enemy.hp,enemy.strike===link]]);
  `, context)
  assert.deepEqual(JSON.parse(result), [[125, true, 122.3, .12, null, 0], [122.3, true]])
})

test('a dissolved fighter has no hurtbox and returns after the last splash without overlapping at a wall', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime=1, effects=[];
    const stageBounds={left:44,right:1056};
    const playSound=()=>{};
    const ritual={remaining:2};
    const caster={model:fighterRoster[1], index:0, hp:125, x:560, y:floor, vy:0, face:1, wetRitual:ritual};
    const rival={model:fighterRoster[0], index:1, hp:125, x:1045, y:floor, vy:0, face:-1};
    const fighters=[caster,rival];
    let hazards=[{type:'wetChild',owner:0,x:1014,y:floor,life:.01,ritual},
      {type:'wetChild',owner:0,x:1054,y:floor,life:.03,wait:.2,ritual}];
    const hidden=fighterFrame(caster)===null&&!hurtboxInBand(caster,530,600,floor-180,floor+5);
    flyHazards(.02,[]);
    const first=[ritual.remaining,ritual.lastX,Boolean(caster.wetRitual)];
    flyHazards(.02,[]);
    const last=[ritual.remaining,ritual.lastX,hazards.length];
    returnFromWetRitual(caster,rival);
    const gap=standingBodyGap(caster,rival);
    const clear=Math.abs(rival.x-caster.x-gap)<.001;
    JSON.stringify([hidden,first,last,[clear,caster.face,caster.wetRitual,caster.wetReturnAt]]);
  `, context)
  assert.deepEqual(JSON.parse(result), [true, [1, 1014, true], [0, 1054, 0], [true, 1, null, 1]])
})

test('the wet anchor tracks the cast spot and only fast movement escapes its grab', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime, fighters, hazards;
    const arenaBounds={left:0,right:1420},stageBounds={left:44,right:1376},effects=[];
    const playSound=()=>{},showLines=()=>{};
    const shushun=fighterRoster.find(fighter=>fighter.id==='shushun');
    const tanya=fighterRoster.find(fighter=>fighter.id==='tanya');
    const make=(model,index,x,face)=>({model,index,x,y:floor,face,hp:125,vy:0,airX:0,airTime:0,
      flash:0,stun:0,downed:0,landing:0,knock:0,stride:0,stamina:200,staminaRegenAt:0,
      cooldowns:new Map(),buffer:[],commands:[]});
    const idle={direction:0,commands:[]};
    const step=1/120;
    function run(action, mirror=false) {
      combatTime=0;
      hazards=[];
      const face=mirror?-1:1;
      const source=make(shushun,0,mirror?1120:300,face);
      const target=make(tanya,1,mirror?520:900,-face);
      fighters=[source,target];
      const origin=target.x;
      const keys=['down','back','lowKick'].map(key=>({key}));
      recordCombatInput(source,{...idle,commands:keys});
      startBufferedStrike(source,target);
      const strike=source.strike;
      let entry;
      for (let frame=0;frame<180;frame++) {
        combatTime+=step;
        const input={...idle,block:action==='block',run:action==='run',jump:frame===0 && action.startsWith('jump'),
          direction:action==='walk' || action==='jumpAcross' ? face : action==='run' ? -face : 0};
        recordCombatInput(target,input);
        moveFighter(target,source,input,step);
        advanceStrike(source,step);
        strikeHit(source,target);
        if (hazards.length && entry===undefined) entry=hazards[0].start;
        flyHazards(step,[]);
        if (!wetAnklesHeld(target)) continue;
        const heldAt=combatTime;
        const guarded=target.guard;
        while (target.landing>0) {
          combatTime+=step;
          moveFighter(target,source,idle,step);
        }
        const position=target.x;
        const runAndJump={...idle,direction:-face,run:true,jump:true};
        recordCombatInput(target,runAndJump);
        moveFighter(target,source,runAndJump,step);
        const slowed=Math.abs(position-target.x)/(step*target.model.speed);
        const movementBlocked=!target.running && !target.takeoff && !target.jumping && !target.jumpUntil;
        recordCombatInput(target,{...idle,commands:[{key:'highPunch'}]});
        moveFighter(target,source,idle,step);
        const attackWorks=target.strike?.key==='highPunch';
        combatTime=target.wetAnkleUntil;
        flyHazards(step,[]);
        return {held:true,guarded,entry,health:target.hp,stun:target.stun,walked:Math.abs(position-origin)>=120,
          slowed:Math.round(slowed*100),movementBlocked,attackWorks,duration:Math.round((combatTime-heldAt)*100),
          removed:!hazards.length&&!target.wetAnchorMark};
      }
      return {held:false,entry,health:target.hp,cleared:!target.wetAnchorMark,escaped:Math.abs(target.x-origin)>=120,
        cooldown:source.cooldowns.get(strike.ability)};
    }
    function threshold(to, origin=900) {
      const aim={origin,fastOffset:0};
      trackWetAnchorEscape(aim,origin,to);
      return aim.escaped;
    }
    JSON.stringify([run('block'),run('walk'),run('run'),run('jumpAcross',true),run('jumpVertical'),
      threshold(1019),threshold(1020),threshold(1420,1300)]);
  `, context)
  const caught = { held: true, entry: 1492, health: 125, stun: 0, slowed: 10,
    movementBlocked: true, attackWorks: true, duration: 220, removed: true }
  const escaped = { held: false, health: 125, cleared: true, escaped: true, cooldown: 7 }
  assert.deepEqual(JSON.parse(result), [
    { ...caught, guarded: true, walked: false }, { ...caught, guarded: false, walked: true },
    { ...escaped, entry: 1492 }, { ...escaped, entry: -72 }, { ...caught, guarded: false, walked: false },
    false, true, false,
  ])
})

test('only Tanya uses katana moves and Katyukha finishes her new rage combo with threads', () => {
  const context = loadRoster()
  const result = runInContext(`
    JSON.stringify(fighterRoster.map(model => {
      const rage = model.abilities.find(({move}) => move.spawn === 'rage')?.move;
      const finishes = [...model.combos, ...(rage?.combos ?? [])].map(combo => combo.finish);
      return {
        id:model.id, katana:[
          ...model.abilities.map(ability => ability.move), ...finishes
        ].filter(move => move.pose?.startsWith('katana-')).map(move => move.pose),
        threadTrip:finishes.some(move => move.pose === 'anchor' && move.visual === 'thread-trip' && move.knockdown)
      };
    }));
  `, context)
  for (const { id, katana, threadTrip } of JSON.parse(result)) {
    assert.deepEqual(katana, id === 'tanya' ? ['katana-throw', 'katana-slash'] : [])
    assert.equal(threadTrip, id === 'katyukha')
  }
})

test('Tanya’s katana leaves the release hand and travels level to either edge after one contact', () => {
  const context = loadCombat()
  const result = runInContext(`
    const arenaBounds = { left:-1840, right:2940 };
    const effects = [];
    const inArena = x => x >= arenaBounds.left && x <= arenaBounds.right;
    const playSound = () => {};
    const showLines = () => {};
    const model = fighterRoster.find(fighter => fighter.id === 'tanya');
    const ability = model.abilities.find(ability => ability.move.projectileToEdge);
    const { move } = ability;
    let projectiles;
    const target = { crouch:false };
    const fighters = [null, target];
    hurtboxInBand = () => ({x:0,y:0});
    const outcomes = [1,-1].map(face => {
      projectiles = [];
      const fighter = {index:0, model, x:550, y:floor, vy:0, hp:125, face, airTime:0};
      const hits = [];
      const strike = fighter.strike = {move,face,ability,elapsed:move.startup-.001};
      const view = fighterFrame(fighter);
      const blade = heldKatana(view);
      const hand = katanaReleasePoint(fighter);
      strike.elapsed = move.startup;
      abilityEffect(fighter,strike,target);
      const [shot] = projectiles;
      const fromHand = shot.x === hand.x && shot.y === hand.y &&
        Math.abs(shot.x - (view.x + blade.x * face)) < 1e-8 && Math.abs(shot.y - (view.y + blade.y)) < 1e-8;
      const released = heldKatana(fighterFrame(fighter)) === null;
      flyProjectiles(1/120,hits);
      const continued = projectiles.length === 1;
      let level = shot.y === shot.releaseY;
      for (let frame=0; frame<900 && projectiles.length; frame++) {
        flyProjectiles(1/120,hits);
        level &&= shot.y === shot.releaseY;
      }
      return { fromHand, released, continued, hits:hits.length, x:shot.x, level, ended:projectiles.length === 0 };
    });
    JSON.stringify(outcomes);
  `, context)
  assert.deepEqual(JSON.parse(result), [2940, -1840].map(x => ({
    fromHand: true, released: true, continued: true, hits: 1, x, level: true, ended: true,
  })))
})

test('Tanya exposes the blade during the draw and keeps the finish angle during cut recovery', () => {
  const context = loadCombat()
  for (const asset of ['weapon', 'scabbard']) {
    assert.ok(existsSync(new URL('assets/tanya-katana-' + asset + '.webp', gameRoot)))
  }
  const result = runInContext(`
    const model = fighterRoster.find(fighter => fighter.id === 'tanya');
    const slash = model.combos.find(combo => combo.finish.pose === 'katana-slash');
    const move = {...model.moves.highKick, ...slash.finish, startup:.165};
    const fighter = {index:0, model, x:550.2, y:floor, vy:0, hp:125, face:1, airTime:0};
    const bladeAt = (attack, time) => {
      fighter.strike = {move:attack, face:1, elapsed:time};
      return heldKatana(fighterFrame(fighter));
    };
    const throwing = model.abilities.find(ability => ability.move.projectileToEdge).move;
    const [grip, draw, windup, release] = [.1, .40, .65, .999].map(t=>bladeAt(throwing, throwing.startup*t));
    const angles = Array.from({length:11}, (_, index) => bladeAt(move, move.startup + move.active * index / 10).angle);
    const recoveryAt = part => bladeAt(move, move.startup + move.active + move.recovery * part);
    JSON.stringify({draw:grip.exposed===0 && draw.exposed>0 && draw.exposed<1 && windup.exposed===1,
      release:Math.abs(release.angle)<.01 && bladeAt(throwing, throwing.startup)===null,
      swing:angles.every((angle,index)=>!index || angle>=angles[index-1]) && angles.at(-1)-angles[0]>.5,
      settles:recoveryAt(.05).angle===recoveryAt(.70).angle && recoveryAt(.70).angle<.1,
      stows:recoveryAt(.9).exposed===0});
  `, context)
  assert.deepEqual(JSON.parse(result), {draw:true, release:true, swing:true, settles:true, stows:true})
})

test('one dive command starts a vault on the floor and a stronger dive at the jump apex', () => {
  const context = loadCombat()
  const result = runInContext(`
    const combatTime = 10;
    const model = fighterRoster.find(fighter => fighter.id === 'shushun');
    const playSound=()=>{};
    const ability = model.abilities.find(({move}) => move.swampDive);
    JSON.stringify([0,179].map(height=>{
      const fighter = { index:0, model, face:1, y:floor-height, vy:0, jumping:height>0, buffer:[], commands:[], cooldowns:new Map() };
      recordCombatInput(fighter, {commands:ability.input.map(key => ({key}))});
      startBufferedStrike(fighter);
      return [fighter.strike?.ability === ability && fighter.airSpent && fighter.jumping,
        fighter.strike?.move.diveImpact,Math.sign(fighter.vy)];
    }));
  `, context)
  assert.deepEqual(JSON.parse(result), [[true,0,-1], [true,5,1]])
})

test('resizing clamps the drop anchors, including the prone target and the last grip', () => {
  const context = loadCombat()
  const result = runInContext(`
    const arenaBounds = {left:0, right:1100};
    const stageBounds = {left:44, right:1056};
    const target = {model:fighterRoster[0]};
    const room = proneHalfWidth(target.model) + 10;
    const checks = [-1,1].map(face => {
      const edge = face > 0 ? 1056 : 44;
      const excess = face * 1046;
      activeThrow = {hit:{target}, swampDive:true, sourceX:edge+excess-face*120,
        targetX:edge+excess, restX:edge+excess-face*12, lastGripX:edge+excess-face*68};
      resizeGrapple(-excess);
      const grab = activeThrow;
      return {source:grab.sourceX===edge-face*120, target:grab.targetX===edge,
        grip:grab.lastGripX===edge-face*68, rest:grab.restX>=room && grab.restX<=1100-room};
    });
    JSON.stringify(checks);
  `, context)
  assert.deepEqual(JSON.parse(result), Array.from({length:2}, () => ({source:true, target:true, grip:true, rest:true})))
})

test('the bot predicts the engine’s close reach and ignores a katana after its first contact', () => {
  const context = loadCombat()
  const adapter = new URL('../public/games/meh-na-meh/bots/browser-adapter.js', import.meta.url)
  runInContext(`const balanceStep = 1/60;\n${readFileSync(adapter, 'utf8')}`, context)
  const result = runInContext(`
    const combatTime = 0;
    const stageBounds = {left:44, right:1056};
    const hazards = [];
    const model = fighterRoster[0];
    const idle = {model, y:floor, vy:0, knock:0, airX:0, takeoff:0, backstep:0, downed:0,
      airTime:0, landing:0, stride:0, walking:false};
    const actor = {...idle, index:0, x:350, face:1};
    const rival = {...idle, index:1, x:520, face:-1};
    const move = model.moves.lowPunch;
    const strike = {move, face:1, elapsed:0};
    groundSilhouetteGap = () => 170;
    hurtbox = body => ({left:body.x-80, solidLeft:body.x-22, right:body.x+22, top:floor-220, bottom:floor});
    hurtboxContact = (mask, attack) => mask.solidLeft<=attack.right && mask.right>=attack.left &&
      mask.top<=attack.bottom && mask.bottom>=attack.top ? {x:mask.solidLeft,y:attack.top} : null;
    const raw = Boolean(hurtboxContact(hurtbox(rival),meleeHitbox(actor,strike)));
    const predicted = botContactTime(actor,strike,botTargetForecast(rival,false)) !== null;
    const katana = fighterRoster.find(profile => profile.id==='tanya').abilities.find(({move})=>move.projectileToEdge).move;
    const shot = {owner:0,x:360,y:floor-179,face:1,end:1100,move:katana};
    const projectiles = [shot];
    const live = botThreats(rival,actor)?.token === shot;
    shot.touched = true;
    const spent = botThreats(rival,actor);
    JSON.stringify({raw,predicted,live,spent});
  `, context)
  assert.deepEqual(JSON.parse(result), {raw:false, predicted:true, live:true, spent:null})
})

test('rage shout disorients across the arena and only damages or pushes near the caster', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 10;
    let hitStop = 0;
    const canvas = { width: 1100 };
    const stageBounds = { left: 44, right: 1056 };
    const effects = [];
    const playSound = () => {};
    const playFighterReaction = () => {};
    const showLines = () => {};
    const [, shushun, katyukha] = fighterRoster;
    const ability = katyukha.abilities.find(({ move }) => move.spawn === 'rage');
    const { move } = ability;
    battleTelemetry.enabled = true;
    battleTelemetry.beginMatch({ fighters: [katyukha.id, shushun.id] }, true);

    function activateAt(offset, y = floor, hp = 125, sourceX = 550) {
      const kat = { index: 0, model: katyukha, rageMove: move, rageUntil: 0, rageCharge: 34,
        x: sourceX, y: floor, face: 1, vy: 0, hp: 125, cooldowns: new Map() };
      const ongoing = { elapsed: .04 };
      const pressure = { hits: 2, time: combatTime };
      const target = { index: 1, model: shushun, x: kat.x + offset, y, vy: y === floor ? 0 : -20,
        face: -1, hp, knock: 0, stun: 0, downed: 0, guard: true, strike: ongoing, pressure,
        buffer: [], commands: [] };
      battleTelemetry.beginRound(1, [kat, target], {}, true, canvas.width);
      startStrike(kat, move, { ability });
      advanceStrike(kat, move.startup - .001);
      const early = Boolean(strikeHit(kat, target)) || rageActive(kat);
      advanceStrike(kat, .002);
      const hit = strikeHit(kat, target);
      if (hit) applyHit(hit);
      const again = Boolean(strikeHit(kat, target));
      const stats = battleTelemetry.round.sides[0].attacks['ability:back+down+highPunch'];
      battleTelemetry.finishRound([kat, target], 'test');
      return { early, rage: rageActive(kat), hp: target.hp, push: Math.round(target.knock / pushImpulsePerUnit), stun: target.stun, downed: target.downed,
        interrupted: !target.strike && !target.guard && combatControlState(target) === 'lightDisorientation',
        again, hitStop, damage: stats.damage,
        reconciled: battleTelemetry.snapshot([kat, target]).matches[0].rounds.at(-1).hpReconciled };
    }

    const range = 120;
    const cases = {
      startup: move.startup,
      near: activateAt(range),
      behind: activateAt(-range),
      far: activateAt(range + 1),
      above: activateAt(70, floor - 32),
      lastHp: activateAt(70, floor, 1),
      fractionalHp: activateAt(70, floor, .4),
      atWall: activateAt(range, floor, 125, stageBounds.right - range - 12)
    };
    canvas.width = 1920;
    stageBounds.right = 1876;
    cases.wide = activateAt(1770, floor, 125, 60);
    JSON.stringify(cases);
  `, context)
  const { startup, near, behind, far, above, lastHp, fractionalHp, atWall, wide } = JSON.parse(result)
  assert.ok(startup < .1)
  const state = {
    early: false, rage: true, hp: 124.1, push: 300, stun: .35, downed: 0,
    interrupted: true, again: false, hitStop: 0, damage: .9, reconciled: true,
  }
  assert.deepEqual(near, state)
  assert.deepEqual(behind, { ...state, push: -300 })
  for (const distant of [far, above, wide]) assert.deepEqual(distant, { ...state, hp: 125, push: 0, damage: 0 })
  assert.deepEqual(lastHp, { ...state, hp: 1, damage: 0 })
  assert.deepEqual(fractionalHp, { ...state, hp: .4, damage: 0 })
  assert.deepEqual(atWall, { ...state, push: 12 })
})

test('rage changes Katyukha’s stance and attacks and uses a separate sprite for each headbutt phase', () => {
  const context = loadCombat()
  const result = runInContext(`
    let combatTime = 0;
    const model = fighterRoster.find(fighter => fighter.id === 'katyukha');
    const rageMove = model.abilities.find(ability => ability.move.spawn === 'rage').move;
    const fighter = { model, rageMove, rageUntil: 0, x: 400, y: floor, vy: 0, face: 1, hp: 125 };
    const prefix = 'assets/katyukha-heavy-';
    const pose = () => fighterFrame(fighter).frame.src.slice(prefix.length, -5);
    const poses = [pose()];
    fighter.strike = { move: rageMove, elapsed: rageMove.startup, face: 1 };
    poses.push(pose());
    fighter.strike = null;
    fighter.rageUntil = 4;
    poses.push(pose());
    fighter.crouch = true;
    poses.push(pose());
    fighter.crouch = false;
    fighter.strike = { move: model.moves.lowPunch, elapsed: model.moves.lowPunch.startup, face: 1 };
    poses.push(pose());
    const move = rageMove.headbutt;
    for (const elapsed of [move.startup / 2, move.startup, move.startup + move.active]) {
      fighter.strike = { move, elapsed, face: -1 };
      poses.push(pose());
    }
    fighter.strike = null;
    combatTime = 4;
    poses.push(pose());
    JSON.stringify(poses);
  `, context)
  assert.deepEqual(JSON.parse(result), [
    'idle', 'rage-shout', 'rage-idle', 'rage-guard', 'rage-body-punch', 'headbutt-windup', 'headbutt', 'headbutt-recover', 'idle',
  ])
})

test('roster navigation reaches every fighter without selecting the reserved center', () => {
  const context = loadRoster()
  const result = runInContext(`
    (() => {
      const reached = new Set([0]);
      const pending = [0];
      while (pending.length) {
        const slot = pending.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = nextRosterSlot(slot, dx, dy);
          if (!reached.has(next)) { reached.add(next); pending.push(next); }
        }
      }
      return { slots: [...reached].sort(), center: rosterGrid[1][2], left: nextRosterSlot(5, -1, 0) };
    })()
  `, context)
  assert.deepEqual(Array.from(result.slots), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(result.center, 'secret')
  assert.equal(result.left, 4)
})

test('only registered pre-fight secret codes change match rules', () => {
  const context = loadRoster()
  assert.equal(runInContext('versusCodeSymbols.length', context), 10)
  assert.equal(runInContext('new Set(versusCodeSymbols).size', context), 10)
  assert.equal(runInContext('versusCodeRule([0,0,0,0,0,0])', context), null)
  assert.equal(runInContext('versusCodeRule([1,2,3,3,2,1]).withoutTimer', context), true)
  assert.equal(runInContext('versusCodeRule([1,2,3,3,2,0])', context), null)
  assert.equal(runInContext('versusCodeRule([4,5,6,7,8,9])', context), null)
})

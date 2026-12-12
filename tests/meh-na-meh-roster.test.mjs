import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const gameRoot = new URL('../public/games/meh-na-meh/', import.meta.url)
const read = path => readFileSync(new URL(path, gameRoot), 'utf8')
const scripts = [...read('index.html').matchAll(/<script defer src="([^"]+)"/g)].map(([, path]) => path)

function loadRoster(before = 'game.js') {
  const context = createContext({
    Image: class { naturalWidth = 100; naturalHeight = 100 },
    matchMedia: () => ({ matches: false }),
  })
  for (const script of scripts.slice(0, scripts.indexOf(before))) {
    runInContext(read(script), context, { filename: script })
  }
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

test('every fighter from the game entry point has loadable art and a finisher renderer', () => {
  const context = loadRoster()
  const roster = runInContext('fighterRoster', context)
  const fighterSprites = runInContext('fighterSprites', context)
  const finishers = runInContext('finishers', context)
  const profiles = scripts.filter(path => path.startsWith('fighters/'))
  assert.ok(roster.length >= 2)
  assert.equal(roster.length, profiles.length)
  for (const [index, fighter] of roster.entries()) {
    assert.equal(profiles[index], 'fighters/' + fighter.id + '.js')
    const sprites = fighterSprites.get(fighter.id)
    const portrait = 'assets/' + (fighter.art ?? fighter.id) + '-portrait.webp'
    for (const path of [portrait, ...Object.values(sprites).map(sprite => sprite.src)]) {
      assert.ok(existsSync(new URL(path, gameRoot)), 'Missing sprite: ' + path)
    }
    const finisher = finishers[fighter.id]
    assert.equal(typeof finisher.draw, 'function', fighter.id)
    assert.equal(finisher.name, fighter.finisher.name)
    for (const ability of fighter.abilities) {
      if (ability.onlyAgainst) assert.ok(roster.some(other => other.id === ability.onlyAgainst))
    }
  }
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
      const other = { model: standard, x: 400 + face * (move.reach + standard.width * .79 + 1), y: floor, vy: 0 };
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

test('invalid limb lengths and unregistered grab poses are rejected before adding a fighter', () => {
  const context = loadRoster('graphics.js')
  const count = runInContext('fighterRoster.length', context)
  for (const [field, value] of [
    ['armLengthCm', 'NaN'],
    ['legLengthCm', 'Infinity'],
    ['armLengthCm', '0'],
    ['legLengthCm', '-1'],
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
    const fighter = {model:fighterRoster[0], hp:125, x:400, y:floor, vy:0, face:1};
    const move = fighter.model.moves.highPunch;
    startStrike(fighter, move);
    for (const elapsed of [0, move.startup - .001, move.startup, move.startup + move.active,
      move.startup + move.active + move.recovery * .98]) {
      fighter.strike.elapsed = elapsed;
      drawFighter(canvas, fighter, false);
    }
    JSON.stringify(seen);
  `, context)
  assert.deepEqual(JSON.parse(frames), [
    'assets/nikitos-idle.webp',
    'assets/nikitos-block-stand.webp',
    'assets/nikitos-jab.webp',
    'assets/nikitos-block-stand.webp',
    'assets/nikitos-idle.webp',
  ])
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
  assert.deepEqual(JSON.parse(result), [true, .073, 100, 100])
})

test('a missed contact reports horizontal distance or height from the actual hitbox', () => {
  const context = loadCombat()
  const results = runInContext(`
    const model = fighterRoster[0];
    const fighter = {model, x:400, y:floor, face:1};
    const other = {model, x:525, y:floor, vy:0};
    const move = normalMoves.highPunch;
    const misses = [];
    for (const x of [525, 470]) {
      other.x = x;
      other.y = x === 525 ? floor : floor - 145;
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
      roll:1, airTime:(2 * model.jump / gravity) * .32 };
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
  assert.deepEqual(JSON.parse(results), {pose:'assets/nikitos-tuck.webp', angle:true, middle:true, hitsInCorners:0})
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
    const b = {index:1, model:fighterRoster[1], x:1090, hp:2, y:floor, vy:0, buffer:[], guard:true, face:-1};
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
  assert.deepEqual(round.contacts.map(({ damage, hpRemoved }) => [damage, hpRemoved]), [[1, 1], [1, 1], [15, 0]])
  assert.equal(round.sides[1].healed, 15)
  assert.equal(round.sides[1].control.totalSeconds, .16)
  assert.equal(round.sides[1].control.longestSeconds, .16)
  assert.equal(round.sides[1].control.cornerSeconds, .16)
  assert.equal(round.hitStopSeconds, .05)
  assert.deepEqual(round.sides[0].attacks['ability:test'], {
    label: 'Test', attempts: 1, hitAttempts: 1, blockedAttempts: 1, hits: 2, blocks: 1, damage: 17, hpRemoved: 2,
  })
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
  assert.deepEqual(JSON.parse(result), [[63, 1, 0, 0, 0], [true, 0, 0], null, true])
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
    const charged = kat.rageCharge;
    abilityEffect(kat, {move:rageMove, ability:{name:'Rage'}, face:1});
    const duration = kat.rageUntil - combatTime;
    applyHit({target:other, source:kat, move:{damage:15, force:0, seriesDamageLimit:16}, face:1});
    const capped = 125 - other.hp;
    applyHit({target:kat, source:other, move, face:-1});
    const whileActive = kat.rageCharge;
    combatTime = kat.rageUntil;
    applyHit({target:other, source:kat, move:{damage:10, force:0}, face:1});
    JSON.stringify([afterBlock, charged, Math.round(duration * 1000), capped, whileActive, 125 - capped - other.hp]);
  `, context)
  assert.deepEqual(JSON.parse(result), [0, 34, 4000, 16, 0, 10])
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
    { hp: 113, stun: .21, state: 'lightDisorientation', breakout: false, ...standing },
    { hp: 125, stun: .078, state: 'blockStun', breakout: false, ...standing },
    { hp: 113, stun: .073, state: 'lightDisorientation', breakout: true, ...standing },
    { hp: 125, stun: 0, state: null, breakout: false, ...standing },
  ])
})

test('rage starts quickly and its shout pushes only a close grounded rival without interrupting them', () => {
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
        face: -1, hp, knock: 0, stun: 0, downed: 0, guard: true, strike: ongoing, pressure };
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
        canAttack: target.strike === ongoing && target.pressure === pressure, again, hitStop, damage: stats.damage,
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
      atWall: activateAt(range, floor, 125, stageBounds.right - range - 12)
    };
    canvas.width = 1920;
    stageBounds.right = 1876;
    cases.wide = activateAt(range, floor, 125, 700);
    JSON.stringify(cases);
  `, context)
  const { startup, near, behind, far, above, lastHp, atWall, wide } = JSON.parse(result)
  assert.ok(startup < .1)
  const state = {
    early: false, rage: true, hp: 124, push: 300, stun: 0, downed: 0,
    canAttack: true, again: false, hitStop: 0, damage: 1, reconciled: true,
  }
  assert.deepEqual(near, state)
  assert.deepEqual(behind, { ...state, push: -300 })
  for (const miss of [far, above]) assert.deepEqual(miss, { ...state, hp: 125, push: 0, damage: 0 })
  assert.deepEqual(lastHp, { ...state, hp: 1, damage: 0 })
  assert.deepEqual(atWall, { ...state, push: 12 })
  assert.deepEqual(wide, state)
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

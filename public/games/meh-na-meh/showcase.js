'use strict';

// The browser adapter emits ordinary gamepad inputs at 60 Hz.
const balanceStep = 1 / 60;
const balanceButtons = Object.fromEntries(attackButtons.map(button => [button.id, button.pad]));
function balanceSchedule(pilot, frame, keys, spacing) {
  keys.forEach((key, index) => pilot.keys.push({ key, frame: frame + index * spacing }));
}

function balancePad(pilot, buttons = [], directions = {}) {
  const previous = pilot.previous;
  pilot.previous = { buttons, directions };
  return {
    buttons, directions,
    tap: key => Boolean(buttons[key] && !previous?.buttons[key]),
    directionTap: key => Boolean(directions[key] && !previous?.directions[key])
  };
}

function demoPad(pilot, actor, key) {
  const buttons = [];
  const directions = {};
  if (key === 'forward' || key === 'back' || key === 'backHighKick') {
    directions[(key === 'forward') === (actor.face > 0) ? 'right' : 'left'] = true;
  }
  if (key === 'up' || key === 'down') directions[key] = true;
  if (key === 'backHighKick') buttons[xbox.y] = true;
  if (key === 'headbutt') buttons[xbox.rt] = true;
  if (key === 'throw') buttons[xbox.lt] = true;
  if (balanceButtons[key] !== undefined) buttons[balanceButtons[key]] = true;
  return balancePad(pilot, buttons, directions);
}

function demoPlan(model) {
  const rage = model.abilities.find(ability => ability.move.spawn === 'rage')?.move;
  const abilities = model.abilities.map(ability => ({ type: 'ability', ...ability, ability }));
  if (rage?.headbutt) abilities.push({ type: 'ability', name: 'Удар головой', input: ['headbutt'], rageOnly: true });
  const combos = [...model.combos, ...(rage?.combos ?? []).map(combo => ({ ...combo, rageOnly: true }))];
  return [
    { type: 'spar', name: 'Поединок' },
    ...abilities,
    ...combos.map(combo => ({ type: 'combo', ...combo })),
    ...finisherOptions(model).map(script => ({ type: 'finish', ...script }))
  ];
}

let demoBots;
function loadDemoBots() {
  if (demoBots) return demoBots;
  demoBots = Promise.all(['controller', 'browser-adapter'].map(name => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'bots/' + name + '.js?v=20261225-10';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  }))).catch(error => {
    demoBots = null;
    throw error;
  });
  return demoBots;
}

function startShowcase() {
  if (showcase || screen !== 'menu') return;
  if (navigator.userActivation?.hasBeenActive) unlockSound();
  clearGameKeys();
  const saved = { lineup, lineupVariants, arenaSlot, matchWithoutTimer };
  const panels = document.createElement('div');
  const curtain = document.createElement('div');
  curtain.className = 'demo-cut';
  view.stage.append(curtain);
  panels.className = 'demo-caption';
  const label = document.createElement('strong');
  const controls = document.createElement('span');
  controls.textContent = '← →  Боец   ·   ↓  Дальше   ·   Space / Menu  Пауза   ·   Esc / B  Выход';
  panels.append(label, controls);
  view.stage.append(panels);
  view.stage.classList.add('showcase');
  view.action.blur();
  view.veil.hidden = true;
  screen = 'demo';
  matchWithoutTimer = true;
  const plans = fighterRoster.map(demoPlan);
  let chapter = 0, index = 0, clock = 0, frame = 0, command = 0;
  let beat, pilots, pending, loaded = false, waiting = false, done = false;
  let opponent, generation = 0, performed = false, landed = false;

  function stop() {
    generation++;
    panels.remove();
    curtain.remove();
    view.stage.classList.remove('showcase');
    showcase = null;
    ({ lineup, lineupVariants, arenaSlot, matchWithoutTimer } = saved);
    clearGameKeys();
  }

  function pause(value = true) {
    paused = value;
    panels.classList.toggle('paused', paused);
    controls.textContent = paused ? 'Пауза  ·  Space / Menu  Продолжить  ·  Esc / B  Выход' :
      '← →  Боец   ·   ↓  Дальше   ·   Space / Menu  Пауза   ·   Esc / B  Выход';
  }

  async function select(slot, position = 0) {
    const request = ++generation;
    loaded = false;
    curtain.style.opacity = '1';
    chapter = slot;
    index = position;
    beat = plans[chapter][index];
    const model = fighterRoster[chapter];
    if (!index) {
      // These matchups can drop the last link on the opponent's recoil pose.
      const candidates = fighterRoster.filter(fighter => fighter !== model &&
        !(['eluardo', 'shushun'].includes(model.id) && fighter.id === 'katyukha') &&
        !(model.id === 'shushun' && fighter.id === 'sanya'));
      opponent = fighterRoster.indexOf(candidates[Math.floor(Math.random() * candidates.length)]);
    }
    const rival = beat.onlyAgainst ? fighterRoster.findIndex(f => f.id === beat.onlyAgainst) : opponent;
    const pair = [chapter, rival];
    const arena = chapter % arenas.length;
    if (lineup[0] !== chapter || lineup[1] !== rival || !pending) {
      label.textContent = model.name + ' · Загрузка';
      pending = Promise.all([loadDemoBots(), prepareMatchArt(pair, arenas[arena])]);
      try {
        await pending;
      } catch {
        if (request === generation) {
          returnToMainMenu();
          view.description.textContent = 'Не удалось загрузить демонстрацию. Повторите запуск.';
        }
        return;
      }
    }
    if (request !== generation) return;
    lineup = pair;
    lineupVariants = [0, 0];
    arenaSlot = arena;
    releaseUnusedFighterArt(pair);
    resetMatch();
    resetArena();
    screen = 'fight';
    finale = null;
    roundResult = null;
    finishView.panel.hidden = true;
    showCue();
    view.lines.hidden = true;
    view.veil.hidden = true;
    renderArena(arenas[arena]);
    if (arenaTrack.getAttribute('src') !== arenas[arena].music) arenaTrack.src = arenas[arena].music;
    syncTracks();
    const [hero, shadow] = fighters;
    shadow.shadow = true;
    const move = beat.move ?? {};
    const ranged = move.projectile || ['portal','summon','wetBrood','wetAnchor','arthur','kosyakGeyser','anchor','ouroboros'].includes(move.spawn);
    const gap = beat.type === 'spar' ? 320 : move.airOnly ? 123 : ranged ? 230 : bodyGap(hero, shadow);
    hero.x = hero.lastX = baseArenaWidth / 2 - gap / 2;
    shadow.x = shadow.lastX = hero.x + gap;
    if (beat.rageOnly) hero.rageUntil = 5;
    if (move.spawn === 'rage') hero.rageCharge = move.damageThreshold;
    if (beat.furyOnly) hero.bar.furyUntil = 5;
    if (beat.respectRoute) hero.bar.nameUntil = 5;
    if (beat.teaOnly) hero.teaUntil = 5;
    if (beat.potMemoryOnly) hero.potMemoryFollowUntil = 3;
    if (move.beerBurst || move.spawn === 'potMemory') {
      shadow.beer = 80;
      shadow.beerUntil = 6;
    }
    if (move.spawn === 'kosyakShout') shadow.provocationUntil = 2;
    if (beat.type === 'finish') {
      wins[0] = 1;
      revived[1] = true;
      shadow.hp = 5;
    }
    pilots = ['pressure', 'neutral'].map(id => ({ style: {id}, random: Math.random, keys: [] }));
    frame = command = 0;
    performed = landed = waiting = done = false;
    lastHud = '';
    updateHud();
    updateArenaCamera(Infinity);
    label.textContent = model.name + '  /  ' + beat.name;
    loaded = true;
  }
  function advance() {
    if (index + 1 < plans[chapter].length) select(chapter, index + 1);
    else if (chapter + 1 < plans.length) select(chapter + 1);
    else {
      done = true;
      pause();
      label.textContent = 'Демонстрация завершена';
      controls.textContent = 'Space / Menu  Сначала  ·  Esc / B  Выход';
    }
  }

  function step() {
    const [hero, shadow] = fighters;
    const move = beat.move ?? {};
    const spar = beat.type === 'spar';
    const finish = beat.type === 'finish';
    let key, response;
    const first = move.airOnly ? 43 : 7;
    if (move.airOnly && frame === 0) key = 'up';
    if (finish && screen === 'fight' && frame === 8) key = 'highKick';
    if (finish && screen === 'finish' && finale.elapsed > .32 && frame % 4 === 0) key = beat.input[command++];
    if (beat.type === 'combo') {
      if (frame === 7 || hero.strike?.connected && hero.strike.depth === command) key = beat.input[command++];
    } else if (beat.type === 'ability') {
      if (frame >= first && (frame - first) % 4 === 0) key = beat.input[command++];
      if (move.charge && command === beat.input.length && frame < first + 36) key = beat.input.at(-1);
      if (move.spawn === 'potTaunt' && frame === 30) response = 'highPunch';
      if (move.spawn === 'sanyaSmoke' && frame >= 61 && (frame - 61) % 4 === 0) key = ['down','forward','lowPunch'][(frame - 61) / 4];
      if (move.spawn === 'sanyaRewind' && frame >= 48 && (frame - 48) % 4 === 0) key = ['down','forward','lowPunch'][(frame - 48) / 4];
    }
    const pads = spar ? fighters.map((actor, i) => smartBalanceDecide(actor, fighters[1-i], pilots[i], frame)) :
      [demoPad(pilots[0], hero, key), demoPad(pilots[1], shadow, response)];
    if (screen === 'finish' || screen === 'fatality') updateFinish(balanceStep, pads);
    else if (screen === 'fight') tick(balanceStep, pads);
    if (beat.ability && hero.strike?.ability === beat.ability) performed = true;
    if (beat.input?.[0] === 'headbutt' && hero.strike?.key === 'headbutt') performed = true;
    if (beat.type === 'combo' && hero.strike?.connected && hero.strike.depth === beat.input.length) performed = true;
    if (shadow.hp < shadow.maxHealth) landed = true;
    if (finish && finale?.executing && finale.script.name === beat.name) performed = true;
    frame++;
    const duration = spar ? 280 : beat.type === 'combo' ? 45 + beat.input.length * 31 : 158;
    const remaining = finish ? waiting ? 26 - frame : 100 : duration - frame;
    curtain.style.opacity = String(clamp(1 - Math.min(frame, remaining) / 8, 0, 1));
    if (finish && screen === 'match') {
      if (!waiting) {
        waiting = true;
        frame = 0;
      }
      if (frame > 26) advance();
    } else if (finish && frame > 580) advance();
    else if (!finish && (frame >= duration || screen !== 'fight')) advance();
  }

  function navigate(delta) {
    select((chapter + delta + plans.length) % plans.length);
    pause(false);
  }

  function resume() {
    if (done) select(0);
    pause(!paused);
  }

  function update(dt, pads) {
    if (pads.some(pad => pad.tap(xbox.b))) return returnToMainMenu();
    if (pads.some(pad => pad.directionTap('down')) && loaded && !done) advance();
    if (pads.some(pad => pad.tap(xbox.menu))) resume();
    if (pads.some(pad => pad.directionTap('right'))) navigate(1);
    if (pads.some(pad => pad.directionTap('left'))) navigate(-1);
    if (paused || !loaded || document.hidden) return;
    clock += dt;
    while (clock >= balanceStep && loaded && !paused) {
      clock -= balanceStep;
      step();
    }
  }

  function key(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    event.preventDefault();
    if (event.repeat) return true;
    if (event.code === 'Escape') returnToMainMenu();
    else if (needsSoundGesture || audio?.state !== 'running') {
      unlockSound();
      syncTracks();
    }
    if (event.code === 'Space' || event.code === 'Enter') resume();
    if (event.code === 'ArrowRight') navigate(1);
    if (event.code === 'ArrowLeft') navigate(-1);
    if (event.code === 'ArrowDown' && loaded && !done) advance();
    if (event.code === 'KeyF') {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    }
    return true;
  }

  showcase = { update, pause, stop, key, get status() {
    return { chapter, index, frame, loaded, done, performed, landed, beat, opponent };
  } };
  pause(false);
  select(0);
}

view.showcaseStart.addEventListener('click', startShowcase);
if (new URLSearchParams(location.search).has('demo')) {
  dismissOpening();
  startShowcase();
}

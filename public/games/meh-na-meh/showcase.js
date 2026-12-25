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

// Opponent and seed per roster slot. Both bots play the full match under normal combat rules.
const demoMatches = [
  [6, 8969], [5, 1554], [3, 2233], [4, 3134], [8, 4257],
  [7, 5602], [4, 6281], [1, 6886], [6, 16114]
];

function demoRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function demoPilots(seed, shown) {
  return ['pressure', 'neutral'].map((id, i) => ({
    style: { id }, random: demoRandom(seed + i), keys: [], shown: i === 0 ? shown : undefined
  }));
}

function demoInputs(pilots, frame) {
  return fighters.map((actor, i) => {
    if (actor.strike?.ability) pilots[i].shown?.add(actor.strike.ability.name);
    return smartBalanceDecide(actor, fighters[1 - i], pilots[i], frame);
  });
}

let demoBots;
function loadDemoBots() {
  if (demoBots) return demoBots;
  demoBots = Promise.all(['controller', 'browser-adapter'].map(name => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'bots/' + name + '.js?v=20261225-12';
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
  const saved = { lineup, lineupVariants, arenaSlot };
  const panels = document.createElement('div');
  panels.className = 'demo-caption';
  const label = document.createElement('strong');
  const controls = document.createElement('span');
  panels.append(label, controls);
  view.stage.append(panels);
  view.stage.classList.add('showcase');
  view.action.blur();
  view.veil.hidden = true;
  let chapter = 0, generation = 0, clock = 0, frame = 0;
  let pilots, command = 0, loading = false, finishingMove;
  const shown = new Set();

  function stop() {
    generation++;
    panels.remove();
    view.stage.classList.remove('showcase');
    showcase = null;
    resizePresentation(stageSize);
    ({ lineup, lineupVariants, arenaSlot } = saved);
    clearGameKeys();
  }

  function pause(value) {
    paused = value;
    panels.classList.toggle('paused', paused);
    controls.textContent = paused ? 'Пауза  ·  Space / Menu  Продолжить  ·  Esc / B  Выход' :
      '← →  Боец   ·   Space / Menu  Пауза   ·   Esc / B  Выход';
  }

  async function select(slot) {
    const request = ++generation;
    loading = true;
    screen = 'demo';
    chapter = slot;
    view.veil.hidden = true;
    finishView.panel.hidden = true;
    view.lines.hidden = true;
    showCue();
    const model = fighterRoster[chapter];
    label.textContent = model.name + ' · Загрузка';
    const [opponent, seed] = demoMatches[chapter];
    const pair = [chapter, opponent];
    const arena = chapter % arenas.length;
    try {
      await Promise.all([loadDemoBots(), prepareMatchArt(pair, arenas[arena])]);
    } catch {
      if (request === generation) {
        returnToMainMenu();
        view.description.textContent = 'Не удалось загрузить демонстрацию. Повторите запуск.';
      }
      return;
    }
    if (request !== generation) return;
    lineup = pair;
    shown.clear();
    lineupVariants = [0, 0];
    arenaSlot = arena;
    releaseUnusedFighterArt(pair);
    renderArena(arenas[arena]);
    showcase.random = demoRandom(seed + 2);
    startMatch();
    label.textContent = (chapter + 1) + '/' + demoMatches.length + '   ·   ' + model.name + '  /  ' + fighterRoster[opponent].name;
    loading = false;
    clock = 0;
    pause(false);
  }

  function finishers(winner) {
    const options = finisherOptions(winner.model);
    finishingMove = winner.model.id === 'kosyak'
      ? options.find(move => move.animation === 'kosyakKeg')
      : options[Math.floor(Math.random() * options.length)];
    return [finishingMove];
  }

  function step() {
    advanceRoundFlow(balanceStep);
    if (screen === 'intro') {
      if (!pilots || frame) {
        pilots = demoPilots(demoMatches[chapter][1] + roundNumber * 101, shown);
      }
      frame = command = 0;
      tick(balanceStep, pilots.map(pilot => balancePad(pilot)));
    } else if (screen === 'fight') {
      tick(balanceStep, demoInputs(pilots, frame));
      frame++;
    } else if (screen === 'finish' || screen === 'fatality') {
      const key = screen === 'finish' && finale.elapsed > .38 && frame % 4 === 0 ? finishingMove.input[command++] : undefined;
      const pads = fighters.map((actor, i) => demoPad(pilots[i], actor, i === finale.winner ? key : undefined));
      updateFinish(balanceStep, pads);
      frame++;
    } else if (screen === 'match' && roundResult.elapsed >= 2.4) {
      select((chapter + 1) % demoMatches.length);
    }
  }

  function navigate(delta) {
    select((chapter + delta + demoMatches.length) % demoMatches.length);
  }

  function update(dt, pads) {
    if (pads.some(pad => pad.tap(xbox.b))) return returnToMainMenu();
    if (pads.some(pad => pad.tap(xbox.menu))) pause(!paused);
    if (pads.some(pad => pad.directionTap('right'))) navigate(1);
    if (pads.some(pad => pad.directionTap('left'))) navigate(-1);
    if (paused || loading || document.hidden) return;
    clock += dt;
    while (clock >= balanceStep && !loading) {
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
    if (event.code === 'Space' || event.code === 'Enter') pause(!paused);
    if (event.code === 'ArrowRight') navigate(1);
    if (event.code === 'ArrowLeft') navigate(-1);
    if (event.code === 'KeyF') {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    }
    return true;
  }

  showcase = { update, stop, key, finishers };
  resizePresentation(stageSize);
  select(0);
}

view.showcaseStart.addEventListener('click', startShowcase);
if (new URLSearchParams(location.search).has('demo')) {
  dismissOpening();
  startShowcase();
}

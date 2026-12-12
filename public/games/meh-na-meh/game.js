'use strict';

const canvas = document.querySelector('#arena');
const context = canvas.getContext('2d');
const baseArenaWidth = canvas.width;
const arenaMargin = 44;
const arenaBounds = { left: 0, right: baseArenaWidth };
const stageBounds = { left: arenaMargin, right: baseArenaWidth - arenaMargin };
const floor = 422;
const roundLength = 60;
const roundTarget = 2;
const maxHealth = 125;
const openingDuration = 3.25;
const finishWindow = 5.5;
const rosterColumns = 3;
const arenas = [
  { id: 'kvartira', name: 'Квартира', music: 'assets/kvartirny-shum.wav', snow: false },
  { id: 'lesopunkt', name: 'Лесопункт', music: 'assets/lesopunkt-boy.wav', snow: true }
];
const roundTiming = { settle: .44, hold: 2.45, fadeIn: .28, fadeOut: .36 };
const keymap = [
  { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], down: ['KeyS'], highPunch: ['KeyJ'], lowPunch: ['KeyK'], highKick: ['KeyL'], lowKick: ['KeyU'],
    block: ['KeyI'], run: ['KeyE'], backstep: ['KeyQ'], throw: ['KeyO'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], down: ['ArrowDown'], highPunch: ['Numpad1', 'Comma'], lowPunch: ['Numpad2', 'Period'],
    highKick: ['Numpad3', 'Slash'], lowKick: ['Numpad4', 'Semicolon'], block: ['Numpad0', 'ShiftRight'],
    run: ['NumpadAdd', 'BracketRight'], backstep: ['NumpadSubtract', 'BracketLeft'], throw: ['NumpadEnter', 'Quote'] }
];
const gameKeys = new Set([...keymap.flatMap(map => Object.values(map).flat()), 'Enter', 'Escape']);
const heldKeys = new Set();
const tappedKeys = new Set();
const crouchedAttackKeys = new Set();
const padSlots = [null, null];
const previousPads = new Map();
const element = id => document.getElementById(id);
const view = {
  stage: canvas.parentElement, arenaName: element('arena-name'),
  opening: element('opening'), skipOpening: element('opening-skip'),
  veil: element('veil'), subtitle: element('subtitle'), title: element('title'), description: element('description'),
  action: element('action'), cue: element('cue'), timer: element('timer'), round: element('round'), wash: element('round-wash'),
  pads: element('padStatus'), sound: element('sound'), fullscreen: element('fullscreen'),
  names: [element('name1'), element('name2')], lines: element('duel-lines'),
  life: [element('life1'), element('life2')], wins: [element('wins1'), element('wins2')],
  hp: [element('hp1'), element('hp2')], stamina: [element('stamina1'), element('stamina2')],
  guarding: [element('guard1'), element('guard2')]
};
const finishView = {
  panel: element('finish-prompt'), title: element('finish-title'), name: element('finish-name'),
  inputs: element('finish-inputs'), pad: element('finish-pad'), keys: element('finish-keyboard'), clock: element('finish-clock')
};
const rosterView = {
  panel: element('roster'), tiles: element('roster-tiles'), players: [...document.querySelectorAll('.roster-player')],
  arena: element('roster-arena'), arenaName: element('roster-arena-name'),
  fight: element('roster-fight'), back: element('roster-back'), change: element('change-fighters'), status: element('roster-status')
};
const guide = {
  dialog: element('move-guide'), open: element('open-guide'), close: element('close-guide'),
  tabs: element('guide-tabs'), legend: element('guide-legend'), content: element('guide-content'),
  sections: element('guide-sections'), slot: 0, section: 0
};
const settings = {
  dialog: element('settings-dialog'), open: element('open-settings'), close: element('close-settings'),
  mainMenu: element('main-menu'), status: element('display-status'), shortcut: element('open-settings').querySelector('kbd')
};
const settingsOptions = [...settings.dialog.querySelectorAll('button')];
const mainMenuTitle = [...view.title.childNodes];
const guideCategories = ['Особые', '2 удара', '3–4 удара', '5 ударов'];
const selectionTrack = new Audio('assets/vybor-boytsov.wav');
selectionTrack.loop = true;
selectionTrack.volume = .43;
selectionTrack.preload = 'none';
const arenaTrack = new Audio(arenas[0].music);
arenaTrack.loop = true;
arenaTrack.volume = 0;
arenaTrack.preload = 'none';

let fighters;
let projectiles;
let hazards;
let effects;
let screen = 'opening';
let openingLeft = openingDuration;
let paused = false;
let lineup = [0, 1];
let arenaSlot = 0;
let rosterArena = arenaSlot;
let rosterReturn = 'menu';
let rosterCursor = [...lineup];
let rosterReady = [false, false];
let rosterFocus = 0;
let revived = [false, false];
let wins = [0, 0];
let roundNumber = 1;
let remaining = roundLength;
let countdown = 0;
let roundResult = null;
let finale = null;
let roundFade = null;
let fightCue = 0;
let hitStop = 0;
let lineTime = 0;
let shake = 0;
let combatTime = 0;
let lastFrame = 0;
let lastHud = '';
let audio;
let muted = false;
let needsSoundGesture = false;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const inArena = x => x >= arenaBounds.left && x <= arenaBounds.right;
const has = (keys, list) => list.some(code => keys.has(code));
const grounded = fighter => fighter.y >= floor && fighter.vy >= 0;
const activeFight = () => !roundFade && (screen === 'intro' || screen === 'fight');
const dialogOpen = () => settings.dialog.open || guide.dialog.open;
const arenaScreens = new Set(['intro', 'fight', 'between', 'transition', 'finish', 'fatality', 'match']);

function resizeArena({ width, height }) {
  if (!width || !height) return;
  const arenaWidth = clamp(Math.ceil(width * canvas.height / height), baseArenaWidth, 8192);
  if (arenaWidth === canvas.width) return;

  canvas.width = arenaWidth;
  arenaBounds.left = (baseArenaWidth - arenaWidth) / 2;
  arenaBounds.right = arenaBounds.left + arenaWidth;
  stageBounds.left = arenaBounds.left + arenaMargin;
  stageBounds.right = arenaBounds.right - arenaMargin;

  const [first, second] = fighters;
  const shift = clamp(0, stageBounds.left - Math.min(first.x, second.x),
    stageBounds.right - Math.max(first.x, second.x));
  for (const fighter of fighters) {
    fighter.x = clamp(fighter.x + shift, stageBounds.left, stageBounds.right);
  }
}

function resetArena() {
  fighters = lineup.map((slot, index) => ({
    model: fighterRoster[slot], index, hp: maxHealth, x: baseArenaWidth * (index ? .72 : .28), y: floor, face: index ? -1 : 1,
    vy: 0, airX: 0, airTime: 0, airSpent: false, roll: 0, jumpUntil: 0, jumpDirection: 0,
    takeoff: 0, jumping: false, landing: 0, downed: 0, reaction: null, guardStun: false,
    knock: 0, stun: 0, flash: 0, stride: 0,
    crouch: false, guard: false, walking: false, strike: null, buffer: [], commands: [], cooldowns: new Map(),
    stamina: mobilityMax, staminaRegenAt: 0, running: false, exhausted: false,
    backstepUntil: 0, backstep: 0, throwUntil: 0, escapeUntil: 0, pressure: null
  }));
  projectiles = [];
  hazards = [];
  effects = [];
  combatTime = 0;
  remaining = roundLength;
  hitStop = 0;
  fightCue = 0;
  lineTime = 0;
  shake = 0;
  view.lines.hidden = true;
  lastHud = '';
  updateHud();
}

function updateHud() {
  const timer = Math.ceil(remaining);
  const snapshot = [timer, roundNumber, ...wins, ...fighters.flatMap(fighter => [
    fighter.hp, Math.round(fighter.stamina), fighter.guard ? (fighter.crouch ? 2 : 1) : 0
  ])].join(' ');
  if (snapshot === lastHud) return;
  lastHud = snapshot;
  view.timer.textContent = timer;
  view.round.textContent = 'Раунд ' + roundNumber;
  for (const [index, fighter] of fighters.entries()) {
    view.names[index].textContent = fighter.model.name;
    view.life[index].style.setProperty('--life', fighter.hp / maxHealth);
    view.life[index].setAttribute('aria-valuenow', fighter.hp);
    view.hp[index].textContent = fighter.hp + ' / ' + maxHealth;
    view.stamina[index].style.setProperty('--stamina', fighter.stamina / mobilityMax);
    view.stamina[index].setAttribute('aria-valuenow', Math.round(fighter.stamina));
    view.guarding[index].hidden = !fighter.guard;
    view.guarding[index].textContent = fighter.crouch ? 'Нижний блок' : 'Блок';
    view.wins[index].setAttribute('aria-label', 'Побед в раундах: ' + wins[index]);
    Array.from(view.wins[index].children).forEach((pip, slot) => pip.classList.toggle('won', slot < wins[index]));
  }
}

function overlay(subtitle, title, description, button) {
  view.subtitle.textContent = subtitle;
  view.title.textContent = title;
  view.description.textContent = description;
  view.action.textContent = button;
  rosterView.change.hidden = screen !== 'match';
  view.veil.hidden = false;
}

function showCue(text = '') {
  view.cue.textContent = text;
  view.cue.hidden = !text;
}

function showLines(entries, duration) {
  view.lines.replaceChildren(...entries.map(([index, text]) => {
    const line = document.createElement('p');
    line.className = index ? 'second' : 'first';
    line.textContent = text;
    return line;
  }));
  view.lines.hidden = !entries.length;
  lineTime = duration;
}

function startRound() {
  resetArena();
  finale = null;
  finishView.panel.hidden = true;
  roundResult = null;
  screen = 'intro';
  countdown = roundNumber === 1 ? 1.65 : 1.12;
  paused = false;
  view.veil.hidden = true;
  showCue('Раунд ' + roundNumber);
  if (roundNumber === 1) showLines(fighters.map(({index, model}) => [index, model.line]), countdown);
  playSound('bell');
  syncTracks();
}

function resetMatch() {
  wins = [0, 0];
  revived = [false, false];
  roundNumber = 1;
  roundFade = null;
  view.wash.style.opacity = '0';
}

function startMatch() {
  const music = arenas[arenaSlot].music;
  if (arenaTrack.getAttribute('src') !== music) {
    arenaTrack.src = music;
    arenaTrack.volume = 0;
  }
  resetMatch();
  startRound();
}

function endRound() {
  view.lines.hidden = true;
  const [first, second] = fighters;
  const winner = first.hp === second.hp ? null : first.hp > second.hp ? first : second;
  if (winner) wins[winner.index]++;
  const champion = winner && wins[winner.index] === roundTarget;
  for (const fighter of fighters) {
    fighter.strike = null;
    fighter.guard = false;
    fighter.walking = false;
  }
  updateHud();
  if (champion && remaining > 0 && !fighters[1 - winner.index].hp) {
    startFinishWindow(winner);
    return;
  }
  showRoundResult(winner, champion, !remaining ? 'Время вышло' : 'Нокаут');
}

function showRoundResult(winner, champion, cause) {
  screen = champion ? 'match' : 'between';
  const summary = wins.join(' : ');
  const landingTime = Math.max(...fighters.map(fighter => {
    if (grounded(fighter)) return 0;
    return (Math.sqrt(fighter.vy ** 2 + 2 * gravity * Math.max(0, floor - fighter.y)) - fighter.vy) / gravity;
  }));
  view.veil.hidden = true;
  showCue(cause);
  roundResult = {
    elapsed: 0, settle: finale?.executing ? .29 : clamp(landingTime + .075, roundTiming.settle, .84), cause, summary,
    title: champion ? winner.model.name + ' победил' : winner ? winner.model.name + ' берёт раунд' : 'Ничья'
  };
  playSound(champion ? 'victory' : 'ko');
}

function startFinishWindow(winner) {
  const loser = fighters[1 - winner.index];
  winner.face = loser.x >= winner.x ? 1 : -1;
  loser.face = -winner.face;
  for (const fighter of fighters) {
    fighter.y = floor;
    fighter.vy = 0;
    fighter.airX = 0;
    fighter.knock = 0;
    fighter.downed = 0;
    fighter.crouch = false;
  }
  projectiles = [];
  hazards = [];
  effects = [];
  finale = { winner: winner.index, face: winner.face, script: finishers[winner.model.id],
    elapsed: 0, progress: 0, executing: false };
  screen = 'finish';
  view.veil.hidden = true;
  showCue();
  finishView.title.textContent = 'Добивай!';
  finishView.name.textContent = (winner.index + 1) + 'P · ' + finale.script.name;
  finishView.clock.max = finishWindow;
  finishView.clock.value = finishWindow;
  finishView.panel.hidden = false;
  finishView.panel.classList.remove('executing');
  finishView.inputs.hidden = false;
  renderFinishKeys(winner);
  playSound('finishReady');
}

function renderFinishKeys(fighter) {
  const forward = fighter.face > 0 ? 'right' : 'left';
  const back = fighter.face > 0 ? 'left' : 'right';
  finishView.pad.replaceChildren();
  finishView.keys.replaceChildren();
  for (const command of finale.script.input) {
    const attack = attackButtons.find(button => button.id === command);
    const direction = command === 'forward' ? forward : command === 'back' ? back : 'down';
    const pad = document.createElement('kbd');
    pad.textContent = attack?.padLabel ?? { left: '←', right: '→', down: '↓' }[direction];
    if (attack) {
      pad.className = 'xbox-key';
      pad.dataset.button = attack.padLabel;
    }
    const keyboard = document.createElement('kbd');
    const code = keymap[fighter.index][attack?.id ?? direction][0];
    keyboard.textContent = ({ ArrowLeft: '←', ArrowRight: '→', ArrowDown: '↓' })[code] ??
      code.replace('Key', '').replace('Numpad', 'Num ');
    finishView.pad.append(pad);
    finishView.keys.append(keyboard);
  }
}

function closeFinish() {
  const winner = fighters[finale.winner];
  const completed = finale.executing;
  if (!completed) finale = null;
  finishView.panel.hidden = true;
  showRoundResult(winner, true, completed ? 'Добивание' : 'Нокаут');
}

function updateFinish(dt, pads) {
  const previous = finale.elapsed;
  finale.elapsed += dt;
  if (finale.executing) {
    for (const [phase, sound] of finale.script.beats) {
      const time = phase * finale.script.duration;
      if (previous < time && finale.elapsed >= time) playSound(sound);
    }
    if (finale.elapsed >= finale.script.duration) closeFinish();
    return;
  }
  const pad = pads[finale.winner];
  finishView.clock.value = Math.max(0, finishWindow - finale.elapsed);
  if (finale.elapsed >= finishWindow || tappedKeys.has('Enter') || tappedKeys.has('Escape') || pad.tap(xbox.menu)) {
    closeFinish();
    return;
  }
  const input = finale.script.input;
  for (const { key } of inputFor(fighters[finale.winner], pad).commands) {
    finale.progress = key === input[finale.progress] ? finale.progress + 1 : Number(key === input[0]);
    if (finale.progress !== input.length) continue;
    screen = 'fatality';
    finale.executing = true;
    finale.elapsed = 0;
    finishView.title.textContent = 'Фаталити';
    finishView.name.textContent = finale.script.name;
    finishView.panel.classList.add('executing');
    finishView.inputs.hidden = true;
    playSound('finishStrike');
    return;
  }
  for (const row of [finishView.pad, finishView.keys]) {
    for (const [index, key] of [...row.children].entries()) key.classList.toggle('entered', index < finale.progress);
  }
}

function beginRoundChange() {
  screen = 'transition';
  roundFade = { elapsed: 0, reset: false };
  view.veil.hidden = true;
  showCue();
}

function advanceRoundFlow(dt) {
  if (roundFade) {
    roundFade.elapsed += dt;
    if (!roundFade.reset && roundFade.elapsed >= roundTiming.fadeIn) {
      roundFade.reset = true;
      roundNumber++;
      startRound();
    }
    const progress = roundFade.elapsed < roundTiming.fadeIn ? roundFade.elapsed / roundTiming.fadeIn :
      1 - (roundFade.elapsed - roundTiming.fadeIn) / roundTiming.fadeOut;
    const fade = clamp(progress, 0, 1);
    view.wash.style.opacity = String(fade * fade * (3 - 2 * fade) * .96);
    if (!fade && roundFade.reset) roundFade = null;
    return;
  }
  if (!roundResult || (screen !== 'between' && screen !== 'match')) return;
  const previous = roundResult.elapsed;
  roundResult.elapsed += dt;
  if (previous < roundResult.settle) {
    for (const fighter of fighters) {
      integrateAir(fighter, dt);
      fighter.x = clamp(fighter.x + fighter.knock * dt, stageBounds.left, stageBounds.right);
      fighter.knock *= Math.exp(-10 * dt);
      fighter.flash = Math.max(0, fighter.flash - dt);
    }
    effects = effects.filter(effect => (effect.life -= dt) > 0);
    shake = Math.max(0, shake - dt * 32);
    if (roundResult.elapsed >= roundResult.settle) {
      const final = screen === 'match';
      const heading = finale?.executing ? 'Фаталити · ' + finale.script.name : 'Матч окончен';
      showCue();
      overlay(final ? heading : roundResult.cause, roundResult.title,
        'Счёт ' + roundResult.summary, final ? 'Реванш' : 'Следующий раунд');
    }
  }
  if (screen === 'between' && roundResult.elapsed >= roundTiming.hold) beginRoundChange();
}

function togglePause() {
  if (!activeFight()) return;
  paused = !paused;
  if (paused) {
    view.cue.hidden = true;
    view.lines.hidden = true;
    overlay('Бой на паузе', 'Передышка', 'Раунд ' + roundNumber, 'Продолжить');
  } else {
    view.veil.hidden = true;
    view.cue.hidden = !view.cue.textContent;
    view.lines.hidden = lineTime <= 0;
  }
}

function activate() {
  unlockSound();
  view.action.blur();
  if (roundFade || (roundResult && roundResult.elapsed < roundResult.settle)) return;
  if (screen === 'opening') dismissOpening();
  else if (screen === 'menu') openRoster();
  else if (paused) togglePause();
  else if (screen === 'between') beginRoundChange();
  else if (activeFight()) togglePause();
  else startMatch();
}

function dismissOpening() {
  if (screen !== 'opening') return;
  const focusMenu = document.activeElement === document.body || view.opening.contains(document.activeElement);
  screen = 'menu';
  view.opening.hidden = true;
  view.veil.inert = false;
  if (focusMenu) view.action.focus({ preventScroll: true });
}

function returnToMainMenu() {
  settings.dialog.close();
  clearGameKeys();
  dismissOpening();
  screen = 'menu';
  paused = false;
  finale = null;
  roundResult = null;
  finishView.panel.hidden = true;
  resetMatch();
  resetArena();
  showRoster(false);
  showCue();
  overlay('Сямгинский файтинг', '', 'Двое на одном экране. Бой до двух побед.', 'Выбрать бойцов');
  view.title.replaceChildren(...mainMenuTitle);
  view.action.focus({ preventScroll: true });
  syncTracks();
}

function syncTracks() {
  for (const [track, playing] of [[selectionTrack, screen === 'roster'], [arenaTrack, arenaScreens.has(screen)]]) {
    if (!playing || muted) track.pause();
    else if (track.paused) track.play().then(() => {
      needsSoundGesture = false;
      view.sound.querySelector('span').textContent = 'вкл';
    }).catch(error => {
      if (error.name !== 'NotAllowedError' || muted) return;
      needsSoundGesture = true;
      view.sound.querySelector('span').textContent = 'включить';
    });
  }
}

function updateArenaVolume(dt) {
  const target = paused || dialogOpen() ? .075 : screen === 'match' ? .115 :
    screen === 'finish' || screen === 'fatality' ? .14 :
    roundFade || screen === 'between' ? .19 : screen === 'intro' ? .25 : .37;
  const difference = target - arenaTrack.volume;
  if (Math.abs(difference) > .001) arenaTrack.volume += difference * Math.min(1, dt * 6);
}

function showRoster(open) {
  rosterView.panel.hidden = !open;
  view.stage.classList.toggle('selecting', open);
  renderArena(arenas[open ? rosterArena : arenaSlot]);
  syncTracks();
}

function renderArena(arena) {
  view.stage.dataset.arena = arena.id;
  view.stage.style.setProperty('--arena-background', 'url("assets/' + arena.id + '.webp")');
  view.stage.setAttribute('aria-label', 'Арена «' + arena.name + '»');
  view.arenaName.textContent = arena.name;
  rosterView.arenaName.textContent = arena.name;
}

function stepArena(direction) {
  rosterArena = (rosterArena + direction + arenas.length) % arenas.length;
  renderArena(arenas[rosterArena]);
  playSound('pick');
}

function openRoster() {
  rosterReturn = screen;
  screen = 'roster';
  rosterArena = arenaSlot;
  rosterCursor = [...lineup];
  rosterReady = [false, false];
  rosterFocus = 0;
  view.veil.hidden = true;
  showRoster(true);
  renderRoster();
}

function leaveRoster() {
  screen = rosterReturn;
  showRoster(false);
  view.veil.hidden = false;
  view.action.focus();
}

function fightWithSelection() {
  if (!rosterReady.every(Boolean)) return;
  lineup = [...rosterCursor];
  arenaSlot = rosterArena;
  startMatch();
  showRoster(false);
  rosterView.fight.blur();
}

function renderRoster() {
  for (const [index, card] of rosterView.players.entries()) {
    const fighter = fighterRoster[rosterCursor[index]];
    const portrait = card.querySelector('img');
    const source = portraitPath(fighter);
    if (portrait.getAttribute('src') !== source) portrait.src = source;
    card.querySelector('h3').textContent = fighter.name;
    card.querySelector('.roster-lore').textContent = fighter.lore;
    card.querySelector('.roster-special').textContent = fighter.specialName;
    card.dataset.focused = rosterFocus === index;
    const button = card.querySelector('.roster-ready');
    button.setAttribute('aria-pressed', String(rosterReady[index]));
    button.textContent = rosterReady[index] ? 'Выбран' : 'Готов';
  }
  for (const [slot, tile] of [...rosterView.tiles.children].entries()) {
    const first = rosterCursor[0] === slot;
    const second = rosterCursor[1] === slot;
    tile.dataset.first = first;
    tile.dataset.second = second;
    tile.querySelector('.pick-first').hidden = !first;
    tile.querySelector('.pick-second').hidden = !second;
  }
  const ready = rosterReady.every(Boolean);
  rosterView.fight.disabled = !ready;
  rosterView.status.textContent = ready ? 'Оба готовы. Нажмите Menu на Xbox или Enter.' :
    'Портреты для игрока ' + (rosterFocus + 1) + '. Подтвердите выбор каждого бойца.';
}

const portraitPath = model => 'assets/' + (model.art ?? model.id) + '-portrait.webp';

function populateGuide() {
  for (const [slot, fighter] of fighterRoster.entries()) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'secondary';
    tab.textContent = fighter.name;
    tab.addEventListener('click', () => renderGuide(slot));
    guide.tabs.append(tab);
  }
  for (const [index, button] of attackButtons.entries()) {
    const item = document.createElement('p');
    const term = document.createElement('strong');
    const xboxKey = document.createElement('kbd');
    xboxKey.className = 'xbox-key';
    xboxKey.dataset.button = button.padLabel;
    xboxKey.textContent = button.padLabel;
    term.textContent = ' ' + button.name;
    item.append(xboxKey, term, document.createElement('br'));
    for (const label of [keymap[0][button.id][0].slice(3), 'Num ' + (index + 1)]) {
      const key = document.createElement('kbd');
      key.textContent = label;
      item.append(key, ' ');
    }
    guide.legend.append(item);
  }
  for (const [section, label] of guideCategories.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = label;
    button.addEventListener('click', () => renderGuide(guide.slot, section));
    guide.sections.append(button);
  }
}

function renderGuide(slot, category = guide.section) {
  guide.slot = slot;
  guide.section = category;
  const fighter = fighterRoster[slot];
  [...guide.tabs.children].forEach((tab, index) => tab.setAttribute('aria-pressed', String(slot === index)));
  [...guide.sections.children].forEach((tab, index) => tab.setAttribute('aria-pressed', String(category === index)));
  const profile = document.createElement('div');
  profile.className = 'guide-profile';
  const portrait = new Image();
  portrait.src = portraitPath(fighter);
  portrait.alt = fighter.name;
  const details = document.createElement('div');
  const measurements = document.createElement('p');
  measurements.textContent = fighter.heightCm + ' см · ' + fighter.weightKg + ' кг';
  const lore = document.createElement('p');
  lore.textContent = fighter.lore;
  const style = document.createElement('p');
  style.textContent = fighter.style;
  details.append(measurements, lore, style);
  profile.append(portrait, details);
  const lists = document.createElement('div');
  const skills = [
    ['Особые приёмы', fighter.abilities],
    ['Добивание', [finishers[fighter.id]]],
    ...(fighter.reviveHealth ? [['Способность', [{ name: 'Артефакт возрождения',
      description: 'Один раз за матч возвращает ' + fighter.reviveHealth + ' HP после смертельного удара.' }]]] : [])
  ];
  const groups = category ? [[guideCategories[category], fighter.combos.filter(({input}) =>
    category === 1 ? input.length === 2 : category === 2 ? input.length === 3 || input.length === 4 : input.length === 5)]] : skills;
  for (const [heading, entries] of groups) {
    const section = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = heading;
    const list = document.createElement('dl');
    for (const { name, input, description } of entries) {
      const term = document.createElement('dt');
      term.textContent = name;
      if (input) {
        const sequence = document.createElement('span');
        sequence.className = 'guide-input';
        for (const [index, command] of input.entries()) {
          if (index) sequence.append('›');
          const key = document.createElement('kbd');
          const button = attackButtons.find(option => option.id === command);
          if (button) {
            key.textContent = button.padLabel;
            key.className = 'xbox-key';
            key.dataset.button = button.padLabel;
          } else key.textContent = { down: '↓', forward: 'Вперёд', back: 'Назад', risingHook: '↓, ↑' }[command];
          sequence.append(key);
        }
        term.append(sequence);
      }
      const detail = document.createElement('dd');
      detail.textContent = description;
      list.append(term, detail);
    }
    section.append(title, list);
    lists.append(section);
  }
  guide.content.replaceChildren(profile, lists);
  guide.dialog.scrollTop = 0;
}

function stepGuide(direction) {
  const count = fighterRoster.length;
  renderGuide((guide.slot + direction + count) % count);
}

function toggleGuide() {
  if (guide.dialog.open) {
    guide.dialog.close();
    return;
  }
  if (settings.dialog.open) settings.dialog.close();
  clearGameKeys();
  renderGuide(screen === 'roster' ? rosterCursor[rosterFocus] : lineup[0], 0);
  guide.dialog.showModal();
}

function openSettings() {
  clearGameKeys();
  settings.status.textContent = '';
  settings.dialog.showModal();
}

function updateSettings(pads) {
  const activeOption = settingsOptions.indexOf(document.activeElement);
  if (pads.some(pad => pad.tap(xbox.b) || pad.tap(xbox.menu))) {
    settings.dialog.close();
  } else if (pads.some(pad => pad.tap(xbox.view))) {
    toggleGuide();
  } else if (pads.some(pad => pad.tap(xbox.a))) {
    settingsOptions[activeOption]?.click();
  } else {
    const direction = Number(pads.some(pad => pad.directionTap('down'))) -
      Number(pads.some(pad => pad.directionTap('up')));
    if (!direction) return;
    settingsOptions[(activeOption + direction + settingsOptions.length) % settingsOptions.length].focus();
  }
}

function pickFighter(index, slot) {
  if (rosterReady[index] || rosterCursor[index] === slot) return;
  rosterCursor[index] = slot;
  rosterFocus = index;
  playSound('pick');
  renderRoster();
}

function setRosterReady(index, ready) {
  if (rosterReady[index] === ready) return;
  rosterReady[index] = ready;
  rosterFocus = ready && !rosterReady[1 - index] ? 1 - index : index;
  playSound(ready ? 'lock' : 'pick');
  renderRoster();
}

function stepRoster(index, dx, dy) {
  if ((!dx && !dy) || rosterReady[index]) return;
  const slot = rosterCursor[index];
  const rowCount = Math.ceil(fighterRoster.length / rosterColumns);
  const row = (Math.floor(slot / rosterColumns) + dy + rowCount) % rowCount;
  const rowStart = row * rosterColumns;
  const width = Math.min(rosterColumns, fighterRoster.length - rowStart);
  const column = Math.min(slot % rosterColumns, width - 1);
  pickFighter(index, rowStart + (column + dx + width) % width);
}

function updateRoster(pads) {
  if (tappedKeys.has('Escape')) {
    leaveRoster();
    return;
  }
  if (tappedKeys.has('Enter') || pads.some(pad => pad.tap(xbox.menu))) {
    if (rosterReady.every(Boolean)) fightWithSelection();
    else if (tappedKeys.has('Enter')) setRosterReady(rosterFocus, true);
    return;
  }
  const previousArena = pads.some(pad => pad.tap(xbox.lb));
  const nextArena = pads.some(pad => pad.tap(xbox.rb));
  if (previousArena !== nextArena) stepArena(Number(nextArena) - Number(previousArena));
  for (const [index, pad] of pads.entries()) {
    const map = keymap[index];
    const left = has(tappedKeys, map.left) || pad.directionTap('left');
    const right = has(tappedKeys, map.right) || pad.directionTap('right');
    const up = has(tappedKeys, map.jump) || pad.directionTap('up');
    const down = has(tappedKeys, map.down) || pad.directionTap('down');
    stepRoster(index, Number(right) - Number(left), Number(down) - Number(up));
    if (has(tappedKeys, map.highPunch) || pad.tap(xbox.a)) setRosterReady(index, true);
    if (has(tappedKeys, map.lowPunch) || pad.tap(xbox.b)) setRosterReady(index, false);
  }
}

function samplePads() {
  const connected = Array.from(navigator.getGamepads?.() ?? []).filter(pad => pad?.connected);
  const current = new Map(connected.map(pad => [pad.index, pad]));
  for (let index = 0; index < padSlots.length; index++) {
    if (!current.has(padSlots[index])) padSlots[index] = null;
  }
  for (const pad of connected) {
    const free = padSlots.indexOf(null);
    if (free !== -1 && !padSlots.includes(pad.index)) padSlots[free] = pad.index;
  }
  const result = padSlots.map(index => {
    const pad = current.get(index);
    const buttons = Array.from(pad?.buttons ?? [], button => button.pressed || button.value > .45);
    const x = pad?.axes[0] ?? 0;
    const y = pad?.axes[1] ?? 0;
    const previous = previousPads.get(index);
    const axes = { left: -x, right: x, up: -y, down: y };
    const directions = Object.fromEntries(Object.entries(axes).map(([name, value]) => [
      name, Boolean(buttons[xbox[name]]) || value >= (previous?.directions[name] ? .32 : .54)
    ]));
    if (pad) previousPads.set(index, { buttons, directions });
    return { buttons, directions, directionTap: name => directions[name] && !previous?.directions[name],
      tap: button => buttons[button] && !previous?.buttons[button] };
  });
  for (const index of previousPads.keys()) if (!current.has(index)) previousPads.delete(index);
  const label = padSlots.filter(index => index !== null).length + ' / 2';
  if (view.pads.textContent !== label) view.pads.textContent = label;
  return result;
}

function inputFor(fighter, pad) {
  const map = keymap[fighter.index];
  const jumping = has(tappedKeys, map.jump) || pad.directionTap('up');
  const left = has(heldKeys, map.left) || (jumping && has(tappedKeys, map.left)) || pad.directions.left;
  const right = has(heldKeys, map.right) || (jumping && has(tappedKeys, map.right)) || pad.directions.right;
  const down = has(heldKeys, map.down) || pad.directions.down;
  const forward = fighter.face > 0 ? 'right' : 'left';
  const commands = [];
  for (const code of tappedKeys) {
    const direction = ['down', 'jump', 'left', 'right'].find(key => map[key].includes(code));
    if (direction) commands.push({ key: direction === 'jump' ? 'up' :
      direction === 'down' ? 'down' : direction === forward ? 'forward' : 'back' });
    const button = attackButtons.find(({id}) => map[id].includes(code));
    if (button) commands.push({ key: button.id, down: crouchedAttackKeys.has(code) });
  }
  if (pad.directionTap('down')) commands.push({ key: 'down' });
  if (pad.directionTap('left')) commands.push({ key: forward === 'left' ? 'forward' : 'back' });
  if (pad.directionTap('right')) commands.push({ key: forward === 'right' ? 'forward' : 'back' });
  if (pad.directionTap('up')) commands.push({ key: 'up' });
  for (const { id, pad: button } of attackButtons) {
    if (pad.tap(button) && !commands.some(command => command.key === id)) commands.push({ key: id, down });
  }
  return {
    direction: Number(Boolean(right)) - Number(Boolean(left)), jump: jumping, down, commands,
    block: has(heldKeys, map.block) || pad.buttons[xbox.rt],
    run: has(heldKeys, map.run) || pad.buttons[xbox.rb],
    backstep: has(tappedKeys, map.backstep) || pad.tap(xbox.lb),
    throw: has(tappedKeys, map.throw) || pad.tap(xbox.lt)
  };
}

function tick(dt, pads) {
  if (roundFade) return;
  if (lineTime > 0) {
    lineTime -= dt;
    if (lineTime <= 0) view.lines.hidden = true;
  }
  if (screen === 'intro') {
    countdown -= dt;
    if (countdown > 0) return;
    screen = 'fight';
    fightCue = .68;
    showCue('Мех к меху!');
    playSound('bell');
    return;
  }
  if (screen !== 'fight') return;
  const inputs = fighters.map((fighter, index) => inputFor(fighter, pads[index]));
  combatTime += dt;
  for (const [index, fighter] of fighters.entries()) recordCombatInput(fighter, inputs[index]);
  effects = effects.filter(effect => (effect.life -= dt) > 0);
  shake = Math.max(0, shake - dt * 35);
  if (hitStop > 0) {
    hitStop -= dt;
    return;
  }
  if (fightCue > 0) {
    fightCue -= dt;
    if (fightCue <= 0) showCue();
  }
  remaining = Math.max(0, remaining - dt);
  const steps = Math.max(1, Math.ceil(dt * 120));
  const step = dt / steps;
  for (let frame = 0; frame < steps; frame++) {
    for (const [index, fighter] of fighters.entries()) {
      moveFighter(fighter, fighters[1 - index], inputs[index], step);
    }
    separateFighters();
    const hits = fighters.map((fighter, index) => strikeHit(fighter, fighters[1 - index], step)).filter(Boolean);
    flyProjectiles(step, hits);
    flyHazards(step, hits);
    hits.forEach(applyHit);
    if (hitStop > 0 || fighters.some(fighter => !fighter.hp)) break;
  }
  updateHud();
  if (!remaining || fighters.some(fighter => !fighter.hp)) endRound();
}

function unlockSound() {
  if (muted || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    audio = null;
  }
}

const soundProfiles = {
  light: [167, 66, .10, 'triangle', .17], heavy: [103, 37, .21, 'sawtooth', .12],
  block: [388, 184, .11, 'square', .058], blockLow: [248, 116, .11, 'square', .066],
  jump: [115, 245, .10, 'triangle', .055], land: [95, 56, .11, 'triangle', .083],
  launcher: [228, 47, .24, 'sawtooth', .117], trip: [193, 81, .13, 'triangle', .19],
  fall: [103, 32, .19, 'triangle', .20],
  hiccup: [510, 86, .20, 'sawtooth', .088], hiccupLow: [290, 67, .23, 'triangle', .16], mire: [162, 46, .32, 'triangle', .17],
  serpent: [88, 189, .53, 'sawtooth', .07], serpentFire: [470, 72, .31, 'sawtooth', .14], dash: [172, 91, .095, 'triangle', .08],
  anchor: [475, 126, .26, 'triangle', .115], arthur: [236, 490, .21, 'sine', .11], verdict: [259, 103, .14, 'triangle', .13],
  catdash: [178, 80, .115, 'triangle', .089], catswipe: [657, 256, .12, 'triangle', .11],
  catleap: [361, 641, .17, 'sine', .095], catroll: [210, 77, .16, 'triangle', .12],
  shag: [204, 73, .22, 'triangle', .13], rule: [423, 252, .19, 'sawtooth', .082],
  stone: [320, 171, .26, 'sine', .11], rift: [143, 49, .24, 'sawtooth', .10],
  stageFeedback: [169, 570, .235, 'sawtooth', .096], micLift: [258, 131, .13, 'triangle', .13],
  blink: [577, 156, .19, 'triangle', .10],
  finishReady: [128, 83, .46, 'triangle', .19], finishStrike: [306, 73, .48, 'sawtooth', .12],
  revive: [140, 470, .58, 'triangle', .14], bell: [688, 610, .28, 'sine', .15],
  pick: [428, 474, .075, 'sine', .14], lock: [394, 628, .14, 'triangle', .13],
  ko: [290, 67, .58, 'triangle', .20], victory: [261, 392, .67, 'sine', .21]
};

function playSound(name) {
  if (muted || audio?.state !== 'running') return;
  const [start, end, duration, waveform, level] = soundProfiles[name];
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const volume = audio.createGain();
  osc.type = waveform;
  osc.frequency.setValueAtTime(start, now);
  osc.frequency.exponentialRampToValueAtTime(end, now + duration);
  volume.gain.setValueAtTime(.001, now);
  volume.gain.linearRampToValueAtTime(level, now + .012);
  volume.gain.exponentialRampToValueAtTime(.001, now + duration);
  osc.connect(volume).connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function playFighterReaction(fighter, kind, depth) {
  if (muted || audio?.state !== 'running') return;
  const now = audio.currentTime;
  const takingFlight = kind === 'launch';
  const grabbed = kind === 'grabbed';
  const duration = takingFlight || grabbed ? .29 : kind === 'trip' ? .18 : .12;
  const basePitch = { nikitos: 123, shushun: 92, katyukha: 172, tanya: 149, lyokha: 196, sanya: 135 };
  const pitch = (basePitch[fighter.model.id] ?? 115) + depth * 6 + (grabbed ? 67 : takingFlight ? 23 : 0);
  const voice = audio.createOscillator();
  const grit = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const envelope = audio.createGain();
  voice.type = 'sawtooth';
  grit.type = 'triangle';
  voice.frequency.setValueAtTime(pitch, now);
  voice.frequency.linearRampToValueAtTime(pitch * 1.13, now + duration * .23);
  voice.frequency.exponentialRampToValueAtTime(pitch * .56, now + duration);
  grit.frequency.setValueAtTime(pitch * 1.96, now);
  grit.frequency.exponentialRampToValueAtTime(pitch * 1.02, now + duration);
  filter.type = 'bandpass';
  filter.Q.value = 1.15;
  filter.frequency.setValueAtTime(takingFlight ? 850 : 620, now);
  filter.frequency.exponentialRampToValueAtTime(330, now + duration);
  envelope.gain.setValueAtTime(.001, now);
  envelope.gain.exponentialRampToValueAtTime(takingFlight ? .35 : .26, now + .025);
  envelope.gain.exponentialRampToValueAtTime(.001, now + duration);
  voice.connect(filter);
  grit.connect(filter);
  filter.connect(envelope).connect(audio.destination);
  voice.onended = () => {
    voice.disconnect();
    grit.disconnect();
    filter.disconnect();
    envelope.disconnect();
  };
  voice.start(now);
  grit.start(now);
  voice.stop(now + duration);
  grit.stop(now + duration);
}

function frame(stamp) {
  const dt = lastFrame ? clamp((stamp - lastFrame) / 1000, 0, .04) : 0;
  lastFrame = stamp;
  const pads = samplePads();
  const gamepadMenu = pads.some(pad => pad.tap(xbox.menu) || (!view.veil.hidden && pad.tap(xbox.a)));
  const settingsShortcut = paused || screen === 'menu' || screen === 'roster';
  if (settings.shortcut.hidden === settingsShortcut) settings.shortcut.hidden = !settingsShortcut;
  if (!dialogOpen() && !paused) advanceRoundFlow(dt);
  if (settings.dialog.open) {
    updateSettings(pads);
  } else if (screen === 'opening') {
    openingLeft -= dt;
    if (openingLeft <= 0 || tappedKeys.has('Enter') || tappedKeys.has('Escape') ||
      pads.some(pad => pad.tap(xbox.a) || pad.tap(xbox.menu))) dismissOpening();
  } else if (guide.dialog.open) {
    if (pads.some(pad => pad.tap(xbox.view) || pad.tap(xbox.b))) guide.dialog.close();
    else if (pads.some(pad => pad.directionTap('left'))) stepGuide(-1);
    else if (pads.some(pad => pad.directionTap('right'))) stepGuide(1);
    else if (pads.some(pad => pad.tap(xbox.lb))) renderGuide(guide.slot, (guide.section + 3) % guideCategories.length);
    else if (pads.some(pad => pad.tap(xbox.rb))) renderGuide(guide.slot, (guide.section + 1) % guideCategories.length);
    else if (pads.some(pad => pad.directions.up)) guide.dialog.scrollTop -= dt * 370;
    else if (pads.some(pad => pad.directions.down)) guide.dialog.scrollTop += dt * 370;
  } else if (pads.some(pad => pad.tap(xbox.view))) toggleGuide();
  else if (settingsShortcut && pads.some(pad => pad.tap(xbox.y))) openSettings();
  else if (screen === 'finish' || screen === 'fatality') updateFinish(dt, pads);
  else if (screen === 'roster') updateRoster(pads);
  else if (tappedKeys.has('Escape') && activeFight()) togglePause();
  else if (tappedKeys.has('Enter') || gamepadMenu) activate();
  else if (!paused) tick(dt, pads);
  updateArenaVolume(dt);
  tappedKeys.clear();
  crouchedAttackKeys.clear();
  const arena = arenas[screen === 'roster' ? rosterArena : arenaSlot];
  drawFight(context, canvas, floor, fighters, projectiles, hazards, effects, stamp / 1000, shake, arena.snow,
    arenaScreens.has(screen) ? finale : null);
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', event => {
  if (event.code === 'F2' && !event.repeat) {
    event.preventDefault();
    if (screen === 'opening') dismissOpening();
    toggleGuide();
    return;
  }
  if (guide.dialog.open) {
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      stepGuide(event.code === 'ArrowLeft' ? -1 : 1);
    }
    return;
  }
  if (settings.dialog.open) return;
  if (!gameKeys.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.code === 'Enter' && event.target instanceof HTMLButtonElement && event.target !== view.action) return;
  event.preventDefault();
  if (!heldKeys.has(event.code)) {
    tappedKeys.add(event.code);
    if (keymap.some(map => has(heldKeys, map.down) && attackButtons.some(({id}) => map[id].includes(event.code)))) {
      crouchedAttackKeys.add(event.code);
    }
  }
  heldKeys.add(event.code);
  if (!event.repeat) {
    unlockSound();
    if (needsSoundGesture) syncTracks();
  }
});
window.addEventListener('keyup', event => heldKeys.delete(event.code));
function clearGameKeys() {
  heldKeys.clear();
  tappedKeys.clear();
  crouchedAttackKeys.clear();
}
window.addEventListener('blur', () => {
  clearGameKeys();
  if (activeFight() && !paused) togglePause();
});
view.action.addEventListener('click', activate);
view.skipOpening.addEventListener('click', () => { unlockSound(); dismissOpening(); });
guide.open.addEventListener('click', toggleGuide);
guide.close.addEventListener('click', () => guide.dialog.close());
settings.open.addEventListener('click', openSettings);
settings.close.addEventListener('click', () => settings.dialog.close());
settings.mainMenu.addEventListener('click', returnToMainMenu);
rosterView.back.addEventListener('click', leaveRoster);
rosterView.change.addEventListener('click', openRoster);
rosterView.fight.addEventListener('click', fightWithSelection);
rosterView.arena.addEventListener('click', () => stepArena(1));
for (const [index, card] of rosterView.players.entries()) {
  card.querySelector('.roster-ready').addEventListener('click', () => setRosterReady(index, !rosterReady[index]));
}
rosterView.tiles.style.setProperty('--roster-columns', rosterColumns);
fighterRoster.forEach((fighter, slot) => {
  const tile = document.createElement('button');
  tile.className = 'roster-tile';
  tile.type = 'button';
  tile.dataset.fighter = fighter.id;
  tile.setAttribute('aria-label', 'Выбрать бойца ' + fighter.name);
  const image = new Image();
  image.src = portraitPath(fighter);
  image.alt = '';
  image.draggable = false;
  const label = document.createElement('span');
  label.className = 'tile-name';
  label.textContent = fighter.name;
  tile.append(image, label);
  for (const [index, role] of ['first', 'second'].entries()) {
    const cursor = document.createElement('span');
    cursor.className = 'pick-' + role;
    cursor.textContent = (index + 1) + 'P';
    tile.append(cursor);
  }
  tile.addEventListener('click', () => pickFighter(rosterFocus, slot));
  rosterView.tiles.append(tile);
});
view.sound.addEventListener('click', () => {
  if (needsSoundGesture && !muted) {
    unlockSound();
    syncTracks();
    return;
  }
  muted = !muted;
  view.sound.setAttribute('aria-pressed', String(!muted));
  view.sound.querySelector('span').textContent = muted ? 'выкл' : 'вкл';
  if (!muted) unlockSound();
  syncTracks();
});
view.fullscreen.addEventListener('click', async () => {
  const exiting = Boolean(document.fullscreenElement);
  if (!exiting && navigator.userActivation?.isActive === false) {
    view.fullscreen.focus();
    settings.status.textContent = 'Чтобы развернуть игру, нажмите Enter на клавиатуре или щёлкните по этой кнопке мышью.';
    return;
  }
  try {
    if (exiting) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    settings.dialog.close();
  } catch {
    settings.status.textContent = exiting ? 'Выйти из полноэкранного режима можно клавишей Esc.' :
      'Браузер не включил полноэкранный режим. На компьютере можно нажать F11.';
  }
});
document.addEventListener('fullscreenchange', () => {
  const fullscreen = Boolean(document.fullscreenElement);
  view.fullscreen.setAttribute('aria-pressed', String(fullscreen));
  view.fullscreen.textContent = fullscreen ? 'Выйти из полноэкранного режима' : 'Во весь экран';
});
view.stage.style.setProperty('--floor-position', (100 * floor / canvas.height) + '%');
populateGuide();
renderArena(arenas[arenaSlot]);
resetArena();
new ResizeObserver(([entry]) => resizeArena(entry.contentRect)).observe(view.stage);
requestAnimationFrame(frame);

'use strict';

const canvas = document.querySelector('#arena');
const context = canvas.getContext('2d');
const baseArenaWidth = arenaViewport.width;
const cameraMargin = 105;
const cameraSeparationPadding = 16;
const arenaBounds = { left: 0, right: baseArenaWidth };
const stageBounds = { left: cameraMargin, right: baseArenaWidth - cameraMargin };
let cameraLeft = arenaBounds.left;
const renderViewport = { ...arenaViewport };
let stageSize = { width: arenaViewport.width, height: arenaViewport.height };
const floor = 422;
const defaultRoundLength = 90;
const roundTarget = 2;
const defaultMaxHealth = 125;
const openingDuration = 3.25;
const finishWindow = 5.5;
const musicExtension = document.createElement('audio').canPlayType('audio/flac') ? '.flac' : '.wav';
const soundtrack = name => 'assets/' + name + musicExtension;
const arenas = [
  { id: 'kvartira', name: 'Квартира', music: soundtrack('kvartirny-shum'), snow: false,
    width: 1875, background: 'kvartira-panorama.webp', backgroundAspect: 2072 / 564, floorPosition: 481 / 564,
    contactShadows: true, healthBonuses: { katyukha: 15 } },
  { id: 'lesopunkt', name: 'Лесопункт', music: soundtrack('lesopunkt-boy'), snow: true, backgroundAspect: 1672 / 941 },
  { id: 'u-reno', name: 'У Renault', music: soundtrack('holodnyy-motor'), snow: true, backgroundAspect: 1672 / 941 },
  { id: 'zimniy-dvor', name: 'Зимний двор', music: soundtrack('dvorovaya-pogonya'), snow: true, backgroundAspect: 1672 / 941 },
  { id: 'love-craft', name: 'Love Craft', music: soundtrack('love-craft-night'), snow: false,
    width: 1875, background: 'love-craft-panorama.webp', backgroundAspect: 2172 / 724 }
];
const roundTiming = { settle: .44, hold: 2.45, fadeIn: .28, fadeOut: .36 };
const keymap = [
  { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], down: ['KeyS'], highPunch: ['KeyJ'], lowPunch: ['KeyK'], highKick: ['KeyL'], lowKick: ['KeyU'],
    block: ['KeyI'], run: ['KeyE'], backstep: ['KeyQ'], throw: ['KeyO'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], down: ['ArrowDown'], highPunch: ['Numpad1', 'Comma'], lowPunch: ['Numpad2', 'Period'],
    highKick: ['Numpad3', 'Slash'], lowKick: ['Numpad4', 'Semicolon'], block: ['Numpad0', 'ShiftRight'],
    run: ['NumpadAdd', 'BracketRight'], backstep: ['NumpadSubtract', 'BracketLeft'], throw: ['NumpadEnter', 'Quote'] }
];
const namedKeys = {
  ArrowLeft: '←', ArrowRight: '→', ArrowDown: '↓', ArrowUp: '↑', ShiftRight: 'Правый Shift',
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', BracketLeft: '[', BracketRight: ']', Quote: "'",
  NumpadAdd: 'Num +', NumpadSubtract: 'Num −'
};
const keyboardKeyLabel = code => namedKeys[code] ?? code.replace(/^Key/, '').replace(/^Numpad/, 'Num ');
const keyboardBindingLabel = (codes, compact) => keyboardKeyLabel(compact ? codes[1] ?? codes[0] : codes[0]);
const padDirectionLabels = { left: '←', right: '→', down: '↓', jump: '↑', forward: 'Вперёд', back: 'Назад' };
const padCombatButtons = { block: 'rt', run: 'rb', backstep: 'lb', throw: 'lt' };
const menuBindings = { pause: ['Esc', 'Menu'], moves: ['F2', 'View'] };
const gameKeys = new Set([...keymap.flatMap(map => Object.values(map).flat()), 'Enter', 'Escape']);
const heldKeys = new Set();
const tappedKeys = new Set();
const crouchedAttackKeys = new Set();
const padSlots = [null, null];
const previousPads = new Map();
const element = id => document.getElementById(id);
const view = {
  stage: canvas.parentElement, panorama: document.querySelector('.arena-panorama'), arenaName: element('arena-name'),
  showcaseStart: element('showcase-start'),
  opening: element('opening'), skipOpening: element('opening-skip'),
  veil: element('veil'), subtitle: element('subtitle'), title: element('title'), description: element('description'),
  action: element('action'), cue: element('cue'), timer: element('timer'), round: element('round'), wash: element('round-wash'),
  pads: element('padStatus'), sound: element('sound'), fullscreen: element('fullscreen'),
  names: [element('name1'), element('name2')], lines: element('duel-lines'),
  life: [element('life1'), element('life2')], wins: [element('wins1'), element('wins2')],
  drunkMeters: [element('drunk1'), element('drunk2')],
  hp: [element('hp1'), element('hp2')], stamina: [element('stamina1'), element('stamina2')],
  guarding: [element('guard1'), element('guard2')], fatigue: [element('fatigue1'), element('fatigue2')],
  perks: [element('perk1'), element('perk2')]
};
const collisionBoxes = element('collision-boxes');
const collisionLegend = element('collision-legend');
const metricsView = {
  panel: element('combat-metrics'), record: element('record-combat'), export: element('export-combat'),
  status: element('combat-report-status'), options: [...document.querySelectorAll('[data-combat-metric]')],
  sides: [...element('combat-metrics').children].map(card => Object.fromEntries(
    [...card.querySelectorAll('[data-metric]')].map(row => [row.dataset.metric, row])))
};
const visibleMetrics = new Set(['damage', 'control']);
let lastMetricsRefresh = -Infinity;
const finishView = {
  panel: element('finish-prompt'), title: element('finish-title'), name: element('finish-name'),
  inputs: element('finish-inputs'), pad: element('finish-pad'), keys: element('finish-keyboard'), clock: element('finish-clock'),
  alternatives: element('finish-alternatives')
};
const rosterView = {
  panel: element('roster'), title: element('roster-title'), tiles: element('roster-tiles'), players: [...document.querySelectorAll('.roster-player')],
  arena: element('roster-arena'), arenaName: element('roster-arena-name'),
  fight: element('roster-fight'), back: element('roster-back'), change: element('change-fighters'), status: element('roster-status')
};
const versusView = {
  panel: element('versus'), title: element('versus-title'), players: [...document.querySelectorAll('[data-versus-player]')],
  arena: element('versus-arena'),
  slots: element('versus-code-slots'), codeStatus: element('versus-code-status'),
  progress: element('versus-progress'), status: element('versus-status')
};
const versusExtraSymbols = createGameImage('assets/versus-symbols-extra.webp');
const versusDuration = 8.5;
const versusPortraitGrace = 2;
const versusRetryDelay = 1.5;
const versusAttempts = 3;
const guidePreferenceKey = 'meh-na-meh.guide';
const guide = {
  dialog: element('move-guide'), open: element('open-guide'), close: element('close-guide'),
  title: element('guide-title'), tabs: element('guide-tabs'), controls: element('guide-controls'),
  padStatus: element('guide-pad-status'), content: element('guide-content'),
  sections: element('guide-sections'), layouts: [...element('guide-layouts').children],
  compactToggle: element('guide-compact'), direction: element('guide-direction'), energy: element('guide-energy'),
  slot: 0, section: 0, settingsBack: false, ...readGuidePreferences()
};
const settings = {
  dialog: element('settings-dialog'), open: element('open-settings'), close: element('close-settings'),
  mainMenu: element('main-menu'), status: element('display-status'), shortcut: element('open-settings').querySelector('kbd'),
  controls: element('open-controls'),
  roundTimes: [...document.querySelectorAll('.round-durations button')], infiniteHealth: element('infinite-health'),
  roundCodeStatus: element('round-code-status')
};
const settingsOptions = [...settings.dialog.querySelectorAll('button')];
const roundTimeOptions = new Map(settings.roundTimes.map(button =>
  [button, button.dataset.seconds === '' ? null : Number(button.dataset.seconds)]));
const roundRulesKey = 'meh-na-meh.round-rules';
let roundRules = readRoundRules();
let matchWithoutTimer = false;
const effectiveRoundRules = () => showcase ? { seconds: defaultRoundLength, invulnerable: false } :
  matchWithoutTimer ? { ...roundRules, seconds: null } : roundRules;
const mainMenuTitle = [...view.title.childNodes];
const guideCategories = ['Особые', '2 удара', '3–4 удара', '5 ударов', 'Управление'];
const controlsSection = guideCategories.length - 1;
const controlGroups = [
  ['Движение', [
    ['Шаг влево', ['left']], ['Шаг вправо', ['right']], ['Прыжок', ['jump']], ['Приседание', ['down']],
    ['Бег к сопернику', ['forward', 'run'], '+'], ['Сальто влево', ['left', 'jump'], '+'], ['Сальто вправо', ['right', 'jump'], '+']
  ]],
  ['Атака', [
    ...attackButtons.map(({id, name}) => [name, [id]]),
    ['Апперкот с приседа', ['down', 'highPunch'], '+'], ['Короткий прямой с приседа', ['down', 'lowPunch'], '+'],
    ['Удар коленом с приседа', ['down', 'highKick'], '+'], ['Подсечка с приседа', ['down', 'lowKick'], '+'],
    ['Подножка', ['back', 'lowKick'], '+']
  ]],
  ['Защита и захват', [
    ['Блок стоя', ['block'], '›', 'Удерживать'], ['Блок в приседе', ['down', 'block'], '+', 'Удерживать'],
    ['Отскок назад', ['backstep']], ['Бросок вблизи', ['throw']]
  ]],
  ['Меню во время боя', [
    ['Пауза', ['pause']], ['Справочник приёмов', ['moves']]
  ]]
];
const selectionTrack = new Audio(soundtrack('vybor-boytsov'));
selectionTrack.loop = true;
selectionTrack.volume = .43;
selectionTrack.preload = 'none';
const versusTrack = new Audio(soundtrack('pered-boem'));
versusTrack.loop = true;
versusTrack.volume = .36;
versusTrack.preload = 'none';
const versusVoice = new Audio(soundtrack('pered-boem-golos'));
versusVoice.volume = .78;
versusVoice.preload = 'none';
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
let showcase = null;
let lineup = [0, 1];
let lineupVariants = [0, 0];
let arenaSlot = 0;
let rosterArena = arenaSlot;
let rosterReturn = 'menu';
let rosterCursor = [...lineup];
let rosterVariants = [...lineupVariants];
let rosterReady = [false, false];
let rosterFocus = 0;
let rosterPreparation = null;
let versusMatch = null;
const selectionScreen = () => screen === 'roster' || screen === 'versus';
const fighterArtPreparations = new Map();
let revived = [false, false];
let wins = [0, 0];
let roundNumber = 1;
let remaining = effectiveRoundRules().seconds ?? Infinity;
let countdown = 0;
let roundResult = null;
let finale = null;
let roundFade = null;
let fightCue = 0;
let hitStop = 0;
let lineTime = 0;
let combatTime = 0;
let lastFrame = 0;
let lastVersusProgress = 0;
const combatClock = createCombatClock(combatStepRate);
let pendingFightInputs = null;
let lastHud = '';
let audio;
let muted = false;
let needsSoundGesture = false;
let showCollisionBoxes = false;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const inArena = x => x >= arenaBounds.left && x <= arenaBounds.right;
const has = (keys, list) => list.some(code => keys.has(code));
const grounded = fighter => fighter.y >= floor && fighter.vy >= 0;
const activeFight = () => !roundFade && (screen === 'intro' || screen === 'fight');
const dialogOpen = () => settings.dialog.open || guide.dialog.open;
const arenaScreens = new Set(['intro', 'fight', 'between', 'transition', 'finish', 'fatality', 'match']);

function configureArenaBounds() {
  const arena = arenas[arenaSlot];
  const width = arenaWorldWidth(arena, arenaViewport.width);
  arenaBounds.left = (baseArenaWidth - width) / 2;
  arenaBounds.right = arenaBounds.left + width;
  stageBounds.left = arenaBounds.left + cameraMargin;
  stageBounds.right = arenaBounds.right - cameraMargin;
  configureViewportSeparation();
}

function configureViewportSeparation() {
  if (arenaBounds.right - arenaBounds.left > renderViewport.width) {
    stageBounds.maxSeparation = Math.min(stageBounds.right - stageBounds.left, renderViewport.width - 2 * cameraMargin - cameraSeparationPadding);
  }
  else delete stageBounds.maxSeparation;
}

function updateArenaCamera(dt, renderFraction = 1) {
  const worldWidth = arenaBounds.right - arenaBounds.left;
  const showingBattle = arenaScreens.has(screen);
  const arena = arenas[selectionScreen() ? rosterArena : arenaSlot];
  if (!showingBattle) cameraLeft = (baseArenaWidth - renderViewport.width) / 2;
  else if (finale?.executing && (screen === 'fatality' || screen === 'match')) {
    finale.center = clamp(finale.center ?? cameraLeft + renderViewport.width / 2,
      arenaBounds.left + renderViewport.width / 2, arenaBounds.right - renderViewport.width / 2);
    cameraLeft = finale.center - renderViewport.width / 2;
  } else {
    const framingReaction = worldWidth > renderViewport.width &&
      fighters.some(fighter => fighter.reaction || fighter.downed || fighter.throwFrame || !fighter.hp);
    const cameraActors = fighters.map(fighter => {
      const x = renderLocomotionX(fighter, renderFraction);
      if (!framingReaction || fighter.wetRitual) return { x };
      const frame = fighterFrame(fighter);
      if (!frame) return { x };
      const mask = spriteSilhouette(frame.frame);
      const body = { ...frame, x: frame.x + x - fighter.x, cos: Math.cos(frame.angle), sin: Math.sin(frame.angle) };
      const bounds = silhouetteRowBounds(body, mask?.bounds ?? { left: 0, right: 1, top: 0, bottom: 1 });
      if (!frame.angle || !mask) return { x, left: bounds.left, right: bounds.right };
      let left = Infinity;
      let right = -Infinity;
      for (const row of mask.rows) {
        const area = silhouetteRowBounds(body, row);
        left = Math.min(left, area.left);
        right = Math.max(right, area.right);
      }
      return { x, left, right };
    });
    cameraLeft = followArenaCamera(arenaBounds, renderViewport.width, cameraActors, cameraLeft, dt, cameraMargin);
  }
  if (!arena.backgroundAspect) return;
  const width = showingBattle ? worldWidth : arenaWorldWidth(arena, arenaViewport.width);
  const center = showingBattle ? (cameraLeft + renderViewport.width / 2 - arenaBounds.left) / width : .5;
  const panorama = fitArenaPanorama(stageSize.width, stageSize.height, width, arena.backgroundAspect, center, renderViewport.width);
  const style = view.panorama.style;
  const size = panorama.width + 'px';
  const position = 'translate3d(' + -panorama.offset + 'px, calc(-1 * var(--floor-position)), 0)';
  if (style.width !== size) style.width = size;
  if (style.transform !== position) style.transform = position;
}

function constrainFighterDistance(previous) {
  if (stageBounds.maxSeparation === undefined) return;
  keepFightersInView(fighters, previous ?? fighters.map(fighter => fighter.x), stageBounds);
}

function resizePresentation({ width, height }) {
  if (!width || !height) return;
  stageSize = { width, height };
  const requiredWidth = fighters?.length === 2 ? Math.abs(fighters[0].x - fighters[1].x) + 2 * cameraMargin + cameraSeparationPadding : 0;
  const previousWidth = renderViewport.width;
  const { displayWidth, displayHeight, renderWidth, renderHeight, viewWidth } =
    fitArenaPresentation(width, height, window.devicePixelRatio || 1, showcase ? baseArenaWidth : requiredWidth);
  renderViewport.width = viewWidth;
  cameraLeft += (previousWidth - viewWidth) / 2;
  configureViewportSeparation();
  view.stage.style.setProperty('--playfield-width', displayWidth + 'px');
  view.stage.style.setProperty('--playfield-height', displayHeight + 'px');
  view.stage.style.setProperty('--hud-scale', Math.max(1, displayWidth / 1280));
  if (canvas.width !== renderWidth || canvas.height !== renderHeight) {
    canvas.width = renderWidth;
    canvas.height = renderHeight;
  }
  const scaleY = canvas.height / arenaCanvasHeight;
  context.setTransform(canvas.width / renderViewport.width, 0, 0, scaleY, 0, arenaJumpHeadroom * scaleY);
  updateArenaCamera(Infinity);
}

function resetArena() {
  resetFightClock();
  configureArenaBounds();
  cameraLeft = (baseArenaWidth - renderViewport.width) / 2;
  const rules = effectiveRoundRules();
  fighters = lineup.map((slot, index) => {
    const model = fighterRoster[slot];
    const arenaHealthBonus = arenas[arenaSlot].healthBonuses?.[model.id] ?? 0;
    const maxHealth = (model.maxHealth ?? defaultMaxHealth) + arenaHealthBonus;
    return {
      model, index, hp: maxHealth, maxHealth, arenaHealthBonus,
      random: showcase?.random ?? Math.random,
      x: baseArenaWidth * (index ? .72 : .28), y: floor, face: index ? -1 : 1,
      invulnerable: rules.invulnerable,
      vy: 0, airX: 0, airTime: 0, airSpent: false, roll: 0, jumpUntil: 0, jumpDirection: 0,
      takeoff: 0, jumping: false, landing: 0, downed: 0, reaction: null, guardStun: false,
      proneLanding: 0, reactionRise: 0, reactionRiseFace: index ? -1 : 1,
      knock: 0, stun: 0, flash: 0, stride: 0,
      walkDirection: 0, walkClip: null, walkDistance: null, walkTransition: null, walkFacing: index ? -1 : 1,
      stanceFacing: index ? -1 : 1, stanceCrouch: 0, stanceTurn: 0, guardMotion: null,
      crouch: false, guard: false, walking: false, strike: null, buffer: [], commands: [], cooldowns: new Map(),
      stamina: mobilityMax, staminaRegenAt: 0, running: false, exhausted: false,
      rageMove: model.abilities.find(ability => ability.move.spawn === 'rage')?.move,
      bar: createBarState(model, lineupVariants[index]), beer: 0, beerUntil: 0,
      rageCharge: 0, rageUntil: 0, anchorBind: null, swampPoison: null, wetAnchorMark: null, wetAnkleUntil: 0,
      backstepUntil: 0, backstep: 0, throwUntil: 0, escapeUntil: 0, breakoutPending: false, pressure: null
    };
  });
  projectiles = [];
  hazards = [];
  effects = [];
  activeThrow = null;
  combatTime = 0;
  remaining = rules.seconds ?? Infinity;
  hitStop = 0;
  fightCue = 0;
  lineTime = 0;
  view.lines.hidden = true;
  lastHud = '';
  updateHud();
  resizePresentation(stageSize);
}

function fighterPerk(fighter) {
  if (fighter.anchorBind) return fighter.anchorBind.pull > 0 ? 'Пойман нитями' : 'Гипноз';
  if (wetAnklesHeld(fighter)) return 'Ноги схвачены';
  if (potMemoryActive(fighter)) return 'Провал памяти';
  if (potTauntActive(fighter)) return 'За ириску · контратака';
  if (potRageActive(fighter)) return 'Ярость · ' + (fighter.potRageUntil - combatTime).toFixed(1).replace('.', ',') + ' с · без музыки';
  if (potMusicBanned(fighter)) return 'Без музыки злее';
  if (fighter.weddingUntil > combatTime) return 'После свадьбы · замедление';
  if (fighter.edRope) return 'Петля · стянут';
  if (edTeaActive(fighter)) return 'Прозрение · ' + (fighter.teaUntil - combatTime).toFixed(1).replace('.', ',') + ' с';
  if (kosyakFury(fighter)) return 'Мохнатый дебошир';
  if (fighter.sanyaMark?.until > combatTime) return '1722 · ' + (fighter.sanyaMark.until - combatTime).toFixed(1).replace('.', ',') + ' с';
  if (inSanyaSmoke(fighter)) return 'Бас усилен';
  if (fighter.sanyaEchoUntil > combatTime) return 'Обратная связь';
  if (fighter.model.reviveHealth) return revived[fighter.index] ? 'Артефакт использован' :
    'Артефакт · +' + fighter.model.reviveHealth + ' HP';
  if (!fighter.rageMove) return '';
  if (rageActive(fighter)) return 'Ярость · ' + (fighter.rageUntil - combatTime).toFixed(1).replace('.', ',') +
    ' с · ' + (fighter.rageMove.headbutt ? 'блок → головой' : 'без блока');
  const { damageThreshold } = fighter.rageMove;
  return fighter.rageCharge >= damageThreshold ? 'Ярость готова' : 'Ярость ' + formatHealth(fighter.rageCharge) + ' / ' + damageThreshold;
}

function updateHud() {
  const timer = remaining === Infinity ? '∞' : Math.ceil(remaining);
  const perks = fighters.map(fighter => [fighterPerk(fighter), fighter.beer ? 'Опьянение ' + fighter.beer + '%' : '',
    fighter.arenaHealthBonus ? 'Арена +' + fighter.arenaHealthBonus + ' HP' : ''].filter(Boolean).join(' · '));
  const snapshot = [timer, roundNumber, ...wins, ...fighters.flatMap((fighter, index) => [
    fighter.hp, fighter.invulnerable, Math.round(fighter.stamina), fighter.exhausted, fighter.guard ? (fighter.crouch ? 2 : 1) : 0, perks[index]
  ])].join(' ');
  if (snapshot === lastHud) return;
  lastHud = snapshot;
  view.timer.textContent = timer;
  if (timer === '∞') view.timer.setAttribute('aria-label', 'Без ограничения времени');
  else view.timer.removeAttribute('aria-label');
  view.round.textContent = 'Раунд ' + roundNumber;
  for (const [index, fighter] of fighters.entries()) {
    view.names[index].textContent = fighter.model.shortName ?? fighter.model.name;
    view.names[index].title = fighter.model.name;
    const { maxHealth } = fighter;
    const hp = fighter.invulnerable ? maxHealth : fighter.hp;
    view.life[index].style.setProperty('--life', hp / maxHealth);
    view.life[index].setAttribute('aria-valuemax', maxHealth);
    view.life[index].setAttribute('aria-valuenow', hp);
    if (fighter.invulnerable) view.life[index].setAttribute('aria-valuetext', 'Бесконечное здоровье');
    else view.life[index].removeAttribute('aria-valuetext');
    view.hp[index].textContent = fighter.invulnerable ? '∞ HP' : formatHealth(hp) + ' / ' + maxHealth;
    view.stamina[index].style.setProperty('--stamina', fighter.stamina / mobilityMax);
    view.stamina[index].setAttribute('aria-valuenow', Math.round(fighter.stamina));
    view.drunkMeters[index].hidden = !fighter.beer;
    view.drunkMeters[index].value = fighter.beer;
    view.stamina[index].toggleAttribute('data-exhausted', fighter.exhausted);
    view.fatigue[index].hidden = !fighter.exhausted;
    view.guarding[index].hidden = !fighter.guard;
    view.guarding[index].textContent = fighter.crouch ? 'Нижний блок' : 'Блок';
    view.perks[index].hidden = !perks[index];
    view.perks[index].textContent = perks[index];
    view.perks[index].classList.toggle('empowered', rageActive(fighter) || kosyakFury(fighter) || edTeaActive(fighter) || potRageActive(fighter) || potTauntActive(fighter) || Boolean(fighter.anchorBind) || wetAnklesHeld(fighter));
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
  view.showcaseStart.hidden = screen !== 'menu';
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
  battleTelemetry.beginRound(roundNumber, fighters, effectiveRoundRules(), true, arenaViewport.width);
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
  beginCombatRecording(true);
  startRound();
}

function endRound() {
  view.lines.hidden = true;
  const [first, second] = fighters;
  const draw = first.hp === second.hp || (first.invulnerable && second.invulnerable);
  const winner = draw ? null : first.hp > second.hp ? first : second;
  if (winner) wins[winner.index]++;
  const champion = winner && wins[winner.index] === roundTarget;
  for (const fighter of fighters) {
    if (fighter.wetRitual) returnFromWetRitual(fighter, fighters[1 - fighter.index]);
    fighter.wetReturnAt = undefined;
    if (fighter.strike) battleTelemetry.finishSeries(fighter.strike, fighter.index);
    fighter.strike = null;
    fighter.anchorBind = null;
    fighter.wetAnchorMark = null;
    fighter.wetAnkleUntil = 0;
    fighter.rageUntil = 0;
    fighter.guard = false;
    fighter.walking = false;
    if (fighter.reaction?.disoriented) fighter.reaction.disoriented = false;
  }
  hazards = hazards.filter(hazard => hazard.type !== 'wetChild' && hazard.type !== 'wetAnchor');
  battleTelemetry.finishRound(fighters, remaining ? 'knockout' : 'timeout', winner?.index ?? null);
  if (champion) battleTelemetry.finishMatch('completed', winner.index);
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
    const acceleration = gravityFor(fighter);
    return (Math.sqrt(fighter.vy ** 2 + 2 * acceleration * Math.max(0, floor - fighter.y)) - fighter.vy) / acceleration;
  }));
  view.veil.hidden = true;
  showCue(cause);
  roundResult = {
    elapsed: 0, settle: finale?.executing ? .29 : clamp(landingTime + .075, roundTiming.settle, .84), cause, summary,
    title: champion ? 'Победа · ' + winner.model.name : winner ? winner.model.name + ' берёт раунд' : 'Ничья'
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
  updateArenaCamera(Infinity);
  const options = showcase ? showcase.finishers(winner) : finisherOptions(winner.model);
  finale = { winner: winner.index, face: winner.face, script: options[0],
    options, progresses: options.map(() => 0),
    center: cameraLeft + renderViewport.width / 2,
    elapsed: 0, progress: 0, executing: false };
  screen = 'finish';
  view.veil.hidden = true;
  showCue();
  finishView.title.textContent = 'Добивай!';
  finishView.name.textContent = (winner.index + 1) + 'P · Fatality · ' + finale.script.name;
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
    const codes = keymap[fighter.index][attack?.id ?? direction];
    finishView.pad.append(keyBadge(attack?.padLabel ?? padDirectionLabels[direction], Boolean(attack)));
    finishView.keys.append(keyBadge(keyboardBindingLabel(codes, fighter.index === 1 && guide.compact)));
  }
  finishView.alternatives.replaceChildren();
  finishView.alternatives.hidden = finale.options.length < 2;
  for (const script of finale.options.slice(1)) {
    const row = document.createElement('div');
    row.textContent = script.kind + ' · ' + script.name + ' ';
    for (const command of script.input) {
      const attack = attackButtons.find(button => button.id === command);
      const direction = command === 'forward' ? forward : command === 'back' ? back : 'down';
      row.append(keyBadge(attack?.padLabel ?? padDirectionLabels[direction], Boolean(attack)));
      row.append(keyBadge(keyboardBindingLabel(keymap[fighter.index][attack?.id ?? direction], fighter.index === 1 && guide.compact)));
    }
    finishView.alternatives.append(row);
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
  for (const { key } of inputFor(fighters[finale.winner], pad).commands) {
    finale.progresses = finale.options.map((script, index) => {
      const progress = finale.progresses[index];
      return key === script.input[progress] ? progress + 1 : Number(key === script.input[0]);
    });
    finale.progress = finale.progresses[0];
    const match = finale.options.find((script, index) => finale.progresses[index] === script.input.length);
    if (!match) continue;
    finale.script = match;
    screen = 'fatality';
    finale.executing = true;
    finale.elapsed = 0;
    finishView.title.textContent = match.kind ?? 'Фаталити';
    finishView.name.textContent = finale.script.name;
    finishView.panel.classList.add('executing');
    finishView.inputs.hidden = true;
    playSound(match.kind === 'Friendship' ? 'victory' : match.kind === 'Babality' ? 'babyChime' : 'finishStrike');
    if (match.line) showLines([[finale.winner, match.line]], 2.8);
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
    const positions = fighters.map(fighter => fighter.x);
    for (const fighter of fighters) {
      integrateAir(fighter, dt);
      fighter.x = clamp(fighter.x + fighter.knock * dt, stageBounds.left, stageBounds.right);
      fighter.knock *= Math.exp(-10 * dt);
      fighter.flash = Math.max(0, fighter.flash - dt);
    }
    constrainFighterDistance(positions);
    effects = effects.filter(effect => (effect.life -= dt) > 0);
    if (roundResult.elapsed >= roundResult.settle) {
      const final = screen === 'match';
      const heading = finale?.executing ? (finale.script.kind ?? 'Фаталити') + ' · ' + finale.script.name : 'Матч окончен';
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
    clearGameKeys();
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
  if (screen === 'versus') return;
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
  showcase?.stop();
  rosterPreparation = null;
  if (versusMatch) releaseGameImage(versusMatch.background);
  versusMatch = null;
  matchWithoutTimer = false;
  releaseUnusedFighterArt([]);
  settings.dialog.close();
  stopCombatRecording();
  clearGameKeys();
  dismissOpening();
  screen = 'menu';
  if (arenaTrack.getAttribute('src') !== arenas[arenaSlot].music) arenaTrack.src = arenas[arenaSlot].music;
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
  const introducing = screen === 'versus' && !document.hidden;
  for (const [track, playing] of [[selectionTrack, screen === 'roster'], [versusTrack, introducing],
    [versusVoice, introducing && !versusVoice.ended], [arenaTrack, arenaScreens.has(screen)]]) {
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
  versusView.panel.hidden = screen !== 'versus';
  settings.open.hidden = screen === 'versus';
  if (versusView.panel.hidden) {
    for (const card of versusView.players) {
      for (const portrait of card.querySelectorAll('img')) {
        portrait.onload = null;
        portrait.removeAttribute('src');
      }
    }
  }
  view.stage.classList.toggle('selecting', selectionScreen());
  renderArena(arenas[selectionScreen() ? rosterArena : arenaSlot]);
  syncTracks();
}

function renderArena(arena) {
  view.stage.dataset.arena = arena.id;
  view.stage.style.setProperty('--arena-background', 'url("assets/' + (arena.background ?? arena.id + '.webp') + '")');
  view.stage.style.setProperty('--arena-background-aspect', String(arena.backgroundAspect));
  view.stage.style.setProperty('--floor-position', (100 * (arena.floorPosition ?? floor / arenaViewport.height)) + '%');
  updateArenaCamera(0);
  view.stage.setAttribute('aria-label', 'Арена «' + arena.name + '»');
  view.arenaName.textContent = arena.name;
  rosterView.arenaName.textContent = arena.name;
}

function stepArena(direction) {
  if (rosterPreparation) return;
  rosterArena = (rosterArena + direction + arenas.length) % arenas.length;
  renderArena(arenas[rosterArena]);
  playSound('pick');
}

function openRoster() {
  rosterPreparation = null;
  versusMatch = null;
  rosterReturn = screen;
  screen = 'roster';
  rosterArena = arenaSlot;
  rosterCursor = [...lineup];
  rosterVariants = [...lineupVariants];
  rosterReady = [false, false];
  rosterFocus = 0;
  prepareConfirmedRoster();
  versusTrack.preload = 'auto';
  versusVoice.preload = 'auto';
  view.veil.hidden = true;
  showRoster(true);
  renderRoster();
  rosterView.title.focus({ preventScroll: true });
}

function leaveRoster() {
  rosterPreparation = null;
  versusMatch = null;
  releaseUnusedFighterArt(rosterReturn === 'menu' ? [] : lineup);
  screen = rosterReturn;
  if (arenaTrack.getAttribute('src') !== arenas[arenaSlot].music) arenaTrack.src = arenas[arenaSlot].music;
  showRoster(false);
  view.veil.hidden = false;
  view.action.focus();
}

function prepareFighterArt(slot) {
  const id = fighterRoster[slot].id;
  const existing = fighterArtPreparations.get(id);
  if (existing) return existing.promise;
  const images = [...fighterArtImages.get(id).values()];
  const poses = new Set([...Object.values(fighterSprites.get(id)), ...Object.values(fighterCollisionSprites.get(id))]);
  const controller = new AbortController();
  const preparation = { controller };
  fighterArtPreparations.set(id, preparation);
  preparation.promise = (async () => {
    let packed = null;
    if (images.some(image => !readyGameImages.has(image))) {
      try {
        packed = await loadFighterArtPack(id, controller.signal);
      } catch {
        // Individual images are still available if the pack request fails.
      }
    }
    if (controller.signal.aborted) return;
    await Promise.all(images.map(async image => {
      await queueGameImage(image, packed?.get(gameImageSources.get(image)));
      if (poses.has(image)) await prepareSpriteSilhouette(image);
    }));
    if (id === 'sanya' && !controller.signal.aborted) {
      const sprites = fighterSprites.get(id);
      for (const pose of ['blink', 'idle', 'cast']) prepareEchoFrame(sprites[pose], pose);
    }
  })().finally(() => {
    if (fighterArtPreparations.get(id) === preparation) fighterArtPreparations.delete(id);
  });
  return preparation.promise;
}

function prepareConfirmedRoster() {
  const confirmed = rosterCursor.filter((slot, index) => rosterReady[index]);
  releaseUnusedFighterArt(rosterReturn === 'menu' ? confirmed : [...lineup, ...confirmed]);
  for (const slot of new Set(confirmed)) prepareFighterArt(slot).catch(() => {});
}

async function prepareMatchArt(selection, arena, background = createGameImage('assets/' + (arena.background ?? arena.id + '.webp'))) {
  await Promise.all([...new Set(selection)].map(prepareFighterArt).concat(loadGameImage(background)));
}

function releaseUnusedFighterArt(selection = lineup) {
  const keep = new Set([...selection, ...(rosterPreparation ?? [])].map(slot => fighterRoster[slot].id));
  for (const [id, images] of fighterArtImages) {
    if (keep.has(id)) continue;
    const preparation = fighterArtPreparations.get(id);
    if (preparation) {
      preparation.controller.abort();
      fighterArtPreparations.delete(id);
    }
    const idle = fighterSprites.get(id).idle;
    for (const image of images.values()) {
      echoFrames.delete(image);
      if (image !== idle) releaseGameImage(image);
    }
  }
}

function fightWithSelection() {
  if (screen !== 'roster' || !rosterReady.every(Boolean) || rosterPreparation) return;
  const selection = [...rosterCursor];
  const arena = arenas[rosterArena];
  const background = createGameImage('assets/' + (arena.background ?? arena.id + '.webp'));
  const images = [...new Set(selection)].flatMap(slot => [...fighterArtImages.get(fighterRoster[slot].id).values()]);
  versusMatch = {
    selection, variants: [...rosterVariants], arena: rosterArena, background,
    images: [...new Set([...images, background])], code: Array(6).fill(0), phase: 'loading',
    presentationLeft: versusDuration, portraitWait: 0, attempts: 0, retryLeft: 0
  };
  versusTrack.currentTime = 0;
  versusTrack.volume = .36;
  versusVoice.currentTime = 0;
  screen = 'versus';
  showRoster(false);
  renderVersus();
  loadGameImage(versusExtraSymbols).catch(() => {});
  versusView.title.focus({ preventScroll: true });
  prepareVersus(versusMatch);
}

async function prepareVersus(match) {
  rosterPreparation = match.selection;
  match.phase = 'loading';
  match.attempts++;
  renderVersusProgress();
  const arena = arenas[match.arena];
  if (arenaTrack.getAttribute('src') !== arena.music) {
    arenaTrack.src = arena.music;
    arenaTrack.volume = 0;
  }
  arenaTrack.preload = 'auto';
  try {
    await prepareMatchArt(match.selection, arena, match.background);
    match.phase = 'ready';
  } catch {
    match.phase = 'error';
    match.retryLeft = versusRetryDelay;
  }
  if (versusMatch !== match || screen !== 'versus') return;
  rosterPreparation = null;
  renderVersusProgress();
}

function recoverVersusLoad() {
  if (screen !== 'versus') return;
  rosterPreparation = null;
  if (versusMatch) releaseGameImage(versusMatch.background);
  versusMatch = null;
  screen = 'roster';
  showRoster(true);
  renderRoster();
  rosterView.status.textContent = 'Не удалось подготовить бой. Проверьте подключение и повторите выбор.';
  rosterView.fight.focus({ preventScroll: true });
}

function startVersusFight() {
  const match = versusMatch;
  if (screen !== 'versus' || !match || match.phase !== 'ready' || match.presentationLeft > 0) return;
  lineup = match.selection;
  lineupVariants = match.variants;
  arenaSlot = match.arena;
  matchWithoutTimer = Boolean(versusCodeRule(match.code)?.withoutTimer);
  rosterPreparation = null;
  versusMatch = null;
  releaseUnusedFighterArt();
  clearGameKeys();
  startMatch();
  showRoster(false);
  if (versusView.panel.contains(document.activeElement)) document.activeElement.blur();
}

function renderVersus() {
  const match = versusMatch;
  versusView.arena.textContent = arenas[match.arena].name;
  for (const [index, card] of versusView.players.entries()) {
    const slot = match.selection[index];
    const fighter = fighterRoster[slot];
    const portrait = card.querySelector('.versus-portrait-base');
    const highResolution = card.querySelector('.versus-portrait-hd');
    portrait.hidden = false;
    highResolution.hidden = true;
    portrait.src = portraitPath(fighter);
    highResolution.onload = () => {
      if (versusMatch !== match || match.selection[index] !== slot || !highResolution.naturalWidth) return;
      portrait.hidden = true;
      highResolution.hidden = false;
    };
    highResolution.src = 'assets/versus-portrait-' + fighter.id + '.webp';
    card.querySelector('h3').textContent = fighter.name;
    card.querySelector('.versus-lore').textContent = fighter.lore;
    card.querySelector('blockquote').textContent = '«' + fighter.line + '»';
    const subtitle = card.querySelector('.versus-subtitle');
    subtitle.textContent = fighter.title ?? fighter.barVariants?.[match.variants[index]]?.name ?? '';
    subtitle.hidden = !subtitle.textContent;
  }
  renderVersusCode();
  renderVersusProgress();
}

function renderVersusCode() {
  const { code } = versusMatch;
  for (const [player, group] of [...versusView.slots.children].entries()) {
    for (const [slot, button] of [...group.children].entries()) {
      const value = code[player * versusCodeActions.length + slot];
      button.dataset.symbol = String(value);
      button.setAttribute('aria-label', button.title + ' · ' + versusCodeSymbols[value]);
    }
  }
  const rule = versusCodeRule(code);
  versusView.slots.dataset.active = String(Boolean(rule));
  versusView.codeStatus.textContent = rule?.name ?? '';
}

function cycleVersusCode(player, slot) {
  if (screen !== 'versus' || !versusMatch) return;
  const code = versusMatch.code;
  const index = player * versusCodeActions.length + slot;
  code[index] = (code[index] + 1) % versusCodeSymbols.length;
  renderVersusCode();
  playSound('pick');
}

function renderVersusProgress() {
  if (!versusMatch) return;
  const { images, phase, presentationLeft, attempts } = versusMatch;
  const loaded = images.filter(image => readyGameImages.has(image)).length;
  versusView.progress.max = 1;
  versusView.progress.value = Math.min(loaded / images.length, 1 - presentationLeft / versusDuration);
  const message = phase === 'ready' ? 'Бойцы и арена готовы' : phase === 'error' ?
    (attempts < versusAttempts ? 'Повторная загрузка…' : 'Не удалось подготовить бой') : 'Подготовка ресурсов…';
  if (versusView.status.textContent !== message) versusView.status.textContent = message;
}

function updateVersus(dt, pads) {
  const match = versusMatch;
  if (!match || document.hidden) return;
  for (const [index, pad] of pads.entries()) {
    for (const [slot, action] of versusCodeActions.entries()) {
      if (has(tappedKeys, keymap[index][action]) || pad.tap(attackButtons.find(button => button.id === action).pad)) {
        cycleVersusCode(index, slot);
      }
    }
  }
  match.portraitWait += dt;
  if (match.portraitWait >= versusPortraitGrace || versusView.players.every(card => card.querySelector('img:not([hidden])').complete)) {
    match.presentationLeft = Math.max(0, match.presentationLeft - dt);
  }
  versusTrack.volume = match.phase === 'ready' ? .36 * Math.min(1, match.presentationLeft / .6) : .36;
  if (match.phase === 'error') {
    match.retryLeft -= dt;
    if (match.retryLeft <= 0) {
      if (match.attempts < versusAttempts) prepareVersus(match);
      else recoverVersusLoad();
    }
  } else if (match.phase === 'ready' && match.presentationLeft <= 0) startVersusFight();
}

function renderRoster() {
  for (const [index, card] of rosterView.players.entries()) {
    const fighter = fighterRoster[rosterCursor[index]];
    card.dataset.focused = rosterFocus === index;
    const button = card.querySelector('.roster-ready');
    button.setAttribute('aria-pressed', String(rosterReady[index]));
    button.setAttribute('aria-label', (index + 1) + 'P · ' + fighter.name + ' · ' + (rosterReady[index] ? 'Отменить выбор' : 'Подтвердить выбор'));
    button.disabled = Boolean(rosterPreparation);
    button.textContent = (index + 1) + 'P · ' + (rosterReady[index] ? '✓ Выбран' : 'Готов');
    const variant = card.querySelector('.roster-variant');
    variant.hidden = !fighter.barVariants;
    variant.disabled = rosterReady[index];
    if (fighter.barVariants) {
      variant.textContent = fighter.barVariants[rosterVariants[index]].name + ' · X';
      variant.title = 'Вариант Косяка · Xbox X / ' + keyboardBindingLabel(keymap[index].highKick, false);
    }
  }
  for (const tile of rosterView.tiles.querySelectorAll('[data-slot]')) {
    const slot = Number(tile.dataset.slot);
    const first = rosterCursor[0] === slot;
    const second = rosterCursor[1] === slot;
    tile.dataset.first = first;
    tile.dataset.second = second;
    tile.querySelector('.pick-first').textContent = rosterReady[0] ? '1P ✓' : '1P';
    tile.querySelector('.pick-second').textContent = rosterReady[1] ? '2P ✓' : '2P';
    tile.querySelector('.pick-first').hidden = !first;
    tile.querySelector('.pick-second').hidden = !second;
  }
  const ready = rosterReady.every(Boolean);
  rosterView.arena.disabled = Boolean(rosterPreparation);
  rosterView.fight.disabled = !ready || Boolean(rosterPreparation);
  rosterView.status.textContent = rosterPreparation ? 'Загрузка бойцов и арены…' : ready ? 'Оба игрока готовы' :
    'Выбирает игрок ' + (rosterFocus + 1);
}

const portraitPath = model => fighterArtPath(model, 'portrait');

function readGuidePreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(guidePreferenceKey)) ?? {};
    return { layout: [1, 2].includes(saved.layout) ? saved.layout : 0, compact: saved.compact === true };
  } catch {
    return { layout: 0, compact: false };
  }
}

function updateGuideLayout(layout, compact = guide.compact) {
  if (layout === guide.layout && compact === guide.compact) return;
  guide.layout = layout;
  guide.compact = compact;
  try {
    localStorage.setItem(guidePreferenceKey, JSON.stringify({ layout, compact }));
  } catch {
    // The selection still works for the open page.
  }
  renderGuide(guide.slot, guide.section, false);
}

function keyBadge(label, xboxFace = false) {
  const key = document.createElement('kbd');
  key.textContent = label;
  if (xboxFace) {
    key.className = 'xbox-key';
    key.dataset.button = label;
  }
  return key;
}

function guideKeys(input, layout, separator = '›') {
  const sequence = document.createElement('span');
  sequence.className = 'guide-input';
  input.forEach((inputCommand, index) => {
    const command = inputCommand === 'headbutt' ? 'block' : inputCommand;
    if (index) {
      const join = document.createElement('span');
      join.className = 'guide-separator';
      join.textContent = separator;
      sequence.append(join);
    }
    if (command === 'backHighKick') {
      sequence.append(guideKeys(['back','highKick'],layout,'+'));
    } else if (menuBindings[command]) {
      sequence.append(keyBadge(menuBindings[command][layout.keyboard ? 0 : 1]));
    } else if (layout.keyboard) {
      const action = command === 'forward' ? layout.forward : command === 'back' ? layout.back : command;
      sequence.append(keyBadge(keyboardBindingLabel(layout.keyboard[action], layout.compact)));
    } else {
      const attack = attackButtons.find(button => button.id === command);
      const label = attack?.padLabel ?? padDirectionLabels[command] ?? padCombatButtons[command].toUpperCase();
      sequence.append(keyBadge(label, Boolean(attack)));
    }
  });
  return sequence;
}

function renderGuideControls(layout) {
  guide.controls.replaceChildren(...controlGroups.map(([heading, rows]) => {
    const section = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = heading;
    const list = document.createElement('dl');
    for (const [label, commands, separator, note] of rows) {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      term.textContent = label;
      const keys = document.createElement('dd');
      keys.append(guideKeys(commands, layout, separator));
      if (note) {
        const hint = document.createElement('small');
        hint.textContent = note;
        keys.append(hint);
      }
      row.append(term, keys);
      list.append(row);
    }
    section.append(title, list);
    return section;
  }));
}

function renderGuideDirection(layout, showingControls) {
  if (layout.keyboard) {
    guide.direction.replaceChildren(
      'Соперник ', layout.forward === 'right' ? 'справа' : 'слева', ' · ',
      guideKeys(['forward'], layout), ' вперёд · ', guideKeys(['back'], layout), ' назад'
    );
  } else guide.direction.textContent = showingControls ?
    'Для движения используйте крестовину или левый стик. «Вперёд» — к сопернику.' :
    '«Вперёд» — к сопернику, «Назад» — от него.';
}

function populateGuide() {
  guide.energy.textContent = 'Первый удар можно выполнить без затрат. Продолжения стоят ' +
    seriesEnergy.slice(2).join(' → ') + ' энергии за удар.';
  for (const [slot, fighter] of fighterRoster.entries()) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'secondary';
    tab.textContent = fighter.name;
    tab.addEventListener('click', () => renderGuide(slot));
    guide.tabs.append(tab);
  }
  guide.layouts.forEach((button, index) => button.addEventListener('click', () => updateGuideLayout(index)));
  guide.compactToggle.addEventListener('click', () => updateGuideLayout(guide.layout, !guide.compact));
  for (const [section, label] of guideCategories.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = label;
    button.addEventListener('click', () => renderGuide(guide.slot, section));
    guide.sections.append(button);
  }
}

function renderGuide(slot, category = guide.section, resetScroll = true) {
  guide.slot = slot;
  guide.section = category;
  const fighter = fighterRoster[slot];
  const player = guide.layout - 1;
  const right = arenaScreens.has(screen) && fighters[player] ? fighters[player].face === 1 : player !== 1;
  const layout = { keyboard: keymap[player], forward: right ? 'right' : 'left',
    back: right ? 'left' : 'right', compact: player === 1 && guide.compact };
  guide.layouts.forEach((button, index) => button.setAttribute('aria-pressed', String(guide.layout === index)));
  guide.compactToggle.hidden = player !== 1;
  guide.compactToggle.setAttribute('aria-pressed', String(layout.compact));
  const showingControls = category === controlsSection;
  guide.dialog.toggleAttribute('data-controls', showingControls);
  guide.title.textContent = showingControls ? 'Управление' : 'Приёмы бойцов';
  guide.tabs.hidden = showingControls;
  guide.content.hidden = showingControls;
  guide.controls.hidden = !showingControls;
  guide.energy.hidden = showingControls || category === 0;
  guide.padStatus.hidden = !showingControls || Boolean(layout.keyboard);
  renderGuideDirection(layout, showingControls);
  [...guide.tabs.children].forEach((tab, index) => tab.setAttribute('aria-pressed', String(slot === index)));
  [...guide.sections.children].forEach((tab, index) => tab.setAttribute('aria-pressed', String(category === index)));
  if (showingControls) {
    renderGuideControls(layout);
    if (resetScroll) guide.dialog.scrollTop = 0;
    return;
  }
  const profile = document.createElement('div');
  profile.className = 'guide-profile';
  const portrait = new Image();
  portrait.src = portraitPath(fighter);
  portrait.alt = fighter.name;
  const details = document.createElement('div');
  if (fighter.title) {
    const title = document.createElement('h3');
    title.textContent = fighter.title;
    details.append(title);
  }
  const measurements = document.createElement('p');
  measurements.textContent = fighter.heightCm + ' см · ' + fighter.weightKg + ' кг';
  const limbs = document.createElement('p');
  limbs.textContent = 'Руки ≈' + fighter.armLengthCm + ' см · ноги ≈' + fighter.legLengthCm + ' см';
  const lore = document.createElement('p');
  lore.textContent = fighter.lore;
  const style = document.createElement('p');
  style.textContent = fighter.style;
  details.append(measurements, limbs, lore, style);
  profile.append(portrait, details);
  const lists = document.createElement('div');
  lists.className = 'guide-moves';
  const rage = fighter.abilities.find(ability => ability.move.spawn === 'rage')?.move;
  const skills = [
    ['Особые приёмы', fighter.abilities],
    ...(rage?.headbutt ? [['Во время ярости', [{ name: 'Удар головой', input: ['headbutt'],
      description: 'Короткий удар лбом вблизи. Нажмите кнопку блока один раз.' +
        (rage.headbutt.lightDisorientation ? ' При попадании слегка дезориентирует соперника.' : '') }]]] : []),
    ['Добивания', finisherOptions(fighter).map(finisher=>({ ...finisher, name: (finisher.kind ?? 'Fatality') + ' · ' + finisher.name }))],
    ...(fighter.barVariants ? [['Правила бара', [
      { name: 'Бесконечный кран', description: 'Пиво не кончается. Только чистые попадания пивными приёмами наполняют шкалу гостя. Каждые 10% замедляют его на 2%. Через 6 секунд без новой порции эффект проходит.' },
      { name: 'Мохнатый дебошир', description: 'При заполнении шкалы гостя или удачном ответе на провокацию Косяк получает +20% к урону, +12% к скорости и броню от одного обычного удара во время атаки. Открывается одноимённая серия.' },
      ...fighter.barVariants
    ]]] : []),
    ...(fighter.reviveHealth ? [['Способность', [{ name: 'Артефакт возрождения',
      description: 'Один раз за матч возвращает ' + fighter.reviveHealth + ' HP после смертельного удара.' }]]] : [])
  ];
  const combos = [...fighter.combos, ...(rage?.combos ?? []).map(combo => ({ ...combo, rageOnly: true }))];
  const groups = category ? [[guideCategories[category], combos.filter(({input}) =>
    category === 1 ? input.length === 2 : category === 2 ? input.length === 3 || input.length === 4 : input.length === 5)]] : skills;
  for (const [heading, entries] of groups) {
    const section = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = heading;
    const list = document.createElement('dl');
    for (const { name, input, description, rageOnly } of entries) {
      const term = document.createElement('dt');
      term.textContent = name;
      if (input) term.append(guideKeys(input, layout));
      const detail = document.createElement('dd');
      detail.textContent = rageOnly ? 'Только в ярости. ' + description : description;
      list.append(term, detail);
    }
    section.append(title, list);
    lists.append(section);
  }
  guide.content.replaceChildren(profile, lists);
  if (fighter.guideLore && category === 0) {
    const story = document.createElement('section');
    story.className = 'guide-story';
    const heading = document.createElement('h3');
    heading.textContent = 'История бойца';
    story.append(heading);
    for (const text of fighter.guideLore) {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      story.append(paragraph);
    }
    guide.content.append(story);
  }
  if (resetScroll) guide.dialog.scrollTop = 0;
}

function stepGuideLayout(direction, focus = false) {
  const count = guide.layouts.length;
  const next = (guide.layout + direction + count) % count;
  updateGuideLayout(next);
  if (focus) guide.layouts[next].focus();
}

function stepGuide(direction) {
  if (guide.section === controlsSection) return;
  const count = fighterRoster.length;
  renderGuide((guide.slot + direction + count) % count);
}

function stepGuideSection(direction, focus = false) {
  const count = guideCategories.length;
  const section = (guide.section + direction + count) % count;
  renderGuide(guide.slot, section);
  if (focus) guide.sections.children[section].focus();
}

function openGuide(category, settingsBack = false, slot = selectionScreen() ? rosterCursor[rosterFocus] : lineup[0]) {
  if (screen === 'versus') return;
  if (settings.dialog.open) settings.dialog.close();
  clearGameKeys();
  guide.settingsBack = settingsBack;
  guide.close.textContent = settingsBack ? 'К настройкам' : 'Закрыть';
  renderGuide(slot, category);
  guide.dialog.showModal();
}

function toggleGuide(slot) {
  if (guide.dialog.open) {
    guide.dialog.close();
    return;
  }
  openGuide(0, false, slot);
}

function toggleCollisionBoxes() {
  showCollisionBoxes = !showCollisionBoxes;
  collisionBoxes.setAttribute('aria-pressed', String(showCollisionBoxes));
}

function readRoundRules() {
  try {
    const saved = JSON.parse(localStorage.getItem(roundRulesKey)) ?? {};
    return {
      seconds: [...roundTimeOptions.values()].includes(saved.seconds) ? saved.seconds : defaultRoundLength,
      invulnerable: saved.invulnerable === true
    };
  } catch {
    return { seconds: defaultRoundLength, invulnerable: false };
  }
}

function renderRoundSettings() {
  for (const [button, seconds] of roundTimeOptions) {
    button.setAttribute('aria-pressed', String(seconds === roundRules.seconds));
  }
  settings.infiniteHealth.setAttribute('aria-pressed', String(roundRules.invulnerable));
  settings.infiniteHealth.querySelector('span').textContent = roundRules.invulnerable ? 'вкл' : 'выкл';
  settings.roundCodeStatus.hidden = !matchWithoutTimer || !arenaScreens.has(screen);
}

function updateRoundRules(next) {
  const previous = effectiveRoundRules();
  roundRules = next;
  const effective = effectiveRoundRules();
  const timeChanged = previous.seconds !== effective.seconds;
  if (timeChanged || effective.invulnerable !== previous.invulnerable) battleTelemetry.changeRules(effective);
  try {
    localStorage.setItem(roundRulesKey, JSON.stringify(next));
  } catch {
    // The settings still work for the open page.
  }
  const inRound = screen === 'intro' || screen === 'fight';
  if (inRound || !arenaScreens.has(screen)) {
    if (timeChanged) remaining = Math.max(0, (effective.seconds ?? Infinity) - (inRound ? combatTime : 0));
    for (const fighter of fighters) fighter.invulnerable = roundRules.invulnerable;
    updateHud();
  }
  renderRoundSettings();
}

function stepRoundTimeFocus(direction) {
  const index = settings.roundTimes.indexOf(document.activeElement);
  if (index < 0 || !direction) return false;
  settings.roundTimes[clamp(index + direction, 0, settings.roundTimes.length - 1)].focus();
  return true;
}

function openSettings() {
  if (screen === 'versus') return;
  clearGameKeys();
  settings.status.textContent = '';
  renderRoundSettings();
  updateCombatSettings();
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
    const horizontal = Number(pads.some(pad => pad.directionTap('right'))) -
      Number(pads.some(pad => pad.directionTap('left')));
    if (stepRoundTimeFocus(horizontal)) return;
    const direction = Number(pads.some(pad => pad.directionTap('down'))) -
      Number(pads.some(pad => pad.directionTap('up')));
    if (!direction) return;
    const enabled = settingsOptions.filter(button => !button.disabled);
    const index = enabled.indexOf(document.activeElement);
    enabled[(index + direction + enabled.length) % enabled.length].focus();
  }
}

function beginCombatRecording(complete) {
  battleTelemetry.beginMatch({
    arena: arenas[arenaSlot].id, startedAt: new Date().toISOString(),
    fighters: lineup.map(slot => fighterRoster[slot].id), roundTarget,
    variants: lineup.map((slot, index) => fighterRoster[slot].barVariants?.[lineupVariants[index]]?.name ?? null)
  }, complete);
}

function stopCombatRecording() {
  for (const fighter of fighters) {
    if (fighter.strike) battleTelemetry.finishSeries(fighter.strike, fighter.index);
  }
  battleTelemetry.finishRound(fighters, 'aborted');
  battleTelemetry.finishMatch();
}

function toggleCombatRecording() {
  battleTelemetry.enabled = !battleTelemetry.enabled;
  if (!battleTelemetry.enabled) {
    stopCombatRecording();
  } else if (['intro', 'fight', 'between', 'transition'].includes(screen)) {
    beginCombatRecording(screen === 'intro' && roundNumber === 1);
    if (screen === 'intro' || screen === 'fight') {
      battleTelemetry.beginRound(roundNumber, fighters, effectiveRoundRules(), screen === 'intro', arenaViewport.width);
    }
  }
  updateCombatSettings();
}

function updateCombatSettings() {
  metricsView.record.setAttribute('aria-pressed', String(battleTelemetry.enabled));
  metricsView.export.disabled = !battleTelemetry.matches.length;
  const completed = battleTelemetry.matches.filter(match => match.complete && match.result === 'completed').length;
  metricsView.status.textContent = battleTelemetry.matches.length ?
    'Записей в этой вкладке — ' + battleTelemetry.matches.length + ' · полных завершённых матчей — ' + completed :
    'Включите запись перед боем для полного отчёта. Замеры доступны до обновления страницы.';
}

function renderCombatMetrics(stamp) {
  const round = battleTelemetry.round;
  const visible = Boolean(round && visibleMetrics.size);
  metricsView.panel.hidden = !visible;
  if (!visible || stamp - lastMetricsRefresh < 80) return;
  lastMetricsRefresh = stamp;
  for (const [index, stats] of round.sides.entries()) {
    const { damage, hits, blocks, control, lastAttack, lastCombo, input } = stats;
    const { buffer } = fighters[index];
    const seconds = value => value.toFixed(2).replace('.', ',') + ' с';
    const lines = {
      damage: 'Урон ' + formatHealth(damage) + ' · попадания ' + hits + ' · в блок ' + blocks,
      action: lastAttack && lastAttack.label + ' · ' + formatHealth(lastAttack.damage),
      combo: lastCombo && lastCombo.label + ' · ' + lastCombo.hits + ' поп. · ' + formatHealth(lastCombo.damage) + ' урона · ' + lastCombo.energy + ' энергии',
      control: 'Под контролем ' + seconds(control.totalSeconds) + ' · максимум ' + seconds(control.longestSeconds),
      input: 'Буфер ' + buffer.length + (buffer.length ? ' · ' + seconds(Math.max(0, buffer[0].expires - combatTime)) : '') +
        ' · заменено ' + input.replaced + ' · истекло ' + input.expired + ' · сброшено ' + input.discarded
    };
    for (const [key, row] of Object.entries(metricsView.sides[index])) {
      row.hidden = !lines[key] || !visibleMetrics.has(key === 'action' || key === 'combo' ? 'damage' : key);
      if (!row.hidden && row.textContent !== lines[key]) row.textContent = lines[key];
    }
  }
}

function exportCombatReport() {
  const report = new Blob([JSON.stringify(battleTelemetry.snapshot(fighters), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(report);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'meh-na-meh-balance-' + new Date().toISOString().replaceAll(':', '-') + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickFighter(index, slot) {
  if (rosterReady[index] || rosterCursor[index] === slot) return;
  rosterCursor[index] = slot;
  rosterVariants[index] = 0;
  rosterFocus = index;
  playSound('pick');
  renderRoster();
}

function stepRosterVariant(index) {
  const variants = fighterRoster[rosterCursor[index]].barVariants;
  if (!variants || rosterReady[index]) return;
  rosterVariants[index] = (rosterVariants[index] + 1) % variants.length;
  playSound('pick');
  renderRoster();
}

function setRosterReady(index, ready) {
  if (rosterPreparation || rosterReady[index] === ready) return;
  rosterReady[index] = ready;
  rosterFocus = ready && !rosterReady[1 - index] ? 1 - index : index;
  prepareConfirmedRoster();
  playSound(ready ? 'lock' : 'pick');
  renderRoster();
  if (rosterReady.every(Boolean)) rosterView.fight.focus({ preventScroll: true });
}

function stepRoster(index, dx, dy) {
  if ((!dx && !dy) || rosterReady[index]) return;
  const slot = rosterCursor[index];
  pickFighter(index, nextRosterSlot(slot, dx, dy));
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
    if (has(tappedKeys, map.highKick) || pad.tap(xbox.x)) stepRosterVariant(index);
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
  const headbutt = rageActive(fighter) && fighter.rageMove.headbutt;
  for (const code of tappedKeys) {
    const direction = ['down', 'jump', 'left', 'right'].find(key => map[key].includes(code));
    if (direction) commands.push({ key: direction === 'jump' ? 'up' :
      direction === 'down' ? 'down' : direction === forward ? 'forward' : 'back' });
    const button = attackButtons.find(({id}) => map[id].includes(code));
    if (button) commands.push({ key: button.id, down: crouchedAttackKeys.has(code) });
    if (headbutt && map.block.includes(code) && !commands.some(command => command.key === 'headbutt')) {
      commands.push({ key: 'headbutt' });
    }
  }
  if (pad.directionTap('down')) commands.push({ key: 'down' });
  if (pad.directionTap('left')) commands.push({ key: forward === 'left' ? 'forward' : 'back' });
  if (pad.directionTap('right')) commands.push({ key: forward === 'right' ? 'forward' : 'back' });
  if (pad.directionTap('up')) commands.push({ key: 'up' });
  const attackHeld = {};
  for (const { id, pad: button } of attackButtons) {
    attackHeld[id] = has(heldKeys, map[id]) || Boolean(pad.buttons[button]);
    if (pad.tap(button) && !commands.some(command => command.key === id)) commands.push({ key: id, down });
  }
  if (headbutt && pad.tap(xbox.rt) && !commands.some(command => command.key === 'headbutt')) {
    commands.push({ key: 'headbutt' });
  }
  const direction = Number(Boolean(right)) - Number(Boolean(left));
  for (const command of commands) command.direction = direction;
  return {
    direction, jump: jumping, down, commands, attackHeld,
    block: has(heldKeys, map.block) || pad.buttons[xbox[padCombatButtons.block]],
    run: has(heldKeys, map.run) || pad.buttons[xbox[padCombatButtons.run]],
    backstep: has(tappedKeys, map.backstep) || pad.tap(xbox[padCombatButtons.backstep]),
    throw: has(tappedKeys, map.throw) || pad.tap(xbox[padCombatButtons.throw])
  };
}

function resetFightClock() {
  combatClock.reset();
  pendingFightInputs = null;
  for (const fighter of fighters ?? []) {
    fighter.previousTickX = fighter.x;
    fighter.previousTickY = fighter.y;
  }
}

function tick(dt, pads) {
  if (!activeFight()) {
    resetFightClock();
    return;
  }
  let inputs = fighters.map((fighter, index) => mergeFightInput(pendingFightInputs?.[index], inputFor(fighter, pads[index])));
  pendingFightInputs = inputs;
  const heldInputs = inputs.map(heldFightInput);
  let advanced = false;
  combatClock.advance(dt, step => {
    for (const fighter of fighters) {
      fighter.previousTickX = fighter.x;
      fighter.previousTickY = fighter.y;
    }
    tickCombat(step, inputs);
    inputs = heldInputs;
    pendingFightInputs = null;
    advanced = true;
    return activeFight();
  });
  if (advanced) updateHud();
}

function tickCombat(dt, inputs) {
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
  if (!remaining && !activeThrow) {
    endRound();
    return;
  }
  if (hitStop <= 0 && !activeThrow) combatTime += dt;
  for (const [index, fighter] of fighters.entries()) recordCombatInput(fighter, inputs[index]);
  effects = effects.filter(effect => (effect.life -= dt) > 0);
  if (hitStop > 0) {
    battleTelemetry.step(dt, fighters, true);
    hitStop = hitStop > dt + 1e-9 ? hitStop - dt : 0;
    return;
  }
  if (activeThrow) {
    const positions = fighters.map(fighter => fighter.x);
    battleTelemetry.step(Math.min(dt, activeThrow.style.time - activeThrow.elapsed), fighters);
    advanceGrapple(dt);
    constrainFighterDistance(positions);
    if (!activeThrow && (!remaining || fighters.some(fighter => !fighter.hp))) endRound();
    return;
  }
  if (fightCue > 0) {
    fightCue -= dt;
    if (fightCue <= 0) showCue();
  }
  remaining = Math.max(0, remaining - dt);
  const positions = stageBounds.maxSeparation === undefined ? null : fighters.map(fighter => fighter.x);
  battleTelemetry.step(dt, fighters);
  for (const [index, fighter] of fighters.entries()) {
    moveFighter(fighter, fighters[1 - index], inputs[index], dt);
  }
  separateFighters();
  constrainFighterDistance(positions);
  for (const [index, fighter] of fighters.entries()) {
    if (fighter.strike) prepareStrikeContact(fighter, fighters[1 - index], fighter.strike);
  }
  for (const fighter of fighters) advanceStrike(fighter, dt);
  constrainFighterDistance(positions);
  for (const fighter of fighters) {
    advanceLocomotion(fighter, dt);
    advanceStance(fighter, dt);
  }
  const hits = fighters.map((fighter, index) => strikeHit(fighter, fighters[1 - index])).filter(Boolean);
  flyProjectiles(dt, hits);
  flyHazards(dt, hits);
  for (const fighter of fighters) {
    advanceSwampPoison(fighter, hits);
    advanceEdRope(fighter, hits);
  }
  const strikes = battleTelemetry.round && hits.length ? fighters.map(fighter => fighter.strike) : null;
  resolveCombatHits(hits);
  for (const [index, fighter] of fighters.entries()) {
    if (fighter.wetRitual?.remaining === 0) returnFromWetRitual(fighter, fighters[1 - index]);
  }
  constrainFighterDistance(positions);
  for (const [index, strike] of strikes?.entries() ?? []) {
    if (strike && strike !== fighters[index].strike) battleTelemetry.finishSeries(strike, index);
  }
  if (!activeThrow && (!remaining || fighters.some(fighter => !fighter.hp))) endRound();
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
  rage: [86, 278, .34, 'sawtooth', .12],
  katana: [745, 242, .19, 'triangle', .12],
  swampSpit: [192, 510, .15, 'triangle', .12],
  serpentBlast: [128, 42, .34, 'sawtooth', .12],
  swampStomp: [94, 29, .20, 'sawtooth', .16],
  headbutt: [159, 54, .16, 'triangle', .17], arthurRage: [445, 174, .23, 'sawtooth', .075],
  catdash: [178, 80, .115, 'triangle', .089], catswipe: [657, 256, .12, 'triangle', .11],
  catleap: [361, 641, .17, 'sine', .095], catroll: [210, 77, .16, 'triangle', .12],
  shag: [204, 73, .22, 'triangle', .13], rule: [423, 252, .19, 'sawtooth', .082],
  stone: [320, 171, .26, 'sine', .11], rift: [143, 49, .24, 'sawtooth', .10],
  stageFeedback: [169, 570, .235, 'sawtooth', .096], micLift: [258, 131, .13, 'triangle', .13],
  bass: [188, 67, .32, 'sawtooth', .085],
  blink: [577, 156, .19, 'triangle', .10],
  finishReady: [128, 83, .46, 'triangle', .19], finishStrike: [306, 73, .48, 'sawtooth', .12],
  revive: [140, 470, .58, 'triangle', .14], bell: [688, 610, .28, 'sine', .15],
  pick: [428, 474, .075, 'sine', .14], lock: [394, 628, .14, 'triangle', .13],
  potKickWhoosh: [490, 125, .13, 'triangle', .09],
  animalMorph: [159, 790, .72, 'triangle', .14],
  animalCroak: [118, 78, .3, 'square', .08], animalHiss: [1960, 670, .28, 'sawtooth', .06],
  animalGrowl: [96, 42, .42, 'sawtooth', .15], animalHoot: [560, 210, .34, 'sine', .15],
  animalWing: [1070, 310, .24, 'triangle', .12], animalBoar: [147, 53, .36, 'square', .1],
  animalStag: [290, 109, .35, 'sawtooth', .11],
  babyPoof: [245, 740, .32, 'triangle', .12], babyChime: [630, 975, .24, 'sine', .15],
  babyGiggle: [780, 480, .27, 'triangle', .10],
  kegSplash: [135, 38, .32, 'sawtooth', .09],
  kegBubble: [115, 370, .13, 'sine', .12],
  potBeatKick: [142, 38, .11, 'sine', .20], potBeatSnare: [390, 105, .09, 'square', .065],
  potForget: [620, 152, .24, 'sine', .11], potSnatch: [405, 86, .24, 'triangle', .11],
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
  const shouting = kind === 'rage';
  const duration = shouting ? .30 : takingFlight || grabbed ? .29 : kind === 'trip' ? .18 : .12;
  const basePitch = { nikitos: 123, shushun: 92, katyukha: 172, tanya: 149, lyokha: 196, sanya: 135 };
  const pitch = (basePitch[fighter.model.id] ?? 115) + depth * 6 + (shouting ? 62 : grabbed ? 67 : takingFlight ? 23 : 0);
  const voice = audio.createOscillator();
  const grit = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const envelope = audio.createGain();
  voice.type = 'sawtooth';
  grit.type = 'triangle';
  voice.frequency.setValueAtTime(pitch, now);
  voice.frequency.linearRampToValueAtTime(pitch * (shouting ? 1.38 : 1.13), now + duration * .23);
  voice.frequency.exponentialRampToValueAtTime(pitch * (shouting ? .78 : .56), now + duration);
  grit.frequency.setValueAtTime(pitch * 1.96, now);
  grit.frequency.exponentialRampToValueAtTime(pitch * 1.02, now + duration);
  filter.type = 'bandpass';
  filter.Q.value = 1.15;
  filter.frequency.setValueAtTime(shouting ? 1040 : takingFlight ? 850 : 620, now);
  filter.frequency.exponentialRampToValueAtTime(shouting ? 620 : 330, now + duration);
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
  const elapsed = lastFrame ? (stamp - lastFrame) / 1000 : 0;
  const dt = clamp(elapsed, 0, .04);
  lastFrame = stamp;
  const hadBothPads = padSlots.every(index => index !== null);
  const pads = samplePads();
  if (hadBothPads && padSlots.includes(null) && !showcase && activeFight() && !paused && !dialogOpen()) {
    togglePause();
    view.description.textContent = 'Геймпад отключён. Подключите его и нажмите A.';
  }
  const gamepadMenu = pads.some(pad => pad.tap(xbox.menu) || (!view.veil.hidden && pad.tap(xbox.a)));
  const settingsShortcut = paused || screen === 'menu' || screen === 'roster';
  if (settings.shortcut.hidden === settingsShortcut) settings.shortcut.hidden = !settingsShortcut;
  if (!showcase && !dialogOpen() && !paused) advanceRoundFlow(dt);
  let combatAdvanced = false;
  if (showcase) {
    showcase.update(dt, pads);
  } else if (screen === 'menu' && !dialogOpen() && pads.some(pad => pad.tap(xbox.x))) {
    startShowcase();
  } else if (screen === 'versus') {
    updateVersus(dt, pads);
  } else if (settings.dialog.open) {
    updateSettings(pads);
  } else if (screen === 'opening') {
    openingLeft -= dt;
    if (openingLeft <= 0 || tappedKeys.has('Enter') || tappedKeys.has('Escape') ||
      pads.some(pad => pad.tap(xbox.a) || pad.tap(xbox.menu))) dismissOpening();
  } else if (guide.dialog.open) {
    if (pads.some(pad => pad.tap(xbox.view) || pad.tap(xbox.b))) guide.dialog.close();
    else if (pads.some(pad => pad.tap(xbox.lt))) stepGuideLayout(-1);
    else if (pads.some(pad => pad.tap(xbox.rt))) stepGuideLayout(1);
    else if (!guide.compactToggle.hidden && pads.some(pad => pad.tap(xbox.y))) guide.compactToggle.click();
    else if (pads.some(pad => pad.directionTap('left'))) stepGuide(-1);
    else if (pads.some(pad => pad.directionTap('right'))) stepGuide(1);
    else if (pads.some(pad => pad.tap(xbox.lb))) stepGuideSection(-1);
    else if (pads.some(pad => pad.tap(xbox.rb))) stepGuideSection(1);
    else if (pads.some(pad => pad.directions.up)) guide.dialog.scrollTop -= dt * 370;
    else if (pads.some(pad => pad.directions.down)) guide.dialog.scrollTop += dt * 370;
  } else if (pads.some(pad => pad.tap(xbox.view))) {
    const player = pads.findIndex(pad => pad.tap(xbox.view));
    toggleGuide(selectionScreen() ? rosterCursor[player] : undefined);
  }
  else if (settingsShortcut && pads.some(pad => pad.tap(xbox.y))) openSettings();
  else if (screen === 'finish' || screen === 'fatality') updateFinish(dt, pads);
  else if (screen === 'roster') updateRoster(pads);
  else if (screen === 'match' && !view.veil.hidden && pads.some(pad => pad.tap(xbox.b))) openRoster();
  else if (tappedKeys.has('Escape') && activeFight()) togglePause();
  else if (tappedKeys.has('Enter') || gamepadMenu) activate();
  else if (!paused && !document.hidden) {
    tick(elapsed, pads);
    combatAdvanced = true;
  }
  if (versusMatch && stamp - lastVersusProgress >= 100) {
    lastVersusProgress = stamp;
    renderVersusProgress();
  }
  if (!combatAdvanced) resetFightClock();
  updateArenaVolume(dt);
  tappedKeys.clear();
  crouchedAttackKeys.clear();
  const arena = arenas[selectionScreen() ? rosterArena : arenaSlot];
  const showBoxes = !showcase && showCollisionBoxes && screen === 'fight';
  if (collisionLegend.hidden === showBoxes) collisionLegend.hidden = !showBoxes;
  renderCombatMetrics(stamp);
  const renderFraction = combatAdvanced && screen === 'fight' && !showBoxes && !activeThrow && !hitStop
    ? combatClock.renderFraction() : 1;
  if (!selectionScreen()) {
    updateArenaCamera(dt, renderFraction);
    drawFight(context, renderViewport, floor, fighters, projectiles, hazards, effects, stamp / 1000, arena.snow,
      arenaScreens.has(screen) ? finale : null, showBoxes, cameraLeft, renderFraction, arena.contactShadows);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', event => {
  if (showcase && showcase.key(event)) return;
  if (event.code === 'F4' && !event.altKey && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    if (!event.repeat) toggleCombatRecording();
    return;
  }
  if (event.code === 'F3' && !event.altKey && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    if (!event.repeat) toggleCollisionBoxes();
    return;
  }
  if (event.code === 'F2' && !event.repeat) {
    event.preventDefault();
    if (screen === 'versus') return;
    if (screen === 'opening') dismissOpening();
    toggleGuide();
    return;
  }
  if (guide.dialog.open) {
    if (!event.altKey && !event.metaKey && !event.ctrlKey && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
      event.preventDefault();
      const direction = event.code === 'ArrowLeft' ? -1 : 1;
      if (guide.layouts.includes(event.target)) stepGuideLayout(direction, true);
      else if (guide.sections.contains(event.target)) stepGuideSection(direction, true);
      else stepGuide(direction);
    }
    return;
  }
  if (settings.dialog.open) {
    const horizontal = Number(event.code === 'ArrowRight') - Number(event.code === 'ArrowLeft');
    if (!event.altKey && !event.metaKey && !event.ctrlKey && stepRoundTimeFocus(horizontal)) event.preventDefault();
    return;
  }
  if (!gameKeys.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.code === 'Enter' && event.target instanceof HTMLButtonElement && event.target !== view.action) return;
  event.preventDefault();
  if (!event.repeat && !heldKeys.has(event.code)) {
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
  resetFightClock();
  heldKeys.clear();
  tappedKeys.clear();
  crouchedAttackKeys.clear();
  for (const fighter of fighters) clearCombatBuffer(fighter);
}
function suspendFight() {
  lastFrame = 0;
  if (showcase) return;
  clearGameKeys();
  if (activeFight() && !paused) togglePause();
}
window.addEventListener('blur', suspendFight);
document.addEventListener('visibilitychange', () => {
  lastFrame = 0;
  if (document.hidden) suspendFight();
  if (screen === 'versus') syncTracks();
});
view.action.addEventListener('click', activate);
view.skipOpening.addEventListener('click', () => { unlockSound(); dismissOpening(); });
guide.open.addEventListener('click', () => toggleGuide());
guide.close.addEventListener('click', () => guide.dialog.close());
guide.dialog.addEventListener('close', () => {
  if (guide.dialog.open || !guide.settingsBack) return;
  guide.settingsBack = false;
  openSettings();
  settings.controls.focus();
});
settings.open.addEventListener('click', openSettings);
settings.close.addEventListener('click', () => settings.dialog.close());
settings.controls.addEventListener('click', () => openGuide(controlsSection, true));
settings.mainMenu.addEventListener('click', returnToMainMenu);
for (const [button, seconds] of roundTimeOptions) {
  button.addEventListener('click', () => updateRoundRules({ ...roundRules, seconds }));
}
settings.infiniteHealth.addEventListener('click', () => updateRoundRules({ ...roundRules, invulnerable: !roundRules.invulnerable }));
collisionBoxes.addEventListener('click', toggleCollisionBoxes);
metricsView.record.addEventListener('click', toggleCombatRecording);
metricsView.export.addEventListener('click', exportCombatReport);
for (const option of metricsView.options) {
  option.addEventListener('click', () => {
    const metric = option.dataset.combatMetric;
    if (visibleMetrics.has(metric)) visibleMetrics.delete(metric);
    else visibleMetrics.add(metric);
    option.setAttribute('aria-pressed', String(visibleMetrics.has(metric)));
  });
}
rosterView.back.addEventListener('click', leaveRoster);
rosterView.change.addEventListener('click', openRoster);
rosterView.fight.addEventListener('click', fightWithSelection);
rosterView.arena.addEventListener('click', event => {
  stepArena(1);
  if (event.detail) rosterView.title.focus({ preventScroll: true });
});
for (const [index, card] of rosterView.players.entries()) {
  card.querySelector('.roster-ready').addEventListener('click', event => {
    setRosterReady(index, !rosterReady[index]);
    if (event.detail && !rosterReady.every(Boolean)) rosterView.title.focus({ preventScroll: true });
  });
  card.querySelector('.roster-variant').addEventListener('click', event => {
    stepRosterVariant(index);
    if (event.detail) rosterView.title.focus({ preventScroll: true });
  });
}
rosterView.tiles.style.setProperty('--roster-columns', rosterGrid[0].length);
const mysteryTile = document.createElement('div');
mysteryTile.className = 'roster-mystery';
mysteryTile.setAttribute('role', 'img');
mysteryTile.setAttribute('aria-label', 'Эмблема игры «Мех на мех»');
const emblem = new Image();
emblem.src = 'assets/game-emblem.webp';
emblem.alt = '';
emblem.draggable = false;
mysteryTile.append(emblem);
mysteryTile.style.gridColumn = rosterPositions.get('secret').x + 1;
mysteryTile.style.gridRow = rosterPositions.get('secret').y + 1;
rosterView.tiles.append(mysteryTile);
for (const [index] of versusView.players.entries()) {
  for (const [slot, action] of versusCodeActions.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = index === 0 ? 'first' : 'second';
    const binding = attackButtons.find(move => move.id === action);
    const keys = keymap[index][action].map(keyboardKeyLabel).join(' / ');
    button.title = (index + 1) + 'P · ' + (slot + 1) + ' · ' + binding.padLabel + ' / ' + keys;
    const symbol = document.createElement('span');
    symbol.className = 'versus-symbol';
    symbol.setAttribute('aria-hidden', 'true');
    button.append(symbol);
    button.addEventListener('click', event => {
      cycleVersusCode(index, slot);
      if (event.detail) versusView.title.focus({ preventScroll: true });
    });
    versusView.slots.children[index].append(button);
  }
}
fighterRoster.forEach((fighter, slot) => {
  const tile = document.createElement('button');
  tile.className = 'roster-tile';
  tile.type = 'button';
  tile.dataset.fighter = fighter.id;
  tile.dataset.slot = slot;
  tile.style.gridColumn = rosterPositions.get(slot).x + 1;
  tile.style.gridRow = rosterPositions.get(slot).y + 1;
  tile.setAttribute('aria-label', 'Выбрать бойца ' + fighter.name);
  const image = new Image();
  image.src = portraitPath(fighter);
  image.alt = '';
  image.draggable = false;
  const label = document.createElement('span');
  label.className = 'tile-name';
  label.textContent = fighter.shortName ?? fighter.name;
  tile.append(image, label);
  for (const [index, role] of ['first', 'second'].entries()) {
    const cursor = document.createElement('span');
    cursor.className = 'pick-' + role;
    cursor.textContent = (index + 1) + 'P';
    tile.append(cursor);
  }
  tile.addEventListener('click', event => {
    pickFighter(rosterFocus, slot);
    if (event.detail) rosterView.title.focus({ preventScroll: true });
  });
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
  resizePresentation(view.stage.getBoundingClientRect());
  const fullscreen = Boolean(document.fullscreenElement);
  view.fullscreen.setAttribute('aria-pressed', String(fullscreen));
  view.fullscreen.textContent = fullscreen ? 'Выйти из полноэкранного режима' : 'Во весь экран';
});
view.stage.style.setProperty('--playfield-anchor', (100 * (floor + arenaJumpHeadroom) / arenaCanvasHeight) + '%');
populateGuide();
renderArena(arenas[arenaSlot]);
resetArena();
for (const sprites of fighterSprites.values()) loadGameImage(sprites.idle).catch(() => {});
new ResizeObserver(([entry]) => resizePresentation(entry.contentRect)).observe(view.stage);
window.addEventListener('resize', () => resizePresentation(view.stage.getBoundingClientRect()));
requestAnimationFrame(frame);

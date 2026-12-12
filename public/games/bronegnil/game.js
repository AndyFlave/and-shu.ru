'use strict';

const canvas = document.querySelector('#arena');
const screen = canvas.parentElement;
const ctx = canvas.getContext('2d');
const field = document.createElement('canvas');
field.width = canvas.width;
field.height = canvas.height;
const floor = field.getContext('2d');
let width = canvas.width;
const height = canvas.height;
const tile = 36;
const baseColumns = width / tile;
let columns = baseColumns;
const rows = height / tile;
const tau = Math.PI * 2;
const keys = new Set();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hud = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id, node]));
const palettes = [
  { shell: '#98bc3b', edge: '#e5f87d', shade: '#4d6631', shot: '#dfff84' },
  { shell: '#e9943b', edge: '#ffcf7e', shade: '#873c29', shot: '#ffc978' },
  { shell: '#a4444d', edge: '#f28772', shade: '#522940', shot: '#ff6a6e' },
  { shell: '#7762a5', edge: '#b3a5f4', shade: '#3e355a', shot: '#f59dff' },
  { shell: '#8f9c48', edge: '#d5e873', shade: '#3d4937', shot: '#ed8c46' }
];
const controls = [
  { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', fire: ['KeyF', 'Space'] },
  { up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight', fire: ['Enter', 'ShiftRight'] }
];
const playKeys = new Set(controls.flatMap(set => [set.up, set.left, set.down, set.right, ...set.fire]));
const gamepadSlots = [null, null];
const xbox = { a: 0, b: 1, x: 2, y: 3, rt: 7, menu: 9, up: 12, down: 13, left: 14, right: 15 };
const menuChoices = [hud.start, hud['menu-restart'], hud['menu-stats'], hud['menu-sound']];
let gamepadsAvailable = typeof navigator.getGamepads === 'function';
let lastGamepadHud = '';
let menuChoice = 0;
const waves = [
  ['runner', 'runner', 'gunner', 'runner', 'gunner'],
  ['runner', 'boss', 'gunner', 'runner', 'gunner'],
  ['gunner', 'runner', 'brute', 'gunner', 'runner', 'brute', 'gunner'],
  ['brute', 'boss', 'runner', 'gunner', 'brute', 'gunner'],
  ['runner', 'gunner', 'brute', 'runner', 'gunner', 'brute', 'runner', 'gunner', 'brute'],
  ['gunner', 'boss', 'runner', 'brute', 'gunner', 'runner', 'brute'],
  ['boss', 'brute', 'gunner', 'runner', 'gunner', 'brute']
];
const finalWave = waves.length;
const enemies = {
  runner: { size: 12, hp: 2, speed: 86, interval: 2.45, range: 120, palette: 2, points: 90 },
  gunner: { size: 13, hp: 3, speed: 58, interval: 1.65, range: 200, palette: 3, points: 145 },
  brute: { size: 16, hp: 6, speed: 43, interval: 2.7, range: 148, palette: 4, points: 230 }
};
const bosses = {
  2: {
    name: 'МЯСОРУБ', tell: 'ВЕЕР КАРТЕЧИ', hp: 34, size: 33, color: '#ff7855', points: 900, cycle: 3.9,
    lines: {
      intro: 'Ну чё, жестянки? Сейчас перекручу вас на фарш!',
      move: ['У меня в гусеницах чей-то зуб. Не ваш?', 'Отъедьте, блядь. Мне тут кишки намотало.'],
      attack: 'Ловите картечь! Хрустите громче!'
    }
  },
  4: {
    name: 'ГНИЛОГЛОТ', tell: 'ТАРАН', hp: 48, size: 31, color: '#c4f060', points: 1450, cycle: 4.2,
    lines: {
      intro: 'Я слопал свалку. Вы у меня на десерт!',
      move: ['Фу. Солярка с привкусом носков.', 'Подъезжайте. У меня в брюхе как раз два места.'],
      attack: 'Разойдись, суки! Гниль на колёсах!'
    }
  },
  6: {
    name: 'ШИПОМАТЬ', tell: 'КОЛЬЦО ШИПОВ', hp: 62, size: 34, color: '#f18bcb', points: 2300, cycle: 4.0,
    lines: {
      intro: 'Мамочка приехала. Мамочка вся в гвоздях.',
      move: ['Детки, выползайте. Мама нашла вам железо жевать.', 'Хорошие танчики. Противно будет вас обнимать.'],
      attack: 'Не вертитесь, блядь! Мамочка щас осыплется!'
    }
  },
  7: {
    name: 'ФИЛИПП КИРКОРОВ', tell: 'ЗОЛОТОЙ ВЕЕР', hp: 108, size: 44, color: '#ffcb63', points: 5500, cycle: 4.6,
    lines: {
      intro: 'Добрый вечер, жестянки. Моя шуба заняла весь экран.',
      move: ['Здесь был выход? Простите, я его зашубил.', 'Пушистость повышена. Прижимная сила безобразная.'],
      attack: 'Свет! Конфетти! Шубу на боевой режим!'
    }
  }
};
const pickups = {
  repair: { color: '#c7ff79', icon: '+' },
  shield: { color: '#8bf1ff', icon: '⬡', message: 'ЩИТ · 3 УДАРА', charges: 3, duration: 12 },
  spread: { color: '#ffc469', icon: 'Ⅲ', message: 'КАРТЕЧЬ · 8 ЗАЛПОВ', label: 'КАРТЕЧЬ', rounds: 8 },
  slug: { color: '#f6a0fa', icon: '◆', message: 'КУВАЛДА · 5 СНАРЯДОВ', label: 'КУВАЛДА', rounds: 5 },
  core: { color: '#fbbb68', icon: '✚', message: 'РЕМОНТ РЕАКТОРА' }
};
const bossMemes = {
  2: {
    skin: 'receipt', decal: 'ФАРШ',
    intro: ['ЧЕК МЯСОРУБА', 'Два танчика по акции', 'ИТОГО: ПИЗДЕЦ'],
    attack: ['ВОЗВРАТ НА КАССЕ', 'Вашу броню приняли', 'Фарш возврату не подлежит']
  },
  4: {
    skin: 'road', decal: 'ТАРАН',
    intro: ['ДОРОЖНЫЕ РАБОТЫ', 'Я в своём таране уже преисполнился', 'Объезд через жопу'],
    attack: ['ОБГОН ЗАПРЕЩЁН', 'Опять инструктор орёт', 'Так это ж я ору']
  },
  6: {
    skin: 'chat', decal: 'МАМА',
    intro: ['СЕМЕЙНЫЙ ЧАТ', 'Сынок: мам, я уже поел', 'Мамочка: я не спрашивала'],
    attack: ['МАМИН ГОЛОСОВОЙ', 'Сынок, у тебя на броне нитка', 'Щас откушу']
  },
  7: {
    skin: 'finale', decal: 'ФИЛИПП',
    intro: ['РАЙДЕР НА ФИНАЛ', 'Одна шуба на весь ангар', 'Два танка. Чистить вручную.'],
    attack: ['СРОЧНО В ХИМЧИСТКУ', 'На мехе обнаружены танки', 'Вытряхнуть конфетти']
  }
};
const tankJokes = [
  ['Я ЧИСТО СПРОСИТЬ', 'ПАЦАНЫ, ТУТ НЕСЁТ СОЛЯРКОЙ', 'Я ЭТОТ ТАНК В ПАКЕТЕ НЁС'],
  ['МАМ, Я ТАНК', 'А ЧЁ ОН ТАКОЙ ГНИЛОЙ?', 'МНЕ МЕДАЛЬ И ТУАЛЕТ']
];
const statsDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
let runInfo;
let historyWrites = Promise.resolve();
let historyRuns = [];
let historyPage = 0;
let historyRequest = 0;
let lastCheckpoint = 0;
const layouts = [
  [[3, 3, 3, 1, 0], [8, 2, 1, 2, 1], [2, 5, 1, 2, 1], [5, 5, 3, 1, 0], [5, 7, 1, 2, 1],
    [8, 8, 2, 1, 0], [2, 10, 3, 1, 0], [7, 11, 1, 2, 1], [10, 12, 1, 1, 0], [3, 13, 2, 1, 1]],
  [[2, 2, 1, 3, 1], [5, 2, 4, 1, 0], [5, 4, 1, 2, 1], [8, 5, 2, 2, 0], [2, 8, 2, 1, 0],
    [5, 8, 3, 1, 1], [8, 10, 1, 3, 0], [3, 11, 3, 1, 0], [2, 13, 1, 1, 1]],
  [[4, 2, 2, 1, 1], [2, 4, 3, 1, 0], [7, 4, 1, 3, 1], [3, 6, 2, 2, 0], [9, 7, 1, 2, 0],
    [5, 8, 1, 3, 1], [2, 10, 2, 1, 0], [7, 10, 3, 1, 0], [3, 12, 3, 1, 1], [9, 13, 1, 1, 0]],
  [[2, 2, 4, 1, 0], [7, 2, 2, 2, 1], [3, 4, 1, 3, 1], [5, 6, 4, 1, 0], [2, 9, 4, 1, 0],
    [8, 8, 1, 3, 1], [4, 10, 1, 2, 1], [6, 11, 2, 1, 0], [9, 12, 1, 1, 0], [1, 13, 2, 1, 0]],
  [[2, 2, 2, 2, 1], [6, 2, 3, 1, 0], [5, 4, 1, 2, 0], [8, 5, 1, 3, 1], [2, 7, 3, 1, 0],
    [4, 9, 3, 1, 1], [2, 11, 2, 1, 0], [7, 11, 3, 1, 0], [5, 13, 2, 1, 0]],
  [[3, 2, 2, 1, 0], [6, 3, 1, 2, 1], [2, 5, 2, 2, 0], [7, 6, 2, 1, 1], [4, 8, 2, 1, 1],
    [8, 8, 2, 1, 0], [2, 10, 1, 3, 1], [5, 10, 2, 2, 0], [8, 12, 2, 1, 0], [4, 13, 2, 1, 0]],
  [[3, 2, 3, 1, 1], [7, 4, 1, 2, 1], [3, 5, 2, 1, 0], [5, 7, 2, 1, 0],
    [7, 9, 2, 1, 1], [2, 10, 2, 2, 0], [4, 13, 3, 1, 1], [9, 12, 1, 1, 0]]
];

let state = 'menu';
let audio;
const roundOscillators = new Set();
let fullscreenOnStart = true;
let fullscreenDenied = false;
let muted = false;
let players;
let core;
let walls;
let bots;
let bullets;
let particles;
let drops;
let wave;
let score;
let time;
let queue;
let spawnDelay;
let nextWave;
let introTime;
let flowTimer;
let routes;
let shake;
let announcementTime;
let pickupMisses;
let dialogueTime;
let voiceClip;
let memeTime;
let lastHud = '';
let lastTime = 0;
let accumulator = 0;

function spawnGates() {
  return [
    { x: width / 2, y: 58 }, { x: 57, y: 29 }, { x: width - 57, y: 29 },
    { x: 29, y: 270 }, { x: width - 29, y: 270 }
  ];
}

function makeWalls(index) {
  const padding = (columns - baseColumns) / 2;
  const positions = new Map();
  function pair(col, row, metal) {
    for (const x of [col, columns - col - 1]) {
      positions.set(row * columns + x, { col: x, row, metal, hp: metal ? Infinity : 3 });
    }
  }
  for (const [col, row, w, h, metal] of layouts[index]) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) pair(padding + col + dx, row + dy, metal);
    }
  }
  if (padding >= 3) {
    const side = Math.floor(padding / 2);
    pair(side, 3 + index % 3, 1);
    pair(side, 10 + index % 3, 0);
    pair(side + 1, 10 + index % 3, 0);
  }
  if (bosses[index + 1]) {
    const row = 12;
    const center = columns / 2;
    for (let col = center - 2; col < center + 2; col++) {
      positions.set(row * columns + col, { col, row, metal: false, hp: 3, crate: true });
    }
  }
  return [...positions.values()];
}

function clearSpace(unit, others = []) {
  const size = unit.size ?? 8;
  const shape = { ...unit, size };
  function free(x, y) {
    return !blocked(shape, x, y, []) && !others.some(other =>
      other !== unit && Math.hypot(x - other.x, y - other.y) < size + other.size
    );
  }
  if (free(unit.x, unit.y)) return;
  let best = Infinity;
  let position = null;
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < columns - 1; col++) {
      const x = (col + .5) * tile;
      const y = (row + .5) * tile;
      const distance = Math.hypot(x - unit.x, y - unit.y);
      if (distance < best && free(x, y)) {
        position = { x, y };
        best = distance;
      }
    }
  }
  if (position) Object.assign(unit, position);
}

function resizeArena() {
  if (!screen.clientWidth || !screen.clientHeight) return;
  const fit = screen.clientWidth / screen.clientHeight * height / tile;
  const nextColumns = clamp(Math.round(fit / 2) * 2, baseColumns, 84);
  if (nextColumns === columns) return;
  const shift = (nextColumns - columns) / 2;
  columns = nextColumns;
  width = columns * tile;
  canvas.width = width;
  field.width = width;
  for (const unit of [core, ...players, ...bots, ...bullets, ...drops, ...particles]) unit.x += shift * tile;
  if (state === 'menu') walls = makeWalls(0);
  else for (const wall of walls) wall.col += shift;
  const tanks = [...players, ...bots];
  for (const unit of tanks) clearSpace(unit, tanks);
  for (const drop of drops) clearSpace(drop);
  flowTimer = 0;
  paintFloor();
}

function reset() {
  players = [0, 1].map(index => ({
    x: width / 2 + (index ? 73 : -73), y: 492, size: 13, angle: -Math.PI / 2,
    hp: 6, maxHp: 6, index, cooldown: 0, invulnerable: 0, repair: 0,
    shield: 0, shieldTime: 0, weapon: null, rounds: 0, pickupNote: null, comicNote: null, jokes: 0,
    aimHold: 0, stats: { kills: 0, bosses: 0, damage: 0, revives: 0, downs: 0 }
  }));
  core = { x: width / 2, y: 518, size: 18, hp: 12, maxHp: 12, flash: 0 };
  walls = makeWalls(0);
  bots = [];
  bullets = [];
  particles = [];
  drops = [];
  queue = [];
  wave = 0;
  paintFloor();
  score = 0;
  time = 0;
  introTime = 2.15;
  nextWave = 0;
  spawnDelay = 0;
  flowTimer = 0;
  routes = [];
  shake = 0;
  announcementTime = 0;
  pickupMisses = 0;
  clearBossLine();
  clearBossMeme();
  stopRoundMusic();
  keys.clear();
  lastHud = '';
  hud.announcement.hidden = true;
  updateHud();
}

function start() {
  if (state === 'playing' || state === 'paused') saveRun('abandoned');
  reset();
  const startedAt = Date.now();
  const id = globalThis.crypto?.randomUUID?.() ?? `${startedAt}-${Math.random().toString(36).slice(2)}`;
  runInfo = { id, startedAt, cleared: 0, totalWaves: waves.length };
  lastCheckpoint = 0;
  state = 'playing';
  hud.overlay.hidden = true;
  hud.pause.disabled = false;
  hud.pause.removeAttribute('aria-pressed');
  clearMenuFocus();
  announce('СЕКТОР ОТКРЫТ. ДЕРЖИТЕ РЕАКТОР.', introTime);
  tone('start');
  hud.start.blur();
}

function showOverlay(tag, title, copy, button, hint = '') {
  hud['overlay-tag'].textContent = tag;
  hud['overlay-title'].textContent = title;
  hud['overlay-copy'].textContent = copy;
  hud.start.textContent = button;
  hud['menu-restart'].hidden = state !== 'paused';
  hud['overlay-hint'].textContent = hint;
  hud['overlay-hint'].hidden = !hint;
  hud.overlay.hidden = false;
  clearMenuFocus();
  hud.start.focus({ preventScroll: true });
}

function pause() {
  if (state !== 'playing') return;
  state = 'paused';
  keys.clear();
  showOverlay('БОЙ ПРИОСТАНОВЛЕН', 'ПАУЗА', 'Оба танка на месте.', 'ПРОДОЛЖИТЬ', 'ESC / B · ВЕРНУТЬСЯ В БОЙ');
  hud.pause.setAttribute('aria-pressed', 'true');
  voiceClip?.pause();
  stopRoundMusic();
  saveRun();
}

function resume() {
  state = 'playing';
  keys.clear();
  hud.overlay.hidden = true;
  hud.pause.removeAttribute('aria-pressed');
  clearMenuFocus();
  hud.start.blur();
  hud.pause.blur();
  if (!muted && voiceClip && !voiceClip.ended) voiceClip.play().catch(() => {});
}

function finish(won) {
  state = won ? 'won' : 'lost';
  keys.clear();
  hud.pause.disabled = true;
  hud.announcement.hidden = true;
  clearBossLine();
  clearBossMeme();
  stopRoundMusic();
  saveRun(state);
  const reason = core.hp === 0 ? 'Реактор уничтожен.' : 'Оба танка подбиты.';
  showOverlay(
    won ? 'СЕКТОР ЗАЧИЩЕН' : 'СЕКТОР ПОТЕРЯН',
    won ? 'ВЫЖИЛИ' : 'ПРОРВАЛИСЬ',
    won ? 'Финальный босс побеждён. Реактор держится.' : reason,
    'ЕЩЁ БОЙ', `СЧЁТ ${String(score).padStart(5, '0')} · ВОЛНА ${wave} / ${waves.length}`
  );
  tone(won ? 'start' : 'loss');
}

function runSnapshot(status) {
  if (!runInfo || !wave) return null;
  return {
    ...runInfo, status, wave, score, duration: Math.floor(time),
    reactor: Math.ceil(core.hp / core.maxHp * 100),
    players: players.map(player => ({ ...player.stats }))
  };
}

function saveRun(status = 'playing') {
  const entry = runSnapshot(status);
  if (!entry) return;
  lastCheckpoint = time;
  historyWrites = historyWrites.catch(() => {}).then(() => battleArchive.save(entry));
  historyWrites.catch(() => {});
}

function durationLabel(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function renderHistory() {
  let bestRun;
  let mostCleared = 0;
  const totals = [0, 0];
  for (const run of historyRuns) {
    if (!bestRun || run.wave > bestRun.wave) bestRun = run;
    mostCleared = Math.max(mostCleared, run.cleared);
    run.players.forEach((stats, index) => { totals[index] += stats.kills; });
  }
  hud['stats-best'].textContent = bestRun ? `${bestRun.wave} / ${bestRun.totalWaves ?? 6}` : '—';
  hud['stats-best'].title = mostCleared ? `Отбито волн: ${mostCleared}` : '';
  hud['stats-total-one'].textContent = totals[0];
  hud['stats-total-two'].textContent = totals[1];
  hud['stats-newer'].disabled = historyPage === 0;
  hud['stats-older'].disabled = historyPage + 1 >= historyRuns.length;
  hud['stats-page'].textContent = historyRuns.length ? `${historyPage + 1} / ${historyRuns.length}` : '';
  const run = historyRuns[historyPage];
  hud['stats-run'].hidden = !run;
  if (!run) return;
  const result = run.status === 'won' ? 'ПОБЕДА' : run.status === 'lost' ? 'ПОРАЖЕНИЕ' :
    run.status === 'playing' && run.id === runInfo?.id ? 'ТЕКУЩИЙ БОЙ' : 'БОЙ ПРЕРВАН';
  hud['stats-result'].textContent = result;
  const date = new Date(run.startedAt);
  hud['stats-date'].dateTime = date.toISOString();
  hud['stats-date'].textContent = statsDate.format(date);
  hud['stats-details'].textContent = `Волна ${run.wave} / ${run.totalWaves ?? 6} · отбито ${run.cleared} · счёт ${run.score} · ${durationLabel(run.duration)} · реактор ${run.reactor}%`;
  hud['stats-players'].replaceChildren(...run.players.map((stats, index) => {
    const row = document.createElement('tr');
    row.className = index ? 'pilot-two' : 'pilot-one';
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = `${index + 1}P`;
    row.append(name, ...['kills', 'bosses', 'damage', 'revives', 'downs'].map(key => {
      const cell = document.createElement('td');
      cell.textContent = stats[key];
      return cell;
    }));
    return row;
  }));
}

async function openHistory() {
  const request = ++historyRequest;
  hud.overlay.hidden = true;
  hud['stats-overlay'].hidden = false;
  hud['stats-back'].focus({ preventScroll: true });
  historyRuns = [];
  historyPage = 0;
  const notice = hud['stats-notice'];
  notice.hidden = false;
  notice.textContent = 'Загрузка боёв…';
  renderHistory();
  if (state === 'paused') saveRun();
  try {
    await historyWrites;
    const runs = await battleArchive.list();
    if (request !== historyRequest) return;
    historyRuns = runs;
    notice.textContent = 'Сыгранных боёв пока нет.';
    notice.hidden = runs.length !== 0;
  } catch {
    if (request !== historyRequest) return;
    const current = runSnapshot(state === 'paused' ? 'playing' : state);
    if (current) historyRuns = [current];
    notice.textContent = 'Локальная база недоступна. История между запусками не сохраняется.';
  }
  renderHistory();
}

function closeHistory() {
  historyRequest++;
  hud['stats-overlay'].hidden = true;
  hud.overlay.hidden = false;
  hud['menu-stats'].focus({ preventScroll: true });
}

function historyTurn(amount) {
  historyPage = clamp(historyPage + amount, 0, Math.max(0, historyRuns.length - 1));
  renderHistory();
}

function announce(message, duration) {
  hud.announcement.textContent = message;
  hud.announcement.hidden = false;
  announcementTime = duration;
}

function stopVoice() {
  voiceClip?.pause();
  voiceClip = undefined;
}

function clearBossLine() {
  stopVoice();
  dialogueTime = 0;
  hud['boss-line'].hidden = true;
}

function bossLine(bot, event) {
  if (dialogueTime > 0) return false;
  const index = bot.moveLines % bot.lines.move.length;
  const phrase = event === 'move' ? bot.lines.move[index] : bot.lines[event];
  const filename = event === 'move' ? `move-${index}` : event;
  dialogueTime = Math.max(2.6, phrase.length / 14 + .5);
  hud['boss-line'].textContent = phrase;
  hud['boss-line'].hidden = false;
  if (!muted) {
    const clip = new Audio(`voices/${wave}-${filename}.wav`);
    voiceClip = clip;
    clip.volume = .83;
    clip.addEventListener('loadedmetadata', () => {
      if (voiceClip === clip && Number.isFinite(clip.duration)) dialogueTime = Math.max(dialogueTime, clip.duration + .15);
    }, { once: true });
    clip.play().catch(() => {});
  }
  return true;
}

function clearBossMeme() {
  memeTime = 0;
  hud['meme-card'].hidden = true;
}

function showBossMeme(event) {
  const meme = bossMemes[wave];
  const [banner, main, reply] = meme[event];
  hud['meme-card'].dataset.skin = meme.skin;
  hud['meme-banner'].textContent = banner;
  hud['meme-main'].textContent = main;
  hud['meme-reply'].textContent = reply;
  hud['meme-card'].hidden = false;
  memeTime = event === 'intro' ? 4.1 : 3.2;
}

function tone(kind, playerIndex = 0) {
  if (muted || !audio || audio.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  const sounds = {
    shot: [playerIndex ? 290 : 390, 85, .09, .038, 'square'],
    enemy: [195, 86, .08, .022, 'sawtooth'],
    hit: [135, 62, .08, .040, 'triangle'],
    boom: [95, 29, .31, .12, 'sawtooth'],
    warn: [120, 310, .35, .065, 'triangle'],
    repair: [340, 790, .24, .056, 'square'],
    start: [140, 540, .36, .061, 'square'],
    loss: [300, 58, .62, .062, 'triangle']
  };
  const [from, to, duration, level, type] = sounds[kind];
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function unlockSound() {
  if (muted || !window.AudioContext || navigator.userActivation?.hasBeenActive === false) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}

function stopRoundMusic() {
  for (const oscillator of roundOscillators) oscillator.stop();
  roundOscillators.clear();
}

function playRoundMusic() {
  if (muted || audio?.state !== 'running') return;
  stopRoundMusic();
  const step = .105;
  const now = audio.currentTime + .025;
  const finale = wave === finalWave;
  const motif = finale
    ? [48, 48, 55, 60, 63, 67, 66, 63, 67, 72, 75, 79, 84]
    : [57, 57, 64, 69, 72, 69, 64, 67, 69, 72, 76, 81, 76];

  function oscillator(type, frequency, start, end) {
    const node = audio.createOscillator();
    node.type = type;
    node.frequency.value = frequency;
    node.start(start);
    node.stop(end);
    roundOscillators.add(node);
    node.onended = () => roundOscillators.delete(node);
    return node;
  }

  for (const [index, note] of motif.entries()) {
    const pitch = 440 * 2 ** ((note - 69) / 12);
    const start = now + step * index;
    const end = start + (index === motif.length - 1 ? .35 : .14);
    const carrier = oscillator('sine', pitch, start, end);
    const modulator = oscillator('sine', pitch * 2, start, end);
    const modulation = audio.createGain();
    modulation.gain.setValueAtTime(pitch * 1.65, start);
    modulation.gain.exponentialRampToValueAtTime(pitch * .12, end);
    modulator.connect(modulation).connect(carrier.frequency);
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(index % 4 === 0 ? .105 : .072, start);
    envelope.gain.exponentialRampToValueAtTime(.001, end);
    carrier.connect(envelope).connect(audio.destination);
    if (index % 2 === 0) {
      const bass = oscillator('square', pitch / 4, start, start + .13);
      const volume = audio.createGain();
      volume.gain.setValueAtTime(.036, start);
      volume.gain.exponentialRampToValueAtTime(.001, start + .13);
      bass.connect(volume).connect(audio.destination);
    }
  }
}

function fillsMonitor() {
  return location.protocol === 'file:' &&
    Math.abs(window.innerWidth - window.screen.width) <= 2 &&
    Math.abs(window.innerHeight - window.screen.height) <= 2 &&
    Math.abs(window.innerHeight - window.outerHeight) <= 2;
}

function updateFullscreenButton() {
  const pageMode = Boolean(document.fullscreenElement);
  const windowMode = !pageMode && fillsMonitor();
  hud.fullscreen.setAttribute('aria-pressed', String(pageMode || windowMode));
  hud.fullscreen.textContent = pageMode ? '⛶ ВЕРНУТЬ ОКНО' : windowMode ? 'F11 · ВЕРНУТЬ ОКНО' :
    fullscreenDenied ? 'F11 · НА ВЕСЬ ЭКРАН' : '⛶ НА ВЕСЬ ЭКРАН';
  hud.fullscreen.setAttribute('aria-label', pageMode || windowMode ? 'Выйти из полноэкранного режима' : 'На весь экран');
  hud.fullscreen.title = windowMode || fullscreenDenied ? 'Переключите режим окна клавишей F11' : '';
}

function enterFullscreen() {
  if (document.fullscreenElement || fillsMonitor()) return;
  if (!document.fullscreenEnabled) {
    fullscreenDenied = true;
    updateFullscreenButton();
    return;
  }
  document.documentElement.requestFullscreen().catch(() => {
    fullscreenDenied = true;
    updateFullscreenButton();
  });
}

hud.fullscreen.addEventListener('click', () => {
  if (fillsMonitor() && !document.fullscreenElement) return;
  fullscreenOnStart = !document.fullscreenElement;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else enterFullscreen();
  hud.fullscreen.blur();
});
document.addEventListener('fullscreenchange', updateFullscreenButton);
window.addEventListener('resize', updateFullscreenButton);

function padButton(gamepad, index) {
  const button = gamepad?.buttons[index];
  return Boolean(button && (button.pressed || button.value >= .32));
}

function stick(gamepad, start, deadZone, curve) {
  const x = gamepad?.axes[start] ?? 0;
  const y = gamepad?.axes[start + 1] ?? 0;
  const length = Math.hypot(x, y);
  if (length <= deadZone) return { x: 0, y: 0 };
  const strength = Math.min(1, (length - deadZone) / (1 - deadZone)) ** curve;
  return { x: x / length * strength, y: y / length * strength };
}

function padInput(gamepad, suppressConfirm = false) {
  const x = Number(padButton(gamepad, xbox.right)) - Number(padButton(gamepad, xbox.left));
  const y = Number(padButton(gamepad, xbox.down)) - Number(padButton(gamepad, xbox.up));
  const length = Math.hypot(x, y);
  return {
    move: length ? { x: x / length, y: y / length } : stick(gamepad, 0, .25, 1.24),
    digital: length > 0,
    aim: stick(gamepad, 2, .30, 1.18),
    fire: (!suppressConfirm && padButton(gamepad, xbox.a)) || padButton(gamepad, xbox.rt)
  };
}

function clearMenuFocus() {
  menuChoice = 0;
  for (const choice of menuChoices) choice.classList.remove('pad-focus');
}

function focusMenuChoice(index) {
  const choices = menuChoices.filter(choice => !choice.hidden);
  const choice = choices[(index + choices.length) % choices.length];
  menuChoices.forEach(button => button.classList.toggle('pad-focus', button === choice));
  choice.focus({ preventScroll: true });
}

function menuInput(pad) {
  const navigation = padInput(pad);
  const move = navigation.digital ? navigation.move : stick(pad, 0, .22, 1);
  const axis = Math.abs(move.y) >= Math.abs(move.x) ? move.y : move.x;
  return {
    direction: Math.abs(axis) > .54 ? Math.sign(axis) : 0,
    confirm: padButton(pad, xbox.a),
    back: padButton(pad, xbox.b),
    toggle: padButton(pad, xbox.menu),
    sound: padButton(pad, xbox.x),
    joke: padButton(pad, xbox.y)
  };
}

function updatePadMenu() {
  const action = { direction: 0, confirm: false, back: false, toggle: false, sound: false };
  const focused = document.hasFocus();
  for (const [index, slot] of gamepadSlots.entries()) {
    if (!slot) continue;
    const previous = slot.menuInput;
    const current = menuInput(slot.pad);
    for (const key of ['confirm', 'back', 'toggle', 'sound']) action[key] ||= current[key] && !previous?.[key];
    if (current.direction !== previous?.direction) action.direction ||= current.direction;
    if (focused && state === 'playing' && current.joke && !previous?.joke) tellTankJoke(players[index]);
    slot.menuInput = current;
    if (!current.confirm) slot.suppressFire = false;
  }
  if (!focused) return;
  if (!hud['stats-overlay'].hidden) {
    if (action.confirm || action.back || action.toggle) closeHistory();
    else if (action.direction) historyTurn(action.direction);
    return;
  }
  if (state === 'playing') {
    if (action.toggle) pause();
    else if (action.sound) hud.sound.click();
    return;
  }
  const choices = menuChoices.filter(choice => !choice.hidden);
  if (action.direction) focusMenuChoice(choices.indexOf(menuChoices[menuChoice]) + action.direction);
  if (action.toggle || (state === 'paused' && action.back)) {
    activateBattleChoice(hud.start);
  } else if (action.confirm) {
    const choice = menuChoices[menuChoice];
    if (choice === hud['menu-sound'] || choice === hud['menu-stats']) choice.click();
    else activateBattleChoice(choice);
  } else if (action.sound) {
    hud['menu-sound'].click();
  }
}

function activateBattleChoice(choice) {
  for (const slot of gamepadSlots) {
    if (slot?.menuInput?.confirm) slot.suppressFire = true;
  }
  choice.click();
}

function tellTankJoke(player) {
  if (!alive(player) || player.comicNote?.expires > time) return;
  const jokes = tankJokes[player.index];
  player.comicNote = {
    text: jokes[player.jokes++ % jokes.length],
    color: palettes[player.index].edge,
    expires: time + 2.2
  };
}

function updateGamepadHud() {
  const value = gamepadSlots.map(slot => slot?.pad ? slot.index + ':' + slot.id : '').join('|');
  if (value === lastGamepadHud) return;
  lastGamepadHud = value;
  const count = gamepadSlots.filter(slot => slot?.pad).length;
  gamepadSlots.forEach((slot, index) => {
    const indicator = hud[index ? 'pad-two' : 'pad-one'];
    indicator.hidden = !slot?.pad;
    indicator.title = slot?.pad ? slot.id || 'Геймпад подключён' : '';
    indicator.setAttribute('aria-label', slot?.pad ? 'Геймпад подключён' : '');
  });
  if (!gamepadsAvailable) {
    hud['pad-status'].textContent = 'Геймпады недоступны в этом браузере';
  } else if (count === 0) {
    hud['pad-status'].textContent = 'Геймпады 0/2 · нажмите A в порядке игроков';
  } else if (count === 1) {
    hud['pad-status'].textContent = 'Геймпады 1/2 · нажмите A на втором';
  } else {
    hud['pad-status'].textContent = 'Геймпады 2/2 · стик / крестовина · RT / A огонь';
  }
}

function updateGamepads() {
  if (!gamepadsAvailable) {
    updateGamepadHud();
    return;
  }
  let connected;
  try {
    connected = Array.from(navigator.getGamepads()).filter(pad => pad?.connected);
  } catch {
    gamepadsAvailable = false;
    for (const slot of gamepadSlots) {
      if (slot) slot.pad = null;
    }
    lastGamepadHud = '';
    updateGamepadHud();
    return;
  }
  for (const slot of gamepadSlots) {
    if (slot) slot.pad = connected.find(pad => pad.index === slot.index && pad.id === slot.id) ?? null;
  }
  for (const pad of connected) {
    if (gamepadSlots.some(slot => slot?.pad === pad)) continue;
    const active = pad.buttons.some((_, index) => padButton(pad, index)) || pad.axes.some(axis => Math.abs(axis) > .45);
    if (!active) continue;
    let index = gamepadSlots.findIndex(slot => slot && !slot.pad && slot.id === pad.id);
    if (index < 0) index = gamepadSlots.findIndex(slot => !slot);
    if (index < 0) index = gamepadSlots.findIndex(slot => !slot.pad);
    if (index >= 0) gamepadSlots[index] = { index: pad.index, id: pad.id, pad };
  }
  updatePadMenu();
  updateGamepadHud();
}

hud.start.addEventListener('click', () => {
  unlockSound();
  if (state === 'menu' && fullscreenOnStart && navigator.userActivation?.isActive !== false) enterFullscreen();
  if (state === 'paused') resume();
  else start();
});
hud['menu-restart'].addEventListener('click', () => {
  unlockSound();
  start();
});
hud['menu-stats'].addEventListener('click', openHistory);
hud['stats-back'].addEventListener('click', closeHistory);
hud['stats-newer'].addEventListener('click', () => historyTurn(-1));
hud['stats-older'].addEventListener('click', () => historyTurn(1));
hud.pause.addEventListener('click', () => state === 'paused' ? resume() : pause());
function toggleSound() {
  muted = !muted;
  unlockSound();
  for (const button of [hud.sound, hud['menu-sound']]) {
    button.setAttribute('aria-pressed', String(!muted));
    button.textContent = muted ? 'ЗВУК ВЫКЛ' : 'ЗВУК ВКЛ';
  }
  if (muted) {
    stopVoice();
    stopRoundMusic();
  }
  if (!muted) tone('repair');
  if (state === 'playing') hud.sound.blur();
}
hud.sound.addEventListener('click', toggleSound);
hud['menu-sound'].addEventListener('click', toggleSound);
menuChoices.forEach((choice, index) => {
  choice.addEventListener('focus', () => {
    menuChoice = index;
    for (const other of menuChoices) {
      if (other !== choice) other.classList.remove('pad-focus');
    }
  });
});
window.addEventListener('keydown', event => {
  if (!hud['stats-overlay'].hidden) {
    if (event.code === 'Escape') {
      event.preventDefault();
      closeHistory();
    } else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      historyTurn(event.code === 'ArrowLeft' ? -1 : 1);
    }
    return;
  }
  if (event.code === 'Escape' && !event.repeat && (state === 'playing' || state === 'paused')) {
    event.preventDefault();
    if (state === 'paused') resume();
    else pause();
    return;
  }
  if (state !== 'playing' || !playKeys.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target instanceof HTMLButtonElement && ['Enter', 'Space'].includes(event.code)) return;
  if (!audio) unlockSound();
  event.preventDefault();
  keys.add(event.code);
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('pointerdown', () => {
  if (state === 'playing' && !audio) unlockSound();
});
window.addEventListener('blur', pause);
window.addEventListener('pagehide', () => {
  if (state === 'playing' || state === 'paused') saveRun();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const alive = target => target.hp > 0;

function touchesWall(x, y, size, wall) {
  const boxX = wall.col * tile + 1;
  const boxY = wall.row * tile + 1;
  return Math.hypot(x - clamp(x, boxX, boxX + tile - 2), y - clamp(y, boxY, boxY + tile - 2)) < size;
}

function blocked(entity, x, y, group) {
  const pad = entity.size + 11;
  if (x < pad || x > width - pad || y < pad || y > height - pad) return true;
  if (Math.hypot(x - core.x, y - core.y) < entity.size + core.size + 1) return true;
  if (walls.some(wall => wall.hp > 0 && touchesWall(x, y, entity.size, wall))) return true;
  return group.some(other => other !== entity && alive(other) &&
    Math.hypot(x - other.x, y - other.y) < entity.size + other.size - 2 &&
    Math.hypot(x - other.x, y - other.y) < distance(entity, other)
  );
}

function move(entity, dx, dy, group) {
  const oldX = entity.x;
  const oldY = entity.y;
  if (!blocked(entity, entity.x + dx, entity.y, group)) entity.x += dx;
  if (!blocked(entity, entity.x, entity.y + dy, group)) entity.y += dy;
  return Math.hypot(entity.x - oldX, entity.y - oldY);
}

function clearShot(from, to) {
  const steps = Math.ceil(distance(from, to) / 14);
  for (let index = 1; index < steps; index++) {
    const ratio = index / steps;
    const x = from.x + (to.x - from.x) * ratio;
    const y = from.y + (to.y - from.y) * ratio;
    if (walls.some(wall => wall.hp > 0 && touchesWall(x, y, 4, wall))) return false;
  }
  return true;
}

function shoot(unit, angle, side, color, speed = 335, damage = 1, size = 4) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const reach = unit.size + 3;
  bullets.push({
    x: unit.x + dx * reach, y: unit.y + dy * reach, dx, dy, speed, side, color, damage, size,
    owner: side === 'ally' ? unit.index : null
  });
  if (side === 'ally') sparks(unit.x + dx * reach, unit.y + dy * reach, color, 3, 65);
}

function sparks(x, y, color, count, force) {
  for (let index = 0; index < count; index++) {
    const angle = Math.random() * tau;
    const speed = force * (.2 + Math.random() * .8);
    particles.push({
      x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, life: .17 + Math.random() * .45,
      size: 2 + Math.floor(Math.random() * 5), color
    });
  }
}

function explosion(x, y, color, big = false) {
  sparks(x, y, color, big ? 65 : 28, big ? 250 : 142);
  sparks(x, y, '#ffe4a3', big ? 27 : 10, big ? 175 : 100);
  shake = Math.max(shake, big ? .40 : .13);
  tone('boom');
}

function damagePlayer(player, damage) {
  if (!alive(player) || player.invulnerable > 0) return;
  if (player.shield > 0) {
    player.shield--;
    player.invulnerable = .23;
    sparks(player.x, player.y, pickups.shield.color, 14, 120);
    tone('hit');
    return;
  }
  player.hp = Math.max(0, player.hp - damage);
  player.invulnerable = 1;
  if (player.hp === 0) {
    player.repair = 0;
    player.stats.downs++;
    explosion(player.x, player.y, palettes[player.index].shell);
    saveRun();
  } else {
    sparks(player.x, player.y, palettes[player.index].edge, 9, 100);
    tone('hit');
  }
}

function damageCore(damage) {
  core.hp = Math.max(0, core.hp - damage);
  core.flash = .27;
  sparks(core.x, core.y, '#ffb264', 14, 112);
  if (core.hp === 0) explosion(core.x, core.y, '#ff9454', true);
  else tone('hit');
  saveRun();
}

function damageBot(bot, damage, owner) {
  if (!alive(bot)) return;
  const player = owner == null ? null : players[owner];
  if (player) player.stats.damage += Math.min(bot.hp, damage);
  bot.hp = Math.max(0, bot.hp - damage);
  bot.flash = .10;
  if (bot.hp > 0) {
    sparks(bot.x, bot.y, '#ffd48c', 5, 84);
    return;
  }
  score += bot.points;
  if (player) {
    player.stats.kills++;
    if (bot.boss) player.stats.bosses++;
  }
  explosion(bot.x, bot.y, bot.boss ? bot.color : palettes[bot.palette].edge, bot.boss);
  if (bot.boss) {
    clearBossLine();
    dropPickup(bot, 'core');
  } else if (Math.random() < .46 || pickupMisses >= 3) {
    pickupMisses = 0;
    dropPickup(bot, randomPickup(Math.random()));
  } else {
    pickupMisses++;
  }
  saveRun();
}

function randomPickup(roll) {
  if (roll < .38) return 'repair';
  if (roll < .65) return 'shield';
  if (roll < .86) return 'spread';
  return 'slug';
}

function dropPickup(bot, kind) {
  drops.push({ x: bot.x, y: bot.y, life: kind === 'core' ? 23 : 18, kind });
}

function canCollect(player, drop) {
  if (!alive(player) || distance(player, drop) >= 25) return false;
  switch (drop.kind) {
    case 'core': return core.hp < core.maxHp || player.hp < player.maxHp;
    case 'repair': return player.hp < player.maxHp;
    case 'shield': return player.shield < pickups.shield.charges || player.shieldTime < pickups.shield.duration - 1;
    default: return player.weapon !== drop.kind || player.rounds < pickups[drop.kind].rounds;
  }
}

function collectDrop(player, drop) {
  const power = pickups[drop.kind];
  let note = power.message;
  if (drop.kind === 'core') {
    core.hp = Math.min(core.maxHp, core.hp + 3);
    player.hp = Math.min(player.maxHp, player.hp + 1);
  } else if (drop.kind === 'repair') {
    const healed = Math.min(2, player.maxHp - player.hp);
    player.hp += healed;
    note = `+${healed} БРОНИ`;
  } else if (drop.kind === 'shield') {
    player.shield = power.charges;
    player.shieldTime = power.duration;
  } else {
    player.weapon = drop.kind;
    player.rounds = power.rounds;
  }
  player.pickupNote = { text: note, color: power.color, expires: time + 1.65 };
  drop.life = 0;
  sparks(drop.x, drop.y, power.color, 14, 94);
  tone('repair');
}

function shootPlayer(player) {
  const weapon = player.weapon;
  const color = weapon ? pickups[weapon].color : palettes[player.index].shot;
  if (weapon === 'spread') {
    for (const offset of [-.21, 0, .21]) shoot(player, player.angle + offset, 'ally', color, 375);
  } else if (weapon === 'slug') {
    shoot(player, player.angle, 'ally', color, 440, 3, 6);
  } else {
    shoot(player, player.angle, 'ally', color, 396);
  }
  if (weapon && --player.rounds === 0) player.weapon = null;
  player.cooldown = weapon === 'slug' ? .32 : .235;
  tone('shot', player.index);
}

function updateBullets(dt) {
  for (const bullet of bullets) {
    bullet.x += bullet.dx * bullet.speed * dt;
    bullet.y += bullet.dy * bullet.speed * dt;
    if (bullet.x < 9 || bullet.x > width - 9 || bullet.y < 9 || bullet.y > height - 9) {
      bullet.spent = true;
      continue;
    }
    const wall = walls.find(part => part.hp > 0 && touchesWall(bullet.x, bullet.y, bullet.size, part));
    if (wall) {
      wall.hp = Math.max(0, wall.hp - bullet.damage);
      sparks(bullet.x, bullet.y, wall.metal ? '#c1cdb1' : '#f5ac65', wall.hp === 0 ? 13 : 4, 90);
      if (wall.hp === 0) flowTimer = 0;
      bullet.spent = true;
      continue;
    }
    const targets = bullet.side === 'ally' ? bots : [...players, core];
    const target = targets.find(unit => alive(unit) && distance(bullet, unit) < bullet.size + unit.size);
    if (!target) continue;
    if (target === core) damageCore(bullet.damage);
    else if (bullet.side === 'ally') damageBot(target, bullet.damage, bullet.owner);
    else damagePlayer(target, bullet.damage);
    bullet.spent = true;
  }
  bullets = bullets.filter(bullet => !bullet.spent);
}

function turnTank(player, aim, dt) {
  const angle = Math.atan2(aim.y, aim.x);
  const delta = Math.atan2(Math.sin(angle - player.angle), Math.cos(angle - player.angle));
  const speed = 3 + Math.hypot(aim.x, aim.y) * 7.5;
  player.angle += clamp(delta, -speed * dt, speed * dt);
}

function updatePlayers(dt) {
  for (const player of players) {
    if (!alive(player)) continue;
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.cooldown = Math.max(0, player.cooldown - dt);
    player.shieldTime = Math.max(0, player.shieldTime - dt);
    if (player.shieldTime === 0) player.shield = 0;
    const input = controls[player.index];
    const slot = gamepadSlots[player.index];
    const pad = padInput(slot?.pad, slot?.suppressFire);
    const keyX = Number(keys.has(input.right)) - Number(keys.has(input.left));
    const keyY = Number(keys.has(input.down)) - Number(keys.has(input.up));
    const magnitude = Math.hypot(keyX, keyY);
    const movement = magnitude ? { x: keyX / magnitude, y: keyY / magnitude } : pad.move;
    const aiming = pad.aim.x || pad.aim.y;
    player.aimHold = aiming ? .28 : Math.max(0, player.aimHold - dt);
    if (movement.x || movement.y) {
      if (!aiming && (magnitude || player.aimHold === 0)) {
        if (magnitude || pad.digital) player.angle = Math.atan2(movement.y, movement.x);
        else turnTank(player, movement, dt);
      }
      const speed = magnitude || pad.digital ? 155 : 145;
      move(player, movement.x * speed * dt, movement.y * speed * dt, [...players, ...bots]);
    }
    if (aiming) turnTank(player, pad.aim, dt);
    if (player.cooldown === 0 && (pad.fire || input.fire.some(key => keys.has(key)))) {
      shootPlayer(player);
    }
  }

  for (const player of players.filter(unit => !alive(unit))) {
    const ally = players[1 - player.index];
    if (alive(ally) && distance(player, ally) < 49) {
      player.repair += dt;
      if (player.repair >= 1.45) {
        player.hp = 3;
        player.invulnerable = 2.1;
        player.repair = 0;
        player.cooldown = .12;
        player.comicNote = {
          text: player.index ? 'МАМ, Я ЖИВОЙ' : 'Я ВСТАЛ. ЗРЯ.',
          color: palettes[player.index].edge,
          expires: time + 2.2
        };
        ally.stats.revives++;
        sparks(player.x, player.y, palettes[player.index].edge, 26, 130);
        tone('repair');
        saveRun();
      }
    } else {
      player.repair = Math.max(0, player.repair - dt);
    }
  }
}

function cellOf(x, y) {
  return clamp(Math.floor(y / tile), 0, rows - 1) * columns + clamp(Math.floor(x / tile), 0, columns - 1);
}

function adjacent(index) {
  const col = index % columns;
  const row = Math.floor(index / columns);
  const list = [];
  if (col > 0) list.push(index - 1);
  if (col < columns - 1) list.push(index + 1);
  if (row > 0) list.push(index - columns);
  if (row < rows - 1) list.push(index + columns);
  return list;
}

function makeRoute(target, blockedCells) {
  const values = Array(rows * columns).fill(Infinity);
  const startCell = cellOf(target.x, target.y);
  const frontier = [startCell];
  values[startCell] = 0;
  for (let index = 0; index < frontier.length; index++) {
    const square = frontier[index];
    for (const next of adjacent(square)) {
      if (values[next] !== Infinity || blockedCells.has(next)) continue;
      values[next] = values[square] + 1;
      frontier.push(next);
    }
  }
  return values;
}

function aimPoint(bot, target) {
  const route = routes[target === core ? 2 : target.index];
  const current = cellOf(bot.x, bot.y);
  const next = adjacent(current).reduce((best, candidate) => route[candidate] < route[best] ? candidate : best, current);
  return next === current ? target : { x: (next % columns + .5) * tile, y: (Math.floor(next / columns) + .5) * tile };
}

const enemyAttackDelay = 1.15;

function attackCadence(number = wave) {
  return enemyAttackDelay * .89 ** (number - 1);
}

function spawn(kind, gateIndex, summon) {
  const gate = kind === 'boss' ? { x: width / 2, y: 60 } : spawnGates()[gateIndex];
  const model = kind === 'boss' ? bosses[wave] : enemies[kind];
  const x = summon ? summon.x : gate.x;
  const y = summon ? summon.y : gate.y;
  if (bots.some(bot => alive(bot) && Math.hypot(bot.x - x, bot.y - y) < bot.size + model.size)) return false;
  const bot = {
    ...model, x, y, kind, angle: Math.PI / 2, maxHp: model.hp, flash: 0,
    cooldown: kind === 'boss' ? 4.1 * enemyAttackDelay : (1 + Math.random()) * attackCadence(), boss: kind === 'boss',
    phase: 'move', aim: Math.PI / 2, attackCount: 0, contact: new Set(),
    target: (gateIndex + wave) % 3, moveLines: 0, moveLineAt: time + 5.2, attackLineAt: 0
  };
  bots.push(bot);
  sparks(x, y, model.color ?? '#dda764', 15, 92);
  if (bot.boss) {
    tone('warn');
    bossLine(bot, 'intro');
    showBossMeme('intro');
  }
  return true;
}

function updateBot(bot, dt) {
  const preferred = [...players, core][bot.target];
  const target = alive(preferred) ? preferred : core;
  const nearby = players.filter(alive).sort((a, b) => distance(bot, a) - distance(bot, b))[0];
  const focus = nearby && distance(bot, nearby) < 145 ? nearby : target;
  const visible = clearShot(bot, focus);
  bot.cooldown -= dt;
  if (visible && distance(bot, focus) < bot.range) {
    bot.angle = direction(bot, focus);
    if (bot.cooldown <= 0) {
      shoot(bot, bot.angle, 'enemy', palettes[bot.palette].shot, 204 + (wave - 1) * 11);
      bot.cooldown = bot.interval * attackCadence();
      tone('enemy');
    }
    return;
  }
  const angle = direction(bot, aimPoint(bot, focus));
  bot.angle = angle;
  const speed = (bot.speed + wave * 2) * dt;
  const group = [...players, ...bots];
  const moved = move(bot, Math.cos(angle) * speed, Math.sin(angle) * speed, group);
  if (moved < speed * .15) {
    const turn = angle + (bot.target === 0 ? -1 : 1) * Math.PI / 2;
    move(bot, Math.cos(turn) * speed, Math.sin(turn) * speed, group);
  }
}

function updateBoss(bot, dt) {
  bot.cooldown -= dt;
  if (bot.phase === 'warn') {
    if (bot.cooldown <= 0) bossAttack(bot);
    return;
  }
  if (bot.phase === 'charge') {
    const moved = move(bot, Math.cos(bot.aim) * 405 * dt, Math.sin(bot.aim) * 405 * dt, []);
    sparks(bot.x, bot.y, bot.color, 1, 90);
    for (const target of [...players, core]) {
      if (!alive(target) || bot.contact.has(target) || distance(bot, target) > bot.size + target.size + 9) continue;
      bot.contact.add(target);
      if (target === core) damageCore(2);
      else damagePlayer(target, 2);
    }
    if (moved < 1 || bot.cooldown <= 0) {
      bot.phase = 'move';
      bot.cooldown = 2.25 * enemyAttackDelay;
      sparks(bot.x, bot.y, bot.color, 18, 160);
    }
    return;
  }

  const nearest = players.filter(alive).sort((a, b) => distance(bot, a) - distance(bot, b))[0] ?? core;
  const target = bot.attackCount % 3 === 2 ? core : nearest;
  bot.angle = direction(bot, target);
  const finale = wave === finalWave;
  const destination = {
    x: width / 2 + Math.sin(time * .65) * (finale ? 83 : 29),
    y: bot.attackCount ? (finale ? 253 : 240) : 172
  };
  const angle = direction(bot, destination);
  if (distance(bot, destination) > 15) {
    const pace = (finale ? 62 : wave === 4 ? 47 : 40) * dt;
    move(bot, Math.cos(angle) * pace, Math.sin(angle) * pace, bots.filter(other => other.boss));
    if (bot.cooldown > 1 && time >= bot.moveLineAt && bossLine(bot, 'move')) {
      bot.moveLines++;
      bot.moveLineAt = time + 6 + Math.random() * 2;
    }
  }
  if (bot.cooldown > 0) return;
  bot.phase = 'warn';
  bot.cooldown = finale ? 1.15 : wave === 4 ? .88 : 1.0;
  bot.aim = direction(bot, target);
  if (finale) {
    bot.pattern = bot.attackCount % 2 === 0 ? 'fan' : 'orbit';
    bot.tell = bot.pattern === 'fan' ? 'ЗОЛОТОЙ ВЕЕР' : 'ШЕРСТЯНОЙ ВИХРЬ';
  }
  if (time >= bot.attackLineAt && bossLine(bot, 'attack')) bot.attackLineAt = time + 9;
  tone('warn');
}

function bossAttack(bot) {
  bot.attackCount++;
  if (bot.attackCount === 1) showBossMeme('attack');
  bot.phase = 'move';
  const frenzy = wave === finalWave && bot.hp <= bot.maxHp * .45;
  bot.cooldown = bot.cycle * attackCadence() * (frenzy ? .83 : 1);
  if (wave === finalWave) {
    finalAttack(bot, frenzy);
  } else if (wave === 4) {
    bot.phase = 'charge';
    bot.angle = bot.aim;
    bot.cooldown = .91;
    bot.contact.clear();
  } else if (wave === 2) {
    for (let offset = -3; offset <= 3; offset++) {
      shoot(bot, bot.aim + offset * .165, 'enemy', bot.color, 224, 1, 5);
    }
  } else {
    for (let index = 0; index < 16; index++) {
      shoot(bot, bot.aim + index * tau / 16, 'enemy', bot.color, index % 2 ? 232 : 175, 1, 5);
    }
    if (bot.attackCount % 2 === 0 && bots.length < 9) {
      spawn('runner', 1, { x: bot.x - 55, y: bot.y + 35 });
      spawn('runner', 2, { x: bot.x + 55, y: bot.y + 35 });
    }
  }
  tone('boom');
  shake = Math.max(.19, shake);
}

function finalAttack(bot, frenzy) {
  if (bot.pattern === 'fan') {
    const spread = frenzy ? 7 : 5;
    for (let index = -spread; index <= spread; index++) {
      shoot(bot, bot.aim + index * .13, 'enemy', bot.color, index % 2 ? 270 : 220, 1, 6);
    }
  } else {
    const count = frenzy ? 22 : 16;
    for (let index = 0; index < count; index++) {
      const angle = bot.aim + index * tau / count;
      shoot(bot, angle, 'enemy', '#f4a0f4', 193, 1, 5);
      if (frenzy || index % 2 === 0) shoot(bot, angle + Math.PI / count, 'enemy', bot.color, 282, 1, 4);
    }
    if (bots.length < 8) {
      spawn('runner', 1, { x: bot.x - 62, y: bot.y + 8 });
      spawn('runner', 2, { x: bot.x + 62, y: bot.y + 8 });
    }
  }
  sparks(bot.x, bot.y, '#ffd779', 30, 190);
}

function startWave() {
  wave++;
  walls = makeWalls(wave - 1);
  core.hp = core.maxHp;
  core.flash = 0;
  for (const player of players) {
    player.hp = player.maxHp;
    player.repair = 0;
    clearSpace(player, players);
  }
  for (const drop of drops) clearSpace(drop);
  bullets = [];
  flowTimer = 0;
  paintFloor();
  queue = [...waves[wave - 1]];
  spawnDelay = .32;
  nextWave = 0;
  const boss = bosses[wave];
  const label = wave === finalWave ? `ФИНАЛ · ${boss.name}` :
    boss ? `ВОЛНА ${wave} · ${boss.name}` : `ВОЛНА ${wave} / ${waves.length}`;
  announce(label, wave === finalWave ? 2.8 : 2);
  playRoundMusic();
  saveRun();
}

function update(dt) {
  time += dt;
  shake = Math.max(0, shake - dt);
  core.flash = Math.max(0, core.flash - dt);
  if (announcementTime > 0) {
    announcementTime -= dt;
    if (announcementTime <= 0) hud.announcement.hidden = true;
  }
  if (dialogueTime > 0) {
    dialogueTime -= dt;
    if (dialogueTime <= 0) clearBossLine();
  }
  if (memeTime > 0) {
    memeTime -= dt;
    if (memeTime <= 0) clearBossMeme();
  }
  if (introTime > 0) {
    introTime -= dt;
    if (introTime <= 0) startWave();
  }
  if (queue.length) {
    spawnDelay -= dt;
    if (spawnDelay <= 0) {
      const index = waves[wave - 1].length - queue.length;
      let success = false;
      const gateCount = spawnGates().length;
      for (let attempt = 0; attempt < gateCount && !success; attempt++) {
        success = spawn(queue[0], (index + wave + attempt) % gateCount);
        if (queue[0] === 'boss') break;
      }
      if (success) queue.shift();
      spawnDelay = success ? Math.max(.65, 1.33 - wave * .10) : .22;
    }
  }

  updatePlayers(dt);
  flowTimer -= dt;
  if (flowTimer <= 0) {
    const blockedCells = new Set(walls.filter(wall => wall.hp > 0 && wall.col >= 0 && wall.col < columns)
      .map(wall => wall.row * columns + wall.col));
    routes = [...players, core].map(target => makeRoute(target, blockedCells));
    flowTimer = .28;
  }
  for (const bot of [...bots]) {
    bot.flash = Math.max(0, bot.flash - dt);
    if (bot.boss) updateBoss(bot, dt);
    else updateBot(bot, dt);
  }
  updateBullets(dt);
  bots = bots.filter(alive);

  for (const drop of drops) {
    drop.life -= dt;
    const collector = drop.life > 0 && players.filter(player => canCollect(player, drop))
      .sort((a, b) => distance(a, drop) - distance(b, drop))[0];
    if (collector) collectDrop(collector, drop);
  }
  drops = drops.filter(drop => drop.life > 0);
  particles = particles.filter(particle => {
    particle.x += particle.dx * dt;
    particle.y += particle.dy * dt;
    particle.dx *= .98;
    particle.dy *= .98;
    particle.life -= dt;
    return particle.life > 0;
  });

  if (core.hp === 0 || !players.some(alive)) finish(false);
  else if (wave && !queue.length && !bots.length) {
    if (runInfo && runInfo.cleared < wave) {
      runInfo.cleared = wave;
      saveRun();
    }
    if (wave === waves.length) finish(true);
    else if (!nextWave) {
      nextWave = 4;
      announce('ВОЛНА ОТБИТА · ПЕРЕДЫШКА', nextWave);
    } else {
      nextWave -= dt;
      if (nextWave <= 0) startWave();
    }
  }
  if (state === 'playing' && time - lastCheckpoint >= 5) saveRun();
  updateHud();
}

function updateHud() {
  const boss = bots.find(bot => bot.boss);
  const integrity = Math.ceil(core.hp / core.maxHp * 100);
  const statuses = players.map(player => {
    if (!alive(player)) return 'ПОДБИТ';
    const boosts = [];
    if (player.shield > 0) boosts.push(`ЩИТ ${player.shield} · ${Math.ceil(player.shieldTime)}С`);
    if (player.weapon) boosts.push(`${pickups[player.weapon].label} ×${player.rounds}`);
    return boosts.join(' / ') || 'БРОНЯ';
  });
  const snapshot = [wave, score, integrity, ...players.map(player => player.hp), ...statuses, boss?.name, boss?.hp, boss?.phase].join('|');
  if (snapshot === lastHud) return;
  lastHud = snapshot;
  hud.wave.firstChild.textContent = wave || '—';
  hud.integrity.firstChild.textContent = integrity;
  hud.integrity.style.color = integrity <= 34 ? '#ff8b76' : '';
  hud['reactor-health'].value = core.hp;
  hud['reactor-health'].dataset.level = integrity <= 34 ? 'critical' : integrity <= 66 ? 'warning' : 'stable';
  hud['reactor-health'].setAttribute('aria-valuetext', `${core.hp} из ${core.maxHp}`);
  hud.score.textContent = String(score).padStart(5, '0');
  for (const player of players) {
    const label = player.index ? 'two' : 'one';
    hud[`health-${label}`].replaceChildren(...Array.from({ length: player.maxHp }, (_, index) => {
      const pip = document.createElement('span');
      pip.className = index < player.hp ? 'pip live' : 'pip';
      return pip;
    }));
    hud[`health-${label}`].setAttribute('aria-label', `Броня ${player.hp} из ${player.maxHp}`);
    hud[`state-${label}`].textContent = statuses[player.index];
  }
  hud['boss-hud'].hidden = !boss;
  if (boss) {
    hud['boss-name'].textContent = boss.name;
    hud['boss-mode'].textContent = boss.phase === 'warn' ? boss.tell : 'БОСС';
    hud['boss-health'].max = boss.maxHp;
    hud['boss-health'].value = boss.hp;
  }
}

function box(painter, color, x, y, w, h) {
  painter.fillStyle = color;
  painter.fillRect(x, y, w, h);
}

function polygon(painter, color, points) {
  painter.fillStyle = color;
  painter.beginPath();
  for (const [x, y] of points) painter.lineTo(x, y);
  painter.closePath();
  painter.fill();
}

function ring(painter, x, y, radius, color, line = 2, start = 0, end = tau) {
  painter.beginPath();
  painter.strokeStyle = color;
  painter.lineWidth = line;
  painter.arc(x, y, radius, start, end);
  painter.stroke();
}

function noise(x, y) {
  return ((Math.imul(x + 371, 374761393) ^ Math.imul(y + 619, 668265263)) >>> 21) / 2048;
}

function paintFloor() {
  const tiles = [
    ['#242b21', '#2a2e24', '#2e3227'], ['#292527', '#312a29', '#37312b'],
    ['#212a29', '#263131', '#283335'], ['#282d24', '#32392a', '#373d2e'],
    ['#302727', '#382b2b', '#3e332b'], ['#2c2632', '#342c39', '#3b3040'],
    ['#292235', '#352737', '#3c2b40']
  ];
  const floors = tiles[Math.max(0, wave - 1)];
  const center = width / 2;
  const finale = wave === finalWave;
  box(floor, '#10150f', 0, 0, width, height);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const x = col * tile;
      const y = row * tile;
      const central = Math.abs(col + .5 - columns / 2) < 2;
      const side = col === 0 || col === columns - 1 || row === 0 || row === rows - 1;
      box(floor, floors[Math.floor(noise(col, row) * floors.length)], x + 1, y + 1, tile - 2, tile - 2);
      box(floor, central ? '#424837' : '#353b2e', x + 2, y + 2, tile - 5, 1);
      box(floor, '#192017', x + 3, y + tile - 3, tile - 7, 1);
      for (let fleck = 0; fleck < 11; fleck++) {
        const fx = x + 4 + Math.floor(noise(col * 14 + fleck, row * 5 + fleck) * 28);
        const fy = y + 4 + Math.floor(noise(row * 12 + fleck, col * 3 + fleck) * 28);
        box(floor, fleck % 2 ? '#11181050' : '#adb58212', fx, fy, fleck % 3 + 1, 1);
      }
      if (noise(col + 21, row + 9) > .84) {
        box(floor, '#141d197a', x + 11, y + 13, 14, 8);
        for (let slat = 0; slat < 4; slat++) box(floor, '#3c4534', x + 12 + slat * 3, y + 14, 1, 6);
      }
      if (side && (row + col) % 3 === 1) box(floor, '#565a37', x + 5, y + 5, 3, 3);
    }
  }

  for (const x of [center - 84, center + 84]) {
    box(floor, '#181d14', x - 2, 0, 6, height);
    box(floor, finale ? '#926450' : '#555b39', x, 0, 2, height);
    for (let y = 44; y < 510; y += 38) box(floor, finale ? '#d0a063' : '#818052', x, y, 2, 11);
  }
  for (const x of [43, width - 45]) {
    for (const y of [177, 367]) {
      box(floor, '#171d16', x - 22, y - 11, 44, 22);
      for (let slat = 0; slat < 8; slat++) box(floor, '#49523b', x - 19 + slat * 5, y - 8, 2, 16);
    }
  }
  for (const gate of spawnGates()) paintGate(gate);
  if (finale) {
    for (let row = 1; row < 11; row++) {
      const x = center + Math.sin(row * 2.4) * 112;
      const y = row * 37 + 3;
      polygon(floor, '#d1986b40', [[x - 10, y], [x, y - 10], [x + 10, y], [x, y + 10]]);
    }
    ring(floor, center, 200, 105, '#d1986b62', 2);
    ring(floor, center, 200, 112, '#d1986b30', 1);
  }
  for (let index = 0; index < 17; index++) {
    const x = center - 92 + index * 11;
    polygon(floor, index % 2 ? '#aca04b' : '#363729', [[x, 558], [x + 7, 558], [x + 1, 568], [x - 6, 568]]);
  }
  ring(floor, center, 518, 34, '#777b43');
  ring(floor, center, 518, 42, '#454d35', 1);
}

function paintGate(gate) {
  floor.save();
  floor.translate(gate.x, gate.y);
  if (gate.x < 36 || gate.x > width - 36) floor.rotate(Math.PI / 2);
  box(floor, '#151c14', -31, -15, 62, 24);
  box(floor, '#586047', -31, -16, 62, 3);
  box(floor, '#676d46', -27, 8, 54, 2);
  for (let index = -25; index < 24; index += 8) {
    box(floor, '#373f2d', index, -12, 4, 18);
  }
  box(floor, '#9d4c38', -35, -7, 4, 7);
  box(floor, '#9d4c38', 31, -7, 4, 7);
  floor.restore();
}

function paintWall(wall) {
  const x = wall.col * tile;
  const y = wall.row * tile;
  if (wall.hp === 0) {
    box(ctx, '#171a15', x + 8, y + 14, 15, 10);
    box(ctx, '#6d4a39', x + 13, y + 16, 8, 3);
    box(ctx, '#a47652', x + 24, y + 23, 4, 3);
    return;
  }
  box(ctx, '#101710', x + 4, y + 7, 34, 33);
  if (wall.metal) {
    box(ctx, '#111d17', x + 1, y + 1, 34, 34);
    box(ctx, '#657253', x + 2, y + 2, 32, 30);
    box(ctx, '#849070', x + 3, y + 3, 30, 2);
    box(ctx, '#424d39', x + 4, y + 17, 28, 12);
    box(ctx, '#222d23', x + 6, y + 9, 24, 13);
    box(ctx, '#4e5e47', x + 8, y + 11, 20, 9);
    for (const offset of [5, 28]) {
      box(ctx, '#bdc48e', x + offset, y + 6, 2, 2);
      box(ctx, '#97a17c', x + offset, y + 27, 2, 2);
    }
  } else if (wall.crate) {
    box(ctx, '#332519', x + 1, y + 1, 34, 34);
    box(ctx, '#c18b51', x + 2, y + 2, 32, 32);
    box(ctx, '#865a37', x + 6, y + 6, 24, 24);
    for (const offset of [12, 19, 26]) box(ctx, '#5e3b26', x + 6, y + offset, 24, 1);
    polygon(ctx, '#d3a365', [[x + 5, y + 8], [x + 8, y + 5], [x + 31, y + 28], [x + 28, y + 31]]);
    polygon(ctx, '#bd8148', [[x + 5, y + 28], [x + 8, y + 31], [x + 31, y + 8], [x + 28, y + 5]]);
    if (wall.hp < 3) polygon(ctx, '#332519', [[x + 6, y + 7], [x + 19, y + 15], [x + 16, y + 21], [x + 29, y + 30], [x + 12, y + 22], [x + 15, y + 16]]);
  } else {
    box(ctx, '#211d19', x + 1, y + 1, 34, 34);
    for (let layer = 0; layer < 3; layer++) {
      const shift = (wall.col + layer) % 2 ? 9 : 0;
      const rowY = y + 2 + layer * 10;
      box(ctx, layer === 1 ? '#83513e' : '#8c5c44', x + 2, rowY, 32, 9);
      box(ctx, '#b2815d', x + 3, rowY, 30, 2);
      box(ctx, '#593e31', x + 10 + shift, rowY, 2, 9);
      box(ctx, '#563c2e', x + 27 - shift, rowY, 2, 9);
    }
    if (wall.hp < 3) polygon(ctx, '#2c211c', [[x + 4, y + 4], [x + 14, y + 11], [x + 12, y + 18], [x + 24, y + 27], [x + 8, y + 20], [x + 10, y + 12]]);
  }
}

function paintCore() {
  const color = core.flash > 0 ? '#ff8e69' : core.hp <= 4 ? '#f0a04e' : '#dafa80';
  const x = Math.round(core.x);
  const y = Math.round(core.y);
  box(ctx, '#141a13', x - 26, y - 20, 52, 48);
  polygon(ctx, '#686d46', [[x - 28, y - 14], [x - 15, y - 27], [x + 15, y - 27], [x + 28, y - 14], [x + 28, y + 16], [x + 15, y + 26], [x - 15, y + 26], [x - 28, y + 16]]);
  box(ctx, '#262f23', x - 20, y - 18, 40, 35);
  box(ctx, '#131b13', x - 14, y - 12, 28, 24);
  box(ctx, '#454e33', x - 11, y - 9, 22, 18);
  if (core.hp > 0) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 + Math.sin(time * 4) * 4;
    polygon(ctx, color, [[x - 8, y], [x, y - 8], [x + 8, y], [x, y + 8]]);
    ctx.restore();
    box(ctx, '#fff3c9', x - 2, y - 2, 4, 4);
  }
  for (const side of [-1, 1]) {
    box(ctx, '#abb276', x + side * 22 - 2, y - 5, 4, 3);
    box(ctx, '#242b19', x + side * 22 - 2, y + 3, 4, 7);
  }
  const fill = core.hp <= 4 ? '#ff8374' : core.hp <= 8 ? '#ffba68' : '#cbf76b';
  const barWidth = core.maxHp * 5 + 2;
  const left = x - barWidth / 2;
  box(ctx, '#0f160e', left, y - 42, barWidth, 8);
  for (let index = 0; index < core.maxHp; index++) {
    box(ctx, index < core.hp ? fill : '#444631', left + 2 + index * 5, y - 40, 4, 4);
  }
}

function paintTank(unit, palette, previewScale = 1) {
  const x = Math.round(unit.x);
  const y = Math.round(unit.y);
  const size = unit.size;
  ctx.save();
  ctx.translate(x + 3, y + 5);
  ctx.rotate(unit.angle);
  box(ctx, '#0c130dba', -size - 3, -size, size * 2 + 5, size * 2 + 2);
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(unit.angle);
  ctx.scale(size / 13 * previewScale, size / 13 * previewScale);
  for (const side of [-1, 1]) {
    const track = side < 0 ? -13 : 7;
    box(ctx, '#101510', -14, track, 27, 6);
    box(ctx, '#78816a', -13, track, 25, 1);
    for (let tooth = -11; tooth < 12; tooth += 5) box(ctx, '#4f5849', tooth, track + 2, 2, 3);
  }
  polygon(ctx, palette.shade, [[-14, -5], [-9, -9], [9, -9], [14, -5], [14, 5], [9, 9], [-9, 9], [-14, 5]]);
  box(ctx, palette.shell, -10, -7, 18, 14);
  box(ctx, palette.edge, -9, -7, 17, 2);
  box(ctx, '#1b251e', -8, -3, 10, 7);
  box(ctx, palette.shade, 2, -6, 8, 12);
  box(ctx, palette.edge, 0, -4, 8, 3);
  box(ctx, palette.shell, 5, -2, 15, 4);
  box(ctx, palette.edge, 15, -3, 5, 6);
  box(ctx, '#151b15', 19, -2, 1, 4);
  box(ctx, '#fff1aa', -9, -1, 2, 2);
  ctx.restore();
}

function paintKirkorov(bot) {
  ctx.save();
  ctx.translate(Math.round(bot.x), Math.round(bot.y));
  ctx.rotate(bot.angle);
  ctx.scale(bot.size / 44, bot.size / 44);
  box(ctx, '#140e1ce6', -44, -38, 90, 81);
  for (const side of [-1, 1]) {
    const track = side < 0 ? -39 : 27;
    box(ctx, '#19121d', -36, track, 76, 13);
    box(ctx, '#725b62', -35, track + 1, 74, 3);
    for (let tooth = -32; tooth < 37; tooth += 7) box(ctx, '#b8a597', tooth, track + 6, 3, 5);
  }
  const coat = bot.flash > 0 ? '#fff1c8' : '#cbb4a8';
  polygon(ctx, '#382743', [[-49, -21], [-34, -42], [6, -42], [29, -33], [42, -17], [43, 20], [26, 34], [2, 44], [-38, 39], [-49, 18]]);
  polygon(ctx, coat, [[-46, -16], [-34, -36], [-8, -39], [19, -31], [29, -21], [26, 19], [14, 33], [-10, 39], [-37, 34], [-48, 14]]);
  for (let index = 0; index < 10; index++) {
    const x = -44 + index * 7;
    const top = 31 + Math.floor(noise(index, 46) * 12);
    for (const direction of [-1, 1]) {
      polygon(ctx, index % 2 ? '#f0d7c5' : '#876f89', [
        [x - 3, direction * (top - 11)], [x + 3, direction * (top + 7)],
        [x + 9, direction * (top - 3)], [x + 7, direction * (top - 14)]
      ]);
    }
  }
  polygon(ctx, '#1d132a', [[-24, -23], [-2, -26], [18, -17], [22, 16], [-1, 26], [-28, 17], [-34, 1]]);
  polygon(ctx, '#844b87', [[-27, -18], [-14, -25], [2, -18], [13, -11], [14, 11], [3, 17], [-19, 21], [-29, 11]]);
  polygon(ctx, '#191521', [[7, -16], [21, -25], [37, -17], [45, -10], [45, 10], [34, 20], [18, 23], [7, 14]]);
  polygon(ctx, '#bf816e', [[19, -13], [34, -13], [40, -7], [40, 8], [31, 14], [21, 12], [15, 5], [16, -9]]);
  box(ctx, '#14111b', 26, -15, 7, 30);
  box(ctx, '#f4d284', 27, -13, 2, 10);
  box(ctx, '#f4d284', 27, 4, 2, 9);
  polygon(ctx, '#251827', [[35, -6], [45, -7], [49, 0], [45, 8], [35, 7], [39, 3], [39, -3]]);
  box(ctx, '#ceb489', 38, -2, 5, 4);
  for (const side of [-1, 1]) {
    polygon(ctx, '#1c1725', [[10, side * 16], [18, side * 29], [24, side * 24], [33, side * 27], [42, side * 15], [25, side * 16]]);
    box(ctx, '#ffce6f', 3, side * 23 - 2, 4, 4);
    box(ctx, '#eab775', -21, side * 25 - 2, 4, 4);
  }
  box(ctx, '#f4c985', -37, -10, 31, 16);
  box(ctx, '#402639', -35, -8, 27, 12);
  ctx.fillStyle = '#ffe4a0';
  ctx.font = 'bold 7px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ФИЛИПП', -21, 0);
  for (const [x, y] of [[-27, -27], [-4, 26], [12, -28], [5, 17]]) {
    box(ctx, '#fff0a1', x - 4, y - 1, 9, 2);
    box(ctx, '#fff0a1', x - 1, y - 4, 2, 9);
  }
  ctx.restore();
}

function paintBoss(bot, type) {
  if (type === finalWave) {
    paintKirkorov(bot);
    return;
  }
  const [shell, dark, flesh, eye] = type === 2
    ? ['#a44044', '#492831', '#e88362', '#ffed7d']
    : type === 4 ? ['#638045', '#364733', '#a8bd59', '#e5ff86']
      : ['#7b496c', '#39283e', '#e488b9', '#fdde9b'];
  ctx.save();
  ctx.translate(Math.round(bot.x), Math.round(bot.y));
  ctx.rotate(bot.angle);
  ctx.scale(bot.size / 31, bot.size / 31);
  box(ctx, '#0b100ad0', -32, -25, 70, 56);
  for (const side of [-1, 1]) {
    const top = side < 0 ? -31 : 17;
    box(ctx, '#0e1210', -28, top, 53, 14);
    box(ctx, '#615749', -27, top + 1, 50, 2);
    for (let run = -25; run < 24; run += 7) {
      box(ctx, '#4d483e', run, top + 5, 4, 6);
      box(ctx, '#85705b', run, top + 5, 1, 5);
    }
    polygon(ctx, flesh, [[-18, side * 16], [-7, side * 38], [0, side * 22], [8, side * 38], [22, side * 15]]);
    box(ctx, dark, -22, top + 3, 13, 6);
  }
  polygon(ctx, dark, [[-33, -16], [-20, -23], [12, -24], [33, -15], [37, 0], [30, 18], [-20, 23], [-33, 14]]);
  polygon(ctx, bot.flash > 0 ? '#fff1b1' : shell, [[-29, -13], [-18, -20], [12, -20], [29, -13], [32, 0], [26, 13], [9, 19], [-20, 18], [-29, 11]]);
  for (let rib = -23; rib < 9; rib += 7) {
    box(ctx, flesh, rib, -16, 3, 7);
    box(ctx, dark, rib + 2, 10, 4, 7);
  }
  if (type === 2) {
    polygon(ctx, '#3c181e', [[1, -14], [27, -16], [40, -8], [41, 8], [27, 17], [0, 13]]);
    box(ctx, '#8e333e', 7, -9, 23, 18);
    box(ctx, '#26191b', 14, -8, 24, 16);
    for (let tooth = -9; tooth <= 9; tooth += 6) {
      polygon(ctx, '#ffe2a0', [[13, tooth], [22, tooth + 2], [13, tooth + 4]]);
      polygon(ctx, '#ffd58e', [[36, tooth], [29, tooth + 2], [36, tooth + 4]]);
    }
  } else if (type === 4) {
    polygon(ctx, '#293421', [[-5, -19], [25, -18], [42, -8], [43, 8], [25, 18], [-6, 14]]);
    polygon(ctx, flesh, [[5, -15], [30, -15], [42, -7], [29, -8], [21, 0], [29, 8], [42, 7], [30, 15], [0, 13]]);
    box(ctx, '#282519', 24, -4, 14, 8);
    box(ctx, '#dec280', 30, -5, 8, 3);
  } else {
    for (const side of [-1, 1]) {
      polygon(ctx, flesh, [[-19, side * 13], [-29, side * 41], [-8, side * 28], [5, side * 15]]);
      polygon(ctx, '#f4abcd', [[1, side * 14], [10, side * 38], [18, side * 29], [22, side * 14]]);
    }
    polygon(ctx, dark, [[-4, -10], [14, -19], [35, -8], [39, 0], [28, 11], [14, 16], [-6, 10]]);
    box(ctx, '#b15c9b', 9, -7, 19, 14);
    box(ctx, '#f5a3c4', 21, -3, 14, 6);
  }
  box(ctx, '#21181a', -28, -7, 27, 15);
  box(ctx, type === 2 ? '#f5c182' : type === 4 ? '#dbea82' : '#f6afd4', -27, -6, 25, 12);
  ctx.fillStyle = '#29221c';
  ctx.font = 'bold 8px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(bossMemes[type].decal, -14.5, 3);
  ctx.shadowColor = eye;
  ctx.shadowBlur = 8;
  box(ctx, eye, 6, -12, 6, 3);
  box(ctx, eye, 6, 9, 6, 3);
  ctx.restore();
}

function paintTarget(bot) {
  if (bot.phase !== 'warn') return;
  ctx.save();
  ctx.translate(bot.x, bot.y);
  ctx.rotate(bot.aim);
  const red = `rgba(255,123,88,${.23 + Math.sin(time * 26) * .10})`;
  if (wave === finalWave) {
    const flash = `rgba(255,199,92,${.23 + Math.sin(time * 23) * .10})`;
    if (bot.pattern === 'fan') {
      polygon(ctx, flash, [[0, 0], [335, -245], [455, 0], [335, 245]]);
    } else {
      const radius = 72 + (1.15 - bot.cooldown) * 80;
      ring(ctx, 0, 0, radius, '#ffd285', 3);
      ring(ctx, 0, 0, radius + 16, '#ee9fd488', 2);
    }
  } else if (wave === 2) {
    polygon(ctx, red, [[0, 0], [355, -182], [411, 0], [355, 182]]);
  } else if (wave === 4) {
    box(ctx, red, 6, -27, 410, 54);
    for (let x = 55; x < 404; x += 44) polygon(ctx, red, [[x, -18], [x + 19, 0], [x, 18], [x - 7, 18], [x + 12, 0], [x - 7, -18]]);
  } else {
    ring(ctx, 0, 0, 50 + (1 - bot.cooldown) * 73, '#ff9ebfb9', 3);
    for (let index = 0; index < 16; index++) {
      polygon(ctx, red, [[29, -3], [198, 0], [29, 3]]);
      ctx.rotate(tau / 16);
    }
  }
  ctx.restore();
}

function paintPlayer(player) {
  const palette = palettes[player.index];
  if (alive(player)) {
    ring(ctx, player.x, player.y, 19, palette.shade, 2);
    if (player.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = .55;
    paintTank(player, palette);
    ctx.globalAlpha = 1;
    box(ctx, '#161b13', player.x - 10, player.y + 21, 20, 10);
    ctx.font = 'bold 9px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.edge;
    ctx.fillText(`${player.index + 1}P`, player.x, player.y + 29);
    if (player.shield > 0) ring(ctx, player.x, player.y, 22, '#8bf1ff', 2);
    const note = player.pickupNote?.expires > time ? player.pickupNote : player.comicNote;
    if (note?.expires > time) {
      ctx.font = 'bold 12px Consolas, monospace';
      const { color, text } = note;
      const noteWidth = ctx.measureText(text).width + 10;
      const x = clamp(player.x, noteWidth / 2, width - noteWidth / 2);
      const y = Math.max(4, player.y - 36);
      box(ctx, '#142017', x - noteWidth / 2, y, noteWidth, 16);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y + 12);
    }
  } else {
    ctx.globalAlpha = .43;
    paintTank(player, palette);
    ctx.globalAlpha = 1;
    ring(ctx, player.x, player.y, 24, '#4f5040', 2);
    if (player.repair > 0) ring(ctx, player.x, player.y, 24, palette.edge, 3, -Math.PI / 2, -Math.PI / 2 + tau * player.repair / 1.45);
    box(ctx, palette.edge, player.x - 1, player.y - 7, 3, 14);
    box(ctx, palette.edge, player.x - 7, player.y - 1, 14, 3);
  }
}

function paintBot(bot) {
  if (bot.boss) {
    paintBoss(bot, wave);
    return;
  }
  const palette = palettes[bot.palette];
  paintTank(bot, bot.flash > 0 ? { ...palette, shell: '#ffe6ad' } : palette);
  const w = bot.size * 1.4;
  box(ctx, '#1c2118', bot.x - w / 2, bot.y - 22, w, 3);
  box(ctx, palette.edge, bot.x - w / 2, bot.y - 22, w * bot.hp / bot.maxHp, 2);
}

function paintBullet(bullet) {
  const length = bullet.side === 'ally' ? 16 : 11;
  ctx.save();
  ctx.translate(bullet.x, bullet.y);
  ctx.rotate(Math.atan2(bullet.dy, bullet.dx));
  box(ctx, bullet.color + '65', -length, -bullet.size / 2, length, bullet.size);
  box(ctx, bullet.color, -3, -bullet.size / 2 - 1, 7, bullet.size + 2);
  box(ctx, '#fff4cf', 0, -1, 4, 2);
  ctx.restore();
}

function paintPreview(ambient) {
  const previews = [
    { x: 118, y: 184, size: 53, angle: .76, type: 2 },
    { x: width - 118, y: 188, size: 52, angle: 2.4, type: 6 },
    { x: width / 2, y: 81, size: 58, angle: Math.PI / 2, type: finalWave }
  ];
  for (const bot of previews) {
    ctx.save();
    ctx.globalAlpha = .88;
    ring(ctx, bot.x, bot.y, bot.size + 16, '#ac5f425f', 3);
    paintBoss(bot, bot.type);
    ctx.restore();
  }
  for (let index = 0; index < 38; index++) {
    const x = noise(index, 35) * width;
    const y = (noise(index, 96) * height - ambient * (5 + index % 14) + height * 40) % height;
    box(ctx, index % 3 ? '#ed944755' : '#e5fa8c99', Math.floor(x), Math.floor(y), index % 3 + 1, 2);
  }
  const vignette = ctx.createLinearGradient(0, 0, 0, height);
  vignette.addColorStop(0, '#542c1836');
  vignette.addColorStop(.75, '#121b0b15');
  vignette.addColorStop(1, '#82b23b24');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

function paint(ambient) {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (!reducedMotion && shake > 0 && state === 'playing') {
    ctx.translate((Math.random() - .5) * shake * 18, (Math.random() - .5) * shake * 18);
  }
  ctx.drawImage(field, 0, 0);
  walls.forEach(paintWall);
  if (state === 'menu') paintPreview(reducedMotion ? 0 : ambient);
  bots.filter(bot => bot.boss).forEach(paintTarget);
  paintCore();
  for (const drop of drops) {
    const { color, icon } = pickups[drop.kind];
    if (drop.life < 3 && Math.floor(time * 7) % 2) continue;
    const y = drop.y + (reducedMotion ? 0 : Math.sin(time * 5) * 4);
    box(ctx, '#101a0f', drop.x - 9, y - 9, 18, 18);
    box(ctx, color, drop.x - 8, y - 8, 16, 16);
    ctx.fillStyle = '#171d16';
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.fillText(icon, drop.x, y + 5);
  }
  bots.forEach(paintBot);
  players.forEach(paintPlayer);
  bullets.forEach(paintBullet);
  for (const particle of particles) {
    ctx.globalAlpha = Math.min(1, particle.life * 3);
    box(ctx, particle.color, Math.round(particle.x), Math.round(particle.y), particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function frame(stamp) {
  const dt = lastTime ? Math.min((stamp - lastTime) / 1000, .05) : 0;
  lastTime = stamp;
  const step = 1 / 120;
  updateGamepads();
  accumulator = state === 'playing' ? accumulator + dt : 0;
  while (accumulator >= step && state === 'playing') {
    update(step);
    accumulator -= step;
  }
  paint(stamp / 1000);
  requestAnimationFrame(frame);
}

reset();
resizeArena();
updateFullscreenButton();
new ResizeObserver(resizeArena).observe(screen);
requestAnimationFrame(frame);

'use strict';

registerFighter({
  id: 'shushun', name: 'Шушун', line: 'Ну что, ребят… соскучились?',
  lore: 'Крупный бывший спортсмен. Живёт у болота и носит артефакт возрождения.',
  heightCm: 185, weightKg: 120,
  armLengthCm: 78, legLengthCm: 96,
  style: 'Медленнее сближается, зато у него тяжёлые выпады и длинные подсечки.',
  specialName: 'Уроборос из тины · Зов мокрых детей', maxHealth: 125, reviveHealth: 30,
  specialPoses: ['serpent-guide', 'serpent-lift', 'serpent-toss', 'spit-up', 'swamp-dive', 'swamp-grab', 'swamp-stomp',
    'swamp-plant', 'swamp-rebound', 'serpent-pull', 'serpent-backswing', 'serpent-roll', 'soaked', 'swamp-melt', 'swamp-pool'],
  walkForward: {
    cycleDistance: 192, pivot: .5,
    frames: [
      { pose: 'walk-forward-1', distance: 0, pivot: .45408 },
      { pose: 'walk-forward-2', distance: 16, pivot: .53958 },
      { pose: 'walk-forward-3', distance: 32, pivot: .51706 },
      { pose: 'walk-forward-4', distance: 48, pivot: .47303 },
      { pose: 'walk-forward-5', distance: 64, pivot: .48099 },
      { pose: 'walk-forward-6', distance: 80, pivot: .49262 },
      { pose: 'walk-forward-7', distance: 96, pivot: .50524 },
      { pose: 'walk-forward-8', distance: 112, pivot: .49602 },
      { pose: 'walk-forward-9', distance: 128, pivot: .45914 },
      { pose: 'walk-forward-10', distance: 144, pivot: .46414 },
      { pose: 'walk-forward-11', distance: 160, pivot: .47213 },
      { pose: 'walk-forward-12', distance: 176, pivot: .48476 }
    ],
    settle: [
      { pose: 'walk-settle-1', pivot: .62069 },
      { pose: 'walk-settle-2', pivot: .48817 }
    ]
  },
  walkBackward: {
    cycleDistance: 180, pivot: .5,
    frames: [
      { pose: 'walk-backward-1', distance: 0, pivot: .55429 },
      { pose: 'walk-backward-2', distance: 15, pivot: .46731 },
      { pose: 'walk-backward-3', distance: 30, pivot: .46212 },
      { pose: 'walk-backward-4', distance: 45, pivot: .46768 },
      { pose: 'walk-backward-5', distance: 60, pivot: .44595 },
      { pose: 'walk-backward-6', distance: 75, pivot: .55255 },
      { pose: 'walk-backward-7', distance: 90, pivot: .39601 },
      { pose: 'walk-backward-8', distance: 105, pivot: .37708 },
      { pose: 'walk-backward-9', distance: 120, pivot: .43774 },
      { pose: 'walk-backward-10', distance: 135, pivot: .44071 },
      { pose: 'walk-backward-11', distance: 150, pivot: .52181 },
      { pose: 'walk-backward-12', distance: 165, pivot: .52457 }
    ],
    settle: [
      { pose: 'walk-backward-settle-1', pivot: .50969 },
      { pose: 'walk-backward-settle-2', pivot: .4882 }
    ]
  },
  runForward: {
    cycleDistance: 224, pivot: .5,
    frames: [
      { pose: 'run-forward-1', distance: 0, pivot: .58167 },
      { pose: 'run-forward-2', distance: 28, pivot: .60536 },
      { pose: 'run-forward-3', distance: 56, pivot: .55 },
      { pose: 'run-forward-4', distance: 84, pivot: .58462 },
      { pose: 'run-forward-5', distance: 112, pivot: .58356 },
      { pose: 'run-forward-6', distance: 140, pivot: .56272 },
      { pose: 'run-forward-7', distance: 168, pivot: .60082 },
      { pose: 'run-forward-8', distance: 196, pivot: .57572 }
    ],
    settle: [
      { pose: 'run-settle-1', pivot: .71496 },
      { pose: 'run-settle-2', pivot: .5896 }
    ]
  },
  stanceTransitions: {
    crouch: [
      { pose: 'crouch-transition-1', pivot: .64052 },
      { pose: 'crouch-transition-2', pivot: .53101 }
    ],
    turn: { pose: 'stance-turn', pivot: .53313 }
  },
  jumpPivots: {
    'jump-anticipate': .51167, 'jump-push': .51556, 'jump-rise': .48718,
    'jump-apex': .48967, 'jump-fall': .51210, 'jump-land': .52462,
    'jump-windup': .55036, 'jump-punch': .36807, 'jump-kick': .31335
  },
  groundCombatPivots: {
    'jab-windup': .50000, 'jab-extend': .44928, 'jab-retract': .47090, 'jab-settle': .50000,
    'kick-shift': .42389, 'kick-chamber': .38548, 'kick-retract': .40868, 'kick-settle': .42005,
    'guard-high-enter': .50000, 'guard-high-impact': .50000, 'guard-low-enter': .51316, 'guard-low-impact': .50484
  },
  kickSupportShift: .31690,
  reactionPivots: {
    'reaction-light': .50, 'reaction-light-recover': .50, 'reaction-heavy': .53743, 'reaction-heavy-recover': .50,
    'reaction-air-rise': .51, 'reaction-air-fall': .51, 'reaction-trip-drop': .48,
    'reaction-getup-seated': .48, 'reaction-getup-kneel': .50, 'reaction-rise': .50
  },
  speed: 244, airSpeed: 394, jump: 1034, width: 37, height: 146, spark: '#a1e4d6', throwStyle: 'heave',
  moves: buildNormals({
    highPunch: { reach: 100, startup: .10, damage: 8 },
    lowPunch: { reach: 99, height: 110 },
    highKick: { reach: 137, damage: 14, startup: .188 },
    lowKick: { damage: 11, reach: 132, height: 28, startup: .087, force: 205 },
    upper: { damage: 19, startup: .105, launch: 450 },
    crouchPunch: { damage: 9, force: 114, reach: 84, height: 80 },
    knee: { reach: 62, height: 72 },
    crouchKick: { damage: 15, reach: 114, height: 25 },
    trip: { damage: 12, startup: .15, force: 230, reach: 145, height: 22 }
  }),
  abilities: [
    {
      name: 'Болотный плевок', input: ['down', 'forward', 'lowKick'],
      description: 'Короткое нажатие последней кнопки даёт ближний плевок на 4,5 HP. Удержание до 0,6 с увеличивает дальность и урон до 11,7 HP, без учёта яда. Плевок попадает по лежащему. Блок спасает от яда.',
      move: { pose: 'spit-up', startup: .24, active: .08, recovery: .32, damage: 5, force: 149, chip: 1,
        projectile: 268, projectileHeight: 154, projectileBand: 14, lob: { riseSpeed: 215, gravity: 2360 },
        charge: { max: .60, damage: 13, projectile: 745, lob: { riseSpeed: 395, gravity: 1850 } },
        hitsProne: true, level: 'mid', visual: 'swamp-spit', cooldown: 1.15 }
    },
    {
      name: 'Тяжёлый десант', input: ['down', 'forward', 'highKick'],
      description: 'Работает с места или в прыжке. Шушун взмывает, валит соперника и дважды прыгает по нему, снимая 18,9 HP. Наскок с высоты наносит ещё 4,5 HP при захвате. Стоячий блок или отход останавливают наскок.',
      move: { pose: 'swamp-dive', swampDive: true, startup: .27, active: .59, recovery: .26, damage: 21, force: 0,
        reach: 94, height: 24, band: 53, level: 'overhead', groundOnly: true, cooldown: 2.4 }
    },
    {
      name: 'Зов мокрых детей', input: ['down', 'back', 'highPunch'],
      description: 'Пятеро болотных призраков бегут к сопернику. Чистое попадание отталкивает его и прерывает удар или серию. Нижний блок защищает. Призраки добегают и во время «Тяжёлого десанта».',
      move: { pose: 'summon', startup: .37, active: .095, recovery: .32, spawn: 'summon', cooldown: 3.25 }
    },
    {
      name: 'Детский мокрый якорь', input: ['down', 'back', 'lowKick'],
      description: 'Двое мокрых детей выбегают из-за спины соперника к месту, где его застал вызов. Убегите или отпрыгните на 120 единиц. Пешком и блоком не спастись. Захват на 2,2 с замедляет ходьбу на 90%, запрещает бег и прыжки и не снимает HP. Удары, способности и блок доступны.',
      move: { pose: 'summon', startup: .22, active: .09, recovery: .34, spawn: 'wetAnchor', cooldown: 7 }
    },
    {
      name: 'Болотный подхват', input: ['back', 'forward', 'lowPunch'],
      description: 'Тяжёлый выпад с подбросом. Его можно заблокировать.',
      move: { pose: 'drive', startup: .22, active: .10, recovery: .35, reach: 113, height: 83, band: 28, damage: 18, force: 187, launch: 466, travel: 51, cooldown: .76 }
    },
    {
      name: 'Уроборос из тины', input: ['down', 'down', 'highKick'],
      description: 'Срывает Уробороса с груди и катит по полу. Контакт снимает 2,7 HP. Взрыв накрывает по 128 единиц в обе стороны, снимает ещё 8,1 HP, отталкивает и на 0,66 с дезориентирует соперника. Взрыв можно заблокировать или перепрыгнуть.',
      move: { pose: 'ouroboros', startup: .20, active: .09, recovery: .39, spawn: 'ouroboros', cooldown: 3.2 }
    },
    {
      name: 'Мокрота из тины', input: ['down', 'down', 'lowPunch'],
      description: 'Шушун растекается в лужу и исчезает. Четверо болотных призраков бегут, прыгают и обходят с тыла. Шушун собирается у последнего всплеска. Чистый контакт снимает 2,7 HP, а последний даёт 0,50 с лёгкой дизориентации для начала серии.',
      move: { pose: 'wet-ritual', startup: .54, active: .10, recovery: .48, spawn: 'wetBrood', cooldown: 6.8 }
    }
  ],
  combos: [
    series('Два подхода', 'YB', 'Высокий пинок и удар по опорной ноге.', { pose: 'sweep', height: 28, band: 19, force: 247 }),
    series('Тяжёлая пара', 'AX', 'Два удара по корпусу с толчком на выходе.', { pose: 'drive', damage: 11, force: 246 }),
    series('Старая секция', 'XAB', 'Два удара руками и длинная подсечка, которая валит на землю.', { pose: 'sweep', reach: 144, height: 25, band: 18, damage: 15, knockdown: true }),
    series('Прижим к берегу', 'BAY', 'Удар по ногам, кулак в корпус и пинок, который валит с ног.', { reach: 144, damage: 16, force: 325 }),
    series('Сбить дыхание', 'BYA', 'После двух ударов ногой Шушун сбивает соперника прямым в корпус.', { pose: 'body-punch', height: 100, band: 24, damage: 12, knockdown: true }),
    series('Кочка под ногой', 'XBX', 'Шушун заканчивает связку размашистой подножкой.', { pose: 'trip', height: 23, band: 18, damage: 14, knockdown: true }),
    series('Из-под коряги', 'BBY', 'Два удара по ногам подводят под подбрасывающий замах Уроборосом.', { pose: 'serpent-toss', visual: 'serpent', height: 100, band: 34, reach: 123, launch: 404 }),
    series('Старая разминка', 'AYBX', 'Чередует удары по корпусу и ногам, подбрасывает толчком.', { pose: 'drive', reach: 107, damage: 13, force: 263 }),
    series('Волна на отмели', 'BXAY', 'Четыре удара от низкого старта до подбрасывающего пинка.', { reach: 145, damage: 16, force: 314 }),
    series('Упал в пельмень', 'YYABX', 'Тяжёлый апперкот валит соперника. Шушун плюёт по дуге, и болотный харчок накрывает соперника уже на земле.',
      { pose: 'upper', height: 105, band: 38, reach: 121, damage: 16, launch: 450, knockdown: true,
        force: 272, recovery: .74, swampFollowUp: true }),
    series('Обход болота', 'YYXBX', 'После двух высоких ударов ногой Шушун ведёт серию к апперкоту.', { pose: 'upper', reach: 108, height: 106, band: 36, damage: 17, launch: 445 }),
    series('Мокрый строй', 'XYBAY', 'Шушун завершает серию ударом Уробороса с подбросом.', { pose: 'serpent-toss', visual: 'serpent', reach: 141, height: 98, band: 36, damage: 17, launch: 465 })
  ],
  finisher: {
    name: 'Два глаза из тины', input: ['down', 'back', 'highKick'],
    description: 'Шушун перебрасывает уробороса вперёд. Двойной луч из глаз змея сносит соперника.',
    duration: 3.15, beats: [[.19, 'serpent'], [.52, 'serpentFire'], [.87, 'fall']],
    animation: 'serpent'
  },
  alternateFinishers: [
    { name: 'Болотный пресс', kind: 'Brutality', input: ['down','back','lowKick'],
      description: 'Шушун валит соперника и дважды обрушивается на него всем весом.',
      duration: 3.7, beats: [[.26,'trip'],[.49,'swampStomp'],[.71,'swampStomp'],[.86,'land']], animation: 'shuBrutality' },
    { name: 'Пельмени на двоих', kind: 'Friendship', input: ['back','forward','lowKick'],
      description: 'Шушун предлагает миску болотных пельменей и показывает большой палец.', line: 'Ну что, ребят, по пельмешке?',
      duration: 3.8, beats: [[.25,'pick'],[.52,'lock'],[.77,'victory']], animation: 'shuFriendship' },
    { name: 'Хозяин Уробороса', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Шушун становится огромным болотным змеем, бросается вперёд и отбрасывает соперника.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalHiss'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Болотный детсад', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Шушун взмахивает рукой, превращает соперника в малыша и добродушно машет ему.', line: 'Добро пожаловать в детсад!',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

'use strict';

registerFighter({
  id: 'nikitos', name: 'Никитос', line: 'Ик!.. Сколько нас тут осталось?',
  lore: 'Из болота в кожанке. Каждый раз без памяти, каждый раз с икотой.',
  heightCm: 175, weightKg: 78,
  armLengthCm: 74, legLengthCm: 91,
  style: 'Быстрее ходит и выше прыгает. Может оттеснить соперника и оставить на земле облако смрада.',
  specialName: 'Адская икота ×37 · Обоссанный смрад',
  specialPoses: ['hiccup-ready', 'hiccup-gasp', 'hiccup-out', 'hiccup-recoil', 'low-grip-held', 'low-grip-shaken'],
  walkForward: {
    cycleDistance: 216, pivot: .508,
    frames: [
      { pose: 'walk-forward-1', distance: 0, pivot: .5073 },
      { pose: 'walk-forward-2', distance: 18, pivot: .5073 },
      { pose: 'walk-forward-3', distance: 36, pivot: .5083 },
      { pose: 'walk-forward-4', distance: 54, pivot: .5073 },
      { pose: 'walk-forward-5', distance: 72, pivot: .5146 },
      { pose: 'walk-forward-6', distance: 90, pivot: .5167 },
      { pose: 'walk-forward-7', distance: 108, pivot: .5167 },
      { pose: 'walk-forward-8', distance: 126, pivot: .5073 },
      { pose: 'walk-forward-9', distance: 144, pivot: .4979 },
      { pose: 'walk-forward-10', distance: 162, pivot: .5115 },
      { pose: 'walk-forward-11', distance: 180, pivot: .4875 },
      { pose: 'walk-forward-12', distance: 198, pivot: .5125 }
    ],
    settle: [
      { pose: 'walk-settle-1', pivot: .476 },
      { pose: 'walk-settle-2', pivot: .474 }
    ]
  },
  runForward: {
    cycleDistance: 240, pivot: .536,
    frames: [
      { pose: 'run-forward-1', distance: 0, pivot: .526 },
      { pose: 'run-forward-2', distance: 30, pivot: .5302 },
      { pose: 'run-forward-3', distance: 60, pivot: .5292 },
      { pose: 'run-forward-4', distance: 90, pivot: .5333 },
      { pose: 'run-forward-5', distance: 120, pivot: .5396 },
      { pose: 'run-forward-6', distance: 150, pivot: .5417 },
      { pose: 'run-forward-7', distance: 180, pivot: .5417 },
      { pose: 'run-forward-8', distance: 210, pivot: .5458 }
    ],
    settle: [
      { pose: 'run-settle-1', pivot: .5417 },
      { pose: 'run-settle-2', pivot: .5021 }
    ]
  },
  stanceTransitions: {
    crouch: [
      { pose: 'crouch-transition-1', pivot: .62951 },
      { pose: 'crouch-transition-2', pivot: .56173 }
    ],
    turn: { pose: 'stance-turn', pivot: .49441 }
  },
  jumpPivots: {
    'jump-anticipate': .51220, 'jump-push': .49091, 'jump-rise': .49130,
    'jump-apex': .45570, 'jump-fall': .52412, 'jump-land': .55420,
    'jump-windup': .54577, 'jump-punch': .35946, 'jump-kick': .25854
  },
  groundCombatPivots: {
    'jab-windup': .50000, 'jab-extend': .45316, 'jab-retract': .48299, 'jab-settle': .50000,
    'kick-shift': .52924, 'kick-chamber': .37581, 'kick-retract': .40525, 'kick-settle': .46473,
    'guard-high-enter': .49834, 'guard-high-impact': .49839, 'guard-low-enter': .50223, 'guard-low-impact': .50000
  },
  kickSupportShift: .36234,
  reactionPivots: {
    'reaction-light': .50, 'reaction-light-recover': .50, 'reaction-heavy': .54180, 'reaction-heavy-recover': .50,
    'reaction-air-rise': .51, 'reaction-air-fall': .51, 'reaction-trip-drop': .48,
    'reaction-getup-seated': .48, 'reaction-getup-kneel': .50, 'reaction-rise': .50
  },
  grabbedPose: 'hiccup-ready',
  poseRotation: { drive: .22 },
  speed: 294, airSpeed: 412, jump: 1047, width: 23, height: 153, spark: '#ecc783', throwStyle: 'shoulder',
  moves: buildNormals({
    highPunch: { reach: 98 },
    lowPunch: { reach: 79, height: 102 },
    highKick: { startup: .143 },
    lowKick: { reach: 111, height: 18 },
    crouchPunch: { reach: 73, height: 76 },
    knee: { reach: 54, height: 79 },
    crouchKick: { reach: 109, height: 21 },
    trip: { reach: 129, height: 27 },
    flipKick: { reach: 132 }
  }),
  abilities: [
    {
      name: 'Адская икота ×37', input: ['down', 'forward', 'highPunch'],
      description: 'Никитоса трижды дёргает от икоты. Дуги расходятся в разные стороны и гаснут на средней дистанции.',
      move: { pose: 'hiccup', startup: .25, active: .43, recovery: .23, spawn: 'hiccup', cooldown: 1.60 }
    },
    {
      name: 'Обоссанный смрад', input: ['down', 'back', 'lowKick'],
      description: 'Никитос обоссывается. Облако у земли несколько раз ранит того, кто в нём остался.',
      move: { pose: 'reek', startup: .29, active: .08, recovery: .27, spawn: 'cloud', provocation: true, cooldown: 2.85 }
    },
    {
      name: 'Разгон в кожанке', input: ['back', 'forward', 'highKick'],
      description: 'Подшагивает и пробивает плечом. Работает с большей дистанции, чем обычный удар.',
      move: { pose: 'drive', startup: .17, active: .105, recovery: .32, reach: 102, height: 89, band: 26, damage: 16, force: 266, travel: 66, cooldown: .70 }
    }
  ],
  combos: [
    series('Сапог и кулак', 'BX', 'Нижний удар ногой с коротким добиванием рукой.', { force: 202 }),
    series('На выдохе', 'YA', 'Длинный удар ногой и хук по корпусу.', { pose: 'hook', height: 71, damage: 10 }),
    series('Кожаная тройка', 'AXY', 'После двух ударов руками пинок валит соперника с ног.', { pose: 'kick', reach: 134, force: 320 }),
    series('Тридцать седьмая', 'XBA', 'Рука, удар по ноге и апперкот с подбросом.', { pose: 'upper', reach: 106, height: 104, band: 35, damage: 14, launch: 402 }),
    series('Шов кожанки', 'BYX', 'После двух ударов ногами Никитос валит соперника плечом.', { pose: 'drive', height: 85, force: 240 }),
    series('Икота в лицо', 'AAX', 'Два коротких удара открывают выдох в упор с подбросом.', { pose: 'hiccup-out', visual: 'hiccup', height: 118, band: 27, reach: 104, damage: 15, launch: 384 }),
    series('Вологодский отбой', 'XAY', 'После быстрых ударов руками разворотный пинок сбивает с ног.', { reach: 135, damage: 14, force: 300 }),
    series('Болотная память', 'YBAX', 'Два пинка, удар по корпусу и подброс.', { pose: 'upper', height: 108, band: 34, damage: 15, launch: 385 }),
    series('Не до икоты', 'ABXY', 'В конце Никитос подхватывает соперника плечом в кожанке.', { pose: 'drive', reach: 105, height: 89, visual: 'shoulder', launch: 375 }),
    series('Все 37 душ', 'XYABY', 'Пять ударов через разные уровни. Последний подбрасывает высоко назад.', { reach: 137, damage: 17, force: 340 }),
    series('Сямжинский зигзаг', 'BAYXB', 'Длинная связка заканчивается разворотом и подножкой.', { pose: 'trip', height: 23, band: 19, damage: 16, knockdown: true })
  ],
  finisher: {
    name: 'Икота в три такта', input: ['down', 'down', 'highPunch'],
    description: 'Три приступа адской икоты подбрасывают соперника. Последняя волна сносит его с ног.',
    duration: 2.85, beats: [[.24, 'hiccup'], [.41, 'hiccupLow'], [.58, 'hiccup'], [.88, 'fall']],
    animation: 'hiccup'
  },
  alternateFinishers: [
    { name: 'Разгон до болота', kind: 'Brutality', input: ['down','back','lowKick'],
      description: 'Никитос вгоняет соперника в серию ударов плечом, сбивает ногой и оставляет в болотном смраде.',
      duration: 3.3, beats: [[.28,'shag'],[.45,'heavy'],[.63,'trip'],[.83,'fall']], animation: 'nikBrutality' },
    { name: 'Водички от икоты', kind: 'Friendship', input: ['back','forward','lowKick'],
      description: 'Никитос протягивает сопернику стакан воды, они чокаются, и икота проходит.', line: 'За встречу!',
      duration: 3.8, beats: [[.25,'pick'],[.52,'lock'],[.77,'victory']], animation: 'nikFriendship' },
    { name: 'Болотная жаба', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Превращается в огромную болотную жабу, прыгает и сбивает соперника длинным языком.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalCroak'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Икота в колыбели', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Никитос икает, соперник уменьшается до крошечной версии себя, а Никитос радуется превращению.', line: 'Ик! Вот это детский размер!',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

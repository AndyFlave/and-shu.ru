'use strict';

registerFighter({
  id: 'kosyak', name: 'Косяк', line: 'Алексей Николаевич, если что!',
  lore: 'Мохнатый дебошир с полторашкой. Устраивает пьяные рейды, требует уважения к имени и громче всех возмущается непристойностями.',
  heightCm: 179, weightKg: 88, armLengthCm: 75, legLengthCm: 93,
  style: 'В трезвом виде медлителен. С каждой стычкой и глотком копит опьянение, обрастает бронёй и начинает опасно шататься.',
  specialName: 'Полторашка · Выключите порно!',
  specialPoses: ['bottle-windup', 'bottle-swing', 'bottle-recover', 'point-shout', 'drink', 'puddle-fall', 'puddle-prone', 'bottle-rise', 'hangover-hook'],
  speed: 218, airSpeed: 345, jump: 1090, width: 30, height: 153, spark: '#e9b46b', throwStyle: 'heave',
  drunkVariants: [
    { name: 'Алексей Николаевич', initial: 12, selfHitChance: .12, damage: 1.06, defense: 1, fury: 1 },
    { name: 'После рейда', initial: 65, selfHitChance: .22, damage: 1, defense: 1.15, fury: 1 },
    { name: 'Антипорно-активист', initial: 18, selfHitChance: .18, damage: 1, defense: 1, fury: 1.25 }
  ],
  moves: buildNormals({
    highPunch: { startup: .13, damage: 8, reach: 94 },
    lowPunch: { startup: .116, damage: 7, reach: 84 },
    highKick: { startup: .208, damage: 13, reach: 128 },
    lowKick: { startup: .155, damage: 10, reach: 110 },
    upper: { startup: .175, damage: 19, launch: 450 },
    crouchPunch: { startup: .12, damage: 8 },
    knee: { startup: .155, damage: 11 },
    trip: { startup: .18, damage: 12, reach: 135 }
  }),
  abilities: [
    {
      name: 'Полторашка', input: ['down', 'forward', 'highPunch'],
      description: 'Широкий удар бутылкой из стойки или в прыжке. Можно заблокировать.',
      move: { pose: 'bottle-swing', startup: .17, active: .105, recovery: .28, reach: 123, reachLimb: 'fixed',
        height: 105, band: 31, damage: 13, force: 232, airAllowed: true, visual: 'bottle', cooldown: .75 }
    },
    {
      name: 'Полторашка · вдребезги', input: ['down', 'down', 'highPunch'],
      description: 'Расходует 35 опьянения. Бутылка разбивается, оставляя кровотечение на три тика. Может стать вторым ударом бутылкой за один прыжок.',
      move: { pose: 'bottle-swing', startup: .15, active: .10, recovery: .30, reach: 128, reachLimb: 'fixed',
        height: 103, band: 35, damage: 15, force: 252, airAllowed: true, meterCost: 35, bleed: true, visual: 'bottle', cooldown: 1.25 }
    },
    {
      name: 'Выключите порно!', input: ['down', 'back', 'highPunch'],
      description: 'Орёт и указывает пальцем. Если соперник выполняет отмеченный провокационный приём, Косяк получает на 4 секунды ярость, усиление урона и скорости. Вариант «Антипорно-активист» усиливает эффект.',
      move: { pose: 'point-shout', startup: .11, active: .11, recovery: .29, spawn: 'kosyakShout', cooldown: 3.1 }
    },
    {
      name: 'Лужа', input: ['down', 'back', 'lowKick'],
      description: 'Падает в лужу пива на 0,95 с. Низкие удары почти безвредны, соперник поскальзывается при входе в лужу. Во время падения можно ввести Полторашку для быстрого подъёма.',
      move: { pose: 'puddle-fall', startup: .22, active: .10, recovery: .35, spawn: 'kosyakPuddle', cooldown: 3.8 }
    },
    {
      name: 'Алексей Николаевич', input: ['back', 'forward', 'highPunch'], onlyAgainst: 'nikitos',
      unavailableMessage: 'Обращайтесь ко мне Алексей Николаевич!',
      description: 'Против Никитоса. Косяк получает ярость и броню, входит в серию из четырёх ударов при чистом контакте. Если Никитос заранее держит блок, он отвечает «Алексей Николаевич» и ярость не включается.',
      move: { pose: 'hangover-hook', startup: .23, active: .092, recovery: .34, reach: 112, height: 108, band: 32,
        damage: 12, force: 165, travel: 39, respectRush: true, visual: 'bottle', cooldown: 5 }
    },
    {
      name: 'Похмельный удар', input: ['back', 'forward', 'lowPunch'],
      description: 'Тяжёлый хук с подшагом. Подбрасывает соперника и на 1,15 с сильно дезориентирует его, слышна икота.',
      move: { pose: 'hangover-hook', startup: .31, active: .10, recovery: .40, reach: 115, height: 114, band: 36,
        damage: 19, force: 236, travel: 43, launch: 460, strongDisorientation: 1.15, hangover: true, cooldown: 1.65 }
    },
    {
      name: 'Глоток перед боем', input: ['down', 'down', 'lowKick'],
      description: 'Делает глоток, набирает 32 опьянения. Долгий открытый замах, во время которого его можно перебить.',
      move: { pose: 'drink', startup: .38, active: .12, recovery: .31, spawn: 'kosyakDrink', cooldown: 2.8 }
    }
  ],
  combos: [
    series('На посошок', 'BA', 'Удар по ноге и прямой с толчком.', { force: 290 }),
    series('С дивана', 'BB', 'Два удара по ногам, второй сбивает с ног.', { knockdown: true }),
    { ...series('Не мешайте', 'XYY', 'Прямой, удар бутылкой и размашистый пинок.', { knockdown: true }),
      steps: { 2: { pose: 'bottle-swing', visual: 'bottle', reach: 119, damage: 12, band: 28 } } },
    { ...series('Имя запомнил?', 'XAYB', 'Четыре пьяных удара с бутылкой и падением соперника.', { knockdown: true }),
      respectRoute: true, steps: { 3: { pose: 'bottle-swing', visual: 'bottle', reach: 124, damage: 13, height: 104, band: 30 } } },
    { ...series('Пьяная пятёрка', 'XXABY', 'Два джаба, полторашка, удар по ноге и падение в лужу.',
      { pose: 'puddle-fall', reach: 110, height: 64, band: 40, damage: 15, knockdown: true, puddleOnHit: true }),
      steps: { 3: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 105, band: 32, damage: 13 } } },
    { ...series('По углам', 'AYXAB', 'Хук, подхват, два удара бутылкой и лужа на выходе.',
      { pose: 'puddle-fall', reach: 109, height: 62, band: 40, damage: 16, knockdown: true, puddleOnHit: true }),
      steps: { 2: { pose: 'hangover-hook', reach: 112, height: 108, band: 35, damage: 16 },
        3: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 105, band: 32, damage: 13 },
        4: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 105, band: 32, damage: 13 } } },
    { ...series('Выключите уже!', 'YXXBY', 'В ярости: удар ногой, два тяжёлых замаха, бутылка и добивание ногой.',
      { launch: 440, damage: 17 }), furyOnly: true,
      steps: { 2: { pose: 'upper', reach: 98, height: 108, band: 37, damage: 16 },
        4: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 106, band: 32, damage: 15 } } },
    { ...series('Я вас всех…', 'YXABB', 'Метр-бёрн: полторашка дважды, падение и удар с подъёма. Расходует 35 опьянения на последнем звене.',
      { pose: 'bottle-rise', visual: 'bottle', reach: 121, height: 70, band: 39, damage: 17, knockdown: true, hitsProne: true, meterCost: 35, bleed: true, puddleOnHit: true }),
      steps: { 2: { pose: 'bottle-swing', visual: 'bottle', reach: 119, height: 105, band: 31, damage: 13 },
        3: { pose: 'bottle-swing', visual: 'bottle', reach: 120, height: 105, band: 31, damage: 13 } } }
  ],
  finisher: {
    name: 'Хватит порно', input: ['down', 'down', 'highKick'],
    description: 'Косяк показывает сопернику цензурированную картинку на старом телевизоре, разбивает экран бутылкой и делает глоток.',
    duration: 3.55, beats: [[.22, 'stageFeedback'], [.54, 'heavy'], [.76, 'fall']], animation: 'kosyakFatality'
  },
  alternateFinishers: [
    { name: 'В луже', kind: 'Brutality', input: ['down', 'back', 'lowKick'],
      description: 'Сбивает соперника, падает сверху в пивную лужу и удерживает до финала.',
      duration: 3.1, beats: [[.30, 'trip'], [.55, 'mire'], [.85, 'fall']], animation: 'kosyakBrutality' },
    { name: 'За здоровый образ жизни', kind: 'Friendship', line: 'Только без порно, ладно?', input: ['back', 'forward', 'lowKick'],
      description: 'Протягивает сопернику бутылку. Они чокаются. Только без порно, ладно?',
      duration: 3.4, beats: [[.40, 'pick'], [.58, 'lock']], animation: 'kosyakFriendship' },
    { name: 'Дикий кабан', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Косяк превращается в мохнатого кабана, разгоняется и таранит соперника.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalBoar'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Алексей Николаевич-младший', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Косяк произносит заклинание, соперник становится малышом, а Косяк встречает его улыбкой.', line: 'Ну что, мелкий?',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

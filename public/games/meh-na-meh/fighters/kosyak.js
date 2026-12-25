'use strict';

registerFighter({
  id: 'kosyak', name: 'Косяк', line: 'Алексей Николаевич, если что!',
  lore: 'Сямженский бизнесмен-пивчугарь. У Косяка пиво никогда не кончается. Говорят, ему его поставляют пришельцы.',
  guideLore: [
    'У Косяка в Сямже свой бизнес. Пиво он продаёт, дарит, ставит на кон и наливает в долг. А запас у него бесконечный. Бухгалтер уже третий год пытается свести остатки.',
    'В Сямже поговаривают, что пиво Косяку поставляют пришельцы. Один мужик даже видел, как над деревней зависла летающая тарелка. Косяк на это только усмехнулся. «А накладную ты видел?»',
    'Сам Алексей Николаевич пиво любит. Снимет пробу, оценит пену и пойдёт угощать остальных. Пока гость решает, брать ли вторую кружку, Косяк уже открывает кран прямо у него под ногами.',
    'Порно Косяк терпеть не может. Если кто-то вздумает его этим поддеть, в дело вступает Мохнатый дебошир. Тут уж лучше сразу закрыть счёт.'
  ],
  heightCm: 179, weightKg: 88, armLengthCm: 75, legLengthCm: 93,
  style: 'Косяк напаивает соперника пивными атаками. Чем полнее шкала у гостя, тем медленнее его шаг. Сам хозяин вступает в драку с тяжёлым хуком.',
  specialName: 'Пенный залп · Пивной гейзер',
  specialPoses: ['bottle-windup', 'bottle-swing', 'bottle-recover', 'point-shout', 'drink', 'hangover-hook'],
  speed: 218, airSpeed: 345, jump: 1090, width: 30, height: 153, spark: '#e9b46b', throwStyle: 'heave',
  barVariants: [
    { name: 'Пивчугарь', pour: 1, fury: 4, description: 'Обычные порции. Ярость длится 4 секунды.' },
    { name: 'Пивовар', pour: 1.2, fury: 3, description: 'На 20% больше пива за попадание. Ярость длится 3 секунды.' },
    { name: 'Вышибала', pour: .8, fury: 5, description: 'На 20% меньше пива за попадание. Ярость длится 5 секунд.' }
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
      description: 'Удар бутылкой из стойки или в прыжке. При попадании добавляет гостю 25% опьянения. Можно заблокировать.',
      move: { pose: 'bottle-swing', startup: .17, active: .105, recovery: .28, reach: 123, reachLimb: 'fixed',
        height: 105, band: 31, damage: 13, force: 232, airAllowed: true, visual: 'bottle', beer: 25, cooldown: .75 }
    },
    {
      name: 'Второй круг', input: ['down', 'down', 'highPunch'],
      description: 'Размашистый удар с брызгами пива. Добавляет 35% опьянения. Можно заблокировать. В прыжке выполняется после «Полторашки».',
      move: { pose: 'bottle-swing', startup: .24, active: .10, recovery: .38, reach: 128, reachLimb: 'fixed',
        height: 103, band: 35, damage: 15, force: 252, airAllowed: true, secondBottle: true, beer: 35, visual: 'bottle', cooldown: 1.25 }
    },
    {
      name: 'Пенный залп', input: ['down', 'forward', 'lowPunch'],
      description: 'Косяк открывает невидимый кран. Волна пены летит на 480 единиц и добавляет 30% опьянения. Спасают присед и блок.',
      move: { pose: 'point-shout', startup: .27, active: .085, recovery: .30, projectile: 580, projectileRange: 480,
        projectileHeight: 103, projectileBand: 16, level: 'high', damage: 9, force: 128, beer: 30, visual: 'beer', cooldown: 1.1 }
    },
    {
      name: 'Пивной гейзер', input: ['down', 'back', 'lowKick'],
      description: 'Под ногами соперника появляется метка. Из неё бьёт струя пива, подбрасывает гостя и добавляет 35% опьянения. Уходите с метки, прыгайте или ставьте нижний блок.',
      move: { pose: 'point-shout', startup: .28, active: .09, recovery: .36, spawn: 'kosyakGeyser', cooldown: 2.4 }
    },
    {
      name: 'За счёт заведения', input: ['down', 'down', 'lowPunch'],
      description: 'Косяк хватает гостя и отправляет за стойку. Бросок проходит через блок и добавляет 40% опьянения. Спасают прыжок и отход.',
      move: { ...throwMove, startup: .23, recovery: .38, reach: 65, beer: 40, cooldown: 1.8 }
    },
    {
      name: 'Выключите порно!', input: ['down', 'back', 'highPunch'],
      description: 'Ответ на провокацию. Если успеть, Косяк превращается в Мохнатого дебошира. Без провокации хозяин просто делает замечание.',
      move: { pose: 'point-shout', startup: .11, active: .11, recovery: .29, spawn: 'kosyakShout', cooldown: 3.1 }
    },
    {
      name: 'Алексей Николаевич', input: ['back', 'forward', 'highPunch'], onlyAgainst: 'nikitos',
      unavailableMessage: 'Обращайтесь ко мне Алексей Николаевич!',
      description: 'Только против Никитоса. Косяк получает ярость и броню, при попадании продолжает атаку серией. Если Никитос заранее держит блок, он отвечает «Алексей Николаевич» и ярость не включается.',
      move: { pose: 'hangover-hook', startup: .23, active: .092, recovery: .34, reach: 112, height: 108, band: 32,
        damage: 12, force: 165, travel: 39, respectRush: true, visual: 'bottle', cooldown: 5 }
    },
    {
      name: 'Закрыть счёт', input: ['back', 'forward', 'lowPunch'],
      description: 'Тяжёлый хук с подшагом. Если у гостя хотя бы 60% опьянения, при попадании Косяк снимает 60% со шкалы, усиливает удар и дезориентирует на 0,5 с. Блок сохраняет шкалу.',
      move: { pose: 'hangover-hook', startup: .24, active: .10, recovery: .38, reach: 115, height: 114, band: 36,
        damage: 15, force: 236, travel: 43, beerBurst: true, cooldown: 1.35 }
    }
  ],
  combos: [
    series('На посошок', 'BA', 'Удар по ноге и прямой с толчком.', { force: 290 }),
    series('С дивана', 'BB', 'Два удара по ногам, второй сбивает с ног.', { knockdown: true }),
    { ...series('Первая пинта', 'XYY', 'Прямой, удар бутылкой и размашистый пинок. Бутылка добавляет 25% опьянения.', { knockdown: true }),
      steps: { 2: { pose: 'bottle-swing', visual: 'bottle', reach: 119, damage: 12, band: 28, beer: 25 } } },
    { ...series('Имя запомнил?', 'XAYB', 'Серия после «Алексея Николаевича». Бутылка добавляет 25% опьянения.', { knockdown: true }),
      respectRoute: true, steps: { 3: { pose: 'bottle-swing', visual: 'bottle', reach: 124, damage: 13, height: 104, band: 30, beer: 25 } } },
    { ...series('Дегустационный сет', 'XXABY', 'Два джаба, полторашка, удар по ноге и ещё одна порция. Два попадания бутылкой дают 60% опьянения в варианте «Пивчугарь».',
      { pose: 'bottle-swing', visual: 'bottle', reach: 120, height: 104, band: 32, damage: 14, beer: 35, knockdown: true }),
      steps: { 3: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 105, band: 32, damage: 13, beer: 25 } } },
    { ...series('Три сорта', 'AYXAB', 'Хук, подхват и три удара бутылкой. Полный сет даёт 100% опьянения в варианте «Пивчугарь».',
      { pose: 'bottle-swing', visual: 'bottle', reach: 121, height: 105, band: 32, damage: 15, beer: 40, knockdown: true }),
      steps: { 2: { pose: 'hangover-hook', reach: 112, height: 108, band: 35, damage: 16 },
        3: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 105, band: 32, damage: 13, beer: 30 },
        4: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 105, band: 32, damage: 13, beer: 30 } } },
    { ...series('Мохнатый дебошир', 'YXXBY', 'В ярости Косяк бьёт ногой, дважды подбивает соперника, добавляет бутылкой и завершает серию пинком.',
      { launch: 440, damage: 17 }), furyOnly: true,
      steps: { 2: { pose: 'upper', reach: 98, height: 108, band: 37, damage: 16 },
        4: { pose: 'bottle-swing', visual: 'bottle', reach: 123, height: 106, band: 32, damage: 15, beer: 25 } } },
    { ...series('Последний заказ', 'YXABB', 'Две порции по 30% и хук «Закрыть счёт». При 60% опьянения у гостя хук расходует 60% и наносит дополнительный урон.',
      { pose: 'hangover-hook', reach: 116, height: 105, band: 39, damage: 15, knockdown: true, beerBurst: true }),
      steps: { 2: { pose: 'bottle-swing', visual: 'bottle', reach: 119, height: 105, band: 31, damage: 13, beer: 30 },
        3: { pose: 'bottle-swing', visual: 'bottle', reach: 120, height: 105, band: 31, damage: 13, beer: 30 } } }
  ],
  finisher: {
    name: 'Хватит порно', input: ['down', 'down', 'highKick'],
    description: 'Косяк показывает сопернику цензурированную картинку на старом телевизоре, разбивает экран бутылкой и делает глоток.',
    duration: 3.55, beats: [[.22, 'stageFeedback'], [.54, 'heavy'], [.76, 'fall']], animation: 'kosyakFatality'
  },
  alternateFinishers: [
    { name: 'До дна', kind: 'Fatality', input: ['back','down','highPunch'],
      description: 'Косяк поднимает полную кегу, переворачивает соперника и заталкивает его головой в пиво. Над пеной остаются только пузыри.',
      duration: 5.6, beats: [[.12,'lock'],[.26,'launcher'],[.4,'heavy'],[.48,'kegSplash'],[.68,'kegSplash'],[.84,'kegBubble'],[.91,'kegBubble']],
      animation: 'kosyakKeg' },
    { name: 'Бар закрыт', kind: 'Brutality', input: ['down', 'back', 'lowKick'],
      description: 'Косяк сбивает гостя с ног и запечатывает его в пивной пене.',
      duration: 3.1, beats: [[.30, 'trip'], [.55, 'mire'], [.85, 'fall']], animation: 'kosyakBrutality' },
    { name: 'За здоровый образ жизни', kind: 'Friendship', line: 'Только без порно, ладно?', input: ['back', 'forward', 'lowKick'],
      description: 'Протягивает сопернику бутылку. Они чокаются. Только без порно, ладно?',
      duration: 3.4, beats: [[.40, 'pick'], [.58, 'lock']], animation: 'kosyakFriendship' },
    { name: 'Дикий кабан', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Косяк превращается в мохнатого кабана, разгоняется и таранит соперника.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalBoar'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Алексей Николаевич-младший', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Косяк произносит заклинание, соперник становится малышом, а Косяк встречает его улыбкой.', line: 'Тебе пока только квас!',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

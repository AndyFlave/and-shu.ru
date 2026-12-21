'use strict';

registerFighter({
  id: 'sanya', name: 'Саня', line: 'МОКРЫЕ СПЛЕТНИ, БЛЯДЬ!',
  lore: 'Запустил весь дурдом на балконе и прорвался к микрофону на Эммафесте. Уверен, что Артур — бог, а всё вокруг — симуляция.',
  heightCm: 176, weightKg: 76,
  armLengthCm: 73, legLengthCm: 92,
  style: 'Подвижный боец со средним уроном. Меняет сторону рывком и ловит соперника звуковой волной или подхватом с микрофоном.',
  specialName: 'Мокрые сплетни · Балконный сбой',
  specialPoses: ['blink', 'microphone'],
  speed: 276, airSpeed: 380, jump: 1096, width: 24, height: 153, spark: '#91d9f6', throwStyle: 'spin',
  moves: buildNormals({
    highPunch: { startup: .09, reach: 98, damage: 8 },
    lowPunch: { startup: .076, damage: 7, reach: 77, height: 116 },
    highKick: { startup: .162, reach: 125, damage: 11 },
    lowKick: { startup: .121, reach: 102, height: 15 },
    upper: { startup: .156, reach: 96, launch: 436 },
    crouchPunch: { startup: .104, damage: 9, reach: 76, height: 74 },
    knee: { reach: 47, height: 84 },
    crouchKick: { reach: 89, height: 19 },
    trip: { force: 219, reach: 139, height: 28 },
    airKick: { startup: .09, reach: 116 }
  }),
  abilities: [
    {
      name: 'Мокрые сплетни', input: ['down', 'forward', 'highKick'],
      description: 'Орёт в микрофон. Звук веером расходится перед Саней и отбрасывает на средней дистанции. Волна блокируется.',
      move: { pose: 'cast', startup: .26, active: .105, recovery: .34, reach: 151, height: 101, band: 36,
        damage: 14, force: 322, chip: 2, visual: 'feedback', cooldown: 1.18 }
    },
    {
      name: 'Балконный сбой', input: ['down', 'down', 'lowKick'],
      description: 'Саня оставляет силуэт и смещается вперёд. Если соперник близко и за ним есть место, Саня окажется сзади. У приёма есть замах и пауза после рывка.',
      move: { pose: 'blink', startup: .195, active: .08, recovery: .26, spawn: 'blink', distance: 177, cooldown: 1.38 }
    },
    {
      name: 'Сцена Эммафеста', input: ['back', 'forward', 'highPunch'],
      description: 'Саня шагает вперёд и подбрасывает соперника восходящим ударом с микрофоном. Удар можно заблокировать.',
      move: { pose: 'microphone', startup: .185, active: .09, recovery: .37, reach: 104, height: 98, band: 37,
        damage: 15, force: 247, launch: 413, travel: 34, visual: 'microphone', cooldown: .95 }
    }
  ],
  combos: [
    series('С балкона', 'XA', 'Два прямых удара, второй отбрасывает.', { force: 327 }),
    series('Шум снизу', 'BY', 'Удар по ноге открывает длинный пинок с отталкиванием.', { reach: 132, force: 334 }),
    series('Вышел на сцену', 'ABX', 'Кулак и удар по ноге открывают толчок с микрофоном, сбивающий с ног.', { pose: 'microphone', reach: 105, height: 91, band: 29, damage: 12 }),
    series('Без объявления', 'YAA', 'После пинка и удара рукой Саня подбрасывает микрофоном.', { pose: 'microphone', height: 96, band: 32, damage: 13, launch: 366 }),
    series('Глюк на лестнице', 'XXY', 'После двух быстрых рук Саня сбивает опорную ногу.', { pose: 'trip', height: 27, band: 21, reach: 135, damage: 13, knockdown: true }),
    series('Артур всё видел', 'BAX', 'Удар по ноге и два удара руками, последний валит с ног.', { pose: 'hook', height: 74, damage: 12 }),
    { ...series('До потолка', 'YYAAX', 'Два высоких пинка, два удара в корпус и восходящий удар микрофоном.', { pose: 'microphone', visual: 'microphone', height: 101, band: 37, reach: 111, launch: 440, damage: 12 }), damageLimit: 30 },
    series('Это всё симуляция', 'AYBY', 'Четыре движения завершаются отдачей сценической акустики.', { pose: 'cast', visual: 'feedback', reach: 137, height: 101, band: 34, damage: 15 }),
    series('Мех и микрофон', 'BXAX', 'Связка начинается по ногам, проходит по корпусу и подбрасывает пинком.', { reach: 136, damage: 15 }),
    series('Второй сезон', 'XYAAY', 'Два удара в корпус подводят к финальной волне и подбросу.', { pose: 'cast', visual: 'feedback', reach: 145, height: 91, band: 33, damage: 16, launch: 430 }),
    series('Эммафест на бис', 'YBXAX', 'Четыре удара и восходящий подхват микрофоном в финале.', { pose: 'microphone', reach: 113, height: 102, band: 33, damage: 17, launch: 488 })
  ],
  finisher: {
    name: 'Конец эфира', input: ['back', 'down', 'highKick'],
    description: 'Саня орёт в микрофон. Помехи рвут сигнал, и соперник исчезает в обрывках изображения.',
    duration: 2.94, beats: [[.19, 'blink'], [.41, 'stageFeedback'], [.63, 'blink'], [.83, 'lock']],
    animation: 'broadcast'
  },
  alternateFinishers: [
    { name: 'На бис до упора', kind: 'Brutality', input: ['down','back','lowKick'],
      description: 'Саня подхватывает соперника микрофоном, пробивает серией ударов и финальной звуковой волной.',
      duration: 3.4, beats: [[.24,'micLift'],[.43,'heavy'],[.63,'stageFeedback'],[.84,'fall']], animation: 'sanBrutality' },
    { name: 'Эммафест для двоих', kind: 'Friendship', input: ['back','forward','lowKick'],
      description: 'Саня протягивает микрофон сопернику, они поют вместе под сценическими огнями.', line: 'Мокрые сплетни на бис!',
      duration: 3.8, beats: [[.25,'pick'],[.52,'lock'],[.77,'victory']], animation: 'sanFriendship' },
    { name: 'Сорока на Эммафесте', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Саня превращается в гигантскую сороку, налетает с пронзительным криком и сбивает соперника.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalWing'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Первый утренник', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Саня объявляет утренник в микрофон, соперник становится малышом, и Саня радостно машет ему.', line: 'Первый утренник на бис!',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

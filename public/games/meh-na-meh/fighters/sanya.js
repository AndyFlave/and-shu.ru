'use strict';

registerFighter({
  id: 'sanya', name: 'Саня', title: 'Вечный голос Сямжи',
  line: 'Сыграю вам кое-что из раннего. Из 1722-го.',
  lore: 'Говорят, Саня родился в 1722 году. С тех пор ни на день не постарел. В Сямже только ему разрешена лечебная марихуана.',
  guideLore: [
    'В Сямже никто толком не знает, сколько Сане лет. По одной версии, он родился в 1722 году. По другой, это год, когда он впервые вышел на бис. Сам Саня помнит, что тогда играл, но дату на афише уже не разобрать.',
    'За всё это время Саня ни на день не постарел. Зато песен у него накопилось столько, что на Эммафесте ему однажды дали микрофон на пять минут, а на шестой уже всем балконом подпевали «Мокрые сплетни».',
    'У Сани единственного в Сямже есть разрешение на лечебную марихуану. Любит покурить, достать гитару и спеть. На Эммафесте он однажды так разогнался, что с балкона вылетели оба стекла. Одно от голоса, второе от баса.',
    'На том концерте звукорежиссёр долго искал, кто поёт вторым голосом. Саня уже спустился в зал, а на сцене всё ещё стоял он же. Только на триста лет моложе.'
  ],
  heightCm: 176, weightKg: 76,
  armLengthCm: 73, legLengthCm: 92,
  style: 'Саня оставляет на сцене своего двойника, меняет сторону рывком и бьёт с двух сторон. В дыму его бас подбрасывает соперника под удар микрофоном.',
  specialName: 'Мокрые сплетни · 1722',
  specialPoses: ['blink', 'microphone', 'inhale', 'exhale'],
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
      name: 'Мокрые сплетни', input: ['down', 'forward', 'highPunch'],
      description: 'Саня поёт в микрофон и отбрасывает соперника звуковой волной. В течение секунды после «Балконного сбоя» волна выходит вдвое быстрее. Блок работает в обоих случаях.',
      move: { pose: 'cast', startup: .26, active: .105, recovery: .34, reach: 151, height: 101, band: 36,
        damage: 14, force: 322, chip: 2, visual: 'feedback', cooldown: 1.18 }
    },
    {
      name: 'Балконный сбой', input: ['down', 'down', 'lowKick'],
      description: 'Саня оставляет силуэт и смещается вперёд. Если за соперником есть место, Саня окажется сзади. Для «Мокрых сплетен» нажмите вперёд в новом направлении.',
      move: { pose: 'blink', startup: .195, active: .08, recovery: .26, spawn: 'blink', distance: 177, cooldown: 1.38 }
    },
    {
      name: 'Сцена Эммафеста', input: ['back', 'forward', 'highPunch'],
      description: 'Саня шагает вперёд и подбрасывает соперника восходящим ударом с микрофоном. Удар можно заблокировать.',
      move: { pose: 'microphone', startup: .185, active: .09, recovery: .37, reach: 104, height: 98, band: 37,
        damage: 15, force: 247, launch: 413, travel: 34, visual: 'microphone', cooldown: .95 }
    },
    {
      name: 'Сорванный бас', input: ['down', 'forward', 'lowPunch'],
      description: 'Саня срывает голос и выбивает из микрофона волну. Можно пригнуться или поставить блок. В дыму волна втягивает всё облако, наносит ещё 5 единиц базового урона и подбрасывает соперника.',
      move: { pose: 'cast', startup: .22, active: .09, recovery: .29, projectile: 510, projectileRange: 540,
        projectileHeight: 105, projectileBand: 16, level: 'high', damage: 9, force: 156, visual: 'bass', cooldown: 1.05 }
    },
    {
      name: 'По рецепту', input: ['down', 'down', 'lowPunch'],
      description: 'Саня затягивается и выдыхает густой дым. Облако держится на месте 5 секунд. Выпустите «Сорванный бас» из облака, пока оно не рассеялось.',
      move: { pose: 'inhale', startup: .27, active: .09, recovery: .32, spawn: 'sanyaSmoke', cooldown: 6 }
    },
    {
      name: '1722 · Второй голос', input: ['back', 'forward', 'lowPunch'],
      description: 'На 4 секунды остаётся двойник Сани. Выпустите «Сорванный бас» или «Мокрые сплетни», и двойник следом ударит со своей стороны. Его волну можно заблокировать. Вместо удара можно повторить команду и вернуться на место двойника.',
      move: { pose: 'blink', startup: .18, active: .08, recovery: .24, spawn: 'sanyaRewind', cooldown: .6 }
    }
  ],
  combos: [
    series('С балкона', 'XA', 'Два прямых удара, второй отбрасывает.', { force: 327 }),
    series('Шум снизу', 'BY', 'Удар по ноге открывает длинный пинок с отталкиванием.', { reach: 132, force: 334 }),
    series('Вышел на сцену', 'ABX', 'Кулак и удар по ноге открывают толчок с микрофоном, сбивающий с ног.', { pose: 'microphone', visual: 'microphone', reach: 105, height: 91, band: 29, damage: 12 }),
    series('Без объявления', 'YAA', 'После пинка и удара рукой Саня подбрасывает микрофоном.', { pose: 'microphone', visual: 'microphone', height: 96, band: 32, damage: 13, launch: 366 }),
    series('Глюк на лестнице', 'XXY', 'После двух быстрых рук Саня сбивает опорную ногу.', { pose: 'trip', height: 27, band: 21, reach: 135, damage: 13, knockdown: true }),
    series('Артур всё видел', 'BAX', 'Удар по ноге и два удара руками, последний валит с ног.', { pose: 'hook', height: 74, damage: 12 }),
    { ...series('До потолка', 'YYAAX', 'Два высоких пинка, два удара в корпус и восходящий удар микрофоном.', { pose: 'microphone', visual: 'microphone', height: 101, band: 37, reach: 111, launch: 440, damage: 12 }), damageLimit: 30 },
    series('Это всё симуляция', 'AYBY', 'Четыре движения завершаются отдачей сценической акустики.', { pose: 'cast', visual: 'feedback', reach: 137, height: 101, band: 34, damage: 15 }),
    series('Мех и микрофон', 'BXAX', 'Связка начинается по ногам, проходит по корпусу и подбрасывает пинком.', { reach: 136, damage: 15 }),
    series('Второй сезон', 'XYAAY', 'Два удара в корпус подводят к финальной волне и подбросу.', { pose: 'cast', visual: 'feedback', reach: 145, height: 91, band: 33, damage: 16, launch: 430 }),
    series('Эммафест на бис', 'YBXAX', 'Четыре удара и восходящий подхват микрофоном в финале.', { pose: 'microphone', visual: 'microphone', reach: 113, height: 102, band: 33, damage: 17, launch: 488 })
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

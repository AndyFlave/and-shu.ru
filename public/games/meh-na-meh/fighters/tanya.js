'use strict';

registerFighter({
  id: 'tanya', name: 'Танюха', title: 'Гроза сямженских дорог',
  line: 'ГИБДД вызывали? Ну, я приехала.',
  lore: 'Танюха из Сямжи носит всё мохнатое. Кое-кто за это зовёт её Мохнарылой. На Эммафесте она одна вытащила автобус из грязи.',
  guideLore: [
    '«Я простая сямженская баба», — говорит Танюха. В Сямже с этим никто не спорит. Там все видели, как она одна вытащила из грязи автобус с музыкантами.',
    'Дело было на Эммафесте. Пока народ искал трактор, Танюха подставила плечо под задний бампер и вытолкнула автобус на дорогу. Водитель вышел поблагодарить её, а она уже махала ему с обочины. Мол, давай езжай, за тобой ещё очередь.',
    'Танюха любит всё мохнатое. Шуба, шапка, варежки — хоть в июле. Даже на ножны для катаны нашила мех. За такую любовь к пушистым вещам кое-кто из своих и прозвал её Мохнарылой.',
    'С тех пор на Эммафесте у Танюхи два дела. До концерта она следит, чтобы все доехали. После концерта — чтобы все уехали. Кто засиделся, тому предлагает эвакуацию. Обычно хватает одного предложения.'
  ],
  heightCm: 176, weightKg: 90,
  armLengthCm: 76, legLengthCm: 94,
  style: 'Держит соперника на расстоянии размашистыми ударами. Вблизи пробивает защиту захватом, а на другом конце арены достаёт катаной.',
  specialName: 'Эвакуация · Катана из-под меха',
  specialPoses: ['scruff', 'shoulder', 'katana-reach', 'katana-draw', 'katana-load', 'katana-swing', 'katana-release',
    'katana-raise', 'katana-chop', 'katana-cut'],
  speed: 247, airSpeed: 369, jump: 1089, width: 30, height: 165, spark: '#eb8bba', throwStyle: 'slam',
  moves: buildNormals({
    highPunch: { startup: .105, reach: 104, damage: 9 },
    lowPunch: { startup: .093, damage: 8, reach: 79, height: 111 },
    highKick: { startup: .196, reach: 138, height: 116, damage: 14, force: 242 },
    lowKick: { startup: .149, damage: 12, reach: 119, height: 14 },
    upper: { startup: .19, reach: 103, damage: 20, launch: 473 },
    crouchPunch: { startup: .129, damage: 10, reach: 83, height: 82 },
    knee: { reach: 56, height: 83 },
    crouchKick: { startup: .172, damage: 14, reach: 110, height: 13 },
    trip: { startup: .153, damage: 13, reach: 156, height: 24 },
    airKick: { startup: .111, reach: 122, damage: 13 }
  }),
  abilities: [
    {
      name: 'Эвакуация', input: ['down', 'down', 'lowPunch'],
      description: 'Танюха подшагивает, берёт соперника за ворот и отправляет на обочину. Захват проходит через блок. Спасают отскок и прыжок.',
      move: { pose: 'scruff', startup: .25, active: .09, recovery: .43, reach: 65, height: 111, band: 38,
        damage: 16, force: 294, launch: 320, travel: 38, throw: true, visual: 'scruff', cooldown: 1.37 }
    },
    {
      name: 'Мохнатый разворот', input: ['down', 'back', 'highPunch'],
      description: 'Танюха резко разворачивается. Мех на рукаве летит следом за плечом. Удар достаёт издалека, но соперник успевает поставить блок.',
      move: { pose: 'cast', startup: .28, active: .105, recovery: .33, reach: 158, height: 90, band: 33,
        damage: 15, force: 287, visual: 'shag', provocation: true, cooldown: .98 }
    },
    {
      name: 'ГИБДД вызывали?', input: ['back', 'forward', 'highKick'],
      description: 'Танюха налетает с разбега и опрокидывает плечом. Стоячий и нижний блок останавливают выпад.',
      move: { pose: 'shoulder', startup: .237, active: .095, recovery: .41, reach: 96, height: 91, band: 28,
        damage: 18, force: 301, travel: 66, knockdown: true, visual: 'shoulder', cooldown: 1.10 }
    },
    {
      name: 'Катана из-под меха', input: ['down', 'forward', 'highKick'],
      description: 'Достаёт катану из-за спины и с размаху бросает на уровне груди до края арены. Снимает 12,6 HP. Присядьте или поставьте стоячий блок.',
      move: { pose: 'katana-throw', startup: .45, active: .09, recovery: .40, damage: 14, chip: 2, force: 164,
        projectile: 760, projectileHeight: 140, projectileBand: 7, projectileToEdge: true, level: 'high', visual: 'katana', cooldown: 2.8 }
    }
  ],
  combos: [
    series('С места', 'AA', 'Два коротких удара. От второго соперник отшатывается.', { force: 328 }),
    series('С дороги', 'YY', 'Высокий пинок открывает длинную подножку.', { pose: 'trip', height: 21, band: 21, knockdown: true }),
    series('Затор', 'XAA', 'После двух ударов руками Танюха сметает соперника плечом.', { pose: 'shoulder', visual: 'shoulder', height: 88, band: 31, reach: 113, knockdown: true }),
    series('Мохнатая тройка', 'XBB', 'Рука, удар по ноге и размашистый разворот сбивают с ног.', { pose: 'cast', reach: 146, height: 89, band: 26, damage: 15 }),
    series('Приехали', 'BXY', 'Удар по ноге и прямой открывают жёсткий удар плечом с падением.', { pose: 'shoulder', reach: 108, height: 86, band: 24, damage: 15 }),
    series('На обочину', 'ABY', 'Удар в корпус, низкий пинок и высокий удар ногой с подбросом.', { reach: 140, damage: 16, launch: 358 }),
    series('Меховой разгон', 'BBX', 'Два удара по ногам подводят под подбрасывающий удар плечом.', { pose: 'shoulder', visual: 'shoulder', reach: 108, height: 93, band: 28, launch: 397 }),
    series('Без сирены', 'AYBA', 'Кулак и удары ногами, затем подбрасывающий толчок плечом.', { pose: 'shoulder', reach: 111, height: 87, band: 26, damage: 16 }),
    series('Сняла с прохода', 'YXAB', 'Четыре движения, на выходе низкая подножка.', { pose: 'trip', reach: 141, height: 24, band: 21, damage: 16, knockdown: true }),
    series('Лезвие в меху', 'YXXAY', 'Пинок и три удара руками открывают удар катаной по голове. Соперник падает.',
      { pose: 'katana-slash', visual: 'katana', reach: 155, height: 151, band: 39, damage: 18, level: 'overhead', knockdown: true }),
    series('Эммафест без правил', 'XYYAY', 'В конце серии Танюха взмахивает меховым рукавом и подбрасывает соперника.', { pose: 'cast', visual: 'shag', reach: 149, height: 89, band: 30, damage: 17, launch: 462 }),
    series('Мохнатый перекрёсток', 'BABAB', 'Подсекает последним движением после четырёх ударов.', { pose: 'trip', reach: 145, height: 25, band: 20, damage: 18, knockdown: true })
  ],
  finisher: {
    name: 'Экспресс до Сямжи', input: ['back', 'forward', 'lowKick'],
    description: 'Танюха поднимает соперника за ворот и одним броском отправляет через всю арену. Последний рейс с Эммафеста.',
    duration: 2.72, beats: [[.24, 'shag'], [.5, 'launcher'], [.81, 'fall']],
    animation: 'scruff'
  },
  alternateFinishers: [
    { name: 'Последний взмах катаны', kind: 'Brutality', input: ['down','back','lowKick'],
      description: 'Танюха достаёт катану, наносит три размашистых удара и сбивает соперника с ног.',
      duration: 3.5, beats: [[.29,'katana'],[.46,'katana'],[.64,'heavy'],[.85,'fall']], animation: 'tanBrutality' },
    { name: 'Сямгинский хоровод', kind: 'Friendship', input: ['forward','forward','lowKick'],
      description: 'Танюха приглашает соперника в хоровод. Меховые полы шубы разлетаются в танце.', line: 'Ну что, потанцуем? Я веду!',
      duration: 3.8, beats: [[.25,'pick'],[.52,'lock'],[.77,'victory']], animation: 'tanFriendship' },
    { name: 'Мохнатая медведица', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Танюха превращается в огромную бурую медведицу, встаёт на задние лапы и сбивает соперника ударом.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalGrowl'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Меховая колыбель', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Танюха взмахивает руками, соперник превращается в малыша, и Танюха приветствует его.', line: 'А где твоё детское кресло?',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

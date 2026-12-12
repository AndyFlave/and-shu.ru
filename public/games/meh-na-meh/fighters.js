const xbox = {
  a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9,
  up: 12, down: 13, left: 14, right: 15
};

const attackButtons = [
  { id: 'highPunch', name: 'Верхний удар рукой', pad: xbox.x, padLabel: 'X' },
  { id: 'lowPunch', name: 'Нижний удар рукой', pad: xbox.a, padLabel: 'A' },
  { id: 'highKick', name: 'Верхний удар ногой', pad: xbox.y, padLabel: 'Y' },
  { id: 'lowKick', name: 'Нижний удар ногой', pad: xbox.b, padLabel: 'B' }
];

const normalMoves = {
  highPunch:   { pose: 'jab', startup: .085, active: .076, recovery: .15, reach: 94,  height: 123, band: 14, damage: 7,  force: 116, level: 'high' },
  lowPunch:    { pose: 'jab', startup: .071, active: .08,  recovery: .13, reach: 85,  height: 78,  band: 18, damage: 6,  force: 99 },
  highKick:    { pose: 'kick', startup: .16, active: .095, recovery: .23, reach: 126, height: 110, band: 17, damage: 12, force: 229, level: 'high' },
  lowKick:     { pose: 'sweep', startup: .13, active: .09, recovery: .20, reach: 110, height: 37,  band: 18, damage: 10, force: 152, level: 'low' },
  upper:       { pose: 'upper', startup: .145, active: .10, recovery: .29, reach: 90, height: 108, band: 37, damage: 17, force: 162, launch: 420 },
  risingHook:  { pose: 'upper', startup: .162, active: .10, recovery: .31, reach: 96, height: 113, band: 47, damage: 15, force: 258, launch: 575, travel: 25 },
  crouchHook:  { pose: 'hook', startup: .107, active: .084, recovery: .175, reach: 93, height: 68, band: 20, damage: 8, force: 138 },
  knee:        { pose: 'kick', startup: .12, active: .09, recovery: .20, reach: 98, height: 69, band: 20, damage: 10, force: 170 },
  sweep:       { pose: 'sweep', startup: .155, active: .10, recovery: .27, reach: 130, height: 22, band: 16, damage: 13, force: 246, level: 'low', knockdown: true },
  trip:        { pose: 'trip', startup: .134, active: .095, recovery: .31, reach: 125, height: 21, band: 16, damage: 11, force: 206, level: 'low', knockdown: true, groundOnly: true },
  airPunch:    { pose: 'jab', startup: .075, active: .15, recovery: .14, reach: 97, height: 87, band: 32, damage: 9, force: 151, level: 'overhead' },
  airKick:     { pose: 'kick', startup: .095, active: .15, recovery: .16, reach: 111, height: 50, band: 32, damage: 12, force: 191, level: 'overhead' },
  flipPunch:   { pose: 'jab', startup: .079, active: .14, recovery: .15, reach: 104, height: 67, band: 33, damage: 10, force: 176, level: 'overhead' },
  flipKick:    { pose: 'kick', startup: .092, active: .17, recovery: .16, reach: 128, height: 51, band: 34, damage: 13, force: 226, level: 'overhead' }
};

const throwMove = {
  pose: 'drive', startup: .125, active: .09, recovery: .38, reach: 62, height: 79, band: 38,
  damage: 13, force: 265, launch: 300, throw: true
};

function buildNormals(changes) {
  return Object.fromEntries(Object.entries(normalMoves).map(([name, move]) => [name, { ...move, ...changes[name] }]));
}

function series(name, buttons, description, finish, catSteps) {
  const input = Array.from(buttons, label => label === 'U' ? 'risingHook' : attackButtons.find(button => button.padLabel === label).id);
  return { name, input, description, finish, catSteps };
}

const arthurAssists = {
  swipe: { pose: 'cast', reach: 117, height: 29, band: 22, level: 'low', damage: 15 },
  dash: { pose: 'anchor', reach: 122, height: 46, band: 25, level: 'mid', damage: 13 },
  leap: { pose: 'cast', reach: 123, height: 95, band: 31, level: 'mid', damage: 16 },
  roll: { pose: 'verdict', reach: 127, height: 25, band: 23, level: 'low', damage: 15 }
};

const fighterRoster = [
  {
    id: 'nikitos', name: 'Никитос', line: 'Ик!.. Сколько нас тут осталось?',
    lore: 'Из болота в кожанке. Каждый раз без памяти, каждый раз с икотой.',
    heightCm: 175, weightKg: 78,
    style: 'Быстрее ходит и выше прыгает. Может оттеснить соперника и оставить на земле облако смрада.',
    specialName: 'Адская икота ×37 · Обоссанный смрад',
    speed: 294, airSpeed: 412, jump: 708, width: 23, height: 153, spark: '#ecc783',
    moves: buildNormals({ highPunch: { reach: 98 }, highKick: { startup: .143 }, flipKick: { reach: 132 } }),
    abilities: [
      {
        name: 'Адская икота ×37', input: ['down', 'forward', 'highPunch'],
        description: 'Никитоса трижды дёргает от икоты. Дуги расходятся в разные стороны и гаснут на средней дистанции.',
        move: { pose: 'hiccup', startup: .25, active: .43, recovery: .23, spawn: 'hiccup', cooldown: 1.60 }
      },
      {
        name: 'Обоссанный смрад', input: ['down', 'back', 'lowKick'],
        description: 'Никитос обоссывается. Облако у земли несколько раз ранит того, кто в нём остался.',
        move: { pose: 'reek', startup: .29, active: .08, recovery: .27, spawn: 'cloud', cooldown: 2.85 }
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
      series('Хук из Вологды', 'AAU', 'Два удара по корпусу и восходящий хук. Последний подбрасывает и отбрасывает.', { launch: 565, force: 270 }),
      series('Вологодский отбой', 'XAY', 'После быстрых ударов руками разворотный пинок сбивает с ног.', { reach: 135, damage: 14, force: 300 }),
      series('Болотная память', 'YBAX', 'Два пинка, удар по корпусу и подброс.', { pose: 'upper', height: 108, band: 34, damage: 15, launch: 385 }),
      series('Не до икоты', 'ABXY', 'Чередует корпус и ноги, подбрасывает длинным пинком.', { reach: 132, force: 280 }),
      series('Все 37 душ', 'XYABY', 'Пять ударов через разные уровни. Последний подбрасывает высоко назад.', { reach: 137, damage: 17, force: 340 }),
      series('Сямжинский зигзаг', 'BAYXB', 'Цепочка с низкого старта, на выходе подсечка.', { pose: 'sweep', height: 25, band: 20, damage: 16, knockdown: true })
    ]
  },
  {
    id: 'shushun', name: 'Шушун', line: 'Ну что, ребят… соскучились?',
    lore: 'Крупный бывший спортсмен. Живёт у болота и носит артефакт возрождения.',
    heightCm: 185, weightKg: 120,
    style: 'Медленнее сближается, зато у него тяжёлые выпады и длинные подсечки.',
    specialName: 'Уроборос из тины · Зов мокрых детей', reviveHealth: 15,
    speed: 232, airSpeed: 383, jump: 676, width: 29, height: 146, spark: '#a1e4d6',
    moves: buildNormals({
      highPunch: { reach: 100, startup: .10, damage: 8 },
      highKick: { reach: 137, damage: 14, startup: .188 },
      crouchHook: { reach: 98, damage: 9, force: 174 },
      lowKick: { reach: 120, damage: 11 },
      sweep: { reach: 143, damage: 15 },
      upper: { damage: 19, startup: .178, launch: 450 },
      risingHook: { startup: .177, damage: 17, launch: 598, force: 281 },
      trip: { reach: 137, damage: 12, startup: .15, force: 230 }
    }),
    abilities: [
      {
        name: 'Болотный плеск', input: ['down', 'forward', 'lowKick'],
        description: 'Гонит волну по земле. Защита от неё — прыжок или нижний блок.',
        move: { pose: 'cast', startup: .31, active: .08, recovery: .32, damage: 15, force: 245, projectile: 440, projectileHeight: 17, level: 'low', visual: 'mire', cooldown: .86 }
      },
      {
        name: 'Зов мокрых детей', input: ['down', 'back', 'highPunch'],
        description: 'Пятеро болотных призраков в дождевиках по очереди бегут к сопернику и атакуют.',
        move: { pose: 'summon', startup: .42, active: .095, recovery: .32, spawn: 'summon', cooldown: 3.25 }
      },
      {
        name: 'Болотный подхват', input: ['back', 'forward', 'lowPunch'],
        description: 'Тяжёлый выпад с подбросом. Его можно заблокировать.',
        move: { pose: 'drive', startup: .22, active: .10, recovery: .35, reach: 113, height: 83, band: 28, damage: 18, force: 187, launch: 466, travel: 51, cooldown: .76 }
      },
      {
        name: 'Уроборос из тины', input: ['down', 'down', 'highKick'],
        description: 'Шушун поднимает и переворачивает мохнатого змея. Приземлившись, тот выпускает из глаз две струи огня. Прыжок уводит от лучей.',
        move: { pose: 'ouroboros', startup: .45, active: .09, recovery: .45, spawn: 'ouroboros', cooldown: 2.9 }
      }
    ],
    combos: [
      series('Два подхода', 'YB', 'Высокий пинок и удар по опорной ноге.', { pose: 'sweep', height: 28, band: 19, force: 247 }),
      series('Тяжёлая пара', 'AX', 'Два удара по корпусу с толчком на выходе.', { pose: 'drive', damage: 11, force: 246 }),
      series('Старая секция', 'XAB', 'Два удара руками и длинная подсечка, которая валит на землю.', { pose: 'sweep', reach: 144, height: 25, band: 18, damage: 15, knockdown: true }),
      series('Прижим к берегу', 'BAY', 'Удар по ногам, кулак в корпус и пинок, который валит с ног.', { reach: 144, damage: 16, force: 325 }),
      series('Сбить дыхание', 'BYA', 'После двух пинков хук в корпус сбивает с ног.', { pose: 'hook', height: 71, damage: 12 }),
      series('Кочка под ногой', 'XBA', 'Кулак и удар по ногам подготавливают подброс.', { pose: 'upper', height: 100, band: 35, damage: 14, launch: 385 }),
      series('Из-под коряги', 'BBU', 'Два удара по ногам и восходящий хук с подбросом.', { launch: 590, force: 300 }),
      series('Старая разминка', 'AYBX', 'Чередует удары по корпусу и ногам, подбрасывает толчком.', { pose: 'drive', reach: 107, damage: 13, force: 263 }),
      series('Волна на отмели', 'BXAY', 'Четыре удара от низкого старта до подбрасывающего пинка.', { reach: 145, damage: 16, force: 314 }),
      series('Обход болота', 'YAXBX', 'Пять движений бывшего спортсмена с подбросом в конце.', { pose: 'upper', reach: 108, height: 106, band: 36, damage: 17, launch: 445 }),
      series('Мокрый строй', 'XYBAY', 'Держит соперника серией и отправляет в полёт последним пинком.', { reach: 148, damage: 17, force: 365 })
    ]
  },
  {
    id: 'katyukha', art: 'katyukha-heavy', name: 'Катюха', line: 'Поехали домой, в Сямжу.',
    lore: 'Королева Сямжи. В деревне выработала стальной хват. Удерживает все 37 душ Никитоса. Артура помнит и в бою.',
    heightCm: 170, weightKg: 95,
    style: 'Тяжёлая стойка пауэрлифтера, медленнее замах и сильнее удар. Артур поддерживает её в каждой серии.',
    specialName: 'Якорь ×37 · След Артура',
    speed: 219, airSpeed: 358, jump: 664, width: 28, height: 150, spark: '#f1a08f',
    moves: buildNormals({
      highPunch: { startup: .123, recovery: .195, reach: 99, damage: 10, force: 154 },
      lowPunch: { startup: .109, recovery: .185, reach: 90, damage: 9, force: 133 },
      highKick: { startup: .219, recovery: .28, reach: 133, damage: 16, force: 275 },
      lowKick: { startup: .17, recovery: .23, reach: 118, damage: 13, force: 187 },
      upper: { startup: .205, damage: 22, launch: 485 },
      crouchHook: { startup: .145, reach: 98, damage: 11 },
      knee: { startup: .156, damage: 13 },
      sweep: { startup: .187, damage: 16 },
      risingHook: { startup: .203, reach: 103, damage: 19, launch: 566 },
      trip: { reach: 133, startup: .169, damage: 15, force: 245 },
      airPunch: { startup: .098, damage: 11 },
      airKick: { startup: .12, damage: 14 },
      flipPunch: { startup: .10, damage: 12 },
      flipKick: { startup: .12, damage: 15 }
    }),
    abilities: [
      {
        name: 'Якорь ×37', input: ['down', 'forward', 'lowPunch'],
        description: 'Катюха вытягивает нити душ и подтягивает задетого соперника. Блок останавливает рывок.',
        move: { pose: 'anchor', startup: .35, active: .09, recovery: .40, spawn: 'anchor', cooldown: 1.77 }
      },
      {
        name: 'След Артура', input: ['down', 'back', 'highKick'],
        description: 'Рыжий Артур пробегает по земле и бьёт снизу. Прыжок или нижний блок помогут уклониться.',
        move: { pose: 'cast', startup: .41, active: .09, recovery: .39, spawn: 'arthur', cooldown: 2.10 }
      },
      {
        name: 'Домой, в Сямжу', input: ['back', 'forward', 'lowKick'],
        description: 'Катюха шагает вперёд и сбивает соперника ладонью. Удар работает вблизи и блокируется.',
        move: { pose: 'verdict', startup: .245, active: .098, recovery: .42, reach: 101, height: 83, band: 29,
          damage: 20, force: 300, travel: 62, knockdown: true, visual: 'verdict', cooldown: 1.08 }
      },
      {
        name: 'Захват за яйца', input: ['down', 'down', 'highPunch'], onlyAgainst: 'nikitos',
        description: 'Только против Никитоса. Захват в упор проходит через блок и заставляет его согнуться. Прыжок и шаг назад спасают.',
        move: { pose: 'grabLow', startup: .285, active: .087, recovery: .47, reach: 64, height: 65, band: 23,
          damage: 18, force: 225, hitStun: .38, throw: true, grip: true, cooldown: 1.9 }
      }
    ],
    combos: [
      series('Слово и дело', 'XY', 'После кулака Артур прыгает в корпус.', { force: 329 }, { 2: 'leap' }),
      series('Шаг с порога', 'AB', 'После удара Артур подбивает ноги лапой.', { knockdown: true, force: 266 }, { 2: 'swipe' }),
      series('Королевская тройка', 'XBY', 'Артур сближается по земле и завершает связку прыжком.', { launch: 352 }, { 2: 'dash', 3: 'leap' }),
      series('Последнее слово', 'AYX', 'Артур прыгает через руку Катюхи и бьёт лапой по ногам.', { knockdown: true }, { 2: 'leap', 3: 'swipe' }),
      series('След на снегу', 'BXY', 'После низкого удара Артур цепляет ногу лапой и сбивает перекатом.', { knockdown: true }, { 2: 'swipe', 3: 'roll' }),
      series('Знак Артура', 'YAY', 'Кот пробегает вперёд и добивает в прыжке.', { launch: 344 }, { 2: 'dash', 3: 'leap' }),
      series('По швам', 'BAAX', 'Удар лапой открывает продолжение, в конце Артур сбивает с ног.', { knockdown: true }, { 2: 'swipe', 4: 'roll' }),
      series('Сямжинский приговор', 'YBXY', 'Артур перекатывается, пробегает и подбрасывает в прыжке.', { launch: 423 }, { 2: 'roll', 3: 'dash', 4: 'leap' }),
      series('До порога', 'XABY', 'Кот пробегает вперёд, подбивает ноги и прыгает в корпус.', { launch: 415 }, { 2: 'dash', 3: 'swipe', 4: 'leap' }),
      series('Вся Сямжа', 'BYXAY', 'Артур начинает перекатом, попадает в прыжке и уводит ноги последней лапой.', { knockdown: true, force: 343 }, { 2: 'roll', 3: 'leap', 5: 'swipe' }),
      series('Сорок без трёх', 'YXABU', 'Артур прыгает и цепляет лапой, Катюха завершает восходящим хуком.', { launch: 550, force: 276 }, { 2: 'leap', 4: 'swipe' })
    ]
  },
  {
    id: 'tanya', name: 'Танюха', line: 'ГИБДД вызывали? Ну, я приехала.',
    lore: 'Мохнатая сила Сямжи. На Эммафесте держала Лёху за шкирку.',
    heightCm: 176, weightKg: 90,
    style: 'Высокая и мощная. Держит дистанцию размашистыми ударами и наказывает стоячий блок захватом вблизи.',
    specialName: 'За шкирку · Мохнатый разворот',
    speed: 247, airSpeed: 369, jump: 673, width: 30, height: 165, spark: '#eb8bba',
    moves: buildNormals({
      highPunch: { startup: .105, reach: 104, damage: 9 },
      lowPunch: { startup: .093, reach: 94, damage: 8 },
      highKick: { startup: .196, reach: 138, height: 116, damage: 14, force: 242 },
      lowKick: { startup: .149, reach: 120, damage: 12 },
      crouchHook: { startup: .129, reach: 101, damage: 10 },
      sweep: { startup: .172, reach: 136, damage: 14 },
      upper: { startup: .19, reach: 103, damage: 20, launch: 473 },
      risingHook: { startup: .188, reach: 107, damage: 18, launch: 582 },
      trip: { startup: .153, reach: 141, damage: 13 },
      airKick: { startup: .111, reach: 122, damage: 13 }
    }),
    abilities: [
      {
        name: 'За шкирку', input: ['down', 'down', 'lowPunch'],
        description: 'Хватает соперника в упор и швыряет. Работает через блок. Отскок и прыжок спасают.',
        hitLines: { lyokha: 'Лёх, я тебя за шкирку держу!' },
        move: { pose: 'scruff', startup: .25, active: .09, recovery: .43, reach: 65, height: 111, band: 38,
          damage: 16, force: 294, launch: 320, throw: true, visual: 'scruff', cooldown: 1.37 }
      },
      {
        name: 'Мохнатый разворот', input: ['down', 'back', 'highPunch'],
        description: 'Танюха разворачивается, взмахивая волосами и мохнатым плечом. Размах достаёт с расстояния, но оставляет время на блок.',
        move: { pose: 'cast', startup: .28, active: .105, recovery: .33, reach: 158, height: 90, band: 33,
          damage: 15, force: 287, visual: 'shag', cooldown: .98 }
      },
      {
        name: 'ГИБДД вызывали?', input: ['back', 'forward', 'highKick'],
        description: 'Танюха налетает с разбега и опрокидывает плечом. Стоячий и нижний блок останавливают выпад.',
        move: { pose: 'shoulder', startup: .237, active: .095, recovery: .41, reach: 96, height: 91, band: 28,
          damage: 18, force: 301, travel: 66, knockdown: true, visual: 'shoulder', cooldown: 1.10 }
      }
    ],
    combos: [
      series('С места', 'AX', 'Два коротких удара. От второго соперник отшатывается.', { force: 328 }),
      series('С дороги', 'YB', 'Высокий пинок и удар по опорной ноге сбивают на землю.', { pose: 'trip', height: 21, band: 21, knockdown: true }),
      series('Затор', 'XAB', 'Два удара руками открывают размашистую подсечку.', { pose: 'trip', reach: 140, height: 27, band: 20, knockdown: true }),
      series('Мохнатая тройка', 'XBA', 'Рука, удар по ноге и размашистый разворот сбивают с ног.', { pose: 'cast', reach: 146, height: 89, band: 26, damage: 15 }),
      series('Приехали', 'BYX', 'После двух пинков Танюха валит соперника плечом.', { pose: 'shoulder', reach: 108, height: 86, band: 24, damage: 15 }),
      series('На обочину', 'AAY', 'Два удара в корпус и тяжёлый пинок с подбросом.', { reach: 140, damage: 16, launch: 358 }),
      series('Подняла за ворот', 'BBU', 'Два удара по ногам подводят под высокий восходящий хук.', { launch: 554, force: 280 }),
      series('Без сирены', 'AYBX', 'Кулак и удары ногами, затем подбрасывающий толчок плечом.', { pose: 'shoulder', reach: 111, height: 87, band: 26, damage: 16 }),
      series('Сняла с прохода', 'YXAB', 'Четыре движения, на выходе низкая подножка.', { pose: 'trip', reach: 141, height: 24, band: 21, damage: 16, knockdown: true }),
      series('Эммафест без правил', 'XYBAY', 'Чередует удары по корпусу и ногам, заканчивает высоким пинком с подбросом.', { reach: 147, damage: 18 }),
      series('Мохнатый перекрёсток', 'BAYXB', 'Подсекает последним движением после четырёх ударов.', { pose: 'trip', reach: 145, height: 25, band: 20, damage: 18, knockdown: true })
    ]
  },
  {
    id: 'lyokha', name: 'Лёха Инспектор', line: 'В проходе стоять нельзя!',
    lore: 'Жилетка, блокнот и правила на любой случай. Чёрный камень открывает дверь, а Лёха знает, как им воспользоваться.',
    heightCm: 167, weightKg: 60,
    style: 'Невысокий и быстрый. Быстро начинает серии, держит среднюю дистанцию окриком и ставит портал на пути соперника.',
    specialName: 'В проходе стоять нельзя · Чёрный камень',
    speed: 309, airSpeed: 401, jump: 695, width: 22, height: 140, spark: '#ffe28f',
    moves: buildNormals({
      highPunch: { startup: .072, reach: 91, height: 111, damage: 7 },
      lowPunch: { startup: .065, reach: 80, height: 72, damage: 6 },
      highKick: { startup: .144, reach: 118, height: 101, damage: 11 },
      lowKick: { startup: .113, reach: 105, damage: 9 },
      crouchHook: { startup: .097, reach: 87 },
      upper: { startup: .128, reach: 86, height: 96, damage: 16, launch: 386 },
      risingHook: { startup: .138, reach: 91, height: 100, launch: 518 },
      trip: { startup: .119, reach: 117, damage: 10 }
    }),
    abilities: [
      {
        name: 'В проходе стоять нельзя!', input: ['down', 'forward', 'highPunch'],
        description: 'Лёха орёт, и ударная волна летит вперёд на среднюю дистанцию. Можно присесть под ней или поставить блок.',
        move: { pose: 'cast', startup: .244, active: .085, recovery: .30, damage: 12, force: 267,
          projectile: 615, projectileRange: 255, projectileHeight: 118, projectileBand: 15,
          level: 'high', visual: 'rule', cooldown: 1.12 }
      },
      {
        name: 'Чёрный камень', input: ['down', 'down', 'highKick'],
        description: 'Камень размыкает Сямжу на средней дистанции. На земле заранее виден разлом. Через мгновение удар из него подбрасывает стоящего над ним соперника.',
        move: { pose: 'stone', startup: .29, active: .085, recovery: .38, spawn: 'portal', cooldown: 2.25 }
      },
      {
        name: 'Протокол о нарушении', input: ['back', 'forward', 'lowPunch'],
        description: 'Быстрый подхват блокнотом снизу подбрасывает вблизи. Можно заблокировать.',
        move: { pose: 'clipboard', startup: .165, active: .087, recovery: .36, reach: 95, height: 81, band: 32,
          damage: 15, force: 237, launch: 360, travel: 20, visual: 'clipboard', cooldown: .86 }
      }
    ],
    combos: [
      series('Замечание', 'XB', 'Резкая рука и короткий удар по ноге с отталкиванием.', { force: 323 }),
      series('Устное предупреждение', 'AY', 'Удар по корпусу и быстрый пинок, который отбрасывает.', { reach: 121, force: 326 }),
      series('Пункт первый', 'XAY', 'Два коротких удара руками, потом пинок сбивает с ног.', { reach: 122 }),
      series('Согласно правилам', 'YAX', 'После пинка и удара рукой Лёха подбрасывает блокнотом.', { pose: 'clipboard', height: 83, band: 30, damage: 13, launch: 326 }),
      series('Проход закрыт', 'YBB', 'После высокого пинка дважды работает по ногам и валит соперника.', { pose: 'trip', height: 24, band: 20, knockdown: true }),
      series('Подайте жалобу', 'BXU', 'Удар по ногам, быстрый кулак и восходящий хук с подбросом.', { launch: 498 }),
      series('Без очереди', 'BYA', 'Два пинка и короткий удар блокнотом, который сбивает с ног.', { pose: 'clipboard', height: 82, band: 31, damage: 12 }),
      series('Записано в блокнот', 'ABXY', 'Собирает четыре быстрых удара, подбрасывает длинным пинком.', { reach: 127, damage: 14 }),
      series('Вызов оформлен', 'BAXY', 'Начинает с ноги, проходит через корпус и подбрасывает на выходе.', { reach: 129, damage: 14 }),
      series('Дело о чёрном камне', 'XXBAY', 'Две руки, удар по ноге, кулак и высокий пинок с подбросом.', { reach: 130, damage: 15 }),
      series('Последний протокол', 'YXABX', 'Пять быстрых движений, подбрасывает блокнотом в конце.', { pose: 'clipboard', reach: 104, height: 87, band: 35, damage: 16, launch: 439 })
    ]
  },
  {
    id: 'sanya', name: 'Саня', line: 'МОКРЫЕ СПЛЕТНИ, БЛЯДЬ!',
    lore: 'Запустил весь дурдом на балконе и прорвался к микрофону на Эммафесте. Уверен, что Артур — бог, а всё вокруг — симуляция.',
    heightCm: 176, weightKg: 76,
    style: 'Подвижный боец со средним уроном. Меняет сторону рывком и ловит соперника звуковой волной или подхватом с микрофоном.',
    specialName: 'Мокрые сплетни · Балконный сбой',
    speed: 285, airSpeed: 395, jump: 689, width: 24, height: 153, spark: '#91d9f6',
    moves: buildNormals({
      highPunch: { startup: .09, reach: 98, damage: 8 },
      lowPunch: { startup: .076, reach: 89, damage: 7 },
      highKick: { startup: .162, reach: 130, damage: 12 },
      lowKick: { startup: .121, reach: 114 },
      crouchHook: { startup: .104, reach: 96, damage: 9 },
      upper: { startup: .156, reach: 96, launch: 436 },
      trip: { reach: 130, force: 219 },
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
        move: { pose: 'microphone', startup: .185, active: .09, recovery: .37, reach: 108, height: 98, band: 37,
          damage: 16, force: 247, launch: 413, travel: 37, visual: 'microphone', cooldown: .95 }
      }
    ],
    combos: [
      series('С балкона', 'XA', 'Два прямых удара, второй отбрасывает.', { force: 327 }),
      series('Шум снизу', 'BY', 'Удар по ноге открывает длинный пинок с отталкиванием.', { reach: 132, force: 334 }),
      series('Вышел на сцену', 'ABX', 'Кулак и удар по ноге открывают толчок с микрофоном, сбивающий с ног.', { pose: 'microphone', reach: 105, height: 91, band: 29, damage: 12 }),
      series('Без объявления', 'YAX', 'После пинка и удара рукой Саня подбрасывает микрофоном.', { pose: 'microphone', height: 96, band: 32, damage: 13, launch: 366 }),
      series('Глюк на лестнице', 'XBY', 'Удар сверху, удар снизу и пинок по опорной ноге.', { pose: 'trip', height: 27, band: 21, reach: 135, damage: 13, knockdown: true }),
      series('Артур всё видел', 'BAX', 'Удар по ноге и два удара руками, последний валит с ног.', { pose: 'hook', height: 74, damage: 12 }),
      series('До потолка', 'YYU', 'Два пинка подводят под высокий восходящий хук.', { launch: 556 }),
      series('Это всё симуляция', 'AYBX', 'Четыре удара с подбросом микрофоном в конце.', { pose: 'microphone', reach: 107, height: 101, band: 34, damage: 15 }),
      series('Мех и микрофон', 'BXAY', 'Связка начинается по ногам, проходит по корпусу и подбрасывает пинком.', { reach: 136, damage: 15 }),
      series('Второй сезон', 'XYABY', 'Пять ударов через разные уровни. Последний пинок высоко подбрасывает.', { reach: 138, damage: 16 }),
      series('Эммафест на бис', 'YBXAX', 'Четыре удара и восходящий подхват микрофоном в финале.', { pose: 'microphone', reach: 113, height: 102, band: 33, damage: 17, launch: 488 })
    ]
  }
];

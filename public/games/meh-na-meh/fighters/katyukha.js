'use strict';

registerFighter({
  id: 'katyukha', art: 'katyukha-heavy', name: 'Катюха', line: 'Поехали домой, в Сямжу.',
  lore: 'Королева Сямжи. В деревне выработала стальной хват. Удерживает все 37 душ Никитоса. Артура помнит и в бою.',
  heightCm: 170, weightKg: 95,
  armLengthCm: 71, legLengthCm: 88,
  style: 'Тяжёлая стойка пауэрлифтера, медленнее замах и сильнее удар. Артур поддерживает её в каждой серии.',
  specialName: 'Якорь ×37 · Ярость стального хвата',
  specialPoses: [
    'anchor', 'verdict', 'rage-shout', 'rage-idle', 'rage-guard', 'rage-jab', 'rage-body-punch', 'rage-kick', 'rage-low-kick',
    'headbutt-windup', 'headbutt', 'headbutt-recover', 'low-grip-back-right', 'low-grip-back-left'
  ],
  speed: 219, airSpeed: 358, jump: 1086, width: 28, height: 150, spark: '#f1a08f', throwStyle: 'hip',
  moves: buildNormals({
    highPunch: { startup: .123, recovery: .195, reach: 99, damage: 10, force: 154 },
    lowPunch: { startup: .109, recovery: .185, damage: 9, force: 133, reach: 91, height: 111 },
    highKick: { startup: .219, recovery: .28, reach: 133, damage: 16, force: 275 },
    lowKick: { startup: .17, recovery: .23, damage: 13, force: 187, reach: 127, height: 24 },
    upper: { startup: .205, damage: 22, launch: 485 },
    crouchPunch: { startup: .145, damage: 11, reach: 76, height: 75 },
    knee: { startup: .156, damage: 13, reach: 62, height: 72 },
    crouchKick: { startup: .187, damage: 16, reach: 108, height: 22 },
    trip: { startup: .169, damage: 15, force: 245, reach: 150, height: 25 },
    airPunch: { startup: .098, damage: 11 },
    airKick: { startup: .12, damage: 14 },
    flipPunch: { startup: .10, damage: 12 },
    flipKick: { startup: .12, damage: 15 }
  }),
  abilities: [
    {
      name: 'Якорь ×37', input: ['down', 'forward', 'lowPunch'],
      description: 'Нити летят до края арены. При попадании Катюха притягивает соперника вплотную и лишает его управления на 1 секунду. В ярости замах короче и нити летят быстрее. Блок и уклонение срывают захват. Перезарядка 7 секунд.',
      move: { pose: 'anchor', startup: .39, active: .09, recovery: .40, spawn: 'anchor', cooldown: 7 }
    },
    {
      name: 'Ярость стального хвата', input: ['back', 'down', 'highPunch'],
      description: 'После 34 HP накопленного урона вне блока Катюха может войти в ярость. Крик сбивает атаку и на 0,35 секунды дезориентирует соперника в любой точке арены. В упоре крик дополнительно снимает 0,9 HP и отталкивает на расстояние до 300 единиц. На 4 секунды урон выше на 20%, скорость ходьбы и бега выше на 15%. Кнопка блока превращается в удар головой.',
      move: { pose: 'rage-shout', startup: .075, active: .10, recovery: .13, spawn: 'rage', cooldown: .7,
        damageThreshold: 34, duration: 4, damageMultiplier: 1.20, speedMultiplier: 1.15,
        burst: { reach: 120, damage: 1, pushDistance: 300, disorientation: .35 },
        headbutt: { pose: 'headbutt', startup: .105, active: .065, recovery: .155, reach: 78, reachLimb: 'fixed',
          height: 110, band: 25, damage: 10, force: 190, level: 'mid', travel: 12, lightDisorientation: .21 },
        combos: [
          {
            name: 'Лбом о порог', input: ['headbutt', 'lowPunch', 'lowKick'],
            description: 'Катюха бьёт лбом, добавляет кулаком по корпусу, а Артур валит соперника ударом по ногам.',
            finish: { knockdown: true }, catSteps: { 3: 'swipe' }
          },
          {
            name: 'Артур, фас!', input: ['lowKick', 'headbutt', 'highPunch', 'highKick'],
            description: 'Лоу-кик открывает удар лбом и кулаком, после чего взъерошенный Артур подбрасывает соперника в прыжке.',
            finish: { launch: 390 }, catSteps: { 4: 'leap' }
          },
          {
            name: 'Стальной узел', input: ['highPunch', 'headbutt', 'lowKick', 'highKick', 'highPunch'],
            description: 'Кулак и удар лбом открывают выпад Артура. Катюха цепляет соперника нитями за ноги, резко стягивает их и валит его.',
            finish: { pose: 'anchor', visual: 'thread-trip', reach: 145, height: 58, band: 38,
              damage: 18, level: 'mid', launch: 145, knockdown: true }, catSteps: { 3: 'dash' }
          }
        ] }
    },
    {
      name: 'След Артура', input: ['down', 'back', 'highKick'],
      description: 'Рыжий Артур пробегает по земле и бьёт снизу. В ярости он взъерошивается, бежит чуть быстрее и снимает 18 HP вместо 14,4. Спасают прыжок или нижний блок.',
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
      unavailableMessage: 'Приём работает только против Никитоса',
      description: 'Только против Никитоса. Катюха разворачивается, хватает и ненадолго приподнимает его. Удержание длится 0,32 с. После отпускания у Никитоса 0,84 с сильной дизориентации. Проходит через блок вблизи. Спасают прыжок и отскок.',
      move: { pose: 'grabLow', startup: .285, active: .087, recovery: .17, reach: 82, height: 67, band: 23,
        damage: 18, force: 72, strongDisorientation: .84, throw: true, grip: true, provocation: true, cooldown: 3.20 }
    }
  ],
  combos: [
    series('Слово и дело', 'XY', 'После кулака Артур прыгает в корпус.', { force: 329 }, { 2: 'leap' }),
    series('Шаг с порога', 'AB', 'После удара Артур подбивает ноги лапой.', { knockdown: true, force: 266 }, { 2: 'swipe' }),
    series('Королевская тройка', 'XBY', 'Артур сближается по земле и завершает связку прыжком.', { launch: 352 }, { 2: 'dash', 3: 'leap' }),
    series('Последнее слово', 'AYX', 'Артур прыгает через руку Катюхи и бьёт лапой по ногам.', { knockdown: true }, { 2: 'leap', 3: 'swipe' }),
    series('След на снегу', 'BXX', 'После низкого удара Артур цепляет ногу лапой и сбивает перекатом.', { knockdown: true }, { 2: 'swipe', 3: 'roll' }),
    series('Знак Артура', 'YAY', 'Кот пробегает вперёд и добивает в прыжке.', { launch: 344 }, { 2: 'dash', 3: 'leap' }),
    series('По швам', 'BAAX', 'Удар лапой открывает продолжение, в конце Артур сбивает с ног.', { knockdown: true }, { 2: 'swipe', 4: 'roll' }),
    series('Сямжинский приговор', 'YBXY', 'Артур перекатывается, пробегает и подбрасывает в прыжке.', { launch: 423 }, { 2: 'roll', 3: 'dash', 4: 'leap' }),
    series('До порога', 'XABY', 'Кот пробегает вперёд, подбивает ноги и прыгает в корпус.', { launch: 415 }, { 2: 'dash', 3: 'swipe', 4: 'leap' }),
    series('Вся Сямжа', 'BYXAY', 'Артур начинает перекатом, попадает в прыжке и уводит ноги последней лапой.', { knockdown: true, force: 343 }, { 2: 'roll', 3: 'leap', 5: 'swipe' }),
    series('Сорок без трёх', 'YXABA', 'Артур прыгает и цепляет лапой, Катюха завершает серию силовым подхватом.', { pose: 'verdict', visual: 'verdict', height: 92, band: 32, launch: 470, force: 276 }, { 2: 'leap', 4: 'swipe' })
  ],
  finisher: {
    name: 'Тридцать семь нитей', input: ['forward', 'down', 'lowPunch'],
    description: 'Катюха поднимает соперника на нитях душ. Артур прыгает, перерезает их, и соперник падает.',
    duration: 3.02, beats: [[.2, 'anchor'], [.55, 'catleap'], [.68, 'catswipe'], [.87, 'fall']],
    animation: 'thread'
  },
  alternateFinishers: [
    { name: 'Стальной хват', kind: 'Brutality', input: ['down','back','lowKick'],
      description: 'Катюха в ярости притягивает соперника, дважды бьёт головой и мощно отбрасывает его.',
      duration: 3.5, beats: [[.2,'anchor'],[.42,'headbutt'],[.61,'headbutt'],[.84,'fall']], animation: 'katBrutality' },
    { name: 'Артур выбирает дружбу', kind: 'Friendship', input: ['back','forward','lowKick'],
      description: 'Катюха берёт рыжего Артура на руки, гладит его и дружелюбно машет сопернику.', line: 'Артур всех простил!',
      duration: 3.8, beats: [[.25,'pick'],[.52,'lock'],[.77,'victory']], animation: 'katFriendship' },
    { name: 'Тигрица Сямжи', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Катюха превращается в рыжую тигрицу, прыгает и сбивает соперника мощной лапой.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalGrowl'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Детсад Сямжи', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Катюха распускает сияющие нити, соперник становится малышом, а Катюха улыбается с Артуром на руках.', line: 'Вот теперь домой, в Сямжу!',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

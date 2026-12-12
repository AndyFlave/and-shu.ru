'use strict';

registerFighter({
  id: 'shushun', name: 'Шушун', line: 'Ну что, ребят… соскучились?',
  lore: 'Крупный бывший спортсмен. Живёт у болота и носит артефакт возрождения.',
  heightCm: 185, weightKg: 120,
  armLengthCm: 78, legLengthCm: 96,
  style: 'Медленнее сближается, зато у него тяжёлые выпады и длинные подсечки.',
  specialName: 'Уроборос из тины · Зов мокрых детей', reviveHealth: 15,
  specialPoses: ['serpent-guide', 'serpent-lift', 'serpent-toss'],
  speed: 232, airSpeed: 383, jump: 676, width: 29, height: 146, spark: '#a1e4d6', throwStyle: 'heave',
  moves: buildNormals({
    highPunch: { reach: 100, startup: .10, damage: 8 },
    lowPunch: { reach: 99, height: 110 },
    highKick: { reach: 137, damage: 14, startup: .188 },
    lowKick: { damage: 11, reach: 132, height: 28 },
    upper: { damage: 19, startup: .178, launch: 450 },
    crouchPunch: { damage: 9, force: 114, reach: 84, height: 80 },
    knee: { reach: 62, height: 72 },
    crouchKick: { damage: 15, reach: 114, height: 25 },
    trip: { damage: 12, startup: .15, force: 230, reach: 145, height: 22 }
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
    series('Сбить дыхание', 'BYA', 'После двух ударов ногой Шушун сбивает соперника прямым в корпус.', { pose: 'body-punch', height: 100, band: 24, damage: 12, knockdown: true }),
    series('Кочка под ногой', 'XBX', 'Шушун заканчивает связку размашистой подножкой.', { pose: 'trip', height: 23, band: 18, damage: 14, knockdown: true }),
    series('Из-под коряги', 'BBY', 'Два удара по ногам подводят под подбрасывающий замах Уроборосом.', { pose: 'serpent-toss', visual: 'serpent', height: 100, band: 34, reach: 123, launch: 404 }),
    series('Старая разминка', 'AYBX', 'Чередует удары по корпусу и ногам, подбрасывает толчком.', { pose: 'drive', reach: 107, damage: 13, force: 263 }),
    series('Волна на отмели', 'BXAY', 'Четыре удара от низкого старта до подбрасывающего пинка.', { reach: 145, damage: 16, force: 314 }),
    series('Обход болота', 'YYXBX', 'После двух высоких ударов ногой Шушун ведёт серию к апперкоту.', { pose: 'upper', reach: 108, height: 106, band: 36, damage: 17, launch: 445 }),
    series('Мокрый строй', 'XYBAY', 'Шушун завершает серию ударом Уробороса с подбросом.', { pose: 'serpent-toss', visual: 'serpent', reach: 141, height: 98, band: 36, damage: 17, launch: 465 })
  ],
  finisher: {
    name: 'Два глаза из тины', input: ['down', 'back', 'highKick'],
    description: 'Шушун перебрасывает уробороса вперёд. Двойной луч из глаз змея сносит соперника.',
    duration: 3.15, beats: [[.19, 'serpent'], [.52, 'serpentFire'], [.87, 'fall']],
    animation: 'serpent'
  }
});

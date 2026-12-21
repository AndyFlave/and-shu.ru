'use strict';

registerFighter({
  id: 'lyokha', name: 'Лёха Инспектор', line: 'В проходе стоять нельзя!',
  lore: 'Жилетка, блокнот и правила на любой случай. Чёрный камень открывает дверь, а Лёха знает, как им воспользоваться.',
  heightCm: 167, weightKg: 60,
  armLengthCm: 70, legLengthCm: 86,
  style: 'Невысокий и быстрый. Быстро начинает серии, держит дистанцию окриком и открывает разлом под соперником.',
  specialName: 'В проходе стоять нельзя · Чёрный камень',
  specialPoses: ['stone', 'clipboard'],
  speed: 300, airSpeed: 401, jump: 1098, width: 22, height: 140, spark: '#ffe28f', throwStyle: 'redirect',
  moves: buildNormals({
    highPunch: { startup: .072, reach: 91, height: 111, damage: 7 },
    lowPunch: { startup: .074, damage: 6, reach: 81, height: 109 },
    highKick: { startup: .144, reach: 118, height: 101, damage: 11 },
    lowKick: { startup: .113, damage: 9, reach: 99, height: 24 },
    upper: { startup: .128, reach: 86, height: 96, damage: 16, launch: 386 },
    crouchPunch: { startup: .097, reach: 73, height: 75 },
    knee: { reach: 47, height: 79 },
    crouchKick: { reach: 96, height: 20 },
    trip: { startup: .119, damage: 10, reach: 136, height: 20 }
  }),
  abilities: [
    {
      name: 'В проходе стоять нельзя!', input: ['down', 'forward', 'highPunch'],
      description: 'Лёха орёт, и ударная волна летит вперёд на 520 единиц. При попадании сильно отталкивает. Можно присесть или поставить блок.',
      move: { pose: 'cast', startup: .244, active: .085, recovery: .30, damage: 12, force: 520,
        projectile: 615, projectileRange: 520, projectileHeight: 118, projectileBand: 15,
        level: 'high', visual: 'rule', cooldown: 1.12 }
    },
    {
      name: 'Чёрный камень', input: ['down', 'down', 'highKick'],
      description: 'Отмечает место, где стоял соперник в начале замаха, даже у дальнего края арены. Разлом шириной 120 единиц подбрасывает после задержки. Спасают отход, прыжок или нижний блок.',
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
    series('Пункт первый', 'XAX', 'Два коротких удара руками, потом пинок сбивает с ног.', { reach: 122 }),
    series('Согласно правилам', 'YAX', 'После пинка и удара рукой Лёха подбрасывает блокнотом.', { pose: 'clipboard', height: 83, band: 30, damage: 13, launch: 326 }),
    series('Проход закрыт', 'YBB', 'После высокого пинка дважды работает по ногам и валит соперника.', { pose: 'trip', height: 24, band: 20, knockdown: true }),
    series('Подайте жалобу', 'BXA', 'Удар по ногам и кулак открывают короткий подхват блокнотом.', { pose: 'clipboard', visual: 'clipboard', height: 91, band: 33, launch: 381 }),
    series('Без очереди', 'BYB', 'Два пинка и короткий удар блокнотом, который сбивает с ног.', { pose: 'clipboard', height: 82, band: 31, damage: 12 }),
    series('Записано в блокнот', 'AXXB', 'Собирает четыре быстрых удара, подбрасывает длинным пинком.', { reach: 127, damage: 14 }),
    series('Вызов оформлен', 'BAXY', 'Низкий старт и два удара руками, на выходе — блокнот с подбросом.', { pose: 'clipboard', visual: 'clipboard', height: 87, band: 30, reach: 112, launch: 350 }),
    series('Дело о чёрном камне', 'XXBAY', 'После коротких ударов Лёха подбрасывает соперника чёрным камнем.', { pose: 'stone', height: 86, band: 33, reach: 111, damage: 15, launch: 439 }),
    series('Последний протокол', 'YXABX', 'Пять быстрых движений, подбрасывает блокнотом в конце.', { pose: 'clipboard', reach: 104, height: 87, band: 35, damage: 16, launch: 439 })
  ],
  finisher: {
    name: 'Протокол закрыт', input: ['down', 'forward', 'highPunch'],
    description: 'Лёха отмечает место блокнотом. Камень открывает там разлом, и соперник проваливается.',
    duration: 3.02, beats: [[.16, 'lock'], [.38, 'stone'], [.56, 'rift'], [.85, 'verdict']],
    animation: 'protocol'
  },
  alternateFinishers: [
    { name: 'Три нарушения', kind: 'Brutality', input: ['down','back','lowKick'],
      description: 'Лёха наносит два быстрых удара блокнотом и завершает проверку мощным толчком.',
      duration: 3.3, beats: [[.28,'rule'],[.44,'lock'],[.64,'verdict'],[.84,'fall']], animation: 'lyoBrutality' },
    { name: 'Пропуск выдан', kind: 'Friendship', input: ['back','forward','lowKick'],
      description: 'Лёха оформляет разрешение на проход, вручает сопернику пропуск и отдаёт честь.', line: 'Проходите, всё согласовано!',
      duration: 3.8, beats: [[.25,'pick'],[.52,'lock'],[.77,'victory']], animation: 'lyoFriendship' },
    { name: 'Ночной инспектор', kind: 'Animality', input: ['back','back','highPunch'],
      description: 'Лёха становится филином, взлетает, пикирует на соперника с вытянутыми когтями и отбрасывает его.',
      duration: 4.25, beats: [[.15,'animalMorph'],[.40,'animalHoot'],[.61,'heavy'],[.82,'fall']], animation: 'animality' },
    { name: 'Детский пропуск', kind: 'Babality', input: ['forward','forward','highPunch'],
      description: 'Лёха оформляет новый пропуск, соперник превращается в малыша, а инспектор отдаёт честь.', line: 'Теперь проход разрешён!',
      duration: 3.8, beats: [[.22,'babyPoof'],[.46,'babyChime'],[.69,'babyGiggle']], animation: 'babality' }
  ]
});

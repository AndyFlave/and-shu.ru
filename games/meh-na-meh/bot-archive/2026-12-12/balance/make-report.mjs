import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';

const dir = new URL('./dec12/', import.meta.url);
const source = new URL('../../../and-shu.nuxt/public/games/meh-na-meh/', import.meta.url);
const hash = data => createHash('sha256').update(data).digest('hex');
const files = readdirSync(source, { recursive: true }).filter(file => /\.(js|html|webp|png)$/i.test(file)).sort();
const checksums = await Promise.all(files.map(async file => {
  const path = file.replaceAll('\\', '/');
  return hash(await readFile(new URL(path, source))) + '  ' + path;
}));
await writeFile(new URL('engine-sha256.txt', dir), checksums.join('\n') + '\n');
const { total, perPair, perFighter, audit, results, pairRecords, styleMeetings, averageRoundSeconds,
  comboDrills, comboDrillsPassed, abilityDrills, conditions } = JSON.parse(await readFile(new URL('summary.json', dir), 'utf8'));
const fmt = (value, places = 1) => value.toLocaleString('ru-RU', { minimumFractionDigits: places, maximumFractionDigits: places });
const percent = (wins, played) => fmt(wins / played * 100) + '%';
const aud = value => fmt(value, 0);
const lines = [
  '# Мех на мех · проверка баланса 12 декабря 2026',
  '',
  'Лёха Инспектор выиграл больше всего матчей в общей выборке. Танюха вышла на первое место в матчах с одинаковым стилем управления у обоих бойцов. Катюха заняла последнее место в обеих выборках и проиграла по сумме каждой паре.',
  '',
  '## Турнир',
  '',
  'Матчи симулировались в Chromium через штатный ввод Xbox, расчёт боя, силуэты, окна выхода из контроля и журнал урона. Внешний сценарий управлял кнопками и задавал случайные последовательности. Бой шёл до двух побед при стандартных 125 HP и таймере 90 секунд. В выборке три профиля управления, девять сочетаний профилей на пару и по 12 начальных значений генератора с повтором после смены сторон. Половина матчей каждой пары прошла на каждой арене. Шаг ввода и расчёта кадра равен 1/60 секунды. Раунд в среднем длился ' + fmt(averageRoundSeconds, 2) + ' секунды расчёта боя без хитстопа.',
  '',
  aud(total) + ' матчей, ' + aud(audit.rounds) + ' раунда и ' + aud(audit.contacts) + ' записей о контактах. Матчей без победителя ' + audit.simulatorDraws + ', раундов с ничьёй ' + audit.roundDraws + ', тайм-аутов ' + audit.timeouts + '. Все контакты привязаны к исходному приёму, журнал сходится с конечным HP каждого раунда. Бойцы возродились ' + aud(audit.revived) + ' раз. Контактов, остановленных окном выхода, — ' + aud(audit.escapes) + '.',
  '',
  '| Боец | Победы | % своих матчей | Доля всех побед | Диапазон 95% | Одинаковый стиль | Урон / раунд | Способности / раунд | Серии / раунд | Контроль, с / 10 с | Макс. отрезок, с |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'
];
for (const person of results) {
  lines.push('| ' + [person.name, person.wins + '/' + perFighter, fmt(person.winRate) + '%', fmt(person.shareAllWins) + '%',
    person.interval.map(value => fmt(value)).join('–') + '%', fmt(person.sameStyleWinRate) + '%',
    fmt(person.damagePerRound), fmt(person.abilityDamagePerRound), fmt(person.comboDamagePerRound),
    fmt(person.controlPer10Seconds, 2), fmt(person.controlMax, 2)].join(' | ') + ' |');
}
lines.push('', 'Диапазон учитывает вариацию выборки в этих сценариях. При 1500 повторных выборках зеркальные матчи оставались вместе. Стиль управления сильно влиял на результат. Профиль давления выиграл ' +
  percent(styleMeetings.pressure.neutral.wins, styleMeetings.pressure.neutral.played) + ' матчей у универсального и ' +
  percent(styleMeetings.pressure.spacing.wins, styleMeetings.pressure.spacing.played) +
  ' у дистанционного. Все сочетания имели равный вес. Проценты отражают симулированные матчи этих трёх профилей.',
  '', '## Встречи по парам', '',
  'Число побед и процент бойца из строки против бойца из столбца. На каждую встречу приходится ' + perPair + ' матчей.',
  '', '| Боец | ' + results.map(person => person.name).join(' | ') + ' |', '|---' + '|---:'.repeat(results.length) + '|');
for (const person of results) {
  const cells = results.map(other => {
    if (other === person) return '—';
    const pair = pairRecords.find(pair => pair.fighters.includes(person.id) && pair.fighters.includes(other.id));
    return pair.wins[person.id] + ' · ' + percent(pair.wins[person.id], perPair);
  });
  lines.push('| ' + [person.name, ...cells].join(' | ') + ' |');
}
lines.push('', '## Способности', '',
  'Средний урон делится на все запуски, включая промахи. Максимум за запуск измерен по контактам одного запуска. В отдельной проверке стоящий соперник получал приём с подготовленной дистанции. Максимум в матче может оказаться выше тренировочного, если соперник движется внутри длительного эффекта.',
  '', '| Боец | Способность | Запуски | Попадания на запуск | Ср. урон | Макс. в матчах | Макс. в проверке |',
  '|---|---|---:|---:|---:|---:|---:|');
for (const person of results) {
  for (const ability of person.abilities) {
    lines.push('| ' + [person.name, ability.label + (ability.onlyAgainst ? ' (только против Никитоса)' : ''),
      aud(ability.attempts), fmt(ability.hitRate) + '%', fmt(ability.damagePerCast, 2), ability.maxCastDamage, ability.labMax].join(' | ') + ' |');
  }
}
lines.push('', '## Серии и контроль', '',
  'Проверены все 66 маршрутов против каждого из шести бойцов, в том числе в зеркальных тренировочных парах. После смены стороны повторялась та же последовательность. Прошли ' +
  comboDrillsPassed + ' из ' + comboDrills + ' проверок серий. Для способностей выполнено ' + abilityDrills + ' отдельных проверок. В тренировке защита соперника была выключена, поэтому показатели отражают полное попадание.',
  '', '| Боец | Самая результативная серия в тренировке | HP | Энергия | Боевая серия с наибольшим числом завершений | Завершений |',
  '|---|---|---:|---:|---|---:|');
for (const person of results) {
  const route = person.comboLab[0];
  const used = person.mostUsedCombos[0];
  lines.push('| ' + [person.name, route.name, route.averageDamage, route.energy, used.label, used.completed].join(' | ') + ' |');
}
lines.push('', 'Контроль считается на стороне защищающегося, а в таблице отнесён к его сопернику. Время оглушения, блокстана, полёта, захвата и падения учитывается без пересечений. «Серии / раунд» включает нанесённый урон начатых цепочек, даже если цепочка оборвалась. Урон серий и урон отдельных ударов перекрываются.',
  '', '## Файлы', '',
  '- `summary.json` содержит полные выводы по каждому бойцу и каждому приёму.',
  '- `matchups.csv` содержит матрицу количества побед.',
  '- `matches-*.json.gz` содержит штатные замеры боёв и контактов, а `drills.json.gz` содержит тренировочные прогоны.',
  '- `engine-sha256.txt` содержит контрольные суммы файлов версии игры, включая спрайты для масок столкновений.',
  '', 'Версия замеров — `' + conditions.revision + '`. Судейские данные сняты до добивания после победы.',
  '');
await writeFile(new URL('report.md', dir), lines.join('\n'));

'use strict';

const rosterGrid = [
  [null, 0, 1, 2, null],
  [3, 4, 'secret', 5, 6],
  [null, 7, null, 8, null]
];
const rosterPositions = new Map(rosterGrid.flatMap((row, y) => row.map((slot, x) => [slot, { x, y }]))
  .filter(([slot]) => slot !== null));

function nextRosterSlot(slot, dx, dy) {
  const { x, y } = rosterPositions.get(slot);
  if (dy) {
    const row = rosterGrid[(y + dy + rosterGrid.length) % rosterGrid.length];
    const candidates = row.filter(value => Number.isInteger(value));
    return candidates.reduce((nearest, value) =>
      Math.abs(rosterPositions.get(value).x - x) < Math.abs(rosterPositions.get(nearest).x - x) ? value : nearest);
  }
  if (!dx) return slot;
  const row = rosterGrid[y].filter(value => Number.isInteger(value));
  return row[(row.indexOf(slot) + dx + row.length) % row.length];
}

const versusCodeSymbols = [
  'Химера', 'Когти', 'Рогатый череп', 'Змея',
  'Ворон', 'Паук', 'Волк', 'Кабан', 'Летучая мышь', 'Скорпион'
];
const versusCodeActions = ['highPunch', 'lowPunch', 'lowKick'];
const versusCodes = new Map([['123321', { name: 'Без таймера', withoutTimer: true }]]);
const versusCodeRule = code => versusCodes.get(code.join('')) ?? null;

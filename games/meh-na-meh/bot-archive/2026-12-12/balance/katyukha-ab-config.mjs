import { readdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

const root = new URL('./dec12/', import.meta.url);
const files = (await readdir(root)).filter(name => /^matches-(?:2-\d|\d-2)\.json\.gz$/.test(name));
const read = async file => JSON.parse(gunzipSync(await readFile(new URL(file, root))));
const pilots = ['pressure', 'neutral', 'spacing'];
const fighters = ['nikitos','shushun','katyukha','tanya','lyokha','sanya'];
const cases = (await Promise.all(files.map(read))).flat().filter(row => Number(row.sampleId.split('-')[4]) < 4)
  .map(row => {
    const side = row.fighters.indexOf('katyukha');
    return {
      id: row.sampleId, seed: row.seed, pair: row.fighters.map(id => fighters.indexOf(id)), side,
      styles: row.pilots.map(pilot => pilots.indexOf(pilot)), arena: Number(row.arena === 'lesopunkt'), swapped: row.sideSwapped,
      previous: { win: row.winner === side,
        combos: row.rounds.reduce((sum, round) => sum + Object.values(round.sides[side].combos).reduce((total, move) => total + move.completed, 0), 0) }
    };
  });
if (cases.length !== 360) throw Error('Expected 360 paired matches');
await writeFile(new URL('./katyukha-ab-cases.js', import.meta.url), 'window.katyukhaCases = ' + JSON.stringify(cases) + ';\n');

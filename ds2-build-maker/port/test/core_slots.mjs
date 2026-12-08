// The six weapon slots (right hand 1-3, left hand 1-3) against the original's four.
//   node port/test/core_slots.mjs [cases=500] [seed=7]
// A four-weapon build and the same weapons in six slots with the two extra slots empty must give
// identical results; a weapon in any of the six slots must count (weight, bonuses, defenses, reqs).
import { readFileSync } from 'node:fs';
import { loadData, classMinimums, STATS, FIXES_ALL } from '../core/data.js';
import { computeCharacter } from '../core/character.js';
import { prepare } from '../core/optimizer.js';

const N = Number(process.argv[2] || 500); let seed = Number(process.argv[3] || 7);
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const json = JSON.parse(readFileSync(new URL('../../data/ds2_data.json', import.meta.url)));
let bad = 0; const say = (m) => { bad++; if (bad <= 10) console.log(m); };

for (const fixes of [new Set(), FIXES_ALL]) {
  const D = loadData(json, fixes);
  const ws = D.names.weapons.slice(1);
  for (let n = 0; n < N; n++) {
    const cls = pick(D.classes), mins = classMinimums(D, cls);
    const stats = Object.fromEntries(STATS.map((s) => [s, Math.min(99, mins[s] + Math.floor(rnd() * 45))]));
    const four = [0, 1, 2, 3].map(() => (rnd() < 0.3 ? 'None' : pick(ws)));
    const base = { class: cls, stats, armor: { helm: pick(D.names.helms), chest: pick(D.names.chests), arms: pick(D.names.arms), legs: pick(D.names.legs) },
      armorLevel: { helm: 10, chest: 10, arms: 10, legs: 10 }, rings: ['None', 'None', 'None', 'None'] };
    const a = computeCharacter(D, { ...base, weapons: four });
    const b = computeCharacter(D, { ...base, weapons: [four[0], four[1], 'None', four[2], four[3], 'None'] });
    const strip = (c) => JSON.stringify({ ...c, reqs: null, weights: c.weights.filter((w) => w !== 0), effects: null });
    if (strip(a) !== strip(b)) say(`case ${n}: four vs six slots differ for ${JSON.stringify(four)}`);
    // the same weapon in each of the six slots gives the same totals
    const w = pick(ws), per = [0, 1, 2, 3, 4, 5].map((i) => {
      const weapons = Array(6).fill('None'); weapons[i] = w;
      const c = computeCharacter(D, { ...base, weapons });
      if (!c.reqs[`weapon${i + 1}`]) say(`no reqs for weapon${i + 1}`);
      return JSON.stringify([c.weight, c.bonus, c.defense, c.totals, prepare(D, { ...base, weapons }).carried]);
    });
    if (new Set(per).size !== 1) say(`case ${n}: ${w} counts differently by slot`);
    const none = computeCharacter(D, { ...base, weapons: Array(6).fill('None') });
    if (D.items.weapons.rows[D.index.weapons.get(w)][15] > 0 && !(computeCharacter(D, { ...base, weapons: ['None', 'None', 'None', 'None', 'None', w] }).weight > none.weight))
      say(`case ${n}: ${w} in left 3 adds no weight`);
  }
}
console.log(bad ? `${bad} problems` : `${N * 2} builds: six weapon slots consistent`);
process.exit(bad ? 1 : 0);

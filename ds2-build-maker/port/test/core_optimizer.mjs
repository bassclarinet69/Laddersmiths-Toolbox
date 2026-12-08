// The optimizer's pruned search must return exactly what a brute-force search returns.
//   node test/core_optimizer.mjs [cases=200] [seed=1] [pool=14]
import { readFileSync } from 'node:fs';
import { loadData, classMinimums, FIXES_ALL, STATS } from '../core/data.js';
import { optimize, bruteForce, OPTIMIZE_BY } from '../core/optimizer.js';

const N = Number(process.argv[2] || 200); let seed = Number(process.argv[3] || 1); const POOL = Number(process.argv[4] || 14);
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const json = JSON.parse(readFileSync(new URL('../../data/ds2_data.json', import.meta.url)));
const D = loadData(json, FIXES_ALL);
const PART = { helm: 'helms', chest: 'chests', arms: 'arms', legs: 'legs' };

let bad = 0, nonEmpty = 0, t0 = Date.now();
for (let n = 0; n < N; n++) {
  const cls = pick(D.classes), mins = classMinimums(D, cls);
  const stats = Object.fromEntries(STATS.map((s) => [s, Math.min(99, mins[s] + Math.floor(rnd() * 45))]));
  const build = {
    class: cls, stats, armor: { helm: pick(D.names.helms), chest: pick(D.names.chests), arms: pick(D.names.arms), legs: pick(D.names.legs) },
    armorLevel: { helm: 10, chest: 10, arms: 10, legs: 10 },
    rings: [0, 1, 2, 3].map(() => (rnd() < 0.4 ? 'None' : pick(D.names.rings))),
    weapons: [0, 1, 2, 3, 4, 5].map(() => (rnd() < 0.3 ? 'None' : pick(D.names.weapons))),   // right 1-3, left 1-3
  };
  // keep a random pool of POOL items per slot (exclude the rest) so brute force stays quick
  const excluded = {};
  for (const [slot, part] of Object.entries(PART)) {
    const total = D.opt[part].rows.length, keep = new Set();
    while (keep.size < Math.min(POOL, total)) keep.add(Math.floor(rnd() * total));
    excluded[slot] = new Set([...Array(total).keys()].filter((i) => !keep.has(i)));
  }
  const q = {
    optimizeBy: pick(OPTIMIZE_BY), maxLoadPermille: pick([300, 500, 699, 699, 1000, 1200]),
    minimums: { phys: pick([0, 0, 100, 200]), magic: pick([0, 0, 50, 100]), fire: pick([0, 0, 80]), lightning: pick([0, 60]),
      dark: pick([0, 60]), poise: pick([0, 0, 100, 300]), poison: pick([0, 100]), bleed: pick([0, 100]) },
    flynn: rnd() < 0.2, excluded, limit: pick([50, 50, 10, 3]),
    locks: Object.fromEntries(Object.keys(PART).map((s) => [s, rnd() < 0.35])),   // 0-4 locked slots
  };
  const fast = optimize(D, build, q), slow = bruteForce(D, build, q);
  const key = (r) => `${r.helm},${r.chest},${r.arms},${r.legs},${r.score}`;
  const same = fast.length === slow.length && fast.every((r, k) => key(r) === key(slow[k]));
  if (slow.length) nonEmpty++;
  if (!same) {
    bad++;
    if (bad <= 3) console.log(`case ${n}: ${q.optimizeBy} fast ${fast.length} slow ${slow.length}\n  fast ${fast.slice(0, 5).map(key).join(' | ')}\n  slow ${slow.slice(0, 5).map(key).join(' | ')}`);
  }
}
console.log(`${N - bad}/${N} identical to brute force (${nonEmpty} with results), ${((Date.now() - t0) / 1000).toFixed(1)}s`);
process.exit(bad ? 1 : 0);

// The optimizer with six weapon slots: for random builds with up to six weapons (any weapon, including
// stat-boosting ones), every set the search returns must match the character sheet for the same set
// (defenses, weight, load ratio, armor requirements met, within the weight limit and the minimums), and
// moving the weapons between slots must not change the results.
//   node test/core_opt6.mjs [builds=60]
import { readFileSync } from 'node:fs';
const C = new URL('../core/', import.meta.url).href;
const { loadData, classMinimums, FIXES_ALL, STATS } = await import(C + 'data.js');
const { optimize, OPTIMIZE_BY } = await import(C + 'optimizer.js');
const { computeCharacter } = await import(C + 'character.js');
const D = loadData(JSON.parse(readFileSync(new URL('../../data/ds2_data.json', import.meta.url))), FIXES_ALL);
let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); const pick = (a) => a[Math.floor(rnd() * a.length)];
const WS = D.names.weapons.filter((n) => n !== 'None');
const BOOST = WS.filter((n) => /Chime of Screams|Sunlight Straight Sword|Dragon Tooth|Blue Dagger|Yorgh|Shield/.test(n));
const KEYS = ['strike', 'slash', 'thrust', 'magic', 'fire', 'lightning', 'dark', 'poison', 'bleed'];
const N = Number(process.argv[2] || 60);
let sets = 0, bad = 0, perm = 0, permBad = 0, empty = 0;
const fail = (...a) => { if (++bad <= 5) console.log('MISMATCH', ...a); };
const key = (res) => JSON.stringify(res.map((r) => [r.names, r.score ?? null]));
for (let n = 0; n < N; n++) {
  const cls = pick(D.classes), mins = classMinimums(D, cls);
  const stats = Object.fromEntries(STATS.map((s) => [s, Math.min(99, mins[s] + Math.floor(rnd() * 40))]));
  const weapons = Array.from({ length: 6 }, () => (rnd() < 0.7 ? pick(rnd() < 0.4 ? BOOST : WS) : 'None'));
  const build = { class: cls, stats, armor: { helm: D.names.helms[0], chest: D.names.chests[0], arms: D.names.arms[0], legs: D.names.legs[0] },
    armorLevel: { helm: 10, chest: 10, arms: 10, legs: 10 }, rings: ['None', 'None', 'None', 'None'], weapons };
  const q = { optimizeBy: pick(OPTIMIZE_BY), maxLoadPermille: pick([500, 699, 1000, 1200]), limit: 5,
    minimums: { phys: pick([0, 100]), magic: pick([0, 100]), fire: 0, lightning: 0, dark: 0, poise: pick([0, 10]), poison: 0, bleed: 0 } };
  const res = optimize(D, build, q);
  if (!res.length) empty++;
  for (const r of res) {
    sets++;
    const ch = computeCharacter(D, { ...build, armor: r.names });
    for (const k of KEYS) {
      const want = ['strike', 'slash', 'thrust'].includes(k) ? Math.trunc(r.values[k]) : Math.trunc(Math.max(0, Math.min(900, r.values[k])));
      if (Math.abs(ch.defense[k] - want) > 1e-6) fail(k, ch.defense[k], want, weapons, r.names);
    }
    if (Math.abs(ch.weight - r.values.weight) > 1e-6) fail('weight', ch.weight, r.values.weight, weapons);
    if (Math.abs(ch.loadRatio - r.values.loadRatio) > 1e-9) fail('load', ch.loadRatio, r.values.loadRatio, weapons);
    if (ch.loadRatio > q.maxLoadPermille / 1000 + 1e-9) fail('over limit', ch.loadRatio, q.maxLoadPermille);
    for (const s of ['helm', 'chest', 'arms', 'legs']) if (!ch.reqs[s].met) fail('armor req unmet', s, r.names[s], weapons);
  }
  // the same weapons in another slot order give the same answer
  const shuffled = [...weapons].sort(() => rnd() - 0.5);
  perm++; if (key(optimize(D, { ...build, weapons: shuffled }, q)) !== key(res)) { permBad++; if (permBad <= 3) console.log('ORDER CHANGES RESULT', weapons, shuffled); }
}
// a weapon carried in slot 6 counts exactly like the same weapon in slot 1
for (let n = 0; n < 20; n++) {
  const w = pick(WS), base = { class: D.classes[0], stats: classMinimums(D, D.classes[0]), armor: { helm: 'None', chest: 'None', arms: 'None', legs: 'None' },
    armorLevel: { helm: 0, chest: 0, arms: 0, legs: 0 }, rings: ['None', 'None', 'None', 'None'] };
  const q = { optimizeBy: 'Phys DEF Lowest', maxLoadPermille: 699, limit: 3, minimums: {} };
  const a = optimize(D, { ...base, weapons: [w, 'None', 'None', 'None', 'None', 'None'] }, q), b = optimize(D, { ...base, weapons: ['None', 'None', 'None', 'None', 'None', w] }, q);
  perm++; if (key(a) !== key(b)) { permBad++; console.log('SLOT 6 DIFFERS', w); }
}
process.exitCode = bad || permBad ? 1 : 0;
console.log(`${sets - bad}/${sets} sets match the character sheet (${empty} builds had no valid set); ${perm - permBad}/${perm} slot-order checks equal`);

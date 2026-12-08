// #25: with flat-defense rings and weapons equipped, the values the search ranks by equal what the
// character sheet shows for the same set (the sheet truncates, and caps 0-900 except physical).
//   node test/core_consistency.mjs [builds=40]
import { readFileSync } from 'node:fs';
const C = new URL('../core/', import.meta.url).href;
const { loadData, classMinimums, FIXES_ALL, STATS } = await import(C + 'data.js');
const { optimize, OPTIMIZE_BY } = await import(C + 'optimizer.js');
const { computeCharacter } = await import(C + 'character.js');
const D = loadData(JSON.parse(readFileSync(new URL('../../data/ds2_data.json', import.meta.url))), FIXES_ALL);
let seed = 5; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); const pick = (a) => a[Math.floor(rnd() * a.length)];
const FLAT = D.names.rings.filter((n) => /Quartz|Dispelling|Clutch|Steel Protection|bite|Resistance/.test(n));
const KEYS = ['strike', 'slash', 'thrust', 'magic', 'fire', 'lightning', 'dark', 'poison', 'bleed'];
let checked = 0, bad = 0; const worst = {};
const N = Number(process.argv[2] || 40);
for (let n = 0; n < N; n++) {
  const cls = pick(D.classes), mins = classMinimums(D, cls);
  const stats = Object.fromEntries(STATS.map((s) => [s, Math.min(99, mins[s] + Math.floor(rnd() * 45))]));
  const rings = []; while (rings.length < 4) { const r = rnd() < 0.6 ? pick(FLAT) : 'None'; if (r === 'None' || !rings.some((x) => x.replace(/\+\d$/, '') === r.replace(/\+\d$/, ''))) rings.push(r); }
  const weapons = [0, 1, 2, 3].map(() => (rnd() < 0.3 ? pick(['Dragon Tooth', 'Blue Dagger', "Yorgh's Spear"]) : 'None'));
  const build = { class: cls, stats, armor: { helm: D.names.helms[0], chest: D.names.chests[0], arms: D.names.arms[0], legs: D.names.legs[0] },
    armorLevel: { helm: 10, chest: 10, arms: 10, legs: 10 }, rings, weapons };
  const res = optimize(D, build, { optimizeBy: pick(OPTIMIZE_BY), maxLoadPermille: pick([500, 699, 1000]), limit: 5,
    minimums: { phys: pick([0, 150]), magic: pick([0, 100, 200]), fire: pick([0, 100]), lightning: 0, dark: pick([0, 100]), poise: 0, poison: 0, bleed: 0 } });
  for (const r of res) {
    const ch = computeCharacter(D, { ...build, armor: r.names }); checked++;
    let ok = true;
    for (const k of KEYS) { const d = Math.abs(ch.defense[k] - (k === "strike" || k === "slash" || k === "thrust" ? Math.trunc(r.values[k]) : Math.trunc(Math.max(0, Math.min(900, r.values[k]))))); worst[k] = Math.max(worst[k] || 0, d); if (d > 1e-6) ok = false; }
    if (!ok && ++bad <= 3) console.log(rings, weapons, r.names, KEYS.map((k) => `${k} ${ch.defense[k]} vs ${r.values[k]}`).join(', '));
  }
}
process.exitCode = bad ? 1 : 0;
console.log(`${checked - bad}/${checked} sets: search values == character sheet`, JSON.stringify(worst));

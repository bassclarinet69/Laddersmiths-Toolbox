// The scaling percentages weaponAR() reports (Damage tab, "Scaling") must reproduce the sheet's own
// scaling terms: scaling[k] × attack bonus == term, for every weapon, infusion, upgrade and a buff.
//   node test/core_scaling.mjs
import { readFileSync } from 'node:fs';
import { loadDamage, weaponAR, weaponInfo } from '../core/damage.js';
const DD = loadDamage(JSON.parse(readFileSync(new URL('../../data/ds2_damage.json', import.meta.url))));
const TERM = { str: 'W', dex: 'X', int: 'Y', mundane: 'Z', magic: 'AF', lightning: 'AJ', fire: 'AN', dark: 'AS', poison: 'AW', bleed: 'BB' };
const BON = { str: 'str', dex: 'dex', int: 'magic', mundane: 'mundane', magic: 'magic', lightning: 'lightning', fire: 'fire', dark: 'dark', poison: 'poison', bleed: 'bleed' };
const bonus = { str: 150, dex: 120, magic: 110, lightning: 90, fire: 100, dark: 95, poison: 80, bleed: 85, mundane: 70 };
let n = 0, bad = 0;
for (const w of DD.weapons.values()) for (const r of w.rows.values()) for (const J of [0, 3, 5, 10]) for (const buff of [0, 5]) {
  if (J > weaponInfo(DD, r).maxLevel) continue;
  const res = weaponAR(DD, r, { level: J, bonus, buff, buffsOn: buff > 0 });
  for (const k in TERM) {
    n++; const want = res.terms[TERM[k]], got = res.scaling[k] * bonus[BON[k]];
    if (Math.abs(want - got) > 1e-6 * Math.max(1, Math.abs(want)) && ++bad <= 5) console.log(w.name, r.inf, J, k, want, got);
  }
}
process.exitCode = bad ? 1 : 0;
console.log(`${n - bad}/${n} scaling terms reproduced`);

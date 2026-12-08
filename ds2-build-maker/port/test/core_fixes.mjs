// Each correction (CORRECTIONS.md) in the clean core, checked against the wiki values (AUDIT.md).
//   node test/core_fixes.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { loadData, FIXES_ALL } from '../core/data.js';
import { computeCharacter } from '../core/character.js';
import { optimize } from '../core/optimizer.js';

const json = JSON.parse(readFileSync(new URL('../../data/ds2_data.json', import.meta.url)));
const ORIG = loadData(json, new Set()), FIX = loadData(json, FIXES_ALL);
const base = {
  class: 'Deprived', stats: { vgr: 6, end: 6, vit: 6, att: 6, str: 6, dex: 6, adp: 6, int: 6, fth: 6 },
  armor: { helm: 'None', chest: 'None', arms: 'None', legs: 'None' }, armorLevel: { helm: 0, chest: 0, arms: 0, legs: 0 },
  rings: ['None', 'None', 'None', 'None'], weapons: ['None', 'None', 'None', 'None'],
};
const build = (o) => ({ ...structuredClone(base), ...o });
const run = (D, o) => computeCharacter(D, build(o));
let n = 0; const check = (name, f) => { f(); n++; console.log('ok', name); };

check('#3 Dragon Tooth adds magic and fire, not lightning', () => {
  const w = { weapons: ['Dragon Tooth', 'None', 'None', 'None'] }, none = run(FIX, {});
  const o = run(ORIG, w), f = run(FIX, w);
  assert.equal(o.defense.lightning - none.defense.lightning, 50);           // original bug
  assert.equal(f.defense.lightning - none.defense.lightning, 0);
  assert.equal(f.defense.magic - none.defense.magic, 50);
  assert.equal(f.defense.fire - none.defense.fire, 50);
});
check('#12 Ring of the Embedded: stepped bonus from each stat', () => {
  const r = { rings: ['Ring of the Embedded', 'None', 'None', 'None'] };
  for (const [lvl, want] of [[6, 7], [7, 6], [19, 6], [20, 5], [33, 5], [34, 4], [46, 4], [47, 3], [96, 3], [97, 2], [98, 1], [99, 0]]) {
    const f = run(FIX, { ...r, stats: { ...base.stats, vgr: lvl, end: 6, vit: 20 } });
    assert.equal(f.bonus.vgr, want, `vgr ${lvl}`); assert.equal(f.bonus.end, 7); assert.equal(f.bonus.vit, 5);
  }
  assert.equal(run(ORIG, { ...r, stats: { ...base.stats, vgr: 60 } }).bonus.vgr, 7);    // original: always 7
});
check('#13 Rampart Golem Helm uses its own row', () => {
  const o = run(ORIG, { armor: { ...base.armor, helm: 'Rampart Golem Helm' } });
  const f = run(FIX, { armor: { ...base.armor, helm: 'Rampart Golem Helm' } });
  assert.equal(f.weights[0], 5.8); assert.notEqual(o.weights[0], 5.8);
});
check('#16 petrify/curse at wiki values', () => {
  const pick = (D, helm, lvl) => run(D, { armor: { ...base.armor, helm }, armorLevel: { ...base.armorLevel, helm: lvl } });
  const none = run(FIX, {});
  // Black Hood +5 (natural level 10 on a +5 item): wiki petrify 20, curse 18
  assert.equal(pick(FIX, 'Black Hood', 10).defense.petrify - none.defense.petrify, 20);
  assert.equal(pick(FIX, 'Black Hood', 10).defense.curse - none.defense.curse, 18);
  assert.equal(pick(FIX, 'Black Dragon Helm', 0).defense.petrify - none.defense.petrify, 29);
  assert.equal(pick(FIX, 'Black Hollow Mage Hood', 10).defense.petrify - none.defense.petrify, 25);
  assert.equal(pick(ORIG, 'Black Dragon Helm', 0).defense.petrify - run(ORIG, {}).defense.petrify, 2);  // 2.9 truncated
});
check('#18 #20 #21 #22 helm data', () => {
  const h = (helm) => run(FIX, { armor: { ...base.armor, helm } });
  assert.equal(h('Desert Sorceress Hood').bonus.int, 3);
  assert.equal(h('Insolent Helm').bonus.fth, 2);
  assert.deepEqual(h('Black Witch Veil').reqs.helm.req, [0, 0, 20, 0]);
  assert.equal(h('Black Witch Veil').reqs.helm.met, false);
  assert.equal(h('Traveling Merchant Hat').itemDiscovery, 25);
});
check('#23 Chime of Screams: stepped FTH bonus', () => {
  for (const [fth, want] of [[5, 8], [10, 7], [20, 6], [30, 5], [40, 4], [50, 3], [60, 2], [98, 1], [99, 0]]) {
    const f = run(FIX, { stats: { ...base.stats, fth }, weapons: ['Chime of Screams', 'None', 'None', 'None'] });
    assert.equal(f.bonus.fth, want, `fth ${fth}`);
  }
});
check('#14 Pharros Mask Gear tab already includes Wet', () => {
  const f = run(FIX, { armor: { ...base.armor, helm: 'Pharros Mask' } }), none = run(FIX, {});
  assert.equal(f.defense.fire - none.defense.fire, 110);
  assert.equal(f.defense.lightning, Math.max(0, none.defense.lightning - 91));
});
check('#15 duplicate rings are flagged, stats still computed', () => {
  const f = run(FIX, { rings: ['Life Ring', 'Life Ring', 'None', 'None'] });
  assert.deepEqual(f.duplicateRings, [true, true, false, false]);
});
check('#25 Spell Quartz Ring+3 counts toward the magic minimum during the search', () => {
  const b = build({ stats: { ...base.stats, vit: 20 }, rings: ['Spell Quartz Ring+3', 'None', 'None', 'None'] });
  const q = { optimizeBy: 'Magic', maxLoadPermille: 699, limit: 5, minimums: { magic: 300 } };
  const without = loadData(json, new Set([...FIXES_ALL].filter((k) => k !== 25)));
  const f = optimize(FIX, b, q), w = optimize(without, b, q);
  assert.ok(f.length && f.every((r) => r.values.magic > 300));
  assert.equal(f[0].score - 150, w.length ? w[0].score : f[0].score - 150);   // same set, +150 magic
  for (const r of f) assert.equal(computeCharacter(FIX, { ...b, armorLevel: { helm: 10, chest: 10, arms: 10, legs: 10 }, armor: r.names }).defense.magic, Math.trunc(r.values.magic));
});
check('#27 bleed and other resistances cap at 900 in the search, as on the sheet', () => {
  const b = build({ stats: { ...base.stats, vit: 30, fth: 40, adp: 40 }, rings: ['Bloodbite Ring+1', 'Ring of Resistance+1', 'None', 'None'],
    weapons: ["Yorgh's Spear", 'None', 'None', 'None'] });
  const q = { optimizeBy: 'Bleed', maxLoadPermille: 1200, limit: 10 };
  const uncapped = optimize(loadData(json, new Set([...FIXES_ALL].filter((k) => k !== 27))), b, q), f = optimize(FIX, b, q);
  assert.ok(uncapped[0].score > 900);
  assert.ok(f.length === 10 && f.every((r) => r.score === 900 && r.values.bleed === 900));
});
console.log(`${n} fix checks passed`);

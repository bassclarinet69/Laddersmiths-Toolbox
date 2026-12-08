// Character sheet: everything the Gear/stat panel shows, as a pure function of a build.
//
// build = {
//   class: 'Warrior',
//   stats: { vgr, end, vit, att, str, dex, adp, int, fth },     // levels put in (natural)
//   armor: { helm, chest, arms, legs },                          // item names ('None' = empty)
//   armorLevel: { helm, chest, arms, legs },                     // 0-10 as typed; +5-cap items use half
//   rings: [4 names], weapons: [names: right hand 1-3, then left hand 1-3; the original had 4],
// }
// The arithmetic keeps the original's operation order so floats round identically.
import { SLOTS, TABLE, STATS } from './data.js';

const pyIdx = (arr, k) => arr[k < 0 ? arr.length + k : k];       // Python negative indexing
const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v));
const trunc = (v) => Math.trunc(v) + 0;

// Stat-dependent bonuses the original froze or simplified (#12, #23).
function embeddedBonus(level) {
  if (level <= 6) return 7; if (level <= 19) return 6; if (level <= 33) return 5; if (level <= 46) return 4;
  if (level <= 96) return 3; if (level === 97) return 2; if (level === 98) return 1; return 0;
}
function chimeOfScreamsBonus(fth) {
  if (fth <= 6) return 8; if (fth <= 15) return 7; if (fth <= 24) return 6; if (fth <= 33) return 5;
  if (fth <= 42) return 4; if (fth <= 51) return 3; if (fth <= 97) return 2; if (fth === 98) return 1; return 0;
}

export function resolve(D, build) {
  const pick = (part, name) => {
    const k = D.index[part].get(String(name));
    if (k === undefined) throw new Error(`unknown ${part} item: ${name}`);
    return k;
  };
  return {
    armor: Object.fromEntries(SLOTS.map((s) => [s, pick(TABLE[s], build.armor[s])])),
    rings: build.rings.map((n) => pick('rings', n)),
    weapons: build.weapons.map((n) => pick('weapons', n)),
  };
}

export function computeCharacter(D, build) {
  const F = D.fixes, C = D.curves, it = D.items;
  const idx = resolve(D, build);
  const A = Object.fromEntries(SLOTS.map((s) => [s, it[TABLE[s]].rows[idx.armor[s]]]));
  const R = idx.rings.map((k) => it.rings.rows[k]);
  const W = idx.weapons.map((k) => it.weapons.rows[k]);
  const nat = build.stats;

  // ring/weapon rows with live formulas
  const ringRow = (r) => {
    if (F.has(12) && r[0] === 'Ring of the Embedded') {
      const x = [...r]; x[5] = embeddedBonus(nat.vgr); x[6] = embeddedBonus(nat.end); x[7] = embeddedBonus(nat.vit); return x;
    }
    return r;
  };
  const weaponRow = (w) => {
    if (F.has(23) && w[0] === 'Chime of Screams') { const x = [...w]; x[14] = chimeOfScreamsBonus(nat.fth); return x; }
    return w;
  };
  const Rr = R.map(ringRow), Ww = W.map(weaponRow);
  const [h, c, a, l] = SLOTS.map((s) => A[s]);
  const sum4 = (rows, k) => rows[0][k] + rows[1][k] + rows[2][k] + rows[3][k];
  const sumW = (k) => Ww.reduce((t, w) => t + w[k], 0);   // any number of weapon slots, in order
  const prod4 = (rows, k) => rows[0][k] * rows[1][k] * rows[2][k] * rows[3][k];
  const armor = [h, c, a, l];

  // armor levels (armor_level_change)
  const levelNatural = Object.fromEntries(SLOTS.map((s) => [s, clamp(0, 10, build.armorLevel[s])]));
  const level = Object.fromEntries(SLOTS.map((s) => {
    const cap = A[s][20];
    return [s, cap === 0 ? 0 : cap === 5 ? trunc(levelNatural[s] * 0.5) : levelNatural[s]];
  }));
  const L = [level.helm, level.chest, level.arms, level.legs];

  // bonus stats (bonus_stats_calculation): armor cols 2-9, weapons 7-14, rings 5-12
  const bonusCols = { vgr: [2, 7, 5], end: [3, 8, 6], vit: [4, 9, 7], str: [5, 10, 8], dex: [6, 11, 9], adp: [7, 12, 10], int: [8, 13, 11], fth: [9, 14, 12] };
  const bonus = { att: 0 };
  for (const [s, [ca, cw, cr]] of Object.entries(bonusCols)) bonus[s] = sum4(armor, ca) + sumW(cw) + sum4(Rr, cr);
  const itemDiscovery = sum4(armor, 11);

  // totals (total_stat_calculate); attunement has no bonuses
  const T = {};
  for (const s of STATS) T[s] = s === 'att' ? nat.att : clamp(1, 99, nat[s] + bonus[s]);

  // soul level (soul_level_calculate)
  const totalLevel = STATS.reduce((t, s) => t + nat[s], 0);
  const soulLevel = totalLevel - 53;
  const soulMemoryMin = pyIdx(C.level_costs, totalLevel - 9)[D.classes.indexOf(build.class)];

  // substats (substat_calculate)
  const hpMult = prod4(Rr, 13), staminaMult = prod4(Rr, 15);
  const equipMult = Rr[0][14] * Rr[1][14] * Rr[2][14] * Rr[3][14] * h[13] * c[13] * a[13] * l[13];
  const slotBonus = h[12] + c[12] + a[12] + l[12] + Rr[0][30] + Rr[1][30] + Rr[2][30] + Rr[3][30];
  const castMult = h[14] * c[14] * a[14] * l[14] * Rr[0][29] * Rr[1][29] * Rr[2][29] * Rr[3][29];
  const poiseBonus = h[44] + c[44] + a[44] + l[44] + Rr[0][28] + Rr[1][28] + Rr[2][28] + Rr[3][28];
  const wLightning = F.has(3) ? 17 : 18;
  const alt = (wc, rc) => sumW(wc) + sum4(Rr, rc);
  const magicA = alt(16, 20), fireA = alt(18, 21), lightningA = alt(wLightning, 22), darkA = alt(19, 23);
  const poisonA = alt(20, 24), bleedA = alt(21, 25), petrifyA = alt(21, 26), curseA = alt(21, 27);
  const physFlat = sum4(Rr, 17);
  const ndl = C.non_physical_def_levels;
  const agi = trunc((T.att + 3 * T.adp) * 0.25);
  const def = (altv, base, b, p) => trunc(Math.max(0, Math.min(900,
    altv + base + h[b] + c[b] + a[b] + l[b] + L[0] * h[p] + L[1] * c[p] + L[2] * a[p] + L[3] * l[p])));
  const physicalDefense = C.physical_def_levels[trunc(T.end + T.vit + T.str + T.dex)];
  const scaling = physFlat + physicalDefense * (h[43] + c[43] + a[43] + l[43]);
  const phys = (b, p) => Math.max(0, trunc(scaling + h[b] + c[b] + a[b] + l[b] + L[0] * h[p] + L[1] * c[p] + L[2] * a[p] + L[3] * l[p]));
  const equipLoad = C.equipment_load_levels[T.vit] * equipMult;

  // weight (gear_change): helm..legs, rings 1-4, then the weapons, in that order
  const weights = [h[45], c[45], a[45], l[45], ...Rr.map((r) => r[16]), ...Ww.map((w) => w[15])];
  const weight = weights.reduce((t, w) => t + w, 0);
  const loadRatio = weight / (C.equipment_load_levels[T.vit] * (Rr[0][14] * Rr[1][14] * Rr[2][14] * Rr[3][14] * h[13] * c[13] * a[13] * l[13]));

  // requirements (equip_reqs_calculation): two-handing halves the STR requirement
  const unmet = (req, twoHanded) => (twoHanded ? trunc(req[0] * 0.5) : req[0]) > T.str || req[1] > T.dex || req[2] > T.int || req[3] > T.fth;
  const reqs = {};
  SLOTS.forEach((s) => { const r = A[s].slice(46, 50); reqs[s] = { req: r, met: !unmet(r, false) }; });
  Ww.forEach((w, k) => { const r = w.slice(3, 7); reqs[`weapon${k + 1}`] = { req: r, met: !unmet(r, true) }; });

  // duplicate rings (the game forbids them; the original's display broke on them, #15)
  const ids = Rr.map((r) => r[43]);
  const duplicateRings = ids.map((id, k) => id !== 0 && ids.some((o, j) => j !== k && o === id));

  return {
    soulLevel, soulMemoryMin, levels: { natural: levelNatural, actual: level },
    bonus, totals: T, itemDiscovery,
    hp: trunc(hpMult * (C.vigor_hp[T.vgr] + C.other_hp[T.end] + C.other_hp[T.vit] + C.other_hp[T.att] + C.other_hp[T.str]
      + C.other_hp[T.dex] + C.other_hp[T.adp] + C.other_hp[T.int] + C.other_hp[T.fth])),
    stamina: trunc(staminaMult * C.stamina_levels[T.end]),
    spellSlots: C.spell_slot_levels[T.att] + slotBonus,
    agility: C.agility_levels[agi], backstepIframes: C.backstep_levels[agi], rollIframes: C.roll_levels[agi],
    landingRollIframes: C.landing_roll_levels[agi],
    equipLoad, atkStr: C.strength_dexterity_levels[T.str], atkDex: C.strength_dexterity_levels[T.dex],
    poise: C.poise_levels[Math.min(T.adp, T.end)] + poiseBonus,
    castSpeed: C.casting_speed_levels[trunc((2 * T.att + T.int + T.fth) * 0.25)] * castMult,
    magicBonus: C.magic_bonus_levels[T.int], fireBonus: C.fire_bonus_levels[trunc((T.int + T.fth) * 0.5)],
    lightningBonus: C.lightning_bonus_levels[T.fth], darkBonus: C.dark_bonus_levels[Math.min(T.int, T.fth)],
    poisonBonus: C.poison_bleed_levels[trunc((T.adp + 3 * T.dex) * 0.25)],
    bleedBonus: C.poison_bleed_levels[trunc((T.fth + 3 * T.dex) * 0.25)],
    mundaneBonus: C.mundane_levels[Math.min(...STATS.map((s) => T[s]))],
    physicalDefense,
    defense: {
      strike: phys(21, 32), slash: phys(22, 33), thrust: phys(23, 34),
      magic: def(magicA, ndl[T.int * 4], 24, 35),
      fire: def(fireA, ndl[trunc((T.int + T.fth) * 2)], 25, 36),
      lightning: def(lightningA, ndl[T.fth * 4], 26, 37),
      dark: def(darkA, ndl[Math.min(T.int, T.fth) * 4], 27, 38),
      poison: def(poisonA, ndl[trunc(T.vit + 3 * T.adp)], 28, 39),
      bleed: def(bleedA, ndl[trunc(T.fth + 3 * T.adp)], 29, 40),
      petrify: def(petrifyA, ndl[trunc(T.vgr + 3 * T.adp)], 30, 41),
      curse: def(curseA, ndl[trunc(T.att + 3 * T.adp)], 31, 42),
    },
    weights, weight, loadRatio, overloaded: loadRatio > 0.71, reqs, duplicateRings,
    effects: { helm: h[1], chest: c[1], arms: a[1], legs: l[1], rings: Rr.map((r) => r[4]), weapons: Ww.map((w) => w[2]) },
  };
}

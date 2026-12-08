// Armor optimizer: the best helm/chest/arms/legs sets for a build, with every CORRECTIONS.md
// fix applied. Plain JS, framework-free, so it can run in a Web Worker.
//
// What a set is worth uses the optimizer tables (armor at max upgrade), like the original.
// Unlike the original, all of a set's bonuses count toward its stats, requirements and
// equip load (#7, #8, #17, #19), ring and weapon flat defenses count (#25), elemental defenses and resistances cap at
// 900 like the character sheet (#27), chest bleed is
// the chest's own (#1), and the result is the exact top N with ties kept in a fixed order
// (#9): best value first, then the original's search order (helm, legs, arms, chest by
// list position).
//
// evaluateSet() is the specification; optimize() only adds pruning that can't change the
// answer (tested against a brute-force search in port/test/core_optimizer.mjs).
import { STATS } from './data.js';
import { resolve } from './character.js';

export const OPTIMIZE_BY = ['Phys DEF Lowest', 'Strike', 'Slash', 'Thrust', 'Strike-Slash Lowest',
  'Slash-Thrust Lowest', 'Strike-Thrust Lowest', 'Lowest Elemental', 'Magic', 'Fire', 'Lightning', 'Dark',
  'Poison', 'Bleed', 'Poison-Bleed Lowest', 'Carry %', 'Poise'];
const PARTS = ['helms', 'chests', 'arms', 'legs'];
const SLOT_OF = { helms: 'helm', chests: 'chest', arms: 'arms', legs: 'legs' };
// Items the original skips when "consider Flynn's Ring" is on and VIT (before armor) is above the limit.
const FLYNN_SKIP = {
  helms: { "Vengarl's Helm": 8, 'Helm of Aurous (Invisible)': 9, 'Penal Mask': 9, "Velstadt's Helm": 9 },
  chests: { 'Armor of Aurous (Invisible)': 9 }, arms: { 'Gauntlets of Aurous (Invisible)': 9 },
  legs: { 'Leggings of Aurous (Invisible)': 9 },
};
// optimizer table columns
const O = { end: 1, vit: 2, str: 3, dex: 4, adp: 5, int: 6, fth: 7, equip: 8, strike: 9, slash: 10, thrust: 11,
  magic: 12, fire: 13, lightning: 14, dark: 15, poison: 16, bleed: 17, scale: 18, poise: 19, weight: 20,
  reqStr: 21, reqDex: 22, reqInt: 23, reqFth: 24 };
const OPT_STATS = ['end', 'vit', 'str', 'dex', 'adp', 'int', 'fth'];
const clamp = (v) => Math.min(99, Math.max(1, v));
// #27: elemental defenses and resistances are capped at 0-900, as on the character sheet.
const CAPPED = ['magic', 'fire', 'lightning', 'dark', 'poison', 'bleed'];
const capValues = (D, v) => { if (D.fixes.has(27)) for (const k of CAPPED) v[k] = Math.max(0, Math.min(900, v[k])); return v; };

// Everything about the build that doesn't depend on the armor.
export function prepare(D, build) {
  const it = D.items, idx = resolve(D, build), nat = build.stats;
  const R = idx.rings.map((k) => it.rings.rows[k]), W = idx.weapons.map((k) => it.weapons.rows[k]);
  // stat bonuses from rings and weapons (with the live Embedded / Chime of Screams values)
  const ringBonus = (r, k) => (r[0] === 'Ring of the Embedded' && D.fixes.has(12)
    ? embedded(nat[['vgr', 'end', 'vit'][k - 5]]) : r[k]);
  const weaponBonus = (w, k) => (w[0] === 'Chime of Screams' && k === 14 && D.fixes.has(23) ? chime(nat.fth) : w[k]);
  const rc = { vgr: 5, end: 6, vit: 7, str: 8, dex: 9, adp: 10, int: 11, fth: 12 };
  const pre = {};
  for (const s of STATS) {
    if (s === 'att') { pre.att = nat.att; continue; }
    pre[s] = nat[s] + W.reduce((t, w) => t + weaponBonus(w, rc[s] + 2), 0)
      + R.reduce((t, r) => t + (rc[s] <= 7 ? ringBonus(r, rc[s]) : r[rc[s]]), 0);
  }
  const sum = (rows, k) => rows.reduce((t, r) => t + r[k], 0);
  const wLightning = D.fixes.has(3) ? 17 : 18;
  return {
    pre,
    ringEquip: R.reduce((t, r) => t * r[14], 1),
    poise: sum(R, 28),
    physFlat: D.fixes.has(25) ? sum(R, 17) : 0,
    alt: D.fixes.has(25) ? {
      magic: sum(W, 16) + sum(R, 20), fire: sum(W, 18) + sum(R, 21), lightning: sum(W, wLightning) + sum(R, 22),
      dark: sum(W, 19) + sum(R, 23), poison: sum(W, 20) + sum(R, 24), bleed: sum(W, 21) + sum(R, 25),
    } : { magic: 0, fire: 0, lightning: 0, dark: 0, poison: 0, bleed: 0 },
    carried: R.reduce((t, r) => t + r[16], 0) + W.reduce((t, w) => t + w[15], 0),
  };
}
function embedded(level) {
  return level <= 6 ? 7 : level <= 19 ? 6 : level <= 33 ? 5 : level <= 46 ? 4 : level <= 96 ? 3 : level === 97 ? 2 : level === 98 ? 1 : 0;
}
function chime(fth) {
  return fth <= 6 ? 8 : fth <= 15 ? 7 : fth <= 24 ? 6 : fth <= 33 ? 5 : fth <= 42 ? 4 : fth <= 51 ? 3 : fth <= 97 ? 2 : fth === 98 ? 1 : 0;
}

// The value of one set, or null if it breaks a requirement, the weight limit or a minimum.
// rows: [helm, chest, arms, legs] optimizer-table rows. P: prepare(). q: query (see optimize).
export function evaluateSet(D, P, rows, q) {
  const [h, c, a, l] = rows, C = D.curves, ndl = C.non_physical_def_levels;
  const T = {};
  for (const s of OPT_STATS) T[s] = clamp(P.pre[s] + h[O[s]] + c[O[s]] + a[O[s]] + l[O[s]]);
  for (const r of rows) {
    if (r[O.reqStr] > T.str || r[O.reqDex] > T.dex || r[O.reqInt] > T.int || r[O.reqFth] > T.fth) return null;
  }
  // Sums follow the original's order (helm, legs, arms, chest nesting) so values match it bit for bit.
  const add = (k) => (a[k] + (h[k] + l[k])) + c[k];
  const carry = (((P.ringEquip * h[O.equip]) * C.equipment_load_levels[T.vit]) * l[O.equip]) * a[O.equip] * c[O.equip];
  const weight = (a[O.weight] + ((h[O.weight] + P.carried) + l[O.weight])) + c[O.weight];
  if (weight > carry * q.maxLoad) return null;
  const scale = add(O.scale) * C.physical_def_levels[T.end + T.vit + T.str + T.dex];
  const v = {
    strike: add(O.strike) + scale + P.physFlat, slash: add(O.slash) + scale + P.physFlat,
    thrust: add(O.thrust) + scale + P.physFlat,
    magic: add(O.magic) + ndl[T.int * 4] + P.alt.magic,
    fire: add(O.fire) + ndl[(T.int + T.fth) * 2] + P.alt.fire,
    lightning: add(O.lightning) + ndl[T.fth * 4] + P.alt.lightning,
    dark: add(O.dark) + ndl[Math.min(T.int, T.fth) * 4] + P.alt.dark,
    poison: add(O.poison) + ndl[T.vit + 3 * T.adp] + P.alt.poison,
    bleed: add(O.bleed) + ndl[T.fth + 3 * T.adp] + P.alt.bleed,
    poise: ((a[O.poise] + ((h[O.poise] + P.poise) + l[O.poise])) + c[O.poise]) + C.poise_levels[Math.min(T.adp, T.end)],
    weight, carry, loadRatio: weight / carry,
  };
  capValues(D, v);
  const m = q.minimums;
  if (!(v.strike > m.phys && v.slash > m.phys && v.thrust > m.phys && v.magic > m.magic && v.fire > m.fire
    && v.lightning > m.lightning && v.dark > m.dark && v.poise > m.poise && v.poison > m.poison && v.bleed > m.bleed)) return null;
  v.score = score(v, q.optimizeBy);
  return v;
}

function score(v, by) {
  switch (by) {
    case 'Phys DEF Lowest': return Math.min(v.strike, v.slash, v.thrust);
    case 'Strike': return v.strike;
    case 'Slash': return v.slash;
    case 'Thrust': return v.thrust;
    case 'Strike-Slash Lowest': return Math.min(v.strike, v.slash);
    case 'Slash-Thrust Lowest': return Math.min(v.slash, v.thrust);
    case 'Strike-Thrust Lowest': return Math.min(v.strike, v.thrust);
    case 'Lowest Elemental': return Math.min(v.magic, v.fire, v.lightning, v.dark);
    case 'Magic': return v.magic;
    case 'Fire': return v.fire;
    case 'Lightning': return v.lightning;
    case 'Dark': return v.dark;
    case 'Poison': return v.poison;
    case 'Bleed': return v.bleed;
    case 'Poison-Bleed Lowest': return Math.min(v.poison, v.bleed);
    case 'Carry %': return 1 - v.weight / v.carry;
    case 'Poise': return v.poise;
    default: throw new Error(`unknown optimize_by ${by}`);
  }
}

// Candidate row indices per slot: locks, exclusions and the Flynn's Ring option.
export function candidates(D, build, q, P) {
  const idx = resolve(D, build);
  const out = {};
  for (const part of PARTS) {
    const slot = SLOT_OF[part];
    if (q.locks && q.locks[slot]) { out[part] = [idx.armor[slot]]; continue; }
    const ex = (q.excluded && q.excluded[slot]) || new Set();
    out[part] = [];
    for (let i = 0; i < D.opt[part].rows.length; i++) {
      if (ex.has(i)) continue;
      const lim = q.flynn ? FLYNN_SKIP[part][D.names[part][i]] : undefined;
      if (lim !== undefined && P.pre.vit > lim) continue;
      out[part].push(i);
    }
  }
  return out;
}

/** Normalise the query. minimums are the numbers typed in the original's boxes. */
export function makeQuery(o = {}) {
  const m = o.minimums || {};
  return {
    optimizeBy: o.optimizeBy || 'Phys DEF Lowest',
    maxLoad: (o.maxLoadPermille ?? 699) * 0.001,                   // "desired weight" box: 699 = 69.9 %
    minimums: { phys: m.phys ?? 0, magic: m.magic ?? 0, fire: m.fire ?? 0, lightning: m.lightning ?? 0,
      dark: m.dark ?? 0, poise: (m.poise ?? 0) * 0.1, poison: m.poison ?? 0, bleed: m.bleed ?? 0 },
    flynn: !!o.flynn, locks: o.locks || {}, excluded: o.excluded || {}, limit: o.limit ?? 50,
  };
}

// Top-N keeper: best score first; equal scores in search order (helm, legs, arms, chest
// position), whatever order they are offered in.
const before = (x, y) => x.score > y.score || (x.score === y.score && (x.helm - y.helm || x.legs - y.legs || x.arms - y.arms || x.chest - y.chest) < 0);
function keeper(limit) {
  const best = [];
  return {
    best,
    floor: () => (best.length < limit ? -Infinity : best[best.length - 1].score),
    offer(r) {
      if (best.length >= limit && !before(r, best[best.length - 1])) return;
      let k = best.length;
      while (k > 0 && before(r, best[k - 1])) k--;
      best.splice(k, 0, r);
      if (best.length > limit) best.pop();
    },
  };
}

const OBJECTIVE_COLS = {
  'Phys DEF Lowest': [O.strike, O.slash, O.thrust], Strike: [O.strike], Slash: [O.slash], Thrust: [O.thrust],
  'Strike-Slash Lowest': [O.strike, O.slash], 'Slash-Thrust Lowest': [O.slash, O.thrust], 'Strike-Thrust Lowest': [O.strike, O.thrust],
  'Lowest Elemental': [O.magic, O.fire, O.lightning, O.dark], Magic: [O.magic], Fire: [O.fire], Lightning: [O.lightning],
  Dark: [O.dark], Poison: [O.poison], Bleed: [O.bleed], 'Poison-Bleed Lowest': [O.poison, O.bleed], 'Carry %': null, Poise: [O.poise],
};
const SUM_COLS = [O.strike, O.slash, O.thrust, O.magic, O.fire, O.lightning, O.dark, O.poison, O.bleed, O.scale, O.poise];
const MIN_KEYS = { strike: 'phys', slash: 'phys', thrust: 'phys', magic: 'magic', fire: 'fire', lightning: 'lightning',
  dark: 'dark', poison: 'poison', bleed: 'bleed', poise: 'poise' };

export function optimize(D, build, query) {
  const q = makeQuery(query), P = prepare(D, build), cand = candidates(D, build, q, P);
  const T = D.opt, C = D.curves, ndl = C.non_physical_def_levels;
  // search order: helm, legs, arms, chest
  const order = ['helms', 'legs', 'arms', 'chests'];
  // Try promising pieces first (higher floor sooner). Ranking doesn't depend on this order.
  const cols = OBJECTIVE_COLS[q.optimizeBy];
  const promise = (r) => (cols ? cols.reduce((t, k) => t + r[k], 0) : -r[O.weight]) / Math.max(r[O.weight], 0.1);
  for (const p of order) cand[p] = [...cand[p]].sort((x, y) => promise(T[p].rows[y]) - promise(T[p].rows[x]) || x - y);
  const rows = order.map((p) => cand[p].map((i) => T[p].rows[i]));
  if (rows.some((r) => !r.length)) return [];

  // Per depth, the most the remaining slots can add to each column (and the least weight).
  const remMax = [], remMin = [], remEq = [];
  for (let d = 0; d <= 4; d++) {
    const mx = new Array(25).fill(0), mn = new Array(25).fill(0); let eq = 1;
    for (let s = d; s < 4; s++) {
      for (let k = 1; k < 25; k++) {
        mx[k] += Math.max(...rows[s].map((r) => r[k])); mn[k] += Math.min(...rows[s].map((r) => r[k]));
      }
      eq *= Math.max(...rows[s].map((r) => r[O.equip]));
    }
    remMax.push(mx); remMin.push(mn); remEq.push(eq);
  }
  const m = q.minimums, by = q.optimizeBy, top = keeper(q.limit);
  const SLACK = 1e-9;   // float association differences between bound and exact value

  // Upper bound of every value (and lower bound of weight) for a partial set (sum, eqProd) at depth d.
  // Per slot, items sorted by weight with running maxima of each value column, so a bound
  // can ask "the most this slot can add among items that still fit".
  const byWeight = rows.map((rs) => {
    const sorted = [...rs].sort((x, y) => x[O.weight] - y[O.weight]);
    const w = sorted.map((r) => r[O.weight]), pm = {};
    for (const k of SUM_COLS) { let best = -Infinity; pm[k] = sorted.map((r) => (best = Math.max(best, r[k]))); }
    return { w, pm, minW: w[0] };
  });
  const lastFitting = (w, budget) => {   // index of the heaviest item with weight <= budget, or -1
    let lo = 0, hi = w.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (w[mid] <= budget) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  };

  // Upper bound of every value for a partial set (sums, equip product) at depth d; false = prune.
  const bound = (sum, eqProd, d) => {
    const R = remMax[d], up = {};
    for (const s of OPT_STATS) up[s] = clamp(P.pre[s] + sum[O[s]] + R[O[s]]);
    const limit = C.equipment_load_levels[up.vit] * P.ringEquip * eqProd * remEq[d] * q.maxLoad * (1 + SLACK);
    const used = P.carried + sum[O.weight];
    let minRest = 0;
    for (let t = d; t < 4; t++) minRest += byWeight[t].minW;
    if (used + minRest > limit) return false;
    const rem = {}; for (const k of SUM_COLS) rem[k] = 0;
    for (let t = d; t < 4; t++) {
      const j = lastFitting(byWeight[t].w, limit - used - (minRest - byWeight[t].minW));
      if (j < 0) return false;
      for (const k of SUM_COLS) rem[k] += byWeight[t].pm[k][j];
    }
    const pdl = C.physical_def_levels[up.end + up.vit + up.str + up.dex];
    const sc = (sum[O.scale] + rem[O.scale]) * pdl;
    const v = {
      strike: P.physFlat + sc + sum[O.strike] + rem[O.strike], slash: P.physFlat + sc + sum[O.slash] + rem[O.slash],
      thrust: P.physFlat + sc + sum[O.thrust] + rem[O.thrust],
      magic: ndl[up.int * 4] + P.alt.magic + sum[O.magic] + rem[O.magic],
      fire: ndl[(up.int + up.fth) * 2] + P.alt.fire + sum[O.fire] + rem[O.fire],
      lightning: ndl[up.fth * 4] + P.alt.lightning + sum[O.lightning] + rem[O.lightning],
      dark: ndl[Math.min(up.int, up.fth) * 4] + P.alt.dark + sum[O.dark] + rem[O.dark],
      poison: ndl[up.vit + 3 * up.adp] + P.alt.poison + sum[O.poison] + rem[O.poison],
      bleed: ndl[up.fth + 3 * up.adp] + P.alt.bleed + sum[O.bleed] + rem[O.bleed],
      poise: P.poise + sum[O.poise] + rem[O.poise] + C.poise_levels[Math.min(up.adp, up.end)],
      weight: used + minRest, carry: limit / q.maxLoad,
    };
    capValues(D, v);   // the cap is monotone, so a capped upper bound is still an upper bound
    for (const [k, mk] of Object.entries(MIN_KEYS)) if (!(v[k] + SLACK > m[mk])) return false;
    // stat requirements are checked exactly at the leaf
    return score(v, by) + SLACK >= top.floor();
  };

  const add = (sum, r) => { const o = sum.slice(); for (let k = 1; k < 25; k++) o[k] += r[k]; return o; };
  const zero = new Array(25).fill(0);
  const [H, L, A, Ch] = rows;
  for (let i0 = 0; i0 < H.length; i0++) {
    const s1 = add(zero, H[i0]), e1 = H[i0][O.equip];
    if (!bound(s1, e1, 1)) continue;
    for (let i1 = 0; i1 < L.length; i1++) {
      const s2 = add(s1, L[i1]), e2 = e1 * L[i1][O.equip];
      if (!bound(s2, e2, 2)) continue;
      for (let i2 = 0; i2 < A.length; i2++) {
        const s3 = add(s2, A[i2]), e3 = e2 * A[i2][O.equip];
        if (!bound(s3, e3, 3)) continue;
        for (let i3 = 0; i3 < Ch.length; i3++) {
          const v = evaluateSet(D, P, [H[i0], Ch[i3], A[i2], L[i1]], q);
          if (v) top.offer({ score: v.score, helm: cand.helms[i0], legs: cand.legs[i1], arms: cand.arms[i2], chest: cand.chests[i3], values: v });
        }
      }
    }
  }
  return top.best.map((r) => ({ ...r, names: {
    helm: D.names.helms[r.helm], chest: D.names.chests[r.chest], arms: D.names.arms[r.arms], legs: D.names.legs[r.legs] } }));
}

// Exhaustive search with no pruning: the reference for tests.
export function bruteForce(D, build, query) {
  const q = makeQuery(query), P = prepare(D, build), cand = candidates(D, build, q, P), T = D.opt;
  const all = [];
  for (const ai of cand.helms) for (const di of cand.legs) for (const ci of cand.arms) for (const bi of cand.chests) {
    const v = evaluateSet(D, P, [T.helms.rows[ai], T.chests.rows[bi], T.arms.rows[ci], T.legs.rows[di]], q);
    if (v) all.push({ score: v.score, helm: ai, chest: bi, arms: ci, legs: di, values: v });
  }
  all.sort((x, y) => y.score - x.score);   // stable: ties keep search order
  return all.slice(0, q.limit);
}

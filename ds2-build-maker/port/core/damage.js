// Weapon attack rating (AR): a port of the community spreadsheet "Dark Souls 2 Damage
// Calculator v2.44", sheet MeleeAR, columns V:BS (CatalystAR and BowAR use the same formulas
// for V:BE and keep the sums untruncated). Every term is named after its sheet column and
// computed in the sheet's order, so values match it to the last digit.
//
// Data: data/ds2_damage.json from tools/extract_damage_data.py. Each weapon-infusion row
// keeps the Weapons sheet's column letters (data.cols), so W(row, 'BE') reads Weapons!BE.
//
// Where this port differs from the spreadsheet on purpose, see port/DAMAGE.md.

export const INFUSIONS = ['Base', 'Magic', 'Lightning', 'Fire', 'Dark', 'Poison', 'Bleed', 'Raw', 'Enchanted', 'Mundane'];
export const RING_IDS = {   // the sheet's ring ids (row in Rings), used only for the sheet comparison
  flynn: 44, rob: 71, rob1: 72, rob2: 73, sorceryClutch: 103, lightningClutch: 56, kings: 51,
  fireClutch: 38, darkClutch: 29, crestRat: 27, crestBlood: 26,
};

/** Index the extracted data: weapons by name, each row's values by column letter. */
export function loadDamage(json) {
  const col = Object.fromEntries(json.cols.map((c, i) => [c, i]));
  const sc = Object.fromEntries(json.scaling.map((c, i) => [c, i]));
  const weapons = new Map();
  for (const w of json.weapons) {
    const rows = new Map(w.rows.map((r) => [r.inf, { ...r, weapon: w.name }]));
    weapons.set(w.name, { name: w.name, cat: w.cat, rows, infusions: w.rows.map((r) => r.inf) });
  }
  return { json, col, sc, weapons, buffs: json.buffs, bonus: json.bonus };
}

// Google Sheets and LibreOffice evaluate TRUNC on the value rounded to 15 significant
// digits, so 451.99999999999994 truncates to 452 there. Do the same.
const approx = (x) => (Number.isFinite(x) ? +x.toPrecision(15) : x);
const trunc = (x) => Math.trunc(approx(x));
const trunc4 = (x) => Math.trunc(approx(x * 1e4)) / 1e4;

/**
 * Attack bonuses from effective stats (Stats&Gear L22:L30), indexes into PlayerLevels N:V.
 * stats: { vgr, end, vit, att, str, dex, adp, int, fth } after gear, 1..99.
 */
export function attackBonuses(DD, s) {
  const T = DD.bonus, f = Math.floor;
  return {
    str: T[0][s.str], dex: T[1][s.dex], magic: T[2][s.int], lightning: T[3][s.fth],
    fire: T[4][f((s.int + s.fth) / 2)], dark: T[5][Math.min(s.int, s.fth)],
    poison: T[6][f(s.dex * 0.75 + s.adp * 0.25)], bleed: T[7][f(s.dex * 0.75 + s.fth * 0.25)],
    mundane: T[8][Math.min(s.vgr, s.end, s.vit, s.att, s.str, s.dex, s.adp, s.int, s.fth)],
  };
}

/** Flynn's Ring physical AR from carry capacity (Weapons!GC2); 0 without the ring. */
export function flynnBonus(hasRing, capacity) {
  if (!hasRing) return 0;
  const c = capacity;
  return c <= 60 ? 50 : c <= 80 ? 50 - (c - 60) * 2 : c <= 100 ? 10 - (c - 80) * 0.45 : 1;
}

/**
 * AR of one weapon-infusion row.
 * o = {
 *   level,                 // upgrade level used (MeleeAR J)
 *   bonus,                 // attackBonuses()
 *   buff: 0..21,           // index into data.buffs (0 = None); MeleeAR N = buff - 1
 *   buffsOn, broken,       // MeleeAR A2, A3
 *   oath,                  // Sacred Oath (Stats&Gear L1)
 *   flynn,                 // flynnBonus() value (Weapons!GC2)
 *   rob: 0..3,             // Ring of Blades: 0 none, 1 base, 2 +1, 3 +2 (MeleeAR X1)
 *   n: { sorc, lit, king, fire, dark, rat, sanct, blood, shadow }   // counts / flags (MeleeAR AH1, AL2, AQ1, AQ2, AU1, AZ1, AZ2, BE1, BE2)
 * }
 * Returns truncated AR like MeleeAR BM:BS, the untruncated sums like CatalystAR BI:BO, and every term.
 */
export function weaponAR(DD, row, o) {
  const v = row.v, C = DD.col, W = (c) => v[C[c]];
  const S = (c, j) => { const a = row.s[DD.sc[c]]; return a === 0 ? 0 : a[j]; };   // OFFSET(Weapons!c2, M, J)
  const J = o.level, L = W('F'), n = o.n || {}, B = o.bonus;
  const buff = DD.buffs[o.buff || 0], N = (o.buff || 0) - 1;
  const bFlat = buff.flat, bMod = buff.mult, P = buff.element;
  const A2 = !!o.buffsOn, A3 = !!o.broken;
  const Q = W('GN') * (A2 && N === 20 ? 1.6 : 1);
  const BS = W('BS'), BT = W('BT'), BU = W('BU'), GO = W('GO');
  const mx = Math.max(1, BT);
  const t = {};

  // physical
  t.V = A3 ? 0 : (W('AW') === 0 ? 0 : (W('BE') + W('BL') * J) * BS * W('BV'));
  const phScale = (sc, bn) => (L === 10 || W('AW') === 0 ? 0
    : W('AW') === 100 ? S(sc, J) * bn * (1 - BU / mx) * Q : S(sc, J) * bn * Q);
  t.W = phScale('CC', B.str);
  t.X = phScale('CN', B.dex);
  t.Y = L === 9 ? S('FM', J) * Q * B.magic : 0;
  t.Z = L === 10 ? W('FX') * Q * B.mundane : 0;
  t.AA = W('BD') * Q;
  t.AB = o.rob ? W(['FX', 'FY', 'FZ', 'GA'][o.rob]) * Q : 0;
  t.AC = o.oath ? W('GB') * Q : 0;
  t.AD = o.flynn || 0;

  // one element: k = 1 magic, 2 lightning, 3 fire, 4 dark, 5 poison, 6 bleed
  const POST = ['AW', 'AX', 'AY', 'AZ', 'BA', 'BB', 'BC'], BASE_EL = ['AP', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AV'];
  const DMG = ['BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BK'], PER = ['BL', 'BM', 'BN', 'BO', 'BP', 'BQ', 'BR'];
  const INF = ['BV', 'BW', 'BX', 'BY', 'BZ', 'CA', 'CB'], SC = [null, 'CY', 'DJ', 'DU', 'EF', 'EQ', 'FB'];
  const elBonus = [0, B.magic, B.lightning, B.fire, B.dark, B.poison, B.bleed];
  const base = (k) => (A3 ? 0 : (W(POST[k]) === 0 ? 0 : (W(DMG[k]) + W(PER[k]) * J) * BS * W(INF[k])));
  const scal = (k) => (W(POST[k]) === 0 ? 0 : (W(POST[k]) === 200
    ? elBonus[k] * S(SC[k], J) * (W(BASE_EL[k]) * 0.01 + BU)
    : elBonus[k] * S(SC[k], J) * (1 - BU / mx)) * Q);
  // buff: element k gets it when buffs are on and the buff's element is k + 1; ring terms add to the flat part.
  // The sheet divides by BT here (MAX(1, BT) only for bleed). BT is 0 only on rows that cannot take a
  // buff, where the sheet shows #DIV/0!; a tumblebuff puts a buff there anyway, so those rows use
  // MAX(1, BT) like the bleed column and the scaling terms. Wherever the sheet has a number, this is the same.
  const buffTerm = (k, ringFlat, bleed) => {
    if (!(A2 && P === k + 1)) return 0;
    const corr = L === k + 1 ? W(BASE_EL[k]) + GO
      : (W(BASE_EL[k]) === 100 ? 100 - GO / (bleed || BT === 0 ? mx : BT) : 0);
    return bMod * (bFlat + ringFlat + S(SC[k], J) * elBonus[k] + (W(DMG[k]) + W(PER[k]) * J) * BS) + corr * bFlat * 0.01;
  };
  const ring = (k, count, c) => (W(POST[k]) === 0 ? 0 : (count === 0 ? 0 : W(c) * Q));

  t.AE = base(1); t.AF = scal(1); t.AG = buffTerm(1, 30 * (n.sorc || 0)); t.AH = ring(1, n.sorc || 0, 'GD');
  t.AI = base(2); t.AJ = scal(2); t.AK = buffTerm(2, 30 * (n.lit || 0)); t.AL = ring(2, n.lit || 0, 'GE');
  t.AM = base(3); t.AN = scal(3); t.AO = buffTerm(3, 6 * (n.king || 0) + 30 * (n.fire || 0));
  t.AP = ring(3, n.king || 0, 'GG'); t.AQ = ring(3, n.fire || 0, 'GF');
  t.AR = base(4); t.AS = scal(4); t.AT = buffTerm(4, 30 * (n.dark || 0)); t.AU = ring(4, n.dark || 0, 'GH');
  t.AV = base(5); t.AW = scal(5); t.AX = buffTerm(5, 10 * (n.rat || 0) + 10 * (n.sanct || 0)) * 0.2;
  t.AY = ring(5, n.rat || 0, 'GJ'); t.AZ = ring(5, n.sanct || 0, 'GJ');
  t.BA = base(6); t.BB = scal(6); t.BC = buffTerm(6, 10 * (n.blood || 0) + 10 * (n.shadow || 0), true);
  t.BD = (n.blood || 0) === 0 ? 0 : (W('BC') === 0 ? 0 : W('GK') * Q);
  t.BE = (n.shadow || 0) === 0 ? 0
    : (W('BC') === 0 ? 0 : W('GK') * Q) + (0.2 + (S('FB', J) - 0.2) * 0.8) * 0.125 * B.bleed * Q
      + (A3 ? 0 : (W('BK') + W('BR') * J) * BS * 0.1);

  // SUM(range) adds left to right
  const sum = (...ks) => ks.reduce((a, k) => a + t[k], 0);
  const raw = {
    physical: sum('V', 'W', 'X', 'Y', 'Z', 'AA', 'AB', 'AC', 'AD'),
    magic: sum('AE', 'AF', 'AG', 'AH'), lightning: sum('AI', 'AJ', 'AK', 'AL'),
    fire: sum('AM', 'AN', 'AO', 'AP', 'AQ'), dark: sum('AR', 'AS', 'AT', 'AU'),
    poison: sum('AV', 'AW', 'AX', 'AY', 'AZ') * 0.002, bleed: sum('BA', 'BB', 'BC', 'BD', 'BE') * 0.002,
  };
  const ar = {
    physical: trunc(raw.physical), magic: trunc(raw.magic), lightning: trunc(raw.lightning),
    fire: trunc(raw.fire), dark: trunc(raw.dark),
    poison: trunc4(sum('AV', 'AW', 'AX', 'AY', 'AZ') * 0.002), bleed: trunc4(sum('BA', 'BB', 'BC', 'BD', 'BE') * 0.002),
  };
  ar.total = ar.physical + ar.magic + ar.lightning + ar.fire + ar.dark;
  // Scaling: the share of each attack bonus this weapon adds at this upgrade (the factor the sheet's scaling
  // terms multiply the bonus by, split penalty and multipliers included). 0 = no scaling from it. For display
  // only: the terms above keep the sheet's own order of operations.
  const phF = W('AW') === 100 ? 1 - BU / mx : 1;
  const elF = (k) => (W(POST[k]) === 0 ? 0 : W(POST[k]) === 200 ? S(SC[k], J) * (W(BASE_EL[k]) * 0.01 + BU) : S(SC[k], J) * (1 - BU / mx)) * Q;
  const scaling = {
    str: L === 10 || W('AW') === 0 ? 0 : S('CC', J) * phF * Q, dex: L === 10 || W('AW') === 0 ? 0 : S('CN', J) * phF * Q,
    int: L === 9 ? S('FM', J) * Q : 0, mundane: L === 10 ? W('FX') * Q : 0,
    magic: elF(1), lightning: elF(2), fire: elF(3), dark: elF(4), poison: elF(5), bleed: elF(6),
  };
  return { ar, raw, terms: t, scaling };
}

/** The weapon's row for an infusion and the facts shown with it (weight, requirements, buffability). */
export function weaponInfo(DD, row) {
  const v = row.v, C = DD.col, W = (c) => v[C[c]];
  return {
    infusion: INFUSIONS[W('F') - 1], maxLevel: W('I'), weight: W('N'), durability: W('O'),
    req: { str: W('AA'), dex: W('AB'), int: W('AC'), fth: W('AD') },
    poiseDamage: { pve: W('X'), pvp: W('Y') }, posture: W('Z'), counter: W('Q'),
    resin: row.buff[0], spellBuff: row.buff[1],
  };
}

/**
 * Whether a buff can go on this row without the tumblebuff glitch (MeleeAR O: Weapons AE resins /
 * AF spells, picked by Buffs!E). Weapon self-buffs (Defender / Watcher Greatsword, Possessed Armor
 * Sword, Bewitched Alonne Sword) point at the sheet's "N/A" column AG: each goes on its own weapon,
 * and on any other weapon only by tumblebuff.
 */
export const BUFF_TYPES = ['resin', 'spell', 'weapon'];
export function canBuff(DD, row, buffIndex) {
  if (!buffIndex) return true;
  const b = DD.buffs[buffIndex];
  return b.type === 2 ? row.weapon === b.name : !!row.buff[b.type];
}

/**
 * Whether a buff can go on this row at all, with the tumblebuff glitch if need be: spell buffs and weapon
 * self-buffs can be tumblebuffed onto any weapon; resins (type 0) cannot, so they only go where canBuff allows.
 */
export function canTumble(DD, row, buffIndex) {
  return canBuff(DD, row, buffIndex) || DD.buffs[buffIndex].type !== 0;
}

// ---------------------------------------------------------------------------------------------
// From an app build to weaponAR's options. The stat chain is the app's character sheet
// (computeCharacter), which matches the spreadsheet's Stats&Gear except where port/DAMAGE.md says.

export const BALMS = { 'Old Growth Balm': 'str', 'Vine Balm': 'dex', 'Blackweed Balm': 'int', 'Goldenfruit Balm': 'fth' };
const STAT_KEYS = ['vgr', 'end', 'vit', 'att', 'str', 'dex', 'adp', 'int', 'fth'];

/**
 * ch: computeCharacter(D, build); build: the app build.
 * opts: { balm: name|null, oath: bool, broken: bool }
 * Returns { stats, bonus, flynn, rob, n, oath, broken } (everything weaponAR needs but the weapon, level and buff).
 */
export function damageContext(DD, ch, build, opts = {}) {
  const stats = Object.fromEntries(STAT_KEYS.map((s) => [s, ch.totals[s]]));
  const balm = BALMS[opts.balm];   // one balm at a time: they do not stack (Items!D70:G70)
  if (balm) stats[balm] = Math.max(1, Math.min(99, stats[balm] + 5));
  const rings = build.rings || [];
  const cnt = (name) => rings.filter((r) => r === name).length;
  // MeleeAR X1: IFS over COUNTIF(...)=1, base ring first
  const rob = cnt('Ring of Blades') === 1 ? 1 : cnt('Ring of Blades+1') === 1 ? 2 : cnt('Ring of Blades+2') === 1 ? 3 : 0;
  const arms = build.armor && build.armor.arms;
  const n = {
    sorc: cnt('Sorcery Clutch Ring'), lit: cnt('Lightning Clutch Ring'), king: cnt("King's Ring"),
    fire: cnt('Fire Clutch Ring'), dark: cnt('Dark Clutch Ring'), rat: cnt('Crest of the Rat'), blood: cnt('Crest of Blood'),
    sanct: arms === 'Sanctum Soldier Gauntlet' ? 1 : 0, shadow: arms === 'Shadow Gauntlets' ? 1 : 0,   // MeleeAR AZ2, BE2
  };
  return {
    stats, bonus: attackBonuses(DD, stats), capacity: ch.equipLoad,
    flynn: flynnBonus(rings.includes("Flynn's Ring"), ch.equipLoad), rob, n, oath: !!opts.oath, broken: !!opts.broken,
  };
}

/** The level MeleeAR J uses: the typed level, capped at the weapon's maximum (or the maximum with "Apply Max Upgrade"). */
export const levelUsed = (DD, row, level, max = false) => {
  const m = weaponInfo(DD, row).maxLevel;
  return max ? m : Math.max(0, Math.min(m, level | 0));
};

/** Requirement check as MeleeAR R:U shows it: 'ok', 'two-hand' (STR >= floor(req / 2)), or 'unmet'. */
export function requirementStatus(DD, row, stats) {
  const r = weaponInfo(DD, row).req;
  const out = {
    str: r.str <= stats.str ? 'ok' : stats.str >= Math.floor(r.str * 0.5) ? 'two-hand' : 'unmet',
    dex: stats.dex >= r.dex ? 'ok' : 'unmet', int: stats.int >= r.int ? 'ok' : 'unmet', fth: stats.fth >= r.fth ? 'ok' : 'unmet',
  };
  return { req: r, status: out };
}

/** Bows and greatbows fire arrows. Crossbows fire bolts, which the wiki's Flynn's Ring note does not name. */
export const ARROW_CATS = new Set(['Bow', 'Greatbow']);

/**
 * Flynn's Ring correction (not in the sheet). darksouls2.wiki.gg: "This ring will show an increase to
 * the AR, but not increase the actual damage dealt of arrows or any form of critical damage."
 * The AR keeps the bonus, as the sheet and the game menu show it. Returns null without the ring,
 * else the AR with the bonus taken out and whether the weapon fires arrows. Crossbows get no
 * correction: bolts are not named, and they make no critical attacks.
 */
export function flynnCorrection(DD, weaponName, row, ctx, level, buff = 0) {
  if (!ctx.flynn) return null;
  const w = DD.weapons.get(weaponName);
  if (w && w.cat === 'Crossbow') return null;
  const without = arFor(DD, row, { ...ctx, flynn: 0 }, level, buff);
  return { bonus: ctx.flynn, arrows: !!w && ARROW_CATS.has(w.cat), ar: without.ar };
}

/** AR of a weapon row for a damageContext; buff 0 = none. */
export function arFor(DD, row, ctx, level, buff = 0) {
  return weaponAR(DD, row, { level, bonus: ctx.bonus, buff, buffsOn: buff > 0, broken: ctx.broken, oath: ctx.oath, flynn: ctx.flynn, rob: ctx.rob, n: ctx.n });
}

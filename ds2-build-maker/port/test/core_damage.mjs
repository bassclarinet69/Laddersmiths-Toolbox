// Damage engine vs the original spreadsheet (Dark Souls 2 Damage Calculator v2.44), recalculated
// in LibreOffice by port/test/oracle/. Two parts:
//   ar:    40 random setups x 168 weapon rows. The sheet's own effective stats and ring counts go in;
//          every term (MeleeAR V:BE) and every output (BM:BS, CatalystAR / BowAR BI:BO) must match exactly.
//   chain: 400 random builds with slot-correct armor, offhand and balm. The app's character sheet
//          goes in (computeCharacter + damageContext); effective stats, carry capacity, Flynn's Ring and the
//          AR of 4 weapons each must match, except builds with the differences port/DAMAGE.md lists.
//   node test/core_damage.mjs
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const C = new URL('../core/', import.meta.url).href;
const E = await import(C + 'damage.js');
const { loadData, FIXES_ALL, STATS } = await import(C + 'data.js');
const { computeCharacter } = await import(C + 'character.js');
const root = new URL('../../', import.meta.url);
const DD = E.loadDamage(JSON.parse(readFileSync(new URL('data/ds2_damage.json', root))));
const D = loadData(JSON.parse(readFileSync(new URL('data/ds2_data.json', root))), FIXES_ALL);
const FX = JSON.parse(gunzipSync(readFileSync(new URL('fixtures/damage_sheet.json.gz', import.meta.url))));
const KEYS = ['physical', 'magic', 'lightning', 'fire', 'dark', 'poison', 'bleed'];
const near = (a, b) => a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const buffIdx = (name) => DD.buffs.findIndex((b) => b.name === name);
let fails = 0; const say = (...a) => { if (++fails <= 15) console.log('FAIL', ...a.map((x) => JSON.stringify(x))); };

function checkRows(cs, kind, opts) {
  let n = 0;
  for (const [[wn, inf, lv, bf], J, terms, outs] of cs.rows[kind]) {
    const row = DD.weapons.get(wn).rows.get(inf), buff = buffIdx(bf);
    if (E.levelUsed(DD, row, lv, cs.flags.maxUp) !== J) say('level', wn, inf, lv, J);
    // A buff on a weapon that cannot take it divides by zero in the sheet (#DIV/0!); the app never offers it.
    if (outs.some((o) => o === null)) { if (E.canBuff(DD, row, buff)) say('sheet error on a buffable row', wn, inf, bf); continue; }
    const res = E.weaponAR(DD, row, { level: J, bonus: opts.bonus, buff, buffsOn: cs.flags.buffsOn, broken: cs.flags.broken, oath: cs.flags.oath, flynn: opts.flynn, rob: opts.rob, n: opts.n });
    FX.terms.forEach((t, i) => { if (!near(res.terms[t], terms[i])) say('term', kind, wn, inf, J, bf, t, res.terms[t], terms[i]); });
    KEYS.forEach((k, i) => {
      if (kind === 'melee' ? res.ar[k] !== outs[i] : !near(res.raw[k], outs[i])) say('out', kind, wn, inf, J, bf, k, kind === 'melee' ? res.ar[k] : res.raw[k], outs[i]);
    });
    n++;
  }
  return n;
}

// part 1: the sheet's own inputs
let rowsAr = 0;
for (const cs of FX.ar) {
  const [vgr, end, vit, att, str, dex, adp, int, fth] = cs.E, h = cs.hdr;
  const bonus = E.attackBonuses(DD, { vgr, end, vit, att, str, dex, adp, int, fth });
  const want = [h.V2, h.W2, h.AF2, h.AJ2, h.AN2, h.AS2, h.AW2, h.BB2, h.AC2];
  const got = [bonus.str, bonus.dex, bonus.magic, bonus.lightning, bonus.fire, bonus.dark, bonus.poison, bonus.bleed, bonus.mundane];
  if (want.some((w, i) => w !== got[i])) say('attack bonuses', want, got);
  if (!near(E.flynnBonus(cs.rings.includes("Flynn's Ring"), cs.cap), cs.GC2)) say('flynn', cs.cap, cs.GC2);
  const n = { sorc: h.AH1, lit: h.AL2, king: h.AQ1, fire: h.AQ2, dark: h.AU1, rat: h.AZ1, sanct: h.AZ2, blood: h.BE1, shadow: h.BE2 };
  for (const kind of ['melee', 'cat', 'bow']) rowsAr += checkRows(cs, kind, { bonus, flynn: cs.GC2, rob: h.X1, n });
}

// part 2: the app's stat chain
const SHEET_DATA_ERRORS = ['Crown of the Sunken King', 'Desert Sorceress Hood', 'Insolent Helm', "Prisoner's Hood", "Prisoner's Tatters"];
const known = (cs) => cs.rings.includes('Ring of the Embedded') || cs.armor.some((a) => SHEET_DATA_ERRORS.includes(a))
  || new Set(cs.rings.filter(Boolean)).size !== cs.rings.filter(Boolean).length;
let builds = 0, rowsChain = 0;
for (const cs of FX.chain) {
  if (known(cs)) continue;
  const nm = (x) => x || 'None';
  const build = { class: D.classes[0], stats: Object.fromEntries(STATS.map((s, i) => [s, cs.stats[i]])),
    armor: { helm: nm(cs.armor[0]), chest: nm(cs.armor[1]), arms: nm(cs.armor[2]), legs: nm(cs.armor[3]) },
    armorLevel: { helm: 10, chest: 10, arms: 10, legs: 10 }, rings: cs.rings.map(nm), weapons: [nm(cs.offhand), 'None', 'None', 'None'] };
  const ch = computeCharacter(D, build);
  const ctx = E.damageContext(DD, ch, build, { balm: cs.consumable, oath: cs.flags.oath, broken: cs.flags.broken });
  STATS.forEach((s, i) => { if (ctx.stats[s] !== cs.E[i]) say('stat', s, build, ctx.stats[s], cs.E[i]); });
  if (!near(ctx.capacity, cs.cap)) say('capacity', build.rings, ctx.capacity, cs.cap);
  if (!near(ctx.flynn, cs.GC2)) say('flynn', ctx.flynn, cs.GC2);
  const h = cs.hdr;
  const mine = [ctx.rob, ctx.n.sorc, ctx.n.lit, ctx.n.king, ctx.n.fire, ctx.n.dark, ctx.n.rat, ctx.n.sanct, ctx.n.blood, ctx.n.shadow];
  const theirs = [h.X1, h.AH1, h.AL2, h.AQ1, h.AQ2, h.AU1, h.AZ1, h.AZ2, h.BE1, h.BE2];
  if (mine.some((m, i) => m !== theirs[i])) say('ring effects', build.rings, build.armor.arms, mine, theirs);
  rowsChain += checkRows(cs, 'melee', ctx);
  builds++;
}
// Flynn's Ring correction: the AR without the ring's term, flagged for ranged weapons only
{
  const ctx = { bonus: E.attackBonuses(DD, { vgr: 10, end: 10, vit: 10, att: 10, str: 20, dex: 20, adp: 10, int: 10, fth: 10 }), flynn: 50, rob: 0, n: {}, oath: false, broken: false };
  for (const [name, arrows] of [['Composite Bow', true], ['Dragonslayer Greatbow', true], ['Broadsword', false]]) {
    const row = DD.weapons.get(name).rows.get('Base'), fc = E.flynnCorrection(DD, name, row, ctx, 5);
    const full = E.arFor(DD, row, ctx, 5), none = E.arFor(DD, row, { ...ctx, flynn: 0 }, 5);
    if (fc.arrows !== arrows || fc.ar.physical !== none.ar.physical || full.ar.physical - none.ar.physical !== 50) say('flynn correction', name, fc, full.ar);
  }
  if (E.flynnCorrection(DD, 'Heavy Crossbow', DD.weapons.get('Heavy Crossbow').rows.get('Base'), ctx, 5) !== null) say('flynn correction on a crossbow');
  if (E.flynnCorrection(DD, 'Broadsword', DD.weapons.get('Broadsword').rows.get('Base'), { ...ctx, flynn: 0 }, 5) !== null) say('flynn correction without ring');
}
// buff restrictions: a self-buff goes on its own weapon only (elsewhere by tumblebuff); spells follow Weapons!AF
{
  const self = DD.buffs.map((b, i) => [b, i]).filter(([b]) => b.type === 2 && b.name !== 'None');
  if (self.length !== 4) say('self-buffs', self.map(([b]) => b.name));
  for (const w of DD.weapons.values()) for (const row of w.rows.values()) for (const [b, i] of self)
    if (E.canBuff(DD, row, i) !== (w.name === b.name)) say('self-buff', w.name, row.inf, b.name, E.canBuff(DD, row, i));
  const mlgs = DD.weapons.get('Moonlight Greatsword').rows.get('Base');
  // tumblebuff: spells and self-buffs go on anything, resins only where they go anyway
  for (const w of DD.weapons.values()) for (const row of w.rows.values()) DD.buffs.forEach((b, i) => {
    if (!i) return;
    if (E.canTumble(DD, row, i) !== (b.type !== 0 || E.canBuff(DD, row, i))) say('tumble', w.name, row.inf, b.name);
  });
  if (E.canBuff(DD, mlgs, DD.buffs.findIndex((b) => b.name === 'Great Magic Weapon'))) say('spell on Moonlight Greatsword without tumblebuff');
}
console.log(`sheet inputs: ${rowsAr} weapon rows; app chain: ${builds} builds, ${rowsChain} weapon rows; ${fails} mismatches`);
process.exitCode = fails ? 1 : 0;

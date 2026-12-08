// Game data access for the clean core. Framework-free: takes the parsed
// data/ds2_data.json object (fetch or import it however the host app likes).
//
// fixes: a Set of CORRECTIONS.md numbers to apply. The empty set reproduces the
// original program's data exactly; FIXES_ALL is what the app ships with.

export const SLOTS = ['helm', 'chest', 'arms', 'legs'];
export const TABLE = { helm: 'helms', chest: 'chests', arms: 'arms', legs: 'legs' };
export const STATS = ['vgr', 'end', 'vit', 'att', 'str', 'dex', 'adp', 'int', 'fth'];
export const FIXES_ALL = new Set([1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 27]);

const clone = (x) => JSON.parse(JSON.stringify(x));
const col = (t, name) => { const k = t.columns.indexOf(name); if (k < 0) throw new Error(`no column ${name}`); return k; };

// Data corrections listed in CORRECTIONS.md (each keyed by its issue number).
function applyDataFixes(d, fixes) {
  const row = (part, name) => d.items[part].rows.find((r) => r && r[0] === name);
  const orow = (part, name) => d.optimizer_tables[part].rows.find((r) => r && String(r[0]).startsWith(name + '+') || r[0] === name);
  const set = (part, name, c, v) => { row(part, name)[col(d.items[part], c)] = v; };
  if (fixes.has(14)) {           // Pharros Mask: optimizer table includes Wet (+100 fire, -100 lightning)
    const r = orow('helms', 'Pharros Mask'); r[13] += 100; r[14] -= 100;
  }
  if (fixes.has(16)) {           // petrify/curse: columns hold +0/10 and +max/10
    for (const part of Object.values(TABLE)) {
      const t = d.items[part]; const up = col(t, 'upgrade_type');
      for (const r of t.rows.slice(1)) {
        for (const [b, p] of [['def_petrify', 'def_petrify_per_level'], ['def_curse', 'def_curse_per_level']]) {
          const base = r[col(t, b)] * 10, max = r[col(t, p)] * 10, cap = r[up];
          r[col(t, b)] = Math.round(base * 1e6) / 1e6;
          r[col(t, p)] = cap ? Math.round(((max - base) / cap) * 1e6) / 1e6 : 0;
        }
      }
    }
  }
  if (fixes.has(18)) {           // Desert Sorceress Hood +3 INT
    set('helms', 'Desert Sorceress Hood', 'bonus_int', 3);
    d.optimizer_tables.helms.rows.find((r) => String(r[0]).startsWith('Desert Sorceress Hood'))[6] = 3;
  }
  if (fixes.has(20)) {           // Insolent Helm +2 FTH
    set('helms', 'Insolent Helm', 'bonus_fth', 2);
    d.optimizer_tables.helms.rows.find((r) => String(r[0]).startsWith('Insolent Helm'))[7] = 2;
  }
  if (fixes.has(21)) {           // Black Witch Veil INT requirement 20
    set('helms', 'Black Witch Veil', 'req_int', 20);
    d.optimizer_tables.helms.rows.find((r) => String(r[0]).startsWith('Black Witch Veil'))[23] = 20;
  }
  if (fixes.has(22)) set('helms', 'Traveling Merchant Hat', 'item_discovery', 25);
}

// Name -> row index. The original's helm map sends Rampart Golem Helm to row 78 (#13).
function indexOf(d, part, fixes) {
  const m = new Map(d.items[part].rows.map((r, k) => [String(r[0]), k]));
  if (!fixes.has(13)) for (const x of (d.index_map_mismatches || {})[part] || []) m.set(x.name, x.index_map_gives);
  return m;
}

export function loadData(json, fixes = FIXES_ALL) {
  const d = clone(json);
  applyDataFixes(d, fixes);
  const it = d.items;
  const I = {};
  for (const part of ['helms', 'chests', 'arms', 'legs', 'rings', 'weapons']) {
    I[part] = Object.fromEntries(it[part].columns.map((c, k) => [c, k]));
  }
  return {
    raw: d, fixes, curves: d.curves, items: it, opt: d.optimizer_tables, col: I,
    classes: d.classes.names, classMins: d.classes.min_stats, optimizeOptions: d.optimize_options,
    index: Object.fromEntries(['helms', 'chests', 'arms', 'legs', 'rings', 'weapons'].map((p) => [p, indexOf(d, p, fixes)])),
    names: Object.fromEntries(['helms', 'chests', 'arms', 'legs', 'rings', 'weapons'].map((p) => [p, it[p].rows.map((r) => String(r[0]))])),
  };
}

// Starting stats for a class (stat order as STATS).
export function classMinimums(D, cls) {
  const k = D.classes.indexOf(cls);
  const m = D.classMins;
  return { vgr: m.vigor[k], end: m.endurance[k], vit: m.vitality[k], att: m.attunement[k], str: m.strength[k],
    dex: m.dexterity[k], adp: m.adaptability[k], int: m.intelligence[k], fth: m.faith[k] };
}

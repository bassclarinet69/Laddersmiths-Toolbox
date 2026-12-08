// Item catalog shared by every tab: icons, one-line summaries, search, sorting, and the
// item detail sheet. Other modules (damage calculator, frame data) add tabs to the detail
// sheet with registerDetailTab() instead of building their own item views.
import { h, icon, sheet } from './dom.js';

export const KINDS = {
  helms: { label: 'Head', glyph: 'helm', file: (id) => `HQ_HD_IC_00${id}.png` },
  chests: { label: 'Chest', glyph: 'chest', file: (id) => `HQ_BD_IC_00${id}.png` },
  arms: { label: 'Arms', glyph: 'arms', file: (id) => `AM_IC_00${id}.png` },
  legs: { label: 'Legs', glyph: 'legs', file: (id) => `HQ_LG_IC_00${id}.png` },
  rings: { label: 'Ring', glyph: 'ring', file: (id) => `AS_IC_00${id}.png` },
  weapons: { label: 'Weapon', glyph: 'weapon', file: (id) => `HQ_WP_IC_${id}.png` },
};
export const ICON_DIR = 'Assets/Icons/Items/';
export const THUMB_DIR = 'Assets/Icons/Thumbs/';   // made by tools/make_thumbs.py
export const STAT_ICON_DIR = 'Assets/Icons/Stats/';
export const ARMOR_KINDS = ['helms', 'chests', 'arms', 'legs'];

let D = null, ATLAS = null;
/** atlas: optional sprite-sheet index from tools/build_web.py (Assets/Icons/atlas.json). */
export function initCatalog(data, atlas = null) { D = data; ATLAS = atlas; }
export const row = (kind, name) => D.items[kind].rows[D.index[kind].get(String(name))];
const c = (kind, name) => D.col[kind][name];
export const isNone = (name) => !name || name === 'None';

// ---------- icons ----------
const failed = new Set();
export function itemIcon(kind, name, size = 44) {
  const box = h('span.ico', { style: { '--s': size + 'px' } });
  if (isNone(name)) { box.classList.add('empty'); box.append(icon(KINDS[kind].glyph)); return box; }
  const r = row(kind, name), id = r && r[r.length - 1];
  const a = ATLAS && ATLAS[kind], k = a ? a.map[String(id)] : undefined;
  if (k !== undefined) {   // bundled build: one sprite sheet per kind
    const s = size - 2;    // inside the 1px border
    box.append(h('span.sprite', { style: { width: s + 'px', height: s + 'px', backgroundImage: `url("${a.file}")`,
      backgroundSize: `${a.cols * s}px ${a.rows * s}px`, backgroundPosition: `-${(k % a.cols) * s}px -${Math.floor(k / a.cols) * s}px` } }));
    return box;
  }
  const file = id && id !== '000' ? KINDS[kind].file(id) : null;
  // trimmed square thumbnail first, then the original art, then a glyph
  const urls = file ? [THUMB_DIR + file.replace(/\.png$/, '.webp'), ICON_DIR + file].filter((u) => !failed.has(u)) : [];
  if (!urls.length) { box.append(icon(KINDS[kind].glyph)); return box; }
  const img = h('img', { alt: '', loading: 'lazy', decoding: 'async' });
  const tryNext = () => {
    const u = urls.shift();
    if (!u) { img.replaceWith(icon(KINDS[kind].glyph)); return; }
    img.className = u.startsWith(THUMB_DIR) ? 'thumb' : 'full';
    img.src = u;
  };
  img.addEventListener('error', () => { failed.add(img.getAttribute('src')); tryNext(); });
  tryNext();
  box.append(img);
  return box;
}

// ---------- numbers ----------
const r1 = (v) => (Math.round(v * 10) / 10).toString();
const cap = (kind, r) => r[c(kind, 'upgrade_type')] || 0;
/** Armor defense at an upgrade level (0..cap), as the Gear tab computes it. */
export function armorDef(kind, r, key, level) {
  return r[c(kind, `def_${key}`)] + level * r[c(kind, `def_${key}_per_level`)];
}
export function armorSummary(kind, name) {
  const r = row(kind, name), L = cap(kind, r);
  const phys = (armorDef(kind, r, 'strike', L) + armorDef(kind, r, 'slash', L) + armorDef(kind, r, 'thrust', L)) / 3;
  const elem = ['magic', 'fire', 'lightning', 'dark'].reduce((t, k) => t + armorDef(kind, r, k, L), 0) / 4;
  return { weight: r[c(kind, 'weight')], poise: r[c(kind, 'poise')], phys, elem, cap: L };
}

const BONUS = [['vgr', 'VGR'], ['end', 'END'], ['vit', 'VIT'], ['str', 'STR'], ['dex', 'DEX'], ['adp', 'ADP'], ['int', 'INT'], ['fth', 'FTH']];
function bonusText(kind, r) {
  return BONUS.map(([k, l]) => { const v = r[c(kind, `bonus_${k}`)] || 0; return v ? `${l} ${v > 0 ? '+' : ''}${v}` : null; }).filter(Boolean);
}
const reqText = (kind, r) => ['str', 'dex', 'int', 'fth'].map((k) => r[c(kind, `req_${k}`)] || 0);

/** One line under the item name in lists. */
export function metaLine(kind, name) {
  if (isNone(name)) return 'Remove the item from this slot';
  const r = row(kind, name);
  if (ARMOR_KINDS.includes(kind)) {
    const s = armorSummary(kind, name);
    return `${r1(s.weight)} wt · ${r1(s.poise)} poise · ${Math.round(s.phys)} phys · ${Math.round(s.elem)} elem`;
  }
  if (kind === 'rings') { const e = String(r[c(kind, 'effect')] || ''); return e && e !== '-' ? e : `${r1(r[c(kind, 'weight')])} wt`; }
  const req = reqText(kind, r);
  return `${r1(r[c(kind, 'weight')])} wt · ${req.join(' / ')} req`;
}
export const effectText = (kind, name) => { if (isNone(name)) return ''; const e = String(row(kind, name)[c(kind, 'effect')] || ''); return e === '-' ? '' : e; };

// ---------- search & sort ----------
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '');
/** Higher is better; -1 = no match. Exact substring beats word starts beats subsequence. */
export function matchScore(query, text) {
  const q = norm(query).trim(), t = norm(text);
  if (!q) return 0;
  const i = t.indexOf(q);
  if (i === 0) return 1000 - t.length;
  if (i > 0) return (/[\s(+-]/.test(t[i - 1]) ? 800 : 600) - i;
  const words = q.split(/\s+/);
  if (words.length > 1 && words.every((w) => t.includes(w))) return 400;
  let j = 0, gaps = 0, last = -1;
  for (let k = 0; k < t.length && j < q.length; k++) if (t[k] === q[j]) { if (last >= 0) gaps += k - last - 1; last = k; j++; }
  return j === q.length ? Math.max(1, 200 - gaps * 4) : -1;
}
export const SORTS = {
  armor: [
    { id: 'name', label: 'Name' }, { id: 'weight', label: 'Lightest', key: (s) => s.weight },
    { id: 'poise', label: 'Poise', key: (s) => -s.poise }, { id: 'phys', label: 'Physical', key: (s) => -s.phys },
    { id: 'elem', label: 'Elemental', key: (s) => -s.elem }, { id: 'eff', label: 'Phys / wt', key: (s) => -(s.phys / Math.max(s.weight, 0.1)) },
  ],
  other: [{ id: 'name', label: 'Name' }, { id: 'weight', label: 'Lightest' }],
};
export function listItems(kind, { query = '', sort = 'name' } = {}) {
  const names = D.names[kind].filter((n, i) => i > 0 && n && n !== 'None');
  const unique = [...new Set(names)];
  let items = unique.map((name) => ({ name, score: query ? Math.max(matchScore(query, name), matchScore(query, effectText(kind, name)) - 300) : 0 }));
  if (query) items = items.filter((x) => x.score >= 0).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  else if (sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
  else if (ARMOR_KINDS.includes(kind)) {
    const s = SORTS.armor.find((x) => x.id === sort);
    items = items.map((x) => ({ ...x, k: s.key(armorSummary(kind, x.name)) })).sort((a, b) => a.k - b.k || a.name.localeCompare(b.name));
  } else items = items.map((x) => ({ ...x, k: row(kind, x.name)[c(kind, 'weight')] })).sort((a, b) => a.k - b.k || a.name.localeCompare(b.name));
  return items.map((x) => x.name);
}

// ---------- detail sheet ----------
const detailTabs = { helms: [], chests: [], arms: [], legs: [], rings: [], weapons: [] };
/**
 * Add a tab to an item kind's detail sheet.
 * tab = { id, label, order, render(ctx) -> Node }, ctx = { kind, name, row, data }
 * The frame-data module registers { id: 'frames', label: 'Frame data' } for weapons.
 */
export function registerDetailTab(kind, tab) {
  const list = detailTabs[kind]; const i = list.findIndex((t) => t.id === tab.id);
  if (i >= 0) list[i] = tab; else list.push(tab);
  list.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
}
export function openDetail(kind, name, { tab, actions } = {}) {
  const tabs = detailTabs[kind];
  const s = sheet({ title: KINDS[kind].label, tall: false, foot: actions || null });
  let current = tab && tabs.some((t) => t.id === tab) ? tab : tabs[0].id;
  const tabBar = h('div.tabs', { role: 'tablist' });
  const panel = h('div', { role: 'tabpanel' });
  const ctx = { kind, name, row: row(kind, name), data: D };
  function show() {
    tabBar.replaceChildren(...tabs.map((t) => h('button', { role: 'tab', 'aria-selected': String(t.id === current), onclick: () => { current = t.id; show(); } }, t.label)));
    panel.replaceChildren(tabs.find((t) => t.id === current).render(ctx));
  }
  s.body.append(h('div.detail-hero', itemIcon(kind, name, 72), h('div.grow', h('div.slot-name', { style: { fontSize: '18px' } }, name),
    h('div.small.muted', metaLine(kind, name)))), tabs.length > 1 ? tabBar : null, panel);
  show();
  return s;
}

// Built-in "Stats" tab for every kind.
function kv(pairs) { return h('dl.kv', pairs.filter(Boolean).flatMap(([k, v]) => [h('dt', k), h('dd', v)])); }
const DEF_KEYS = [['strike', 'Strike', 'phys'], ['slash', 'Slash', 'phys'], ['thrust', 'Thrust', 'phys'], ['magic', 'Magic', 'magic'], ['fire', 'Fire', 'fire'],
  ['lightning', 'Lightning', 'lightning'], ['dark', 'Dark', 'dark'], ['poison', 'Poison', 'poison'], ['bleed', 'Bleed', 'bleed'], ['petrify', 'Petrify', 'petrify'], ['curse', 'Curse', 'curse']];
function statsTab({ kind, name, row: r }) {
  if (isNone(name)) return h('p.muted', 'Empty slot.');
  const wrap = h('div');
  const eff = effectText(kind, name);
  if (eff) wrap.append(h('p', { style: { margin: '0 0 14px' } }, eff));
  const bonuses = bonusText(kind, r);
  if (ARMOR_KINDS.includes(kind)) {
    const L = cap(kind, r);
    wrap.append(h('table.delta-table', h('tbody',
      h('tr', h('td.muted.small', 'Defense'), h('td.muted.small', '+0'), h('td.muted.small', `+${L}`)),
      DEF_KEYS.map(([k, l, col]) => h('tr', h('td', h('span.row', h('i.dot', { style: { '--c': `var(--${col})` } }), l)),
        h('td', Math.round(armorDef(kind, r, k, 0))), h('td', Math.round(armorDef(kind, r, k, L))))))));
    const req = reqText(kind, r);
    wrap.append(h('div', { style: { height: '14px' } }), kv([
      ['Weight', r1(r[c(kind, 'weight')])], ['Poise', r1(r[c(kind, 'poise')])], ['Max upgrade', `+${L}`],
      req.some(Boolean) && ['Requires', `STR ${req[0]} · DEX ${req[1]} · INT ${req[2]} · FTH ${req[3]}`],
      bonuses.length && ['Bonuses', bonuses.join(', ')],
      r[c(kind, 'item_discovery')] && ['Item discovery', `+${r[c(kind, 'item_discovery')]}`],
      r[c(kind, 'equip_load_mult')] !== 1 && ['Equip load', `×${r[c(kind, 'equip_load_mult')]}`],
    ]));
  } else if (kind === 'rings') {
    const defs = [['def_physical_flat', 'Physical'], ['def_magic', 'Magic'], ['def_fire', 'Fire'], ['def_lightning', 'Lightning'], ['def_dark', 'Dark'],
      ['def_poison', 'Poison'], ['def_bleed', 'Bleed'], ['def_petrify', 'Petrify'], ['def_curse', 'Curse']]
      .map(([k, l]) => (r[c(kind, k)] ? [l, (r[c(kind, k)] > 0 ? '+' : '') + r[c(kind, k)]] : null));
    const mult = [['hp_mult', 'HP'], ['equip_load_mult', 'Equip load'], ['stamina_mult', 'Stamina'], ['cast_speed_mult', 'Cast speed']]
      .map(([k, l]) => (r[c(kind, k)] !== 1 ? [l, `×${r[c(kind, k)]}`] : null));
    wrap.append(kv([['Weight', r1(r[c(kind, 'weight')])], bonuses.length && ['Bonuses', bonuses.join(', ')], ...defs, ...mult,
      r[c(kind, 'poise')] && ['Poise', `+${r[c(kind, 'poise')]}`], r[c(kind, 'spell_slots')] && ['Spell slots', `+${r[c(kind, 'spell_slots')]}`]]));
  } else {
    const req = reqText(kind, r);
    const defs = [['def_magic', 'Magic'], ['def_fire', 'Fire'], ['def_lightning', 'Lightning'], ['def_dark', 'Dark'], ['def_poison', 'Poison'],
      ['def_bleed_petrify_curse', 'Bleed / petrify / curse']].map(([k, l]) => (r[c(kind, k)] ? [l + ' def', (r[c(kind, k)] > 0 ? '+' : '') + r[c(kind, k)]] : null));
    wrap.append(kv([['Weight', r1(r[c(kind, 'weight')])], ['Requires', `STR ${req[0]} · DEX ${req[1]} · INT ${req[2]} · FTH ${req[3]}`],
      ['Two-handed STR', String(Math.trunc(req[0] * 0.5))], bonuses.length && ['Bonuses', bonuses.join(', ')], ...defs]));
  }
  return wrap;
}
for (const k of Object.keys(detailTabs)) registerDetailTab(k, { id: 'stats', label: 'Stats', order: 0, render: statsTab });

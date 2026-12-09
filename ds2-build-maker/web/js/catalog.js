// Item catalog shared by every tab: icons, one-line summaries, search, sorting, and the
// item detail sheet. Other modules (damage calculator, frame data) add tabs to the detail
// sheet with registerDetailTab() instead of building their own item views.
import { sico, SICON_DIR } from './sicons.js';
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
export function itemIcon(kind, name, size = 44, hand = 'right') {
  const box = h('span.ico', { style: { '--s': size + 'px' } });
  if (isNone(name)) {   // empty slots show the game's equipment menu tiles, which fill the box
    const art = { weapons: hand === 'left' ? 'Offhand_Empty' : 'Weapon_Empty', rings: 'Ring_Empty',
      helms: 'Head_Empty', chests: 'Chest_Empty', arms: 'Arms_Empty', legs: 'Legs_Empty' }[kind];
    box.classList.add(art ? 'empty-tile' : 'empty');
    box.append(art ? h('img.full', { src: `${SICON_DIR}${art}.png`, alt: '', decoding: 'async', draggable: false }) : icon(KINDS[kind].glyph));
    return box;
  }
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
const PHYS = [['strike', 'Strike'], ['slash', 'Slash'], ['thrust', 'Thrust']];
const ELEMS = [['magic', 'Magic'], ['fire', 'Fire'], ['lightning', 'Lightning'], ['dark', 'Dark']];
/** An armor piece's weight, poise and every defense at an upgrade level (default: its max). */
export function armorStats(kind, name, level) {
  const r = row(kind, name), max = cap(kind, r), L = level == null ? max : Math.max(0, Math.min(level, max));
  const out = { weight: r[c(kind, 'weight')], poise: r[c(kind, 'poise')], level: L, cap: max };
  for (const [k] of [...PHYS, ...ELEMS]) out[k] = armorDef(kind, r, k, L);
  out.phys = Math.min(out.strike, out.slash, out.thrust);   // lowest physical, like the optimizer's "Phys DEF Lowest"
  return out;
}
export const armorSummary = (kind, name) => armorStats(kind, name);

/** The defense strip under an armor piece's name: strike / slash / thrust, then each element, with its colour. */
/** The defense strip: strike / slash / thrust, then magic / fire / lightning / dark, each with its icon. */
export function armorDefs(kind, name, level) {
  const s = armorStats(kind, name, level), n = (v) => String(Math.round(v));
  const ic = (k) => sico(k, { armor: true, size: 16 });
  return h('div.armor-defs', { role: 'img', 'aria-label': [...PHYS, ...ELEMS].map(([k, l]) => `${l} ${n(s[k])}`).join(', ') },
    // one 4-column grid so physical and elemental values line up; the physical row has an empty 4th cell
    h('div.defs.defs-grid', PHYS.map(([k]) => h('span.def', ic(k), n(s[k]))), h('span'), ELEMS.map(([k]) => h('span.def', ic(k), n(s[k])))));
}
const armorLine = (kind, name, level) => { const s = armorStats(kind, name, level); return `${r1(s.weight)} wt · ${r1(s.poise)} poise`; };
function armorMeta(kind, name, level) {
  return h('div.armor-meta', h('div', armorLine(kind, name, level)), armorDefs(kind, name, level));
}
/** Weight and poise only, for rows that show armorDefs() on their own line. */
export const armorLineNode = (kind, name, level) => document.createTextNode(armorLine(kind, name, level));
/** Legend for the strip, shown once at the top of an armor list. */
export function armorLegend() {
  return h('div.defs.defs-legend', [...PHYS, ...ELEMS].map(([k, l]) => h('span.def', sico(k, { armor: true, size: 16 }), l)));
}

const BONUS = [['vgr', 'VGR'], ['end', 'END'], ['vit', 'VIT'], ['str', 'STR'], ['dex', 'DEX'], ['adp', 'ADP'], ['int', 'INT'], ['fth', 'FTH']];
function bonusText(kind, r) {
  return BONUS.map(([k, l]) => { const v = r[c(kind, `bonus_${k}`)] || 0; return v ? `${l} ${v > 0 ? '+' : ''}${v}` : null; }).filter(Boolean);
}
const reqText = (kind, r) => ['str', 'dex', 'int', 'fth'].map((k) => r[c(kind, `req_${k}`)] || 0);
// requirements as attribute icons with numbers (the text form stays in the aria-label)
const reqNode = (req) => h('span.req-icons', { 'aria-label': `STR ${req[0]}, DEX ${req[1]}, INT ${req[2]}, FTH ${req[3]}` },
  ['str', 'dex', 'int', 'fth'].map((k, i) => h('span', { 'aria-hidden': 'true' }, sico(k, { size: 16 }), String(req[i]))));

/** One line under the item name in lists. */
export function metaLine(kind, name) {
  if (isNone(name)) return 'Remove the item from this slot';
  const r = row(kind, name);
  if (ARMOR_KINDS.includes(kind)) {
    const s = armorStats(kind, name), n = (k) => Math.round(s[k]);
    return `${r1(s.weight)} wt · ${r1(s.poise)} poise · ${n('strike')}/${n('slash')}/${n('thrust')} · magic ${n('magic')} · fire ${n('fire')} · lightning ${n('lightning')} · dark ${n('dark')}`;
  }
  if (kind === 'rings') { const e = String(r[c(kind, 'effect')] || ''); return e && e !== '-' ? e : `${r1(r[c(kind, 'weight')])} wt`; }
  const req = reqText(kind, r);
  return `${r1(r[c(kind, 'weight')])} wt · ${req.join(' / ')} req`;
}
/** metaLine as a node: armor gets the coloured defense strip, at `level` if given (else at max upgrade). */
export function metaNode(kind, name, level) {
  return ARMOR_KINDS.includes(kind) && !isNone(name) ? armorMeta(kind, name, level) : document.createTextNode(metaLine(kind, name));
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
    { id: 'magic', label: 'Magic', key: (s) => -s.magic }, { id: 'fire', label: 'Fire', key: (s) => -s.fire },
    { id: 'lightning', label: 'Lightning', key: (s) => -s.lightning }, { id: 'dark', label: 'Dark', key: (s) => -s.dark },
    { id: 'eff', label: 'Phys / wt', key: (s) => -(s.phys / Math.max(s.weight, 0.1)) },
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
    h('div.small.muted', metaNode(kind, name)))), ...(tabs.length > 1 ? [tabBar] : []), panel);
  show();
  return s;
}

// Built-in "Stats" tab for every kind.
function kv(pairs, armor = false) { return h('dl.kv', pairs.filter(Boolean).flatMap(([k, v, ic]) => [h('dt', ic ? h('span.ico-label', sico(ic, { armor, size: 18 }), k) : k), h('dd', v)])); }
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
      DEF_KEYS.map(([k, l]) => h('tr', h('td', h('span.ico-label', sico(k, { armor: true, size: 20 }), l)),
        h('td', Math.round(armorDef(kind, r, k, 0))), h('td', Math.round(armorDef(kind, r, k, L))))))));
    const req = reqText(kind, r);
    wrap.append(h('div', { style: { height: '14px' } }), kv([
      ['Weight', r1(r[c(kind, 'weight')]), 'weight'], ['Poise', r1(r[c(kind, 'poise')]), 'poise'], ['Max upgrade', `+${L}`],
      req.some(Boolean) && ['Requires', reqNode(req)],
      bonuses.length && ['Bonuses', bonuses.join(', ')],
      r[c(kind, 'item_discovery')] && ['Item discovery', `+${r[c(kind, 'item_discovery')]}`, 'itemDiscovery'],
      r[c(kind, 'equip_load_mult')] !== 1 && ['Equip load', `×${r[c(kind, 'equip_load_mult')]}`, 'equipLoad'],
    ], true));
  } else if (kind === 'rings') {
    const defs = [['def_physical_flat', 'Physical', 'phys'], ['def_magic', 'Magic', 'magic'], ['def_fire', 'Fire', 'fire'], ['def_lightning', 'Lightning', 'lightning'], ['def_dark', 'Dark', 'dark'],
      ['def_poison', 'Poison', 'poison'], ['def_bleed', 'Bleed', 'bleed'], ['def_petrify', 'Petrify', 'petrify'], ['def_curse', 'Curse', 'curse']]
      .map(([k, l, ic]) => (r[c(kind, k)] ? [l, (r[c(kind, k)] > 0 ? '+' : '') + r[c(kind, k)], ic] : null));
    const mult = [['hp_mult', 'HP', 'hp'], ['equip_load_mult', 'Equip load', 'equipLoad'], ['stamina_mult', 'Stamina', 'stamina'], ['cast_speed_mult', 'Cast speed', 'castSpeed']]
      .map(([k, l, ic]) => (r[c(kind, k)] !== 1 ? [l, `×${r[c(kind, k)]}`, ic] : null));
    wrap.append(kv([['Weight', r1(r[c(kind, 'weight')]), 'weight'], bonuses.length && ['Bonuses', bonuses.join(', ')], ...defs, ...mult,
      r[c(kind, 'poise')] && ['Poise', `+${r[c(kind, 'poise')]}`, 'poiseTotal'], r[c(kind, 'spell_slots')] && ['Spell slots', `+${r[c(kind, 'spell_slots')]}`, 'slots']]));
  } else {
    const req = reqText(kind, r);
    const defs = [['def_magic', 'Magic', 'magic'], ['def_fire', 'Fire', 'fire'], ['def_lightning', 'Lightning', 'lightning'], ['def_dark', 'Dark', 'dark'], ['def_poison', 'Poison', 'poison'],
      ['def_bleed_petrify_curse', 'Bleed / petrify / curse', 'bleed']].map(([k, l, ic]) => (r[c(kind, k)] ? [l + ' def', (r[c(kind, k)] > 0 ? '+' : '') + r[c(kind, k)], ic] : null));
    wrap.append(kv([['Weight', r1(r[c(kind, 'weight')]), 'weight'], ['Requires', reqNode(req)],
      ['Two-handed', String(Math.trunc(req[0] * 0.5)), 'str'], bonuses.length && ['Bonuses', bonuses.join(', ')], ...defs]));
  }
  return wrap;
}
for (const k of Object.keys(detailTabs)) registerDetailTab(k, { id: 'stats', label: 'Stats', order: 0, render: statsTab });

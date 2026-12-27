// App state: one object, persisted to localStorage, with subscribe() and undo snapshots.
// Everything here is plain data (JSON) so saves can be exported and shared as-is.
import { STATS, SLOTS, TABLE, classMinimums } from '../../port/core/data.js';
import { OPTIMIZE_BY } from '../../port/core/optimizer.js';
import { isConsumable, consumablesLoaded, MAX_CONSUMABLES } from './consumables.js';

export const MAX_NOTES = 2000;
export const MAX_NAME = 60;
export const MAX_SAVES = 200;          // keeps everything well inside localStorage's ~5 MB
export const MAX_IMPORT_BYTES = 1 << 20;

// Text from saves and imported files is only ever shown as text (never as HTML). On top of that, drop
// control characters and the invisible / direction-changing marks (bidi overrides, zero-width, BOM) that
// could make a name or note display differently from what it contains. Notes keep line breaks and tabs.
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u061C\u115F\u1160\u180E\u200B-\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF\uFFF9-\uFFFB\uFFA0]|[\uDB40][\uDC00-\uDC7F]/g;
export const cleanText = (v, max, multiline = false) => {
  if (typeof v !== 'string') return '';
  let t = v.replace(/\r\n?/g, '\n').replace(INVISIBLE, '');
  if (!multiline) t = t.replace(/[\n\t]+/g, ' ').trim();
  return Array.from(t).slice(0, max).join('');   // whole characters, never half a surrogate pair
};
const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };

export const STORAGE_KEY = 'laddersmith.ds2.v1';
export const FORMAT = 'laddersmith-ds2';
export const FORMAT_VERSION = 1;

export function defaultBuild(D) {
  const cls = D.classes[0];
  return {
    class: cls, gender: 'male', stats: classMinimums(D, cls),   // gender: only the Loyce / Ivory King armor's HP-from-kills effect cares
    armor: { helm: 'None', chest: 'None', arms: 'None', legs: 'None' },
    armorLevel: { helm: 10, chest: 10, arms: 10, legs: 10 },
    rings: ['None', 'None', 'None', 'None'],
    weapons: ['None', 'None', 'None', 'None', 'None', 'None'],   // right hand 1-3, left hand 1-3 (WEAPON_SLOTS)
    consumables: [],   // item names, at most MAX_CONSUMABLES; empty by default
    notes: '',         // free text, saved and shared with the build
  };
}
export function defaultOpt() {
  return {
    optimizeBy: 'Phys DEF Lowest', maxLoadPermille: 699, flynn: false,
    minimums: { phys: 0, magic: 0, fire: 0, lightning: 0, dark: 0, poise: 0, poison: 0, bleed: 0 },
    locks: { helm: false, chest: false, arms: false, legs: false },
    excluded: { helm: [], chest: [], arms: [], legs: [] },     // item names
  };
}
function defaults(D) {
  return { build: defaultBuild(D), opt: defaultOpt(), buildName: '', activeSave: null, saves: [], recents: {},
    settings: { theme: 'oled', updateCheck: false, updateAsked: false }, tab: 'build', damage: { weapon: 'None' } };
}

/** Make any stored/imported build valid for this data (unknown items become 'None'). */
export function sanitizeBuild(D, b) {
  const d = defaultBuild(D), out = structuredClone(d);
  if (!b || typeof b !== 'object') return out;
  if (D.classes.includes(b.class)) out.class = b.class;
  out.gender = b.gender === 'female' ? 'female' : 'male';
  const mins = classMinimums(D, out.class);
  for (const s of STATS) { const v = Number(b.stats && b.stats[s]); out.stats[s] = Number.isFinite(v) ? Math.max(mins[s], Math.min(99, Math.round(v))) : mins[s]; }
  for (const s of SLOTS) {
    const n = b.armor && b.armor[s]; out.armor[s] = D.index[TABLE[s]].has(String(n)) ? String(n) : 'None';
    const l = Number(b.armorLevel && b.armorLevel[s]); out.armorLevel[s] = Number.isFinite(l) ? Math.max(0, Math.min(10, Math.round(l))) : 10;
  }
  const item = (part, n) => (D.index[part].has(String(n)) ? String(n) : 'None');
  out.rings = [0, 1, 2, 3].map((i) => item('rings', b.rings && b.rings[i]));
  // builds saved before the hand slots had four weapons: read them as right 1-2 and left 1-2
  let w = Array.isArray(b.weapons) ? b.weapons : [];
  if (w.length === 4) w = [w[0], w[1], 'None', w[2], w[3], 'None'];
  out.weapons = out.weapons.map((_, i) => item('weapons', w[i]));
  // unknown names are kept only if the list didn't load, so a missing file never wipes them
  out.consumables = (Array.isArray(b.consumables) ? b.consumables : []).map(String)
    .filter((n, i, a) => n && n !== 'None' && a.indexOf(n) === i && (!consumablesLoaded() || isConsumable(n))).slice(0, MAX_CONSUMABLES);
  out.notes = cleanText(b.notes, MAX_NOTES, true);
  return out;
}
/** Damage tab settings; the infusion and buff are checked against the weapon when the tab draws. */
export function sanitizeDamage(D, d) {
  d = d && typeof d === 'object' ? d : {};
  const str = (v, dflt) => (typeof v === 'string' && v && v.length <= 80 ? v : dflt);   // checked against the weapon when drawn
  const lv = Number.isFinite(+d.level) ? Math.max(0, Math.min(10, Math.trunc(+d.level))) : 10;
  return { weapon: D.index.weapons.has(String(d.weapon)) ? String(d.weapon) : 'None', inf: str(d.inf, 'Base'), level: lv,
    buff: str(d.buff, 'None'), balm: str(d.balm, 'None'), oath: !!d.oath, broken: !!d.broken, tumble: !!d.tumble };
}

export function sanitizeOpt(o, D) {
  const d = defaultOpt();
  if (!o || typeof o !== 'object') return d;
  const known = (slot, n) => !D || D.index[TABLE[slot]].has(n);
  return {
    optimizeBy: OPTIMIZE_BY.includes(o.optimizeBy) ? o.optimizeBy : d.optimizeBy,   // an unknown value would stop the search
    maxLoadPermille: Math.round(num(o.maxLoadPermille, 1, 10000, d.maxLoadPermille)),
    flynn: !!o.flynn,
    minimums: Object.fromEntries(Object.keys(d.minimums).map((k) => [k, num((o.minimums || {})[k], 0, 100000, 0)])),
    locks: Object.fromEntries(SLOTS.map((s) => [s, !!(o.locks || {})[s]])),
    excluded: Object.fromEntries(SLOTS.map((s) => [s, Array.isArray((o.excluded || {})[s])
      ? [...new Set(o.excluded[s].filter((n) => typeof n === 'string' && known(s, n)))].slice(0, 2000) : []])),
  };
}

/** One saved build, from storage or an imported file. */
export function sanitizeSave(D, x, now = Date.now()) {
  if (!x || typeof x !== 'object') return null;
  const t = (v) => num(v, 0, 8.64e15, now);
  return { id: typeof x.id === 'string' && /^[a-z0-9]{1,40}$/.test(x.id) ? x.id : uid(), name: cleanText(x.name, MAX_NAME) || 'Imported build',
    created: t(x.created), updated: t(x.updated), build: sanitizeBuild(D, x.build), opt: x.opt ? sanitizeOpt(x.opt, D) : undefined };
}

/** Everything restored from localStorage: only known fields, each checked. */
function sanitizeState(D, raw, dflt) {
  const saves = (Array.isArray(raw.saves) ? raw.saves : []).map((x) => sanitizeSave(D, x)).filter(Boolean).slice(0, MAX_SAVES);
  const ids = new Set(); for (const sv of saves) { while (ids.has(sv.id)) sv.id = uid(); ids.add(sv.id); }
  const recents = {};
  for (const [k, v] of Object.entries(raw.recents && typeof raw.recents === 'object' ? raw.recents : {}))
    if (/^[a-z]{1,20}$/.test(k) && Array.isArray(v)) recents[k] = v.filter((n) => typeof n === 'string' && n.length <= 100 && cleanText(n, 100) === n).slice(0, 8);
  return {
    build: sanitizeBuild(D, raw.build), opt: sanitizeOpt(raw.opt, D),
    buildName: cleanText(raw.buildName, MAX_NAME),
    activeSave: saves.some((sv) => sv.id === raw.activeSave) ? raw.activeSave : null,
    saves, recents,
    settings: { theme: raw.settings && raw.settings.theme === 'dark' ? 'dark' : 'oled',
      // update checks are opt-in: on only if the user said yes (in the first-launch prompt or in Settings)
      updateAsked: !!(raw.settings && raw.settings.updateAsked === true),
      updateCheck: !!(raw.settings && raw.settings.updateAsked === true && raw.settings.updateCheck === true) },
    tab: typeof raw.tab === 'string' && /^[a-z]{1,20}$/.test(raw.tab) ? raw.tab : dflt.tab,
    damage: sanitizeDamage(D, raw.damage),
  };
}

/** A plain copy with no shared parts. Not structuredClone, which keeps them shared: saving puts the build itself in the saves
 *  list, and every later edit of the build would then change the saved one too. */
const copy = (x) => JSON.parse(JSON.stringify(x));

export function createStore(D) {
  let state = defaults(D);
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (raw && typeof raw === 'object') state = sanitizeState(D, raw, state);
  } catch { /* fresh start */ }

  const subs = new Set();
  let saveTimer = 0;
  const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { onSaveError(); }
  }, 150); };
  let warned = false;
  const onSaveError = () => { if (!warned) { warned = true; for (const f of errSubs) f(); } };
  const errSubs = new Set();

  return {
    get: () => state,
    /** update(draft => { ... }) — mutate a copy; listeners get (state, prev). */
    update(fn, why = '') {
      const prev = state, next = copy(state);
      fn(next);
      state = next; persist();
      for (const f of subs) f(state, prev, why);
    },
    snapshot: () => copy(state),
    restore(snap, why = 'undo') { const prev = state; state = copy(snap); persist(); for (const f of subs) f(state, prev, why); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /** f() runs once if the browser refuses to store the state (full or blocked storage). */
    onSaveError(f) { errSubs.add(f); },
    flush() { clearTimeout(saveTimer); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { onSaveError(); } },
  };
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

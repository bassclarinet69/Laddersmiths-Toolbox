// Consumables: up to ten item slots on a build (names only; the list comes from
// data/ds2_consumables.json, scraped from darksouls2.wiki.gg by tools/fetch_consumables.py).
import { h, icon, sheet } from './dom.js';

export const MAX_CONSUMABLES = 10;
let LIST = [], BY_NAME = new Map();

export function initConsumables(json) {
  LIST = (json && Array.isArray(json.items)) ? json.items.filter((o) => o && o.name) : [];
  BY_NAME = new Map(LIST.map((o) => [o.name, o]));
}
export const consumableInfo = (name) => BY_NAME.get(name) || null;
export const isConsumable = (name) => BY_NAME.has(name);
export const consumablesLoaded = () => LIST.length > 0;

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ');

/** A searchable list grouped like the wiki. taken(name) -> note such as "In slot 3", or null. */
export function openConsumablePicker({ title, current, taken, onpick, allowNone }) {
  let query = '';
  const input = h('input.input', { type: 'search', placeholder: 'Search consumables…', enterkeyhint: 'search',
    autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'aria-label': 'Search' });
  const s = sheet({ title, tall: true, top: h('div', h('div.search', icon('search'), input)) });
  const list = h('div');
  s.body.append(list);
  const pick = (name) => { s.close('pick'); onpick(name); };
  const row = (o) => {
    const note = taken && taken(o.name);
    // an item already in another slot can't be picked twice (the game stacks it in one slot)
    return h('button.cons-pick' + (o.name === current ? '.current' : ''), { type: 'button', disabled: !!note, onclick: () => pick(o.name) },
      h('div.slot-name', o.name), h('div.slot-meta', note ? h('span', { style: { color: 'var(--warn)' } }, note) : o.use || o.group));
  };
  function render() {
    const q = norm(query).trim().split(/\s+/).filter(Boolean);
    const shown = LIST.filter((o) => q.every((w) => norm(o.name + ' ' + o.group).includes(w)));
    if (q.length) {   // names that start with the query first, then the rest in list order
      const head = norm(query).trim();
      shown.sort((x, y) => (norm(y.name).startsWith(head) - norm(x.name).startsWith(head)) || LIST.indexOf(x) - LIST.indexOf(y));
    }
    const out = [];
    if (!q.length && allowNone) out.push(h('button.cons-pick', { type: 'button', onclick: () => pick('None') }, h('div.slot-name', 'Remove item'), h('div.slot-meta', 'Leave this slot empty')));
    let group = null;
    for (const o of shown) {
      if (!q.length && o.group !== group) { group = o.group; out.push(h('div.group-label', group)); }
      out.push(row(o));
    }
    if (!shown.length) out.push(h('div.empty-state', icon('search'), h('div', `No match for “${query}”`)));
    list.replaceChildren(...out);
  }
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { query = input.value; s.body.scrollTop = 0; render(); }, 60); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const first = list.querySelector('.cons-pick:not(:disabled)'); if (first && query) first.click(); } });
  render();
  return s;
}

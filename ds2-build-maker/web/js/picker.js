// Item picker: a tall bottom sheet with search, sort chips, recent picks and an info button
// per row that opens the item detail sheet (where tabs like frame data live).
import { h, icon, sheet } from './dom.js';
import { itemIcon, metaNode, armorLegend, listItems, openDetail, SORTS, ARMOR_KINDS, KINDS } from './catalog.js';

let recentsApi = { get: () => [], push: () => {} };
export function initPicker(api) { recentsApi = api; }

/**
 * openPicker({ kind, current, title, onpick(name), note(name) -> string|null, allowNone, detailTab })
 * note() can flag a row (e.g. "Already in ring slot 2").
 */
export function openPicker({ kind, current, title, onpick, note, allowNone = true, detailTab }) {
  let query = '', sort = 'name';
  const input = h('input.input', { type: 'search', placeholder: `Search ${KINDS[kind].label.toLowerCase()}…`, enterkeyhint: 'search',
    autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'aria-label': 'Search' });
  const sorts = ARMOR_KINDS.includes(kind) ? SORTS.armor : SORTS.other;
  const sortBar = h('div.sort', { role: 'group', 'aria-label': 'Sort' });
  const top = h('div', h('div.search', icon('search'), input), sortBar,
    ARMOR_KINDS.includes(kind) ? h('div.pick-legend', armorLegend(), h('span.tiny.faint', 'At max upgrade')) : null);
  const s = sheet({ title: title || `Choose ${KINDS[kind].label.toLowerCase()}`, tall: true, top });
  const list = h('div');
  s.body.append(list);

  function pick(name) { s.close('pick'); if (name !== 'None') recentsApi.push(kind, name); onpick(name); }
  function rowFor(name) {
    const n = note && note(name);
    return h('div.pick-row' + (name === current ? '.current' : ''),
      h('button.row.grow', { style: { border: 0, background: 'none', padding: 0, textAlign: 'left', minHeight: '52px' }, onclick: () => pick(name) },
        itemIcon(kind, name, 44),
        h('div.grow', h('div.slot-name.ellipsis', name === 'None' ? 'Empty' : name),
          h('div.slot-meta' + (ARMOR_KINDS.includes(kind) && name !== 'None' && !n ? '' : '.ellipsis'), n ? h('span', { style: { color: 'var(--warn)' } }, n) : metaNode(kind, name)))),
      name !== 'None' ? h('button.icon-btn', { 'aria-label': `Details for ${name}`, onclick: () => {
        const d = openDetail(kind, name, { tab: detailTab, actions: [h('button.btn.primary', { onclick: () => { d.close('pick'); pick(name); } }, 'Choose')] });
      } }, icon('info')) : null);
  }
  // Render in chunks so 300+ rows open instantly.
  let renderToken = 0;
  function render() {
    sortBar.replaceChildren(...sorts.map((o) => h('button.chip', { 'aria-pressed': String(o.id === sort), disabled: !!query,
      onclick: () => { sort = o.id; render(); } }, o.label)));
    sortBar.style.opacity = query ? '.4' : '';
    const names = listItems(kind, { query, sort });
    const groups = [];
    if (!query) {
      const rec = recentsApi.get(kind).filter((n) => names.includes(n) && n !== current).slice(0, 5);
      const head = [];
      if (current && current !== 'None') head.push(current);
      if (allowNone) head.push('None');
      groups.push(['', head]);
      if (rec.length) groups.push(['Recent', rec]);
      groups.push(['All', names]);
    } else groups.push(['', names]);
    const token = ++renderToken;
    list.replaceChildren();
    if (query && !names.length) { list.append(h('div.empty-state', icon('search'), h('div', `No match for “${query}”`))); return; }
    const queue = [];
    for (const [label, ns] of groups) { if (!ns.length) continue; if (label) queue.push(h('div.group-label', label)); for (const n of ns) queue.push(n); }
    let i = 0;
    const step = () => {
      if (token !== renderToken) return;
      const frag = document.createDocumentFragment();
      for (const end = Math.min(queue.length, i + (i ? 80 : 30)); i < end; i++) frag.append(typeof queue[i] === 'string' ? rowFor(queue[i]) : queue[i]);
      list.append(frag);
      if (i < queue.length) requestAnimationFrame(step);
    };
    step();
  }
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { query = input.value; s.body.scrollTop = 0; render(); }, 60); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const first = list.querySelector('.pick-row button'); if (first && query) first.click(); } });
  render();
  return s;
}

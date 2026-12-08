// Optimize tab: constraints, per-slot Auto/Lock, allowed armor (exclusions), background run, results.
import { sico } from '../sicons.js';
import { h, icon, sheet, seg, toggle, snack } from '../dom.js';
import { itemIcon, isNone, listItems, metaNode } from '../catalog.js';
import { formatLoadPercent } from '../../../port/core/format.js';
import { SLOT_INFO, loadTier, fmt1, signed } from '../util.js';

const GROUPS = [
  ['Physical', [['Phys DEF Lowest', 'Lowest physical'], ['Strike', 'Strike'], ['Slash', 'Slash'], ['Thrust', 'Thrust'],
    ['Strike-Slash Lowest', 'Lowest of strike / slash'], ['Slash-Thrust Lowest', 'Lowest of slash / thrust'], ['Strike-Thrust Lowest', 'Lowest of strike / thrust']]],
  ['Elemental', [['Lowest Elemental', 'Lowest elemental'], ['Magic', 'Magic'], ['Fire', 'Fire'], ['Lightning', 'Lightning'], ['Dark', 'Dark']]],
  ['Status', [['Poison', 'Poison'], ['Bleed', 'Bleed'], ['Poison-Bleed Lowest', 'Lowest of poison / bleed']]],
  ['Other', [['Carry %', 'Lightest load'], ['Poise', 'Poise']]],
];
const LABEL = Object.fromEntries(GROUPS.flatMap(([, o]) => o));
const MINS = [['phys', 'Physical'], ['poise', 'Poise'], ['magic', 'Magic'], ['fire', 'Fire'],
  ['lightning', 'Lightning'], ['dark', 'Dark'], ['poison', 'Poison'], ['bleed', 'Bleed']];
const LOAD_CHIPS = [300, 500, 699, 1000, 1200];

// run state lives outside the store (not saved, not undone)
let worker = null, running = false, runId = 0, lastResult = null, shown = 20;
// What the search depends on. Armor in Auto slots and upgrade levels don't change the answer
// (the search rates every piece at max upgrade), so applying a result doesn't mark it stale.
const inputsKey = (st) => {
  const { armor, armorLevel, consumables, notes, ...rest } = st.build;   // items and notes don't affect armor
  const kept = Object.fromEntries(Object.entries(armor).filter(([s]) => st.opt.locks[s]));
  return JSON.stringify([rest, kept, st.opt]);
};

function scoreText(by, r) { return by === 'Carry %' ? formatLoadPercent(r.values.loadRatio) : fmt1(r.score); }

export default {
  id: 'optimize', label: 'Optimize', icon: 'optimize', art: 'optimize',
  render(ctx, root) {
    const { D, store } = ctx;
    const st = store.get(), o = st.opt, b = st.build;
    const setOpt = (fn, why = 'opt') => store.update((s) => fn(s.opt), why);

    // ---- rank by ----
    const select = h('select.input', { 'aria-label': 'Rank sets by', onchange: (e) => setOpt((x) => { x.optimizeBy = e.target.value; }) },
      GROUPS.map(([g, opts]) => h('optgroup', { label: g }, opts.map(([v, l]) => h('option', { value: v, selected: v === o.optimizeBy }, l)))));

    // ---- limits ----
    const loadInput = h('input.input.num', { type: 'text', style: { paddingRight: '30px' }, inputmode: 'decimal', value: fmt1(o.maxLoadPermille / 10), 'aria-label': 'Maximum load percent',
      onchange: (e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v > 0) setOpt((x) => { x.maxLoadPermille = Math.round(v * 10); }, 'redraw'); else e.target.value = fmt1(o.maxLoadPermille / 10); } });
    const loadChips = h('div.chips', LOAD_CHIPS.map((p) => h('button.chip', { 'aria-pressed': String(o.maxLoadPermille === p), onclick: () => setOpt((x) => { x.maxLoadPermille = p; }, 'redraw') }, `${fmt1(p / 10)}%`)));
    const mins = h('div.mins', MINS.map(([k, l]) => h('label.field', h('span', sico(k === 'poise' ? 'poiseTotal' : k, { size: 18 }), l, k === 'phys' ? h('span.faint', '(each)') : null),
      h('input.input.num', { type: 'text', inputmode: 'decimal', value: o.minimums[k] ? String(o.minimums[k]) : '', placeholder: '0',
        onchange: (e) => { const v = parseFloat(e.target.value); setOpt((x) => { x.minimums[k] = Number.isFinite(v) && v > 0 ? v : 0; }); } }))));
    const flynn = toggle({ checked: o.flynn, label: "Consider Flynn's Ring", sub: "Skips Vengarl's Helm, Velstadt's Helm, Penal Mask and the Aurous (Invisible) pieces above their VIT limits, like the original.",
      onchange: (v) => setOpt((x) => { x.flynn = v; }) });

    // ---- slots ----
    const nEx = SLOT_INFO.reduce((t, [s]) => t + o.excluded[s].length, 0);
    const slots = h('div.card.list', SLOT_INFO.map(([slot, kind, label]) => {
      const name = b.armor[slot], locked = o.locks[slot];
      const total = listItems(kind).length, allowed = total - o.excluded[slot].length;
      return h('div.slot-ctl', itemIcon(kind, name, 40),
        h('div', { style: { minWidth: 0 } }, h('div.slot-label', label), h('div.small.slot-name', who(locked), h('span.ellipsis', isNone(name) ? (locked ? 'Kept empty' : 'Empty') : name)),
          locked ? null : h('button.link.restrict-link', { type: 'button', class: o.excluded[slot].length ? 'on' : '', onclick: () => openArmory(ctx, slot) }, icon('filter'),
            o.excluded[slot].length ? `${allowed}/${total} allowed` : 'All allowed')),
        seg([{ value: false, label: 'Auto' }, { value: true, label: 'Lock', cls: 'lock' }], locked, (v) => setOpt((x) => { x.locks[slot] = v; }, 'redraw')));
    }));

    // ---- run bar ----
    const status = h('div.run-status');
    const runBtn = h('button.btn.primary.block', { type: 'button', onclick: () => (running ? cancel() : run()) });
    function paintRun() {
      runBtn.replaceChildren(...(running ? [h('span.spinner'), 'Cancel'] : [icon('optimize'), 'Find best armor']));
      runBtn.classList.toggle('primary', !running);
      if (running) status.textContent = 'Searching every combination…';
      else if (lastResult && lastResult.error) status.textContent = `Error: ${lastResult.error}`;
      else if (lastResult) status.textContent = `${lastResult.results.length ? lastResult.results.length : 'No'} set${lastResult.results.length === 1 ? '' : 's'} found in ${(lastResult.ms / 1000).toFixed(2)} s`;
      else status.textContent = 'Ranks every allowed helm / chest / arms / legs combination.';
    }
    function run() {
      if (!worker) worker = new Worker(new URL('../opt-worker.js', import.meta.url), { type: 'module' });
      const s = store.get(), id = ++runId; running = true; paintRun();
      const opt = { ...s.opt, minimums: { ...s.opt.minimums, poise: s.opt.minimums.poise * 10 } };   // core takes the original's poise box (×0.1)
      worker.onmessage = (e) => {
        if (e.data.id !== id) return;
        running = false; shown = 20;
        lastResult = { ...e.data, key: inputsKey(s), by: s.opt.optimizeBy, locks: { ...s.opt.locks } };
        if (!e.data.ok) snack('Optimizer failed');
        ctx.rerender();
      };
      worker.onerror = (e) => { running = false; lastResult = { ok: false, error: e.message || 'worker error', results: [] }; ctx.rerender(); };
      worker.postMessage({ id, build: s.build, opt });
    }
    function cancel() { if (worker) worker.terminate(); worker = null; running = false; runId++; paintRun(); status.textContent = 'Search cancelled. Earlier results are kept below.'; }
    paintRun();

    // ---- results ----
    const resultsBox = h('div');
    function renderResults() {
    resultsBox.replaceChildren();
    if (lastResult && lastResult.ok) {
      const stale = lastResult.key !== inputsKey(store.get());
      if (stale) resultsBox.append(h('div.stale', icon('info'), h('span.grow', 'Your build or settings changed since this search.'), h('button.link', { onclick: run }, 'Run again')));
      if (!lastResult.results.length) resultsBox.append(h('div.card.empty-state', icon('search'), h('div', 'No set meets these limits.'), h('div.small', 'Try a higher max load or lower minimums.')));
      else {
        const list = h('div.results', lastResult.results.slice(0, shown).map((r, i) => resultCard(ctx, r, i, lastResult.by, lastResult.locks || {})));
        resultsBox.append(h('div.sec-title', `Results · ranked by ${LABEL[lastResult.by].toLowerCase()}`, h('span.tiny.faint', 'At max upgrade')), list);
        if (lastResult.results.length > shown) resultsBox.append(h('button.btn.block', { style: { marginTop: '10px' }, onclick: () => { shown = 50; ctx.rerender(); } }, `Show all ${lastResult.results.length}`));
      }
    }
    }
    renderResults();

    root.append(
      h('div.sec-title', 'Rank by'), select,
      h('div.sec-title', 'Limits'),
      h('div.card.card-pad', { style: { display: 'grid', gap: '14px' } },
        h('div.row', h('div.grow', h('div', 'Max load'), h('div.small.muted', '70% keeps a normal roll')), h('div', { style: { width: '112px', position: 'relative' } }, loadInput, h('span.muted', { style: { position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' } }, '%'))),
        loadChips, h('div', h('div.small.muted', { style: { marginBottom: '8px' } }, 'Minimum values (sets must beat these)'), mins), flynn),
      h('div.sec-title', 'Slots'), slots,
      h('button.restrict-card', { type: 'button', onclick: () => openArmory(ctx) }, icon('filter'),
        h('div.grow', h('div', 'Allowed armor'), h('div.slot-meta', nEx ? `${nEx} piece${nEx === 1 ? '' : 's'} excluded: ${SLOT_INFO.filter(([s]) => o.excluded[s].length).map(([s, , l]) => `${l} ${o.excluded[s].length}`).join(' · ')}` : 'Every piece can be suggested. Tap to exclude pieces you don\u2019t own or don\u2019t want.')),
        icon('right')),
      h('div.legend', who(true), 'Your piece, kept', who(false), 'Optimizer may replace'),
      h('p.hint', 'Lock keeps the piece you have equipped (or keeps the slot empty). Rings and weapons are never changed; their bonuses count toward your minimums.'),
      resultsBox,
      h('div.run-bar', runBtn, status));
    // in-place updates for edits that don't change layout
    // 'opt' edits (minimums, rank by, Flynn) update their own controls: only the stale notice needs a refresh
    return { update(why) { if (why === 'opt' && !running) { renderResults(); return; } ctx.rerender(); } };
  },
};

// lock = your choice, kept by the search; sparkle = picked by the optimizer
function who(locked) {
  return icon(locked ? 'lock' : 'optimize', 'who ' + (locked ? 'user' : 'auto'));
}

function resultCard(ctx, r, i, by, locks) {
  const n = r.names, v = r.values, tier = loadTier(v.loadRatio);
  return h('button.result', { type: 'button', onclick: () => preview(ctx, r, i) },
    h('div.rank', `#${i + 1}`),
    h('div.names', SLOT_INFO.map(([s, k]) => h('div', itemIcon(k, n[s], 20), h('span.ellipsis.grow', isNone(n[s]) ? 'Empty' : n[s]), locks[s] ? who(true) : null))),
    h('div.score', h('b', scoreText(by, r)), h('span', LABEL[by])),
    h('div.vals',
      h('i', { title: 'Lowest physical' }, sico('phys', { size: 18 }), Math.trunc(Math.min(v.strike, v.slash, v.thrust))),
      ...['magic', 'fire', 'lightning', 'dark'].map((k) => h('i', { title: k[0].toUpperCase() + k.slice(1) }, sico(k, { size: 18 }), Math.trunc(v[k]))),
      h('i', { title: 'Poise' }, sico('poiseTotal', { size: 18 }), Math.trunc(v.poise)), h('i', { class: 'tier-' + tier }, formatLoadPercent(v.loadRatio))));
}

function preview(ctx, r, i) {
  const { store } = ctx, cur = store.get().build;
  const next = { ...cur, armor: { ...r.names } };
  const a = ctx.character(cur), b = ctx.character(next);
  const D = (k) => (c) => c.defense[k];
  const rows = [['Strike', D('strike'), 0, false, 'strike'], ['Slash', D('slash'), 0, false, 'slash'], ['Thrust', D('thrust'), 0, false, 'thrust'], ['Magic', D('magic'), 0, false, 'magic'],
    ['Fire', D('fire'), 0, false, 'fire'], ['Lightning', D('lightning'), 0, false, 'lightning'], ['Dark', D('dark'), 0, false, 'dark'], ['Poison', D('poison'), 0, false, 'poison'],
    ['Bleed', D('bleed'), 0, false, 'bleed'], ['Poise', (c) => Math.trunc(c.poise), 0, false, 'poiseTotal'], ['HP', (c) => c.hp, 0, false, 'hp'],
    ['Weight', (c) => c.weight, 1, true, 'weight'], ['Load %', (c) => c.loadRatio * 100, 1, true, 'equipLoad']];
  const s = sheet({ title: `Set #${i + 1}`, foot: [
    h('button.btn', { onclick: () => s.close() }, 'Close'),
    h('button.btn.primary', { onclick: () => { s.close(); ctx.change(`Applied set #${i + 1}`, (st) => { st.build.armor = { ...r.names }; }, 'redraw'); } }, 'Apply set')] });
  s.body.append(
    h('div.card.list', { style: { marginBottom: '14px' } }, SLOT_INFO.map(([slot, k, label]) => h('div.slot', { style: { minHeight: '54px' } }, itemIcon(k, r.names[slot], 36),
      h('div.grow', h('div.slot-label', label), h('div.small', isNone(r.names[slot]) ? 'Empty' : r.names[slot]),
        cur.armor[slot] !== r.names[slot] ? h('div.tiny.faint', `was ${isNone(cur.armor[slot]) ? 'empty' : cur.armor[slot]}`) : h('div.tiny.faint', 'unchanged'))))),
    h('table.delta-table', h('tbody',
      h('tr', h('td.small.muted', 'At your upgrade levels'), h('td.small.muted', 'Now'), h('td.small.muted', 'Set'), h('td.small.muted', 'Change')),
      rows.map(([l, f, d = 0, lowerBetter, ic]) => {
        const x = f(a), y = f(b), dv = y - x, good = lowerBetter ? dv < 0 : dv > 0;
        return h('tr', h('td', h('span.ico-label', sico(ic, { size: 20 }), l)), h('td.muted', d ? fmt1(x) : x), h('td', d ? fmt1(y) : y),
          h('td', { class: Math.abs(dv) < 1e-9 ? 'faint' : good ? 'pos' : 'neg' }, Math.abs(dv) < 1e-9 ? '—' : signed(dv, d)));
      }))));
}

// ---- armory: per-slot exclusion lists ----
function openArmory(ctx, start = 'helm') {
  const { store } = ctx;
  let slot = start, query = '';
  const snap = store.snapshot();
  const tabs = h('div.tabs', { role: 'tablist', style: { margin: '0 0 8px', padding: '0 12px' } });
  const input = h('input.input', { type: 'search', placeholder: 'Search…', 'aria-label': 'Search armor', autocomplete: 'off' });
  const bulk = h('div.row', { style: { padding: '0 16px 8px', gap: '6px' } });
  const top = h('div', tabs, h('div.search', icon('search'), input), bulk);
  const s = sheet({ title: 'Allowed armor', tall: true, top, onClose: () => {
    if (JSON.stringify(snap.opt.excluded) !== JSON.stringify(store.get().opt.excluded)) snack('Allowed armor updated', { undo: () => store.restore(snap) });
  } });
  const list = h('div'); s.body.append(h('p.small.muted', { style: { margin: '0 0 6px' } }, 'The optimizer only suggests ticked pieces (the original\u2019s blacklist). Untick what you don\u2019t own; \u201cExclude all\u201d then ticking a few limits a slot to those. Locked slots ignore this list.'), list);
  const kindOf = Object.fromEntries(SLOT_INFO.map(([sl, k, l]) => [sl, { k, l }]));
  const setEx = (fn) => store.update((st) => { const set = new Set(st.opt.excluded[slot]); fn(set); st.opt.excluded[slot] = [...set]; }, 'armory');
  function render() {
    const ex = new Set(store.get().opt.excluded[slot]), { k } = kindOf[slot];
    tabs.replaceChildren(...SLOT_INFO.map(([sl, , l]) => h('button', { role: 'tab', 'aria-selected': String(sl === slot), onclick: () => { slot = sl; render(); } },
      l, store.get().opt.excluded[sl].length ? h('span.badge', { style: { marginLeft: '6px' } }, store.get().opt.excluded[sl].length) : null)));
    const names = listItems(k, { query });
    bulk.replaceChildren(h('span.small.muted.grow', `${names.filter((n) => !ex.has(n)).length} of ${names.length} allowed`),
      h('button.chip', { onclick: () => { setEx((set) => names.forEach((n) => set.delete(n))); render(); } }, query ? 'Allow shown' : 'Allow all'),
      h('button.chip', { onclick: () => { setEx((set) => names.forEach((n) => set.add(n))); render(); } }, query ? 'Exclude shown' : 'Exclude all'));
    list.replaceChildren(...names.map((n) => {
      const on = !ex.has(n);
      return h('button.check-row', { role: 'checkbox', 'aria-checked': String(on), onclick: (e) => {
        const btn = e.currentTarget, now = btn.getAttribute('aria-checked') !== 'true';
        btn.setAttribute('aria-checked', String(now)); setEx((set) => (now ? set.delete(n) : set.add(n)));
        bulk.firstChild.textContent = `${names.filter((x) => !store.get().opt.excluded[slot].includes(x)).length} of ${names.length} allowed`;
      } }, h('span.check', icon('check')), itemIcon(k, n, 36), h('div.grow', h('div.small.ellipsis', n), h('div.slot-meta', metaNode(k, n))));
    }));
  }
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { query = input.value; render(); }, 60); });
  render();
}

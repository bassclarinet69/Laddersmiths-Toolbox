// Build tab: class, the nine stats, soul level.
import { sico } from '../sicons.js';
import { h, icon, stepper, seg } from '../dom.js';
import { classMinimums } from '../../../port/core/data.js';
import { STAT_ICON_DIR } from '../catalog.js';
import { STAT_INFO } from '../util.js';
import { openConsumablePicker, consumableInfo, consumablesLoaded, MAX_CONSUMABLES } from '../consumables.js';
import { MAX_NOTES, cleanText } from '../store.js';

function statIcon(file, abbr) {
  const box = h('span.stat-abbr', abbr.toUpperCase());
  const img = new Image();
  img.onload = () => { box.replaceChildren(img); };
  img.src = `${STAT_ICON_DIR}${file}.png`; img.alt = '';
  return box;
}

export default {
  id: 'build', label: 'Build', icon: 'build', art: 'build',
  render(ctx, root) {
    const { D, store } = ctx;
    const st = store.get(), b = st.build, mins = classMinimums(D, b.class);

    // class chips
    const chips = h('div.chips', { role: 'radiogroup', 'aria-label': 'Starting class' }, D.classes.map((c) => h('button.chip', {
      type: 'button', 'aria-pressed': String(c === b.class),
      onclick: () => {
        if (c === store.get().build.class) return;
        ctx.change(`Class set to ${c}`, (s) => {      // like the original: stats below the new class's minimum are raised to it
          s.build.class = c; const m = classMinimums(D, c);
          for (const k of Object.keys(m)) s.build.stats[k] = Math.max(s.build.stats[k], m[k]);
        }, 'redraw');
      },
    }, c)));

    // gender: only matters for the Loyce and Ivory King armor (HP from kills when female)
    const gender = h('div.card.card-pad.gender-card',
      seg([{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }], b.gender || 'male',
        (v) => ctx.change(`Gender: ${v === 'female' ? 'Female' : 'Male'}`, (s) => { s.build.gender = v; }, 'redraw'), 'seg-sm'),
      h('div.small.muted', 'Only affects Loyce and Ivory King armors’ effects, as they are bugged and only give health if you’re female.'));

    // level card
    const slEl = h('div.big'), smEl = h('div.small.muted'), natEl = h('div.small.muted', { style: { textAlign: 'right' } });
    const level = h('div.card.card-pad.level-card',
      h('div', h('div.slot-label.ico-label', sico('level', { size: 16 }), 'Soul level'), slEl, smEl),
      h('div', { style: { display: 'grid', justifyItems: 'end', gap: '6px' } }, natEl,
        h('button.btn.ghost', { style: { minHeight: '36px', padding: '0 8px' }, onclick: () => ctx.change('Stats reset to class minimums', (s) => { s.build.stats = classMinimums(D, s.build.class); }) }, 'Reset stats')));

    // stat rows
    const rows = {};
    const list = h('div.card.list', STAT_INFO.map(([k, name, file]) => {
      const total = h('div.stat-total');
      const step = stepper({ value: b.stats[k], min: mins[k], max: 99, label: name,
        onchange: (v) => store.update((s) => { s.build.stats[k] = v; }, 'stat') });
      rows[k] = { total, step };
      return h('div.stat-row', statIcon(file, k), h('div', h('div.stat-name', name), total), step);
    }));

    function update() {
      const s = store.get(), ch = ctx.character();
      slEl.textContent = ch.soulLevel;
      smEl.textContent = `Needs ${ch.soulMemoryMin.toLocaleString()} soul memory`;
      natEl.textContent = s.build.class;
      for (const [k] of STAT_INFO) {
        const r = rows[k], bonus = k === 'att' ? 0 : ch.totals[k] - s.build.stats[k];
        r.step.setValue(s.build.stats[k]);
        r.total.replaceChildren(`Total ${ch.totals[k]}`, bonus ? h('span', { class: bonus > 0 ? 'pos' : 'neg' }, ` (${bonus > 0 ? '+' : ''}${bonus} gear)`) : '');
      }
    }
    // consumables: none by default, up to ten slots
    const items = b.consumables || [];
    const slotOf = (name, except) => { const i = items.findIndex((n, k) => k !== except && n === name); return i >= 0 ? `Already in slot ${i + 1}` : null; };
    const choose = (i) => openConsumablePicker({
      title: i < items.length ? `Item ${i + 1}` : 'Add item', current: items[i], allowNone: i < items.length, taken: (n) => slotOf(n, i),
      onpick: (n) => ctx.change(n === 'None' ? `Removed ${items[i]}` : `Item ${i + 1}: ${n}`, (s) => {
        const c = s.build.consumables;
        if (n === 'None') c.splice(i, 1); else c[i] = n;
      }, 'redraw') });
    const consBox = h('div', items.length
      ? h('div.card.list', items.map((n, i) => {
        const info = consumableInfo(n);
        return h('div.cons-row',
          h('button.cons-main', { type: 'button', 'aria-label': `Item ${i + 1}: ${n}. Change`, onclick: () => choose(i) },
            h('span.cons-num', String(i + 1)), h('div.grow', h('div.slot-name.ellipsis', n), h('div.slot-meta.ellipsis', info ? info.use || info.group : ''))),
          h('button.icon-btn', { type: 'button', 'aria-label': `Remove ${n}`, onclick: () => ctx.change(`Removed ${n}`, (s) => { s.build.consumables.splice(i, 1); }, 'redraw') }, icon('close')));
      }))
      : h('div.card.card-pad.small.muted', 'No consumables. Add up to ten items this build carries.'),
    items.length < MAX_CONSUMABLES ? h('button.btn.block', { type: 'button', style: { marginTop: '8px' }, disabled: !consumablesLoaded(), onclick: () => choose(items.length) },
      icon('plus'), consumablesLoaded() ? 'Add item' : 'Item list unavailable') : null);

    // notes: saved with the build and included when it is shared or exported
    const count = h('span.tiny.faint');
    const notes = h('textarea.input.notes', { rows: 4, maxlength: MAX_NOTES, placeholder: 'Playstyle, upgrade path, swaps for PvP or PvE… Notes are saved with the build and included when you share it.', 'aria-label': 'Build notes' });
    notes.value = b.notes || '';
    const paintCount = () => { count.textContent = notes.value.length > MAX_NOTES * 0.8 ? `${notes.value.length} / ${MAX_NOTES}` : ''; };
    let nt = 0;
    notes.addEventListener('input', () => { paintCount(); clearTimeout(nt); nt = setTimeout(() => store.update((s) => { s.build.notes = cleanText(notes.value, MAX_NOTES, true); }, 'notes'), 250); });
    notes.addEventListener('blur', () => { clearTimeout(nt); if (store.get().build.notes !== cleanText(notes.value, MAX_NOTES, true)) store.update((s) => { s.build.notes = cleanText(notes.value, MAX_NOTES, true); }, 'notes'); });
    paintCount();

    update();
    root.append(h('div.sec-title', 'Starting class'), chips, level,
      h('div.sec-title', h('span.ico-label', sico('gender', { size: 18 }), 'Gender')), gender, h('div.sec-title', 'Stats', h('span.tiny.faint', 'Hold − / + to repeat')), list,
      h('p.hint', 'Totals include bonuses from equipped armor, rings and weapons. Attunement has no gear bonuses.'),
      h('div.sec-title', 'Consumables', h('span.tiny.faint', `${items.length} / ${MAX_CONSUMABLES}`)), consBox,
      h('div.sec-title', 'Notes', count), notes);
    return { update };
  },
};

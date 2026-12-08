// Gear tab: armor (with upgrade level), rings, weapons, defenses, weight.
import { h, icon, stepper } from '../dom.js';
import { itemIcon, metaLine, effectText, isNone, row, openDetail } from '../catalog.js';
import { openPicker } from '../picker.js';
import { formatWeight, formatEquipLoad, formatLoadPercent } from '../../../port/core/format.js';
import { SLOT_INFO, DEF_INFO, loadTier, loadTierLabel } from '../util.js';

const WEAPON_SLOTS = ['Weapon 1', 'Weapon 2', 'Weapon 3', 'Weapon 4'];

export default {
  id: 'gear', label: 'Gear', icon: 'gear',
  render(ctx, root) {
    const { D, store } = ctx;
    const ringId = (name) => { const r = row('rings', name); return r ? r[r.length - 1] : 0; };

    function reqBadge(req) {
      if (!req || req.met) return null;
      const [s, d, i, f] = req.req; const need = [['STR', s], ['DEX', d], ['INT', i], ['FTH', f]].filter(([, v]) => v).map(([l, v]) => `${l} ${v}`).join(' ');
      return h('span.badge.bad', `Needs ${need}`);
    }

    // ---- armor ----
    const armorBox = h('div.card.list');
    const levelSteps = {};
    function armorRows() {
      const b = store.get().build, ch = ctx.character();
      armorBox.replaceChildren(...SLOT_INFO.map(([slot, kind, label]) => {
        const name = b.armor[slot], r = row(kind, name), cap = r[D.col[kind].upgrade_type] || 0;
        const btn = h('button.slot', { type: 'button', 'aria-label': `${label}: ${isNone(name) ? 'empty' : name}. Change`,
          onclick: () => openPicker({ kind, current: name, title: label, onpick: (n) => ctx.change(`${label}: ${isNone(n) ? 'removed' : n}`, (s) => { s.build.armor[slot] = n; }, 'redraw') }) },
        itemIcon(kind, name, 46),
        h('div.grow', h('div.slot-label', label), h('div.slot-name.ellipsis', isNone(name) ? 'Empty' : name),
          h('div.slot-meta.row', { style: { gap: '6px' } }, reqBadge(ch.reqs[slot]), h('span.ellipsis', isNone(name) ? 'Tap to choose' : metaLine(kind, name)))));
        let step = null;
        if (cap > 0) {   // stored as typed 0-10 like the original; +5-cap items use half of it
          const actual = ch.levels.actual[slot];
          step = stepper({ value: actual, min: 0, max: cap, small: true, label: `${label} upgrade level`,
            onchange: (v) => store.update((s) => { s.build.armorLevel[slot] = cap === 5 ? v * 2 : v; }, 'level') });
          levelSteps[slot] = step;
        } else delete levelSteps[slot];
        return h('div.slot-wrap', btn, step ? h('div', { style: { display: 'grid', justifyItems: 'center', gap: '2px' } }, h('span.tiny.faint', 'Upgrade'), step) : null);
      }));
    }

    // ---- rings & weapons ----
    function tile(kind, name, label, onpick, note, badge) {
      return h('button.tile', { type: 'button', 'aria-label': `${label}: ${isNone(name) ? 'empty' : name}. Change`,
        onclick: () => openPicker({ kind, current: name, title: label, onpick, note }) },
      itemIcon(kind, name, 40), h('div', { style: { minWidth: 0 } }, h('div.slot-label', label), h('div.slot-name', isNone(name) ? 'Empty' : name), badge || null));
    }
    const ringsBox = h('div.grid2'), weaponsBox = h('div.grid2');
    function ringTiles() {
      const b = store.get().build, ch = ctx.character();
      ringsBox.replaceChildren(...b.rings.map((name, i) => tile('rings', name, `Ring ${i + 1}`,
        (n) => ctx.change(`Ring ${i + 1}: ${isNone(n) ? 'removed' : n}`, (s) => { s.build.rings[i] = n; }, 'redraw'),
        (n) => { if (isNone(n)) return null; const id = ringId(n); const j = b.rings.findIndex((o, k) => k !== i && !isNone(o) && ringId(o) === id); return j >= 0 ? `Same ring as slot ${j + 1}` : null; },
        ch.duplicateRings[i] ? h('span.badge.warn', 'Duplicate') : null)));
    }
    function weaponTiles() {
      const b = store.get().build, ch = ctx.character();
      weaponsBox.replaceChildren(...b.weapons.map((name, i) => tile('weapons', name, WEAPON_SLOTS[i],
        (n) => ctx.change(`${WEAPON_SLOTS[i]}: ${isNone(n) ? 'removed' : n}`, (s) => { s.build.weapons[i] = n; }, 'redraw'),
        null, reqBadge(ch.reqs[`weapon${i + 1}`]))));
    }

    // ---- defenses & weight ----
    const defBox = h('div'), weightBox = h('div.card.card-pad'), effectsBox = h('div');
    function numbers() {
      const ch = ctx.character();
      defBox.replaceChildren(h('div.def-grid', DEF_INFO.map(([k, l, c]) => h('div.def-cell', h('span', h('i.dot', { style: { '--c': `var(--${c})` } }), l), h('b', ch.defense[k]))),
        h('div.def-cell', h('span', h('i.dot', { style: { '--c': 'var(--poise)' } }), 'Poise'), h('b', Math.trunc(ch.poise)))));
      const tier = loadTier(ch.loadRatio), pct = Math.min(ch.loadRatio / 1.2, 1) * 100;
      weightBox.replaceChildren(
        h('div.row', h('div.grow', h('div.slot-label', 'Equip load'), h('div', h('b', { style: { fontSize: '20px' } }, formatWeight(ch.weight)), h('span.muted', ` / ${formatEquipLoad(ch.equipLoad)}`))),
          h('div', { style: { textAlign: 'right' } }, h('b', { class: 'tier-' + tier, style: { fontSize: '20px' } }, formatLoadPercent(ch.loadRatio)), h('div.tiny.muted', loadTierLabel(ch.loadRatio)))),
        h('div.loadbar', { role: 'img', 'aria-label': `Load ${formatLoadPercent(ch.loadRatio)}` }, h('i', { style: { width: pct + '%', '--c': `var(--${tier})` } }),
          h('span.mark', { style: { left: (0.7 / 1.2 * 100) + '%' } }), h('span.mark', { style: { left: (1 / 1.2 * 100) + '%' } })),
        h('div.load-scale', h('span', { style: { left: (0.7 / 1.2 * 100) + '%' } }, '70%'), h('span', { style: { left: (1 / 1.2 * 100) + '%' } }, '100%')));
      const b = store.get().build;
      const eff = [...SLOT_INFO.map(([s, k]) => [k, b.armor[s]]), ...b.rings.map((n) => ['rings', n]), ...b.weapons.map((n) => ['weapons', n])]
        .filter(([k, n]) => !isNone(n) && effectText(k, n));
      effectsBox.replaceChildren(...(eff.length ? [h('div.sec-title', 'Item effects'), h('div.card.list', eff.map(([k, n]) => h('button.slot', { onclick: () => openDetail(k, n) },
        itemIcon(k, n, 32), h('div.grow', h('div.small', n), h('div.slot-meta', effectText(k, n))))))] : []));
    }

    armorRows(); ringTiles(); weaponTiles(); numbers();
    root.append(h('div.sec-title', 'Armor', h('span.tiny.faint', 'Values at your upgrade level')), armorBox,
      h('div.sec-title', 'Rings'), ringsBox, h('div.sec-title', 'Weapons'), weaponsBox,
      h('div.sec-title', 'Defense'), defBox, h('div.sec-title', 'Weight'), weightBox, effectsBox);
    return {
      update(why) {
        if (why === 'level') { numbers(); return; }
        armorRows(); ringTiles(); weaponTiles(); numbers();
      },
    };
  },
};

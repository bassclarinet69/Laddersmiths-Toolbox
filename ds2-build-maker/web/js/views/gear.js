// Gear tab: armor (with upgrade level), rings, weapons, defenses, weight.
import { h, icon, stepper } from '../dom.js';
import { itemIcon, armorDefs, armorLineNode, effectText, isNone, row, openDetail } from '../catalog.js';
import { openPicker } from '../picker.js';
import { formatWeight, formatEquipLoad, formatLoadPercent } from '../../../port/core/format.js';
import { sico } from '../sicons.js';
import { SLOT_INFO, DEF_INFO, loadTier, loadTierLabel } from '../util.js';

// build.weapons order: right hand 1-3, then left hand 1-3 (the game's six weapon slots)
const WEAPON_SLOTS = ['Right 1', 'Right 2', 'Right 3', 'Left 1', 'Left 2', 'Left 3'];

export default {
  id: 'gear', label: 'Gear', icon: 'gear', art: 'gear',
  render(ctx, root) {
    const { D, store } = ctx;
    const ringId = (name) => { const r = row('rings', name); return r ? r[r.length - 1] : 0; };

    function reqBadge(req) {
      if (!req || req.met) return null;
      const [s, d, i, f] = req.req; const need = [['STR', s], ['DEX', d], ['INT', i], ['FTH', f]].filter(([, v]) => v).map(([l, v]) => `${l} ${v}`).join(' ');
      return h('span.badge.bad', h('img.badge-art', { src: 'Assets/Icons/UI/cant_use.png', alt: '', width: 14, height: 14 }), `Needs ${need}`);
    }

    // ---- armor ----
    const armorBox = h('div.card.list');
    const levelSteps = {}, defBoxes = {};
    const defsFor = (kind, name, level) => [h('div', armorLineNode(kind, name, level)), armorDefs(kind, name, level)];
    function armorMetas() {
      const b = store.get().build, ch = ctx.character();
      for (const [slot, kind] of SLOT_INFO) if (defBoxes[slot] && !isNone(b.armor[slot])) {
        defBoxes[slot].replaceChildren(...defsFor(kind, b.armor[slot], ch.levels.actual[slot]));
      }
    }
    function armorRows() {
      const b = store.get().build, ch = ctx.character();
      armorBox.replaceChildren(...SLOT_INFO.map(([slot, kind, label]) => {
        const name = b.armor[slot], r = row(kind, name), cap = r[D.col[kind].upgrade_type] || 0;
        const btn = h('button.slot', { type: 'button', 'aria-label': `${label}: ${isNone(name) ? 'empty' : name}. Change`,
          onclick: () => openPicker({ kind, current: name, title: label, onpick: (n) => ctx.change(`${label}: ${isNone(n) ? 'removed' : n}`, (s) => { s.build.armor[slot] = n; }, 'redraw') }) },
        itemIcon(kind, name, 46),
        h('div.grow', h('div.slot-label', label), h('div.slot-name.clamp2', isNone(name) ? 'Empty' : name),
          reqBadge(ch.reqs[slot]), isNone(name) ? h('div.slot-meta', 'Tap to choose') : null));
        // the defense strip gets the card's full width, under the name and the stepper
        defBoxes[slot] = h('div.slot-defs', { hidden: isNone(name) }, isNone(name) ? null : defsFor(kind, name, ch.levels.actual[slot]));
        let step = null;
        if (cap > 0) {   // stored as typed 0-10 like the original; +5-cap items use half of it
          const actual = ch.levels.actual[slot];
          step = stepper({ value: actual, min: 0, max: cap, small: true, label: `${label} upgrade level`,
            onchange: (v) => store.update((s) => { s.build.armorLevel[slot] = cap === 5 ? v * 2 : v; }, 'level') });
          levelSteps[slot] = step;
        } else delete levelSteps[slot];
        return h('div.slot-wrap.armor-wrap', btn, step ? h('div', { style: { display: 'grid', justifyItems: 'center', gap: '2px' } }, h('span.tiny.faint', 'Upgrade'), step) : h('div'), defBoxes[slot]);
      }));
    }

    // ---- rings & weapons ----
    function tile(kind, name, label, onpick, note, badge, hand) {
      return h('button.tile', { type: 'button', 'aria-label': `${label}: ${isNone(name) ? 'empty' : name}. Change`,
        onclick: () => openPicker({ kind, current: name, title: label, onpick, note }) },
      itemIcon(kind, name, innerWidth <= 340 ? 32 : 40, hand), h('div', { style: { minWidth: 0 } }, h('div.slot-label', label), h('div.slot-name', isNone(name) ? 'Empty' : name), badge || null));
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
      const t = (i) => tile('weapons', b.weapons[i], WEAPON_SLOTS[i],
        (n) => ctx.change(`${WEAPON_SLOTS[i]}: ${isNone(n) ? 'removed' : n}`, (s) => { s.build.weapons[i] = n; }, 'redraw'),
        null, reqBadge(ch.reqs[`weapon${i + 1}`]), i >= 3 ? 'left' : 'right');
      // rows pair left k with right k; left hand on the left, as in the game's equipment screen
      weaponsBox.replaceChildren(h('div.hand-label', 'Left hand'), h('div.hand-label', 'Right hand'),
        ...[0, 1, 2].flatMap((k) => [t(k + 3), t(k)]));
    }

    // ---- defenses & weight ----
    const defBox = h('div'), weightBox = h('div.card.card-pad'), effectsBox = h('div');
    function numbers() {
      const ch = ctx.character();
      defBox.replaceChildren(h('div.def-grid', DEF_INFO.map(([k, l]) => h('div.def-cell', h('span', sico(k, { size: 20 }), l), h('b', ch.defense[k]))),
        h('div.def-cell', h('span', sico('poiseTotal', { size: 20 }), 'Poise'), h('b', Math.trunc(ch.poise)))));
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
      // effects that need a female character (Loyce, Ivory King) say whether they apply to this build
      const female = b.gender === 'female';
      const effNote = (t) => (/when female/i.test(t) ? h('span', { class: female ? 'pos' : 'neg' }, female ? ' · active' : ' · inactive (male)') : null);
      effectsBox.replaceChildren(...(eff.length ? [h('div.sec-title', 'Item effects'), h('div.card.list', eff.map(([k, n]) => h('button.slot', { onclick: () => openDetail(k, n) },
        itemIcon(k, n, 32), h('div.grow', h('div.small', n), h('div.slot-meta', effectText(k, n), effNote(effectText(k, n)))))))] : []));
    }

    armorRows(); ringTiles(); weaponTiles(); numbers();
    root.append(h('div.sec-title', 'Armor', h('span.tiny.faint', 'Values at your upgrade level')), armorBox,
      h('div.sec-title', 'Rings'), ringsBox, h('div.sec-title', 'Weapons'), weaponsBox,
      h('div.sec-title', 'Defense'), defBox, h('div.sec-title', 'Weight'), weightBox, effectsBox);
    return {
      update(why) {
        if (why === 'level') { armorMetas(); numbers(); return; }
        armorRows(); ringTiles(); weaponTiles(); numbers();
      },
    };
  },
};

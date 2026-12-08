// Small shared helpers for views.
export const loadTier = (ratio) => (ratio <= 0.7 ? 'ok' : ratio <= 1 ? 'warn' : 'bad');
export const loadTierLabel = (ratio) => (ratio <= 0.7 ? 'Normal roll' : ratio <= 1 ? 'Heavy roll' : 'Overloaded');
export const STAT_INFO = [
  ['vgr', 'Vigor', 'Vigor'], ['end', 'Endurance', 'Endurance'], ['vit', 'Vitality', 'Vitality'], ['att', 'Attunement', 'Attunement'],
  ['str', 'Strength', 'Strength'], ['dex', 'Dexterity', 'Dexterity'], ['adp', 'Adaptability', 'Adaptability'],
  ['int', 'Intelligence', 'Intelligence'], ['fth', 'Faith', 'Faith'],
];
export const SLOT_INFO = [['helm', 'helms', 'Head'], ['chest', 'chests', 'Chest'], ['arms', 'arms', 'Arms'], ['legs', 'legs', 'Legs']];
export const DEF_INFO = [['strike', 'Strike', 'phys'], ['slash', 'Slash', 'phys'], ['thrust', 'Thrust', 'phys'], ['magic', 'Magic', 'magic'],
  ['fire', 'Fire', 'fire'], ['lightning', 'Lightning', 'lightning'], ['dark', 'Dark', 'dark'], ['poison', 'Poison', 'poison'],
  ['bleed', 'Bleed', 'bleed'], ['petrify', 'Petrify', 'petrify'], ['curse', 'Curse', 'curse']];
export const fmt1 = (v) => (Math.round(v * 10) / 10).toString();
export const signed = (v, d = 0) => { const r = d ? Math.round(v * 10 ** d) / 10 ** d : Math.round(v); return (r > 0 ? '+' : r < 0 ? '−' : '±') + Math.abs(r); };

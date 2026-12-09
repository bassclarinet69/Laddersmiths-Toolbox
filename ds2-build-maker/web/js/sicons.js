// The game's own stat icons (Assets/Icons/Stats, 26 px), used in place of coloured dots.
// sico(key) for a character value, sico(key, { armor: true }) for a value printed on an armor piece
// (the game draws those with the chest-plate variant). The label next to an icon always stays in the
// text or aria-label, so the icon is decoration (alt="").
import { h } from './dom.js';

export const SICON_DIR = 'Assets/Icons/Stats/';

const FILES = {
  // defenses and resistances (each has an _Armor variant)
  strike: 'Physical_Defense_Strike', slash: 'Physical_Defense_Slash', thrust: 'Physical_Defense_Thrust', phys: 'Physical_Defense',
  magic: 'Magic_Defense', fire: 'Fire_Defense', lightning: 'Lightning_Defense', dark: 'Dark_Defense',
  poison: 'Poison_Resist', bleed: 'Bleed_Resist', petrify: 'Petrify_Resist', curse: 'Curse_Resist', poise: 'Poise',
  // attack
  'atk.physical': 'Physical_Attack', 'atk.magic': 'Magic_Attack', 'atk.fire': 'Fire_Attack', 'atk.lightning': 'Lightning_Attack',
  'atk.dark': 'Dark_Attack', 'atk.poison': 'Poison_Effect', 'atk.bleed': 'Bleed_Effect',
  // attack bonuses from stats
  'bonus.str': 'Physical_Attack_Strength', 'bonus.dex': 'Physical_Attack_Dexterity', 'bonus.magic': 'Magic_Attack_Bonus',
  'bonus.fire': 'Fire_Attack_Bonus', 'bonus.lightning': 'Lightning_Attack_Bonus', 'bonus.dark': 'Dark_Attack_Bonus',
  'bonus.poison': 'Poison_Attack_Bonus', 'bonus.bleed': 'Bleed_Attack_Bonus', mundane: 'Mundane',
  // attributes
  vgr: 'Vigor', end: 'Endurance', vit: 'Vitality', att: 'Attunement', str: 'Strength', dex: 'Dexterity', adp: 'Adaptability',
  int: 'Intelligence', fth: 'Faith',
  // character and item values (Item_Discovery is Dark Souls III's Luck icon: DS2 has none;
  // Rubbish, the item, marks the lowest stat, which Mundane scales with)
  level: 'Soul_Level', soulMemory: 'Soul_Memory', hp: 'HP', stamina: 'Stamina', equipLoad: 'Equipment_Load', weight: 'Weight',
  poiseTotal: 'Poise_Total', agility: 'Agility', castSpeed: 'Spellcasting_Speed', slots: 'Spell_Attunement_Slots',
  durability: 'Durability', itemDiscovery: 'Item_Discovery', lowest: 'Rubbish', emptyWeapon: 'Weapon_Empty', emptyOffhand: 'Offhand_Empty', emptyRing: 'Ring_Empty', emptyHead: 'Head_Empty', emptyChest: 'Chest_Empty', emptyArms: 'Arms_Empty', emptyLegs: 'Legs_Empty', gender: 'Gender', counter: 'Counter_Strength', poiseDamage: 'Poise_Damage', stability: 'Stability',
};
const ARMOR = new Set(['strike', 'slash', 'thrust', 'phys', 'magic', 'fire', 'lightning', 'dark', 'poison', 'bleed', 'petrify', 'curse', 'poise']);

export const sicoFile = (key, armor = false) => (FILES[key] ? FILES[key] + (armor && ARMOR.has(key) ? '_Armor' : '') : null);
/** Every icon file the UI can show (the service worker precaches them). */
export const SICON_FILES = [...new Set(Object.keys(FILES).flatMap((k) => [sicoFile(k), ARMOR.has(k) ? sicoFile(k, true) : null]).filter(Boolean))];

export function sico(key, { armor = false, size = 18 } = {}) {
  const f = sicoFile(key, armor);
  if (!f) return null;
  return h('img.sico', { src: `${SICON_DIR}${f}.png`, width: size, height: size, alt: '', decoding: 'async', draggable: false, style: { '--s': size + 'px' } });
}

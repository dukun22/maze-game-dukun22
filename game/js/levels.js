// The nine gates of the temple: each level is a named hall with its own stone palette,
// guardian mix, trap density and a short exchange between Sari the cartographer (who maps
// from the entrance camp) and the voice carved above the gate.

export const DIFFICULTIES = [
  { id: 'explorer', name: 'Explorer', blurb: 'Slow guardians, gentle traps, generous par time.', enemySpeed: 0.72, enemyDamage: 7, trapDamage: 6, parScale: 1.5, scoreScale: 1 },
  { id: 'delver', name: 'Delver', blurb: 'The temple as its builders intended.', enemySpeed: 1.0, enemyDamage: 12, trapDamage: 10, parScale: 1.0, scoreScale: 1.5 },
  { id: 'doomed', name: 'Doomed', blurb: 'Fast stone, sharp darts, thin mercy.', enemySpeed: 1.32, enemyDamage: 18, trapDamage: 15, parScale: 0.75, scoreScale: 2.25 },
];

// Wall palettes: base stone, mortar shadow, moss/trim accent, torchlight tint, fog colour.
export const LEVELS = [
  {
    name: 'Gate I — The Drowned Steps', size: 15, par: 75, guardians: 2, wraiths: 0, idols: 0,
    traps: 3, darts: 1, doors: 1, relics: 7, torches: 14,
    palette: { stone: '#5d6b5a', dark: '#33402f', accent: '#7fae6d', trim: '#c9b458', fog: '#0d1710', ceil: '#16241a', floor: '#2a3324' },
    intro: [['Sari', 'First gate, and already the jungle is inside the walls. Mind the wet stone.'],
            ['Gate voice', 'WHO WALKS, IS COUNTED. WHO RUNS, IS REMEMBERED.']],
  },
  {
    name: 'Gate II — Hall of Bats', size: 17, par: 90, guardians: 3, wraiths: 0, idols: 0,
    traps: 4, darts: 2, doors: 1, relics: 8, torches: 16,
    palette: { stone: '#6b5d4f', dark: '#40352a', accent: '#a98a5f', trim: '#d8c27a', fog: '#171008', ceil: '#241a10', floor: '#38301f' },
    intro: [['Sari', 'Bats roost in the vaulting. Their droppings mark the old processional way.'],
            ['Gate voice', 'THE DARK KEEPS WHAT THE TORCH FORGETS.']],
  },
  {
    name: 'Gate III — The Serpent Court', size: 19, par: 105, guardians: 3, wraiths: 1, idols: 0,
    traps: 5, darts: 2, doors: 2, relics: 9, torches: 18,
    palette: { stone: '#4f6b5e', dark: '#2c4038', accent: '#58b08a', trim: '#e0c766', fog: '#0a1712', ceil: '#12241c', floor: '#24382c' },
    intro: [['Sari', 'Serpent carvings, and something vine-thin moving between them. A wraith.'],
            ['Gate voice', 'THE COIL DOES NOT HURRY. NEITHER SHOULD YOU.']],
  },
  {
    name: 'Gate IV — Cistern of Echoes', size: 21, par: 120, guardians: 4, wraiths: 1, idols: 1,
    traps: 6, darts: 3, doors: 2, relics: 10, torches: 20,
    palette: { stone: '#4a5d6e', dark: '#2a3742', accent: '#5f96b8', trim: '#cfd8dc', fog: '#0a1218', ceil: '#101c26', floor: '#22303c' },
    intro: [['Sari', 'Water somewhere below. Every step comes back to you twice — so do theirs.'],
            ['Gate voice', 'LISTEN: THE STONE ANSWERS IN YOUR OWN VOICE.']],
  },
  {
    name: 'Gate V — The Gilded Maze', size: 23, par: 135, guardians: 4, wraiths: 2, idols: 1,
    traps: 7, darts: 3, doors: 2, relics: 11, torches: 22,
    palette: { stone: '#7a6a45', dark: '#4a3f26', accent: '#c9a84c', trim: '#ffe9a3', fog: '#181206', ceil: '#2a2008', floor: '#453a1e' },
    intro: [['Sari', 'Gold leaf on every third block. The relics here are bait, and the bait is real.'],
            ['Gate voice', 'TAKE, AND BE WEIGHED. LEAVE, AND BE LIGHT.']],
  },
  {
    name: 'Gate VI — Ashes of the Kiln Priests', size: 25, par: 150, guardians: 5, wraiths: 2, idols: 1,
    traps: 8, darts: 4, doors: 3, relics: 12, torches: 24,
    palette: { stone: '#6e5248', dark: '#422e28', accent: '#c46a4a', trim: '#e8b07a', fog: '#180d08', ceil: '#2a1710', floor: '#3e2a20' },
    intro: [['Sari', 'The kilns burned for a century. The ash never settled; it patrols.'],
            ['Gate voice', 'WHAT BURNED HERE STILL GUARDS THE DOOR.']],
  },
  {
    name: 'Gate VII — The Sunken Library', size: 27, par: 170, guardians: 5, wraiths: 3, idols: 2,
    traps: 9, darts: 4, doors: 3, relics: 13, torches: 26,
    palette: { stone: '#565a72', dark: '#32364a', accent: '#7a86c4', trim: '#d8dcff', fog: '#0c0e1a', ceil: '#161a30', floor: '#2a2e48' },
    intro: [['Sari', 'Ten thousand scrolls under black water. Take the dry ones; leave the rest.'],
            ['Gate voice', 'EVERY PAGE READ IS A PAGE OWED.']],
  },
  {
    name: 'Gate VIII — Court of the Ninth Bell', size: 29, par: 190, guardians: 6, wraiths: 3, idols: 2,
    traps: 10, darts: 5, doors: 3, relics: 14, torches: 28,
    palette: { stone: '#6b4a5e', dark: '#402a38', accent: '#b45f8a', trim: '#f2c4dc', fog: '#170a12', ceil: '#26101e', floor: '#3c2434' },
    intro: [['Sari', 'Eight bells hang silent. The ninth is missing — the guardians are looking for it.'],
            ['Gate voice', 'WHEN THE NINTH BELL RINGS, NO ONE LEAVES UNCOUNTED.']],
  },
  {
    name: 'Gate IX — The Heart Vault', size: 31, par: 220, guardians: 7, wraiths: 4, idols: 3,
    traps: 12, darts: 6, doors: 4, relics: 16, torches: 32,
    palette: { stone: '#71563a', dark: '#453322', accent: '#e08a3c', trim: '#ffd27a', fog: '#1a0f04', ceil: '#2e1c08', floor: '#4a3418' },
    intro: [['Sari', 'The Heart Vault. Whatever the temple is counting, it finishes counting here.'],
            ['Gate voice', 'NINE GATES. ONE NAME LEFT TO CARVE. YOURS, OR OURS.']],
  },
];

export const RELIC_TYPES = [
  { id: 'coin', name: 'Sun coin', score: 50, color: '#ffd94d' },
  { id: 'jade', name: 'Jade mask', score: 150, color: '#3fd68f' },
  { id: 'ruby', name: 'Heart ruby', score: 300, color: '#ff4d6d' },
  { id: 'scroll', name: 'Dry scroll', score: 120, color: '#f2e3b3' },
  { id: 'crystal', name: 'Bell crystal', score: 250, color: '#7ad4ff' },
];

export const GATE_COUNT = LEVELS.length;
export const TOTAL_RELICS = LEVELS.reduce((sum, l) => sum + l.relics, 0);
export const TOTAL_GUARDIANS = LEVELS.reduce((sum, l) => sum + l.guardians + l.wraiths + l.idols, 0);

export const STORY = [
  'Nine gates stand between the river camp and the Heart Vault,',
  'and the temple counts every step taken inside it.',
  'Cartographer Sari maps from the entrance; you walk the dark.',
  'Find each Gate Key, gather what relics you dare,',
  'and reach the beacon before the guardians finish their count.',
];

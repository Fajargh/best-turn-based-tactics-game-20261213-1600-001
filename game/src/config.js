// Emberfall Tactics — static data: terrain, classes, abilities, campaign maps.
export const COLS = 12, ROWS = 9, TILE = 64;
export const BOARD_X = 28, BOARD_Y = 118;

export const TERRAIN = {
  '.': { name: 'Ashen Plain', cost: 1, def: 0, avoid: 0, desc: 'Open ground. No bonus.' },
  'F': { name: 'Emberwood', cost: 2, def: 2, avoid: 15, desc: 'Cover: +2 DEF, +15 avoid. Slow to cross.' },
  'H': { name: 'Cinder Hill', cost: 2, def: 1, avoid: 10, desc: 'High ground: +1 DEF, +10 avoid, +1 range for ranged units, +2 damage downhill.' },
  'R': { name: 'Glass River', cost: 99, def: 0, avoid: 0, desc: 'Impassable. Ranged units can shoot across it.' },
  'U': { name: 'Sunken Ruins', cost: 1, def: 3, avoid: 10, desc: 'Old stone: +3 DEF, +10 avoid.' },
  'S': { name: 'Ember Shrine', cost: 1, def: 2, avoid: 0, desc: 'Restores 6 HP at the start of your phase. Seize it to win Map II.' },
  'B': { name: 'Burnt Bridge', cost: 1, def: 0, avoid: 0, desc: 'A scorched crossing over the river.' },
};

export const ABILITIES = {
  cleave:   { id: 'cleave', name: 'Ember Cleave', icon: '⚔', range: [1, 1], power: 5, cd: 3, kind: 'damage', splash: true, desc: 'Heavy strike; splashes 4 damage to enemies beside the target.' },
  rally:    { id: 'rally', name: 'Rallying Cry', icon: '✦', range: [0, 0], power: 0, cd: 4, kind: 'rally', desc: 'Allies within 2 tiles gain +3 ATK until your next phase.' },
  pierce:   { id: 'pierce', name: 'Piercing Shot', icon: '➶', range: [2, 4], power: 4, cd: 3, kind: 'damage', pierce: true, desc: 'Long shot that ignores terrain defense.' },
  snare:    { id: 'snare', name: 'Thorn Snare', icon: '❧', range: [2, 3], power: 1, cd: 3, kind: 'snare', desc: 'Roots the target: it cannot move next phase.' },
  fireball: { id: 'fireball', name: 'Cinderfall', icon: '☄', range: [1, 3], power: 6, cd: 3, kind: 'damage', burn: true, splash: true, desc: 'Explosive fire: splashes and sets the target Burning (3 dmg/phase).' },
  frost:    { id: 'frost', name: 'Glass Frost', icon: '❄', range: [1, 3], power: 2, cd: 2, kind: 'frost', desc: 'Chills the target: -3 ATK and -2 movement next phase.' },
  heal:     { id: 'heal', name: 'Dawn Mend', icon: '✚', range: [0, 3], power: 14, cd: 0, kind: 'heal', desc: 'Restore 14 HP to an ally (or self).' },
  aegis:    { id: 'aegis', name: 'Aegis Ward', icon: '⛨', range: [0, 3], power: 10, cd: 3, kind: 'shield', desc: 'Grant an ally a 10-point shield that absorbs damage.' },
};

export const CLASSES = {
  blade:  { name: 'Bladewarden', glyph: '♞', color: '#e4572e', dark: '#7c2d12', hp: 34, atk: 11, def: 5, spd: 7, move: 5, range: [1, 1], abilities: ['cleave', 'rally'] },
  archer: { name: 'Thorn Archer', glyph: '➶', color: '#2e9e6b', dark: '#14532d', hp: 24, atk: 10, def: 3, spd: 9, move: 5, range: [2, 3], abilities: ['pierce', 'snare'] },
  mage:   { name: 'Cinder Mage', glyph: '☄', color: '#8b5cf6', dark: '#4c1d95', hp: 22, atk: 12, def: 2, spd: 6, move: 4, range: [1, 3], abilities: ['fireball', 'frost'] },
  cleric: { name: 'Dawn Cleric', glyph: '✚', color: '#eab308', dark: '#713f12', hp: 26, atk: 7, def: 4, spd: 8, move: 5, range: [1, 2], abilities: ['heal', 'aegis'] },
  husk:   { name: 'Ash Husk', glyph: '♟', color: '#64748b', dark: '#1e293b', hp: 22, atk: 8, def: 3, spd: 4, move: 4, range: [1, 1], abilities: [] },
  stinger:{ name: 'Glass Stinger', glyph: '➹', color: '#0ea5e9', dark: '#0c4a6e', hp: 18, atk: 9, def: 2, spd: 8, move: 5, range: [2, 3], abilities: [] },
  brute:  { name: 'Cinder Brute', glyph: '♜', color: '#b91c1c', dark: '#450a0a', hp: 42, atk: 13, def: 6, spd: 3, move: 3, range: [1, 1], abilities: [] },
  warlord:{ name: 'Ashen Warlord', glyph: '♛', color: '#111827', dark: '#000000', hp: 52, atk: 14, def: 7, spd: 6, move: 4, range: [1, 2], abilities: [] },
};

export const HEROES = [
  { id: 'kael', name: 'Kael', cls: 'blade', title: 'Bladewarden of the Vale' },
  { id: 'lyra', name: 'Lyra', cls: 'archer', title: 'Thorn Archer' },
  { id: 'mira', name: 'Mira', cls: 'mage', title: 'Cinder Mage' },
  { id: 'sera', name: 'Sera', cls: 'cleric', title: 'Dawn Cleric' },
];

export const MAPS = [
  {
    name: 'I · The Ashen Ford', objective: 'rout', objectiveText: 'Rout the enemy force',
    intro: 'Ash husks hold the ford. Cross the bridge, use the Emberwood for cover, and break them.',
    grid: [
      '..FF...RR..H',
      '.F....HRR...',
      '...UU..RR.F.',
      'H...F..BB..F',
      '..F....RR...',
      '....UU.RR.H.',
      '.H...F.RR...',
      '..FF...RR.FF',
      '....H..RR..U',
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6]],
    enemies: [
      ['husk', 8, 3], ['husk', 9, 5], ['stinger', 10, 2], ['husk', 8, 6],
      ['stinger', 11, 4], ['brute', 10, 6], ['husk', 9, 1],
    ],
  },
  {
    name: 'II · Shrine of Embers', objective: 'seize', objectiveText: 'Seize the Ember Shrine (end a hero’s action on it) — or rout them',
    intro: 'The shrine still burns. Reach it through the ruins while stingers rain glass from the hills.',
    grid: [
      'H..FF....FF.',
      '.F...UU...H.',
      '...F....F...',
      '..U..SS..U..',
      '....FSSF....',
      '.H...UU...H.',
      '...F....F...',
      '.FF..HH..FF.',
      '..H......H..',
    ],
    heroes: [[1, 7], [0, 6], [2, 8], [0, 8]],
    enemies: [
      ['husk', 5, 2], ['stinger', 9, 1], ['husk', 7, 5], ['brute', 6, 3],
      ['stinger', 2, 1], ['husk', 9, 6], ['stinger', 10, 4], ['husk', 4, 5],
    ],
  },
  {
    name: 'III · The Warlord’s Pyre', objective: 'commander', objectiveText: 'Defeat the Ashen Warlord',
    intro: 'The Warlord waits on the pyre hill, guarded by brutes. Flank him, burn him, bring him down.',
    grid: [
      '..FF..HH..FF',
      '.F...UUUU..F',
      '...F.HHHH...',
      'H...FHHHH.U.',
      '..U..HHHH...',
      '....FUUUU.F.',
      '.H...F....H.',
      '..FF...RR.F.',
      '....H..RR..U',
    ],
    heroes: [[1, 4], [0, 3], [0, 6], [1, 7]],
    enemies: [
      ['warlord', 8, 3], ['brute', 7, 2], ['brute', 7, 5], ['stinger', 10, 1],
      ['stinger', 11, 5], ['husk', 6, 6], ['husk', 5, 1], ['stinger', 9, 7],
    ],
  },
];

export const UPGRADES = [
  { id: 'vigor', name: 'Ember Vigor', icon: '♥', desc: 'All heroes +8 max HP and heal 8.' },
  { id: 'edge', name: 'Sharpened Edge', icon: '⚔', desc: 'All heroes +2 ATK.' },
  { id: 'boots', name: 'Ashwalker Boots', icon: '➤', desc: 'All heroes +1 movement.' },
  { id: 'ward', name: 'Stone Ward', icon: '⛨', desc: 'All heroes +2 DEF.' },
];

export const DIFFICULTIES = {
  story:  { name: 'Story', enemyHp: 0.8, enemyAtk: -2, desc: 'A gentler vale.' },
  normal: { name: 'Normal', enemyHp: 1, enemyAtk: 0, desc: 'The intended fight.' },
  heroic: { name: 'Heroic', enemyHp: 1.25, enemyAtk: 2, desc: 'The ash fights back.' },
};

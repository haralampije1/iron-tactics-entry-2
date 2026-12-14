// Iron Tactics - Configuration
// Logical grid: 16x12 tiles, renderer scales to window

export const GRID = {
  width: 16,
  height: 12,
  tileSize: 48,
};

export const VIEWPORT = {
  width: GRID.width * GRID.tileSize,
  height: GRID.height * GRID.tileSize,
};

export const COLORS = {
  // UI
  bg: '#0d1117',
  panelBg: 'rgba(13, 17, 23, 0.95)',
  panelBorder: '#30363d',
  text: '#e6edf3',
  textMuted: '#8b949e',
  accent: '#58a6ff',
  accentHover: '#79b8ff',
  success: '#3fb950',
  warning: '#d29922',
  danger: '#f85149',

  // Teams
  player: '#58a6ff',
  playerLight: '#79b8ff',
  enemy: '#f85149',
  enemyLight: '#ff7b72',

  // Terrain
  grass: '#1a2e1a',
  grassDark: '#142414',
  water: '#0d2a4a',
  waterDeep: '#081a30',
  sand: '#3d3226',
  stone: '#2d2d2d',
  lava: '#4a140a',

  // UI Elements
  hpHigh: '#3fb950',
  hpMid: '#d29922',
  hpLow: '#f85149',
  apActive: '#58a6ff',
  apSpent: '#21262d',
  rangeMove: 'rgba(88, 166, 255, 0.2)',
  rangeAttack: 'rgba(248, 81, 73, 0.2)',
  rangeAbility: 'rgba(163, 113, 247, 0.2)',
  highlight: '#58a6ff',
  highlightEnemy: '#f85149',
};

export const UNIT_CLASSES = {
  // Player classes
  SENTINEL: {
    name: 'Sentinel',
    icon: '🛡',
    maxHp: 120,
    move: 3,
    ap: 3,
    armor: 2,
    abilities: ['TAUNT', 'SHIELD_BASH', 'FORTIFY'],
    desc: 'Heavy defender. High armor, draws enemy fire.',
  },
  VANGUARD: {
    name: 'Vanguard',
    icon: '⚔',
    maxHp: 90,
    move: 4,
    ap: 3,
    armor: 1,
    abilities: ['CHARGE', 'CLEAVE', 'RALLY'],
    desc: 'Frontline fighter. Mobile, excels at flanking.',
  },
  ARCANIST: {
    name: 'Arcanist',
    icon: '🔮',
    maxHp: 60,
    move: 3,
    ap: 3,
    armor: 0,
    abilities: ['FIREBOLT', 'CHAIN_LIGHTNING', 'TELEPORT'],
    desc: 'Ranged damage dealer. Fragile but devastating.',
  },
  CHAPLAIN: {
    name: 'Chaplain',
    icon: '✨',
    maxHp: 70,
    move: 3,
    ap: 3,
    armor: 1,
    abilities: ['HEAL', 'BLESS', 'SANCTIFY'],
    desc: 'Support specialist. Heals and buffs allies.',
  },
  SCOUT: {
    name: 'Scout',
    icon: '🏹',
    maxHp: 55,
    move: 5,
    ap: 3,
    armor: 0,
    abilities: ['SNIPE', 'OVERWATCH', 'SMOKE_BOMB'],
    desc: 'Long-range harasser. High mobility, stealth.',
  },

  // Enemy classes
  GRUNT: {
    name: 'Grunt',
    icon: '👹',
    maxHp: 40,
    move: 3,
    ap: 2,
    armor: 0,
    abilities: ['STRIKE'],
    desc: 'Basic foot soldier. Weak alone, dangerous in numbers.',
  },
  HEAVY: {
    name: 'Heavy',
    icon: '🤖',
    maxHp: 80,
    move: 2,
    ap: 2,
    armor: 2,
    abilities: ['SMASH', 'GUARD'],
    desc: 'Armored brute. Slow but hits hard.',
  },
  SNIPER: {
    name: 'Sniper',
    icon: '🎯',
    maxHp: 35,
    move: 3,
    ap: 2,
    armor: 0,
    abilities: ['PIERCING_SHOT', 'REPOSITION'],
    desc: 'Long-range attacker. Prioritizes low-HP targets.',
  },
  SHAMAN: {
    name: 'Shaman',
    icon: '🌑',
    maxHp: 50,
    move: 3,
    ap: 2,
    armor: 0,
    abilities: ['CURSE', 'SUMMON_SPIRIT', 'HEAL_ALLY'],
    desc: 'Enemy support. Debuffs players, heals allies.',
  },
  BOSS: {
    name: 'Warlord',
    icon: '👑',
    maxHp: 200,
    move: 3,
    ap: 4,
    armor: 3,
    abilities: ['DEVASTATE', 'COMMAND', 'IRON_WILL'],
    desc: 'Mission boss. Multiple actions, powerful abilities.',
  },
};

export const ABILITIES = {
  // Player abilities
  TAUNT: { id: 'TAUNT', name: 'Taunt', type: 'self', range: 0, apCost: 1, cooldown: 2, desc: 'Draw enemy attention for 1 turn. Gain +2 Armor.' },
  SHIELD_BASH: { id: 'SHIELD_BASH', name: 'Shield Bash', type: 'attack', range: 1, apCost: 2, cooldown: 3, damage: 25, desc: 'Deal 25 damage and Stun target for 1 turn.' },
  FORTIFY: { id: 'FORTIFY', name: 'Fortify', type: 'self', range: 0, apCost: 1, cooldown: 4, desc: 'Gain +3 Armor and 15 Temp HP for 2 turns.' },
  CHARGE: { id: 'CHARGE', name: 'Charge', type: 'move_attack', range: 4, apCost: 2, cooldown: 3, damage: 30, desc: 'Move up to 4 tiles and attack for 30 damage.' },
  CLEAVE: { id: 'CLEAVE', name: 'Cleave', type: 'attack_aoe', range: 1, apCost: 2, cooldown: 3, damage: 20, desc: 'Attack all adjacent enemies for 20 damage.' },
  RALLY: { id: 'RALLY', name: 'Rally', type: 'support_aoe', range: 2, apCost: 2, cooldown: 4, heal: 20, desc: 'Heal all allies within 2 tiles for 20 HP.' },
  FIREBOLT: { id: 'FIREBOLT', name: 'Firebolt', type: 'attack', range: 5, apCost: 1, cooldown: 0, damage: 18, desc: 'Launch a firebolt dealing 18 damage. No cooldown.' },
  CHAIN_LIGHTNING: { id: 'CHAIN_LIGHTNING', name: 'Chain Lightning', type: 'attack_chain', range: 4, apCost: 2, cooldown: 4, damage: 25, desc: 'Hit target for 25, chains to 2 nearby enemies for 15.' },
  TELEPORT: { id: 'TELEPORT', name: 'Teleport', type: 'move', range: 6, apCost: 1, cooldown: 3, desc: 'Instantly move to any tile within 6 range.' },
  HEAL: { id: 'HEAL', name: 'Heal', type: 'support', range: 3, apCost: 1, cooldown: 1, heal: 30, desc: 'Restore 30 HP to an ally.' },
  BLESS: { id: 'BLESS', name: 'Bless', type: 'support', range: 2, apCost: 1, cooldown: 3, desc: 'Grant +1 AP and +10% damage to ally for 2 turns.' },
  SANCTIFY: { id: 'SANCTIFY', name: 'Sanctify', type: 'support_aoe', range: 2, apCost: 2, cooldown: 5, desc: 'Cleanse debuffs and grant Immunity to all allies in range for 1 turn.' },
  SNIPE: { id: 'SNIPE', name: 'Snipe', type: 'attack', range: 7, apCost: 2, cooldown: 2, damage: 35, desc: 'Precision shot dealing 35 damage. Ignores 1 Armor.' },
  OVERWATCH: { id: 'OVERWATCH', name: 'Overwatch', type: 'self', range: 0, apCost: 1, cooldown: 3, desc: 'Enter Overwatch: auto-attack first enemy entering range.' },
  SMOKE_BOMB: { id: 'SMOKE_BOMB', name: 'Smoke Bomb', type: 'aoe', range: 3, apCost: 1, cooldown: 4, desc: 'Create smoke cloud (radius 2). Units inside gain Evasion.' },

  // Enemy abilities
  STRIKE: { id: 'STRIKE', name: 'Strike', type: 'attack', range: 1, apCost: 1, cooldown: 0, damage: 12, desc: 'Basic melee attack.' },
  SMASH: { id: 'SMASH', name: 'Smash', type: 'attack', range: 1, apCost: 2, cooldown: 2, damage: 28, desc: 'Heavy attack dealing 28 damage.' },
  GUARD: { id: 'GUARD', name: 'Guard', type: 'self', range: 0, apCost: 1, cooldown: 3, desc: 'Gain +2 Armor and Taunt for 1 turn.' },
  PIERCING_SHOT: { id: 'PIERCING_SHOT', name: 'Piercing Shot', type: 'attack', range: 6, apCost: 1, cooldown: 1, damage: 20, desc: 'Ranged attack ignoring 2 Armor.' },
  REPOSITION: { id: 'REPOSITION', name: 'Reposition', type: 'move', range: 3, apCost: 1, cooldown: 2, desc: 'Move to optimal firing position.' },
  CURSE: { id: 'CURSE', name: 'Curse', type: 'debuff', range: 4, apCost: 1, cooldown: 3, desc: 'Reduce target damage by 30% for 2 turns.' },
  SUMMON_SPIRIT: { id: 'SUMMON_SPIRIT', name: 'Summon Spirit', type: 'summon', range: 2, apCost: 2, cooldown: 5, desc: 'Summon a Spirit (30 HP, 15 dmg) adjacent to caster.' },
  HEAL_ALLY: { id: 'HEAL_ALLY', name: 'Heal Ally', type: 'support', range: 3, apCost: 1, cooldown: 2, heal: 25, desc: 'Heal injured ally for 25 HP.' },
  DEVASTATE: { id: 'DEVASTATE', name: 'Devastate', type: 'attack_aoe', range: 2, apCost: 2, cooldown: 4, damage: 35, desc: 'Massive AoE attack hitting all in radius 2 for 35 damage.' },
  COMMAND: { id: 'COMMAND', name: 'Command', type: 'support_aoe', range: 3, apCost: 1, cooldown: 3, desc: 'Grant +1 AP to all allies in range.' },
  IRON_WILL: { id: 'IRON_WILL', name: 'Iron Will', type: 'self', range: 0, apCost: 1, cooldown: 5, desc: 'Cleanse all debuffs, gain Immunity and +2 AP for 1 turn.' },
};

export const TERRAIN_TYPES = {
  GRASS: { id: 'GRASS', name: 'Grass', moveCost: 1, defense: 0, color: COLORS.grass, colorDark: COLORS.grassDark },
  WATER: { id: 'WATER', name: 'Water', moveCost: 2, defense: 0, color: COLORS.water, colorDark: COLORS.waterDeep, blocksLOS: false },
  SAND: { id: 'SAND', name: 'Sand', moveCost: 1, defense: 0, color: COLORS.sand },
  STONE: { id: 'STONE', name: 'Stone', moveCost: 1, defense: 1, color: COLORS.stone },
  LAVA: { id: 'LAVA', name: 'Lava', moveCost: 1, defense: 0, color: COLORS.lava, hazard: 10, desc: 'Deals 10 damage per turn.' },
  WALL: { id: 'WALL', name: 'Wall', moveCost: 999, defense: 2, color: '#1a1a1a', blocksMovement: true, blocksLOS: true },
};

export const STATUS_EFFECTS = {
  STUN: { id: 'STUN', name: 'Stunned', color: '#f85149', desc: 'Cannot act.' },
  ARMOR_UP: { id: 'ARMOR_UP', name: 'Armored', color: '#58a6ff', desc: 'Increased damage reduction.' },
  REGEN: { id: 'REGEN', name: 'Regenerating', color: '#3fb950', desc: 'Healing over time.' },
  CURSED: { id: 'CURSED', name: 'Cursed', color: '#a371f7', desc: 'Reduced damage output.' },
  EVASION: { id: 'EVASION', name: 'Evasion', color: '#d29922', desc: 'Attacks may miss.' },
  IMMUNITY: { id: 'IMMUNITY', name: 'Immune', color: '#ffffff', desc: 'Immune to debuffs.' },
  TAUNTED: { id: 'TAUNTED', name: 'Taunted', color: '#f85149', desc: 'Must attack taunter.' },
  OVERWATCH: { id: 'OVERWATCH', name: 'Overwatch', color: '#58a6ff', desc: 'Will counter-attack.' },
  TEMP_HP: { id: 'TEMP_HP', name: 'Fortified', color: '#79b8ff', desc: 'Temporary HP buffer.' },
};

export const CAMPAIGN_MISSIONS = [
  {
    id: 'tutorial',
    name: 'First Contact',
    desc: 'Eliminate the enemy scouts.',
    map: 'tutorial',
    playerUnits: ['SENTINEL', 'VANGUARD'],
    enemyUnits: ['GRUNT', 'GRUNT', 'GRUNT'],
    deployment: { player: [{x:1,y:5},{x:2,y:6}], enemy: [{x:13,y:5},{x:14,y:6},{x:12,y:4}] },
    rewards: { xp: 100, gold: 50 },
  },
  {
    id: 'mission1',
    name: 'Bridgehead',
    desc: 'Secure the crossing. Defeat the enemy commander.',
    map: 'bridge',
    playerUnits: ['SENTINEL', 'VANGUARD', 'ARCANIST'],
    enemyUnits: ['GRUNT', 'GRUNT', 'HEAVY', 'SNIPER'],
    deployment: { player: [{x:1,y:5},{x:2,y:6},{x:1,y:7}], enemy: [{x:14,y:3},{x:13,y:4},{x:14,y:5},{x:13,y:8}] },
    rewards: { xp: 200, gold: 100, unlock: 'ARCANIST' },
  },
  {
    id: 'mission2',
    name: 'Sanctum Assault',
    desc: 'Purge the corrupted chapel. The Shaman must fall.',
    map: 'chapel',
    playerUnits: ['SENTINEL', 'VANGUARD', 'ARCANIST', 'CHAPLAIN'],
    enemyUnits: ['GRUNT', 'HEAVY', 'SNIPER', 'SHAMAN', 'SHAMAN'],
    deployment: { player: [{x:1,y:5},{x:2,y:4},{x:1,y:7},{x:2,y:8}], enemy: [{x:14,y:3},{x:13,y:5},{x:14,y:7},{x:13,y:6},{x:12,y:6}] },
    rewards: { xp: 300, gold: 150, unlock: 'CHAPLAIN' },
  },
  {
    id: 'mission3',
    name: 'Iron Pass',
    desc: 'Break through the mountain pass. Expect heavy resistance.',
    map: 'mountain',
    playerUnits: ['SENTINEL', 'VANGUARD', 'ARCANIST', 'CHAPLAIN', 'SCOUT'],
    enemyUnits: ['HEAVY', 'HEAVY', 'SNIPER', 'SNIPER', 'SHAMAN', 'GRUNT', 'GRUNT'],
    deployment: { player: [{x:1,y:3},{x:2,y:4},{x:1,y:5},{x:2,y:6},{x:1,y:7}], enemy: [{x:14,y:2},{x:13,y:3},{x:14,y:5},{x:13,y:6},{x:14,y:8},{x:13,y:9},{x:12,y:5}] },
    rewards: { xp: 400, gold: 200, unlock: 'SCOUT' },
  },
  {
    id: 'boss',
    name: 'Warlord\'s Keep',
    desc: 'Defeat the Warlord and end the invasion.',
    map: 'keep',
    playerUnits: ['SENTINEL', 'VANGUARD', 'ARCANIST', 'CHAPLAIN', 'SCOUT'],
    enemyUnits: ['BOSS', 'HEAVY', 'SNIPER', 'SHAMAN', 'GRUNT', 'GRUNT'],
    deployment: { player: [{x:1,y:4},{x:2,y:3},{x:1,y:5},{x:2,y:6},{x:1,y:7}], enemy: [{x:13,y:5},{x:14,y:3},{x:14,y:7},{x:13,y:6},{x:12,y:4},{x:12,y:6}] },
    rewards: { xp: 500, gold: 300 },
  },
];

export const SKIRMISH_MAPS = [
  { id: 'plains', name: 'Open Plains', terrain: 'plains' },
  { id: 'river', name: 'River Crossing', terrain: 'river' },
  { id: 'ruins', name: 'Ancient Ruins', terrain: 'ruins' },
  { id: 'forest', name: 'Dark Forest', terrain: 'forest' },
  { id: 'volcano', name: 'Volcanic Ridge', terrain: 'volcano' },
];

export const DIFFICULTY = {
  EASY: { enemyHpMult: 0.8, enemyDmgMult: 0.8, enemyApBonus: 0, xpMult: 0.8 },
  NORMAL: { enemyHpMult: 1.0, enemyDmgMult: 1.0, enemyApBonus: 0, xpMult: 1.0 },
  HARD: { enemyHpMult: 1.3, enemyDmgMult: 1.2, enemyApBonus: 1, xpMult: 1.3 },
  BRUTAL: { enemyHpMult: 1.6, enemyDmgMult: 1.5, enemyApBonus: 2, xpMult: 1.6 },
};

export const RNG_SEED = 12345;
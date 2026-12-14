// Iron Tactics - Unit system

import { UNIT_CLASSES, ABILITIES, STATUS_EFFECTS, RNG_SEED } from './config.js';
import { SeededRNG, IVec2 } from './math.js';

let unitIdCounter = 0;

export function generateUnitId() {
  return `unit_${++unitIdCounter}`;
}

export function resetUnitIdCounter() {
  unitIdCounter = 0;
}

/** Create a unit from class definition */
export function createUnit(classId, team, position, level = 1, rng = null) {
  const classDef = UNIT_CLASSES[classId];
  if (!classDef) throw new Error(`Unknown unit class: ${classId}`);

  const unitRng = rng || new SeededRNG(RNG_SEED + unitIdCounter);

  // Scale stats with level
  const levelMult = 1 + (level - 1) * 0.15;

  const unit = {
    id: generateUnitId(),
    classId,
    className: classDef.name,
    icon: classDef.icon,
    team, // 'player' or 'enemy'
    position: IVec2.from(position),
    maxHp: Math.floor(classDef.maxHp * levelMult),
    hp: Math.floor(classDef.maxHp * levelMult),
    move: classDef.move,
    maxAp: classDef.ap,
    ap: classDef.ap,
    baseArmor: classDef.armor,
    armor: classDef.armor,
    level,
    xp: 0,
    xpToNext: 100 * level,

    // Abilities
    abilities: classDef.abilities.map(id => ({
      id,
      ...ABILITIES[id],
      currentCooldown: 0,
    })),

    // Status effects
    statusEffects: [],

    // Combat state
    hasActed: false,
    hasMoved: false,
    overwatch: false,
    tauntTarget: null,
    tempHp: 0,
    blocked: 0, // Damage reduction from block/guard

    // Visual
    color: team === 'player' ? '#58a6ff' : '#f85149',
    colorLight: team === 'player' ? '#79b8ff' : '#ff7b72',

    // AI
    aiPersonality: team === 'enemy' ? pickPersonality(unitRng) : null,
  };

  return unit;
}

function pickPersonality(rng) {
  const personalities = ['aggressive', 'defensive', 'tactical', 'opportunistic'];
  return rng.pick(personalities);
}

/** Get ability definition */
export function getAbility(abilityId) {
  return ABILITIES[abilityId];
}

/** Check if unit can use ability */
export function canUseAbility(unit, abilityId) {
  const ability = unit.abilities.find(a => a.id === abilityId);
  if (!ability) return false;
  if (ability.currentCooldown > 0) return false;
  if (unit.ap < ability.apCost) return false;
  if (unit.statusEffects.some(s => s.id === 'STUN')) return false;
  return true;
}

/** Use ability - returns action object for processing */
export function useAbility(unit, abilityId, targetPos, allUnits, terrainMap, gridWidth, gridHeight) {
  const ability = unit.abilities.find(a => a.id === abilityId);
  if (!ability || !canUseAbility(unit, abilityId)) return null;

  unit.ap -= ability.apCost;
  ability.currentCooldown = ability.cooldown;

  const action = {
    type: 'ability',
    abilityId,
    ability,
    caster: unit,
    targetPos: targetPos ? IVec2.from(targetPos) : null,
    targets: [],
    effects: [],
  };

  // Determine targets based on ability type
  switch (ability.type) {
    case 'self':
      action.targets.push(unit);
      break;
    case 'attack':
    case 'support':
    case 'debuff':
      const target = findUnitAt(targetPos, allUnits);
      if (target) action.targets.push(target);
      break;
    case 'attack_aoe':
    case 'support_aoe':
      action.targets = getUnitsInRange(targetPos, ability.range || 1, allUnits, ability.type.startsWith('support') ? unit.team : (unit.team === 'player' ? 'enemy' : 'player'));
      break;
    case 'attack_chain':
      const primary = findUnitAt(targetPos, allUnits);
      if (primary) {
        action.targets.push(primary);
        // Chain to nearby
        const nearby = getUnitsInRange(targetPos, 2, allUnits, unit.team === 'player' ? 'enemy' : 'player');
        for (const n of nearby) {
          if (n.id !== primary.id && action.targets.length < 3) action.targets.push(n);
        }
      }
      break;
    case 'move':
    case 'move_attack':
      action.targets.push(unit);
      break;
    case 'summon':
      action.targets.push(unit); // Caster is target for summon position
      break;
  }

  return action;
}

/** Find unit at position */
export function findUnitAt(pos, units) {
  for (const u of units) {
    if (u.hp > 0 && u.position.equals(pos)) return u;
  }
  return null;
}

/** Get units in range of position */
export function getUnitsInRange(center, range, units, teamFilter = null) {
  const results = [];
  for (const u of units) {
    if (u.hp <= 0) continue;
    if (teamFilter && u.team !== teamFilter) continue;
    const dist = center.manhattan(u.position);
    if (dist <= range) results.push(u);
  }
  return results;
}

/** Apply damage to unit */
export function applyDamage(target, amount, damageType = 'physical', source = null) {
  let damage = amount;

  // Armor reduction
  if (damageType === 'physical') {
    damage = Math.max(1, damage - target.armor - target.blocked);
  }

  // Temp HP absorbs first
  if (target.tempHp > 0) {
    const absorbed = Math.min(target.tempHp, damage);
    target.tempHp -= absorbed;
    damage -= absorbed;
  }

  // Check evasion
  if (target.statusEffects.some(s => s.id === 'EVASION') && Math.random() < 0.3) {
    return { damage: 0, evaded: true, hp: target.hp };
  }

  target.hp = Math.max(0, target.hp - damage);

  return { damage, evaded: false, hp: target.hp, killed: target.hp <= 0 };
}

/** Heal unit */
export function healUnit(target, amount, overheal = false) {
  if (target.hp <= 0) return { healed: 0, hp: target.hp };
  const oldHp = target.hp;
  target.hp = overheal ? Math.min(target.maxHp + amount, target.maxHp + amount) : Math.min(target.maxHp, target.hp + amount);
  return { healed: target.hp - oldHp, hp: target.hp };
}

/** Add status effect */
export function addStatusEffect(target, effectId, duration, source = null) {
  const effectDef = STATUS_EFFECTS[effectId];
  if (!effectDef) return false;

  // Check immunity
  if (target.statusEffects.some(s => s.id === 'IMMUNITY')) return false;

  // Stack or refresh
  const existing = target.statusEffects.find(s => s.id === effectId);
  if (existing) {
    existing.duration = Math.max(existing.duration, duration);
    existing.source = source;
  } else {
    target.statusEffects.push({
      id: effectId,
      name: effectDef.name,
      color: effectDef.color,
      duration,
      source,
    });
  }
  return true;
}

/** Remove status effect */
export function removeStatusEffect(target, effectId) {
  const idx = target.statusEffects.findIndex(s => s.id === effectId);
  if (idx >= 0) {
    target.statusEffects.splice(idx, 1);
    return true;
  }
  return false;
}

/** Process status effects at turn start/end */
export function processStatusEffects(unit, phase = 'start') {
  const expired = [];
  for (const effect of unit.statusEffects) {
    if (phase === 'start') {
      // Apply start-of-turn effects
      switch (effect.id) {
        case 'REGEN':
          healUnit(unit, 10);
          break;
        case 'CURSED':
          // Damage reduction handled in applyDamage
          break;
      }
    }
    effect.duration--;
    if (effect.duration <= 0) expired.push(effect.id);
  }

  for (const id of expired) removeStatusEffect(unit, id);

  // Process temp HP decay
  if (unit.tempHp > 0 && phase === 'end') {
    unit.tempHp = Math.max(0, unit.tempHp - 5);
  }
}

/** Reset unit for new turn */
export function resetUnitTurn(unit) {
  unit.ap = unit.maxAp;
  unit.hasActed = false;
  unit.hasMoved = false;
  unit.overwatch = false;
  unit.blocked = 0;
  unit.tauntTarget = null;

  // Reduce cooldowns
  for (const ability of unit.abilities) {
    if (ability.currentCooldown > 0) ability.currentCooldown--;
  }

  // Process status effects
  processStatusEffects(unit, 'start');
}

/** End unit turn */
export function endUnitTurn(unit) {
  processStatusEffects(unit, 'end');
}

/** Get valid move positions for unit */
export function getValidMoves(unit, terrainMap, gridWidth, gridHeight, allUnits) {
  const moves = [];
  const maxMove = unit.move;

  // BFS for movement range
  const queue = [{ pos: unit.position, cost: 0, path: [] }];
  const visited = new Set();
  visited.add(`${unit.position.x},${unit.position.y}`);

  while (queue.length > 0) {
    const { pos, cost, path } = queue.shift();

    if (cost > 0) moves.push({ pos: pos.copy(), cost, path });

    if (cost >= maxMove) continue;

    const dirs = [new IVec2(1,0), new IVec2(-1,0), new IVec2(0,1), new IVec2(0,-1)];
    for (const dir of dirs) {
      const next = new IVec2(pos.x + dir.x, pos.y + dir.y);
      const key = `${next.x},${next.y}`;
      if (visited.has(key)) continue;
      if (!next.x >= 0 && next.x < gridWidth && next.y >= 0 && next.y < gridHeight) continue;

      const idx = next.y * gridWidth + next.x;
      const terrain = terrainMap[idx];
      if (terrain && terrain.blocksMovement) continue;

      // Check if occupied
      if (findUnitAt(next, allUnits)) continue;

      const moveCost = terrain ? terrain.moveCost : 1;
      visited.add(key);
      queue.push({ pos: next, cost: cost + moveCost, path: [...path, next] });
    }
  }

  return moves;
}

/** Get attack range positions */
export function getAttackRange(unit, abilityId, terrainMap, gridWidth, gridHeight) {
  const ability = ABILITIES[abilityId];
  if (!ability) return [];

  const range = ability.range || 1;
  const positions = [];

  for (let dx = -range; dx <= range; dx++) {
    for (let dy = -range; dy <= range; dy++) {
      const pos = new IVec2(unit.position.x + dx, unit.position.y + dy);
      if (pos.x < 0 || pos.x >= gridWidth || pos.y < 0 || pos.y >= gridHeight) continue;

      let dist;
      if (ability.type === 'attack' || ability.type === 'support' || ability.type === 'debuff') {
        dist = Math.abs(dx) + Math.abs(dy); // Manhattan
      } else {
        dist = Math.max(Math.abs(dx), Math.abs(dy)); // Chebyshev for AoE
      }

      if (dist <= range) {
        // Check LOS for ranged attacks
        if (range > 1 && ability.type === 'attack') {
          // Simplified - would check terrainMap for LOS blocking
        }
        positions.push(pos);
      }
    }
  }
  return positions;
}

/** Award XP and handle level up */
export function awardXP(unit, amount) {
  unit.xp += amount;
  let leveledUp = false;
  while (unit.xp >= unit.xpToNext) {
    unit.xp -= unit.xpToNext;
    unit.level++;
    unit.xpToNext = Math.floor(100 * unit.level * 1.5);
    unit.maxHp = Math.floor(unit.maxHp * 1.15);
    unit.hp = unit.maxHp; // Full heal on level up
    leveledUp = true;
  }
  return leveledUp;
}

/** Get unit display info for UI */
export function getUnitDisplayInfo(unit) {
  return {
    name: unit.className,
    icon: unit.icon,
    hp: unit.hp,
    maxHp: unit.maxHp,
    tempHp: unit.tempHp,
    ap: unit.ap,
    maxAp: unit.maxAp,
    armor: unit.armor,
    statusEffects: unit.statusEffects.map(s => ({ id: s.id, name: s.name, color: s.color, duration: s.duration })),
    abilities: unit.abilities.map(a => ({
      id: a.id,
      name: a.name,
      apCost: a.apCost,
      cooldown: a.currentCooldown,
      maxCooldown: a.cooldown,
      range: a.range,
      type: a.type,
    })),
  };
}
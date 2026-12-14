// Iron Tactics - World/Game state management

import { GRID, CAMPAIGN_MISSIONS, SKIRMISH_MAPS, DIFFICULTY, TERRAIN_TYPES, RNG_SEED, ABILITIES, STATUS_EFFECTS } from './config.js';
import { SeededRNG, IVec2, Grid } from './math.js';
import { createUnit, resetUnitIdCounter, findUnitAt, getUnitsInRange, applyDamage, healUnit, addStatusEffect, removeStatusEffect, resetUnitTurn, endUnitTurn, getValidMoves, getAttackRange, awardXP, getUnitDisplayInfo, useAbility } from './units.js';

export const GAME_STATE = {
  MENU: 'menu',
  DEPLOYMENT: 'deployment',
  PLAYER_TURN: 'player_turn',
  ENEMY_TURN: 'enemy_turn',
  VICTORY: 'victory',
  DEFEAT: 'defeat',
  PAUSED: 'paused',
};

export const TURN_PHASE = {
  START: 'start',
  ACTION: 'action',
  END: 'end',
};

export class World {
  constructor() {
    this.state = GAME_STATE.MENU;
    this.turn = 0;
    this.currentTurnTeam = 'player';
    this.phase = TURN_PHASE.START;

    this.gridWidth = GRID.width;
    this.gridHeight = GRID.height;

    this.playerUnits = [];
    this.enemyUnits = [];
    this.allUnits = [];

    this.terrainMap = [];
    this.mapName = '';

    this.selectedUnit = null;
    this.hoveredTile = null;
    this.validMoves = [];
    this.validAttacks = [];
    this.showMoveRange = false;
    this.showAttackRange = false;
    this.selectedAbility = null;

    this.combatLog = [];
    this.maxLogEntries = 50;

    this.camera = { x: 0, y: 0, targetX: 0, targetY: 0 };

    // Campaign state
    this.campaignProgress = 0;
    this.currentMission = null;
    this.difficulty = 'NORMAL';
    this.playerGold = 0;
    this.playerXP = 0;
    this.unlockedClasses = ['SENTINEL', 'VANGUARD'];
    this.unitRoster = []; // Persistent units across missions

    // Skirmish state
    this.skirmishSeed = RNG_SEED;

    // RNG
    this.rng = new SeededRNG(RNG_SEED);

    // Animation/effects
    this.effects = [];
    this.floatingTexts = [];
    this.screenShake = 0;

    // Input state
    this.inputState = {
      mouseGrid: new IVec2(0, 0),
      mouseScreen: { x: 0, y: 0 },
      leftClick: false,
      rightClick: false,
      keySpace: false,
      keyEscape: false,
    };
  }

  /** Initialize new campaign */
  startCampaign() {
    this.campaignProgress = 0;
    this.playerGold = 200;
    this.playerXP = 0;
    this.unlockedClasses = ['SENTINEL', 'VANGUARD'];
    this.unitRoster = [];
    this.loadMission('tutorial');
  }

  /** Load a campaign mission */
  loadMission(missionId) {
    const mission = CAMPAIGN_MISSIONS.find(m => m.id === missionId);
    if (!mission) throw new Error(`Mission not found: ${missionId}`);

    this.currentMission = mission;
    this.mapName = mission.map;
    this.state = GAME_STATE.DEPLOYMENT;
    this.turn = 0;
    this.currentTurnTeam = 'player';
    this.phase = TURN_PHASE.START;
    this.selectedUnit = null;
    this.combatLog = [];
    this.effects = [];
    this.floatingTexts = [];

    // Generate terrain
    this.generateTerrain(mission.map);

    // Create units
    this.createMissionUnits(mission);

    // Reset unit IDs
    resetUnitIdCounter();

    // Camera to player deployment zone
    this.camera.targetX = 2 * GRID.tileSize;
    this.camera.targetY = 5 * GRID.tileSize;
    this.camera.x = this.camera.targetX;
    this.camera.y = this.camera.targetY;
  }

  /** Generate terrain for map */
  generateTerrain(mapName) {
    this.terrainMap = new Array(this.gridWidth * this.gridHeight);

    // Base terrain - grass
    for (let y = 0; y < this.gridHeight; y++) {
      for (let x = 0; x < this.gridWidth; x++) {
        this.terrainMap[y * this.gridWidth + x] = TERRAIN_TYPES.GRASS;
      }
    }

    const rng = new SeededRNG(this.rng.nextInt(0, 1000000));

    // Map-specific terrain generation
    switch (mapName) {
      case 'tutorial':
        // Simple open field with a few stones
        this.setTerrain(5, 4, TERRAIN_TYPES.STONE);
        this.setTerrain(6, 4, TERRAIN_TYPES.STONE);
        this.setTerrain(10, 5, TERRAIN_TYPES.STONE);
        this.setTerrain(10, 6, TERRAIN_TYPES.STONE);
        break;
      case 'bridge':
        // River crossing
        for (let x = 0; x < this.gridWidth; x++) {
          this.setTerrain(x, 5, TERRAIN_TYPES.WATER);
          this.setTerrain(x, 6, TERRAIN_TYPES.WATER);
        }
        // Bridge at center
        this.setTerrain(7, 5, TERRAIN_TYPES.STONE);
        this.setTerrain(7, 6, TERRAIN_TYPES.STONE);
        this.setTerrain(8, 5, TERRAIN_TYPES.STONE);
        this.setTerrain(8, 6, TERRAIN_TYPES.STONE);
        break;
      case 'chapel':
        // Stone walls forming chapel
        for (let x = 6; x <= 10; x++) {
          this.setTerrain(x, 3, TERRAIN_TYPES.WALL);
          this.setTerrain(x, 9, TERRAIN_TYPES.WALL);
        }
        for (let y = 3; y <= 9; y++) {
          this.setTerrain(6, y, TERRAIN_TYPES.WALL);
          this.setTerrain(10, y, TERRAIN_TYPES.WALL);
        }
        // Entrance
        this.setTerrain(8, 3, TERRAIN_TYPES.STONE);
        this.setTerrain(8, 4, TERRAIN_TYPES.STONE);
        break;
      case 'mountain':
        // Rocky terrain with choke points
        this.setTerrain(5, 2, TERRAIN_TYPES.WALL);
        this.setTerrain(5, 3, TERRAIN_TYPES.WALL);
        this.setTerrain(6, 3, TERRAIN_TYPES.STONE);
        this.setTerrain(10, 5, TERRAIN_TYPES.WALL);
        this.setTerrain(10, 6, TERRAIN_TYPES.WALL);
        this.setTerrain(11, 6, TERRAIN_TYPES.STONE);
        // Lava patches
        this.setTerrain(8, 4, TERRAIN_TYPES.LAVA);
        this.setTerrain(8, 7, TERRAIN_TYPES.LAVA);
        break;
      case 'keep':
        // Fortress layout
        for (let x = 11; x <= 15; x++) {
          this.setTerrain(x, 2, TERRAIN_TYPES.WALL);
          this.setTerrain(x, 9, TERRAIN_TYPES.WALL);
        }
        for (let y = 2; y <= 9; y++) {
          this.setTerrain(11, y, TERRAIN_TYPES.WALL);
          this.setTerrain(15, y, TERRAIN_TYPES.WALL);
        }
        // Gate
        this.setTerrain(11, 5, TERRAIN_TYPES.STONE);
        this.setTerrain(11, 6, TERRAIN_TYPES.STONE);
        // Inner structures
        this.setTerrain(12, 4, TERRAIN_TYPES.STONE);
        this.setTerrain(13, 4, TERRAIN_TYPES.STONE);
        this.setTerrain(12, 7, TERRAIN_TYPES.STONE);
        this.setTerrain(13, 7, TERRAIN_TYPES.STONE);
        break;
    }

    // Add some random decoration
    for (let i = 0; i < 15; i++) {
      const x = rng.nextInt(1, this.gridWidth - 2);
      const y = rng.nextInt(1, this.gridHeight - 2);
      if (this.getTerrain(x, y) === TERRAIN_TYPES.GRASS && rng.nextBool(0.3)) {
        this.setTerrain(x, y, rng.pick([TERRAIN_TYPES.STONE, TERRAIN_TYPES.SAND]));
      }
    }
  }

  setTerrain(x, y, terrainType) {
    if (x >= 0 && x < this.gridWidth && y >= 0 && y < this.gridHeight) {
      this.terrainMap[y * this.gridWidth + x] = terrainType;
    }
  }

  getTerrain(x, y) {
    if (x < 0 || x >= this.gridWidth || y < 0 || y >= this.gridHeight) return TERRAIN_TYPES.WALL;
    return this.terrainMap[y * this.gridWidth + x];
  }

  getTerrainAt(pos) {
    return this.getTerrain(pos.x, pos.y);
  }

  /** Create units for mission */
  createMissionUnits(mission) {
    this.playerUnits = [];
    this.enemyUnits = [];
    this.allUnits = [];

    const diff = DIFFICULTY[this.difficulty];

    // Deploy player units
    for (let i = 0; i < mission.playerUnits.length; i++) {
      const classId = mission.playerUnits[i];
      const deployPos = mission.deployment.player[i] || { x: 1, y: 5 + i };

      // Find existing roster unit or create new
      let unit = this.unitRoster.find(u => u.classId === classId);
      if (!unit) {
        unit = createUnit(classId, 'player', deployPos, 1, this.rng);
        this.unitRoster.push(unit);
      } else {
        unit.position = IVec2.from(deployPos);
        unit.hp = unit.maxHp;
        unit.ap = unit.maxAp;
        unit.statusEffects = [];
        unit.tempHp = 0;
        unit.team = 'player';
      }
      this.playerUnits.push(unit);
      this.allUnits.push(unit);
    }

    // Deploy enemy units
    for (let i = 0; i < mission.enemyUnits.length; i++) {
      const classId = mission.enemyUnits[i];
      const deployPos = mission.deployment.enemy[i] || { x: 14, y: 5 };

      const unit = createUnit(classId, 'enemy', deployPos, 1, this.rng);

      // Apply difficulty scaling
      unit.maxHp = Math.floor(unit.maxHp * diff.enemyHpMult);
      unit.hp = unit.maxHp;
      unit.baseArmor = unit.armor;

      this.enemyUnits.push(unit);
      this.allUnits.push(unit);
    }

    // Sort by initiative (speed) for turn order
    this.allUnits.sort((a, b) => (b.move + b.maxAp) - (a.move + a.maxAp));
  }

  /** Start skirmish */
  startSkirmish(mapId, difficulty = 'NORMAL') {
    this.difficulty = difficulty;
    this.skirmishSeed = this.rng.nextInt(0, 1000000);
    const rng = new SeededRNG(this.skirmishSeed);

    this.mapName = mapId;
    this.state = GAME_STATE.DEPLOYMENT;
    this.turn = 0;
    this.currentTurnTeam = 'player';
    this.phase = TURN_PHASE.START;
    this.selectedUnit = null;
    this.combatLog = [];
    this.effects = [];
    this.floatingTexts = [];

    this.generateSkirmishTerrain(mapId, rng);

    // Create balanced skirmish forces
    const playerClasses = ['SENTINEL', 'VANGUARD', 'ARCANIST', 'CHAPLAIN', 'SCOUT']
      .filter(c => this.unlockedClasses.includes(c))
      .slice(0, 4);

    const enemyClasses = ['GRUNT', 'GRUNT', 'HEAVY', 'SNIPER', 'SHAMAN'].slice(0, 4);

    this.playerUnits = [];
    this.enemyUnits = [];
    this.allUnits = [];
    resetUnitIdCounter();

    // Player deployment (left side)
    const playerPositions = [{x:1,y:3},{x:2,y:4},{x:1,y:5},{x:2,y:6}];
    for (let i = 0; i < playerClasses.length; i++) {
      const pos = playerPositions[i] || {x:1, y:3+i};
      const unit = createUnit(playerClasses[i], 'player', pos, 1, rng);
      this.playerUnits.push(unit);
      this.allUnits.push(unit);
    }

    // Enemy deployment (right side)
    const enemyPositions = [{x:14,y:3},{x:13,y:4},{x:14,y:5},{x:13,y:6}];
    for (let i = 0; i < enemyClasses.length; i++) {
      const pos = enemyPositions[i] || {x:14, y:3+i};
      const unit = createUnit(enemyClasses[i], 'enemy', pos, 1, rng);
      const diff = DIFFICULTY[this.difficulty];
      unit.maxHp = Math.floor(unit.maxHp * diff.enemyHpMult);
      unit.hp = unit.maxHp;
      this.enemyUnits.push(unit);
      this.allUnits.push(unit);
    }

    this.allUnits.sort((a, b) => (b.move + b.maxAp) - (a.move + a.maxAp));

    this.camera.targetX = 2 * GRID.tileSize;
    this.camera.targetY = 4 * GRID.tileSize;
    this.camera.x = this.camera.targetX;
    this.camera.y = this.camera.targetY;
  }

  generateSkirmishTerrain(mapId, rng) {
    this.terrainMap = new Array(this.gridWidth * this.gridHeight);
    for (let y = 0; y < this.gridHeight; y++) {
      for (let x = 0; x < this.gridWidth; x++) {
        this.terrainMap[y * this.gridWidth + x] = TERRAIN_TYPES.GRASS;
      }
    }

    switch (mapId) {
      case 'plains':
        // Few scattered stones
        for (let i = 0; i < 8; i++) {
          this.setTerrain(rng.nextInt(2,13), rng.nextInt(2,9), TERRAIN_TYPES.STONE);
        }
        break;
      case 'river':
        const riverX = rng.nextInt(5, 10);
        for (let y = 0; y < this.gridHeight; y++) {
          this.setTerrain(riverX, y, TERRAIN_TYPES.WATER);
          this.setTerrain(riverX+1, y, TERRAIN_TYPES.WATER);
        }
        // Bridges
        for (const y of [2, 5, 9]) {
          this.setTerrain(riverX, y, TERRAIN_TYPES.STONE);
          this.setTerrain(riverX+1, y, TERRAIN_TYPES.STONE);
        }
        break;
      case 'ruins':
        // Wall fragments
        for (let i = 0; i < 12; i++) {
          const x = rng.nextInt(3, 12);
          const y = rng.nextInt(2, 9);
          this.setTerrain(x, y, rng.nextBool(0.6) ? TERRAIN_TYPES.WALL : TERRAIN_TYPES.STONE);
        }
        break;
      case 'forest':
        // Dense terrain - not implemented as trees, use stone for now
        for (let i = 0; i < 20; i++) {
          this.setTerrain(rng.nextInt(1,14), rng.nextInt(1,10), TERRAIN_TYPES.STONE);
        }
        break;
      case 'volcano':
        // Lava pools
        for (let i = 0; i < 8; i++) {
          this.setTerrain(rng.nextInt(4,11), rng.nextInt(3,8), TERRAIN_TYPES.LAVA);
        }
        // Obsidian walls
        for (let i = 0; i < 6; i++) {
          this.setTerrain(rng.nextInt(4,11), rng.nextInt(3,8), TERRAIN_TYPES.WALL);
        }
        break;
    }
  }

  /** Start player turn */
  startPlayerTurn() {
    this.currentTurnTeam = 'player';
    this.phase = TURN_PHASE.START;

    for (const unit of this.playerUnits) {
      if (unit.hp > 0) resetUnitTurn(unit);
    }

    this.addLog('Player turn begins', 'system');

    // Check for auto-end (no units with AP)
    const hasAP = this.playerUnits.some(u => u.hp > 0 && u.ap > 0);
    if (!hasAP) {
      this.endPlayerTurn();
    }
  }

  /** Start enemy turn */
  startEnemyTurn() {
    this.currentTurnTeam = 'enemy';
    this.phase = TURN_PHASE.START;
    this.turn++;

    for (const unit of this.enemyUnits) {
      if (unit.hp > 0) resetUnitTurn(unit);
    }

    this.addLog(`Enemy turn ${this.turn} begins`, 'system');

    // AI will act in update loop
    this.phase = TURN_PHASE.ACTION;
  }

  /** End player turn */
  endPlayerTurn() {
    for (const unit of this.playerUnits) {
      if (unit.hp > 0) endUnitTurn(unit);
    }
    this.startEnemyTurn();
  }

  /** End enemy turn */
  endEnemyTurn() {
    for (const unit of this.enemyUnits) {
      if (unit.hp > 0) endUnitTurn(unit);
    }

    // Check victory/defeat
    if (this.checkVictory()) {
      this.state = GAME_STATE.VICTORY;
      this.handleVictory();
    } else if (this.checkDefeat()) {
      this.state = GAME_STATE.DEFEAT;
    } else {
      this.startPlayerTurn();
    }
  }

  checkVictory() {
    return this.enemyUnits.every(u => u.hp <= 0);
  }

  checkDefeat() {
    return this.playerUnits.every(u => u.hp <= 0);
  }

  handleVictory() {
    this.addLog('VICTORY! All enemies defeated!', 'system');

    if (this.currentMission) {
      // Campaign rewards
      const rewards = this.currentMission.rewards;
      this.playerGold += rewards.gold;
      this.playerXP += rewards.xp;

      if (rewards.unlock && !this.unlockedClasses.includes(rewards.unlock)) {
        this.unlockedClasses.push(rewards.unlock);
        this.addLog(`New class unlocked: ${rewards.unlock}!`, 'system');
      }

      // Award XP to surviving units
      for (const unit of this.playerUnits) {
        if (unit.hp > 0) {
          const leveled = awardXP(unit, rewards.xp / this.playerUnits.filter(u => u.hp > 0).length);
          if (leveled) this.addLog(`${unit.className} reached level ${unit.level}!`, 'player');
        }
      }

      // Advance campaign
      const missionIndex = CAMPAIGN_MISSIONS.findIndex(m => m.id === this.currentMission.id);
      if (missionIndex >= 0 && missionIndex < CAMPAIGN_MISSIONS.length - 1) {
        this.campaignProgress = missionIndex + 1;
      }
    }
  }

  /** Select a unit */
  selectUnit(unit) {
    if (this.selectedUnit === unit) {
      this.selectedUnit = null;
      this.validMoves = [];
      this.validAttacks = [];
      this.showMoveRange = false;
      this.showAttackRange = false;
      this.selectedAbility = null;
      return;
    }

    if (unit && unit.team === 'player' && unit.hp > 0 && this.currentTurnTeam === 'player') {
      this.selectedUnit = unit;
      this.validMoves = getValidMoves(unit, this.terrainMap, this.gridWidth, this.gridHeight, this.allUnits);
      this.showMoveRange = true;
      this.showAttackRange = false;
      this.selectedAbility = null;

      // Camera follow
      this.camera.targetX = unit.position.x * GRID.tileSize;
      this.camera.targetY = unit.position.y * GRID.tileSize;
    }
  }

  /** Select ability */
  selectAbility(abilityId) {
    if (!this.selectedUnit) return;

    const ability = this.selectedUnit.abilities.find(a => a.id === abilityId);
    if (!ability || ability.currentCooldown > 0 || this.selectedUnit.ap < ability.apCost) return;

    this.selectedAbility = ability;
    this.showMoveRange = false;
    this.showAttackRange = true;
    this.validAttacks = getAttackRange(this.selectedUnit, abilityId, this.terrainMap, this.gridWidth, this.gridHeight);
  }

  /** Execute move */
  moveUnit(unit, targetPos) {
    const move = this.validMoves.find(m => m.pos.equals(targetPos));
    if (!move) return false;

    // Check if destination occupied
    if (findUnitAt(targetPos, this.allUnits)) return false;

    const oldPos = unit.position.copy();
    unit.position = targetPos.copy();
    unit.hasMoved = true;

    this.addLog(`${unit.className} moves to ${targetPos}`, 'player');

    // Check for overwatch triggers
    this.checkOverwatch(unit, oldPos, targetPos);

    // Trigger terrain hazards
    this.checkTerrainHazards(unit);

    this.selectedUnit = unit;
    this.validMoves = getValidMoves(unit, this.terrainMap, this.gridWidth, this.gridHeight, this.allUnits);

    return true;
  }

  /** Check overwatch reactions */
  checkOverwatch(mover, fromPos, toPos) {
    for (const unit of this.allUnits) {
      if (unit.hp <= 0 || unit.team === mover.team) continue;
      if (!unit.statusEffects.some(s => s.id === 'OVERWATCH')) continue;

      // Check if mover entered attack range
      for (const ability of unit.abilities) {
        if (ability.type === 'attack' && ability.range >= 1) {
          const dist = unit.position.manhattan(toPos);
          if (dist <= ability.range) {
            // Trigger overwatch attack
            this.addLog(`${unit.className} overwatch attacks!`, 'enemy');
            this.executeAttack(unit, ability, mover);
            removeStatusEffect(unit, 'OVERWATCH');
            this.addEffect('attack', unit.position, toPos, unit.team);
            return; // Only one overwatch per trigger
          }
        }
      }
    }
  }

  /** Check terrain hazards */
  checkTerrainHazards(unit) {
    const terrain = this.getTerrainAt(unit.position);
    if (terrain.hazard) {
      const result = applyDamage(unit, terrain.hazard, 'magical');
      this.addFloatingText(unit.position, `-${result.damage}`, '#f85149');
      this.addLog(`${unit.className} takes ${result.damage} from ${terrain.name}!`, 'enemy');
      if (result.killed) this.onUnitDeath(unit);
    }
  }

  /** Execute attack/ability */
  executeAbility(abilityId, targetPos) {
    if (!this.selectedUnit || !this.selectedAbility) return false;

    const caster = this.selectedUnit;
    const ability = this.selectedAbility;

    // Use the ability
    const action = useAbility(caster, abilityId, targetPos, this.allUnits, this.terrainMap, this.gridWidth, this.gridHeight);
    if (!action) return false;

    caster.hasActed = true;

    // Process based on ability type
    switch (ability.type) {
      case 'attack':
      case 'attack_aoe':
      case 'attack_chain':
        this.processAttack(action);
        break;
      case 'support':
      case 'support_aoe':
        this.processSupport(action);
        break;
      case 'debuff':
        this.processDebuff(action);
        break;
      case 'move':
      case 'move_attack':
        this.processMoveAttack(action, targetPos);
        break;
      case 'self':
        this.processSelfBuff(action);
        break;
      case 'summon':
        this.processSummon(action);
        break;
    }

    // Add visual effect
    this.addEffect(ability.type, caster.position, targetPos || caster.position, caster.team);

    // Clear selection
    this.selectedAbility = null;
    this.showAttackRange = false;
    this.validAttacks = [];

    // Recalculate moves in case AP changed
    this.validMoves = getValidMoves(caster, this.terrainMap, this.gridWidth, this.gridHeight, this.allUnits);

    return true;
  }

  processAttack(action) {
    const caster = action.caster;
    const ability = action.ability;

    for (const target of action.targets) {
      if (target.hp <= 0) continue;

      let damage = ability.damage || 10;

      // Chain lightning reduced damage for secondary targets
      if (ability.type === 'attack_chain' && action.targets.indexOf(target) > 0) {
        damage = Math.floor(damage * 0.6);
      }

      // Snipe ignores armor
      if (ability.id === 'SNIPE') {
        const result = applyDamage(target, damage, 'physical', caster);
        this.addLog(`${caster.className} snipes ${target.className} for ${result.damage}!`, 'combat');
        this.addFloatingText(target.position, `-${result.damage}`, '#f85149');
        if (result.killed) this.onUnitDeath(target);
      } else {
        const result = applyDamage(target, damage, 'physical', caster);
        this.addLog(`${caster.className} ${ability.name}s ${target.className} for ${result.damage}!`, 'combat');
        this.addFloatingText(target.position, `-${result.damage}`, '#f85149');
        if (result.killed) this.onUnitDeath(target);
      }

      // Shield bash stun
      if (ability.id === 'SHIELD_BASH' && !result.killed) {
        addStatusEffect(target, 'STUN', 1, caster);
        this.addLog(`${target.className} is stunned!`, 'enemy');
      }
    }
  }

  processSupport(action) {
    const caster = action.caster;
    const ability = action.ability;

    for (const target of action.targets) {
      if (target.hp <= 0) continue;

      if (ability.heal) {
        const result = healUnit(target, ability.heal);
        this.addLog(`${caster.className} heals ${target.className} for ${result.healed}!`, 'player');
        this.addFloatingText(target.position, `+${result.healed}`, '#3fb950');
      }

      if (ability.id === 'BLESS') {
        addStatusEffect(target, 'REGEN', 2, caster);
        target.ap = Math.min(target.maxAp, target.ap + 1);
        this.addLog(`${target.className} is blessed!`, 'player');
      }

      if (ability.id === 'SANCTIFY') {
        // Cleanse debuffs
        const debuffs = ['STUN', 'CURSED'];
        for (const d of debuffs) removeStatusEffect(target, d);
        addStatusEffect(target, 'IMMUNITY', 1, caster);
        this.addLog(`${target.className} is sanctified!`, 'player');
      }

      if (ability.id === 'RALLY') {
        const result = healUnit(target, ability.heal);
        this.addFloatingText(target.position, `+${result.healed}`, '#3fb950');
      }

      if (ability.id === 'COMMAND') {
        target.ap = Math.min(target.maxAp, target.ap + 1);
        this.addLog(`${target.className} gains +1 AP!`, 'enemy');
      }

      if (ability.id === 'HEAL_ALLY') {
        const result = healUnit(target, ability.heal);
        this.addFloatingText(target.position, `+${result.healed}`, '#3fb950');
      }
    }
  }

  processDebuff(action) {
    const caster = action.caster;
    const ability = action.ability;

    for (const target of action.targets) {
      if (target.hp <= 0) continue;

      if (ability.id === 'CURSE') {
        addStatusEffect(target, 'CURSED', 2, caster);
        this.addLog(`${target.className} is cursed!`, 'combat');
      }

      if (ability.id === 'TAUNT') {
        // Taunt nearby enemies
        const enemies = getUnitsInRange(caster.position, 3, this.allUnits, 'enemy');
        for (const e of enemies) {
          e.tauntTarget = caster;
          addStatusEffect(e, 'TAUNTED', 1, caster);
        }
        addStatusEffect(caster, 'ARMOR_UP', 1, caster);
        caster.armor += 2;
        this.addLog(`${caster.className} taunts enemies!`, 'player');
      }
    }
  }

  processMoveAttack(action, targetPos) {
    const caster = action.caster;
    const ability = action.ability;

    // Move first
    if (targetPos && !findUnitAt(targetPos, this.allUnits)) {
      const move = this.validMoves.find(m => m.pos.equals(targetPos));
      if (move) {
        caster.position = targetPos.copy();
        caster.hasMoved = true;
        this.addEffect('move', caster.position, targetPos, caster.team);
      }
    }

    // Then attack
    if (ability.id === 'CHARGE') {
      // Find adjacent enemy
      const adjacent = getUnitsInRange(caster.position, 1, this.allUnits, 'enemy');
      if (adjacent.length > 0) {
        const target = adjacent[0];
        const result = applyDamage(target, ability.damage, 'physical', caster);
        this.addLog(`${caster.className} charges ${target.className} for ${result.damage}!`, 'combat');
        this.addFloatingText(target.position, `-${result.damage}`, '#f85149');
        if (result.killed) this.onUnitDeath(target);
      }
    }
  }

  processSelfBuff(action) {
    const caster = action.caster;
    const ability = action.ability;

    if (ability.id === 'FORTIFY') {
      caster.armor += 3;
      caster.tempHp = 15;
      addStatusEffect(caster, 'TEMP_HP', 2, caster);
      addStatusEffect(caster, 'ARMOR_UP', 2, caster);
      this.addLog(`${caster.className} fortifies!`, 'player');
    }

    if (ability.id === 'OVERWATCH') {
      addStatusEffect(caster, 'OVERWATCH', 1, caster);
      this.addLog(`${caster.className} enters overwatch!`, 'player');
    }

    if (ability.id === 'IRON_WILL') {
      const debuffs = ['STUN', 'CURSED', 'TAUNTED'];
      for (const d of debuffs) removeStatusEffect(caster, d);
      addStatusEffect(caster, 'IMMUNITY', 1, caster);
      caster.ap = Math.min(caster.maxAp, caster.ap + 2);
      this.addLog(`${caster.className} activates Iron Will!`, 'enemy');
    }

    if (ability.id === 'GUARD') {
      caster.armor += 2;
      // Taunt nearby
      const enemies = getUnitsInRange(caster.position, 3, this.allUnits, 'player');
      for (const e of enemies) {
        e.tauntTarget = caster;
        addStatusEffect(e, 'TAUNTED', 1, caster);
      }
      this.addLog(`${caster.className} guards!`, 'enemy');
    }

    if (ability.id === 'TELEPORT') {
      // Handled by move selection
    }

    if (ability.id === 'REPOSITION') {
      // Handled by move selection
    }
  }

  processSummon(action) {
    const caster = action.caster;
    const ability = action.ability;

    // Find empty adjacent tile
    const dirs = [new IVec2(1,0), new IVec2(-1,0), new IVec2(0,1), new IVec2(0,-1)];
    for (const dir of dirs) {
      const pos = new IVec2(caster.position.x + dir.x, caster.position.y + dir.y);
      if (pos.x < 0 || pos.x >= this.gridWidth || pos.y < 0 || pos.y >= this.gridHeight) continue;
      if (this.getTerrainAt(pos).blocksMovement) continue;
      if (findUnitAt(pos, this.allUnits)) continue;

      // Create spirit
      const spirit = createUnit('GRUNT', caster.team, pos, 1, this.rng);
      spirit.classId = 'SPIRIT';
      spirit.className = 'Spirit';
      spirit.icon = '👻';
      spirit.maxHp = 30;
      spirit.hp = 30;
      spirit.move = 3;
      spirit.maxAp = 2;
      spirit.ap = 2;
      spirit.abilities = [{ ...ABILITIES.STRIKE, currentCooldown: 0 }];
      spirit.color = caster.team === 'player' ? '#a371f7' : '#a371f7';
      spirit.colorLight = '#c0a0f7';

      this.allUnits.push(spirit);
      if (caster.team === 'player') this.playerUnits.push(spirit);
      else this.enemyUnits.push(spirit);

      this.addLog(`${caster.className} summons a Spirit!`, caster.team === 'player' ? 'player' : 'enemy');
      this.addEffect('summon', caster.position, pos, caster.team);
      break;
    }
  }

  executeAttack(attacker, ability, target) {
    const damage = ability.damage || 10;
    const result = applyDamage(target, damage, 'physical', attacker);
    this.addFloatingText(target.position, `-${result.damage}`, '#f85149');
    if (result.killed) this.onUnitDeath(target);
  }

  onUnitDeath(unit) {
    unit.hp = 0;
    this.addLog(`${unit.className} has fallen!`, unit.team === 'player' ? 'enemy' : 'player');
    this.addEffect('death', unit.position, unit.position, unit.team);

    // Remove from team arrays
    const teamArr = unit.team === 'player' ? this.playerUnits : this.enemyUnits;
    const idx = teamArr.indexOf(unit);
    if (idx >= 0) teamArr.splice(idx, 1);
  }

  /** AI turn processing */
  processEnemyAI() {
    if (this.currentTurnTeam !== 'enemy' || this.phase !== TURN_PHASE.ACTION) return;

    // Find next enemy with AP
    const actingEnemy = this.enemyUnits.find(u => u.hp > 0 && u.ap > 0 && !u.statusEffects.some(s => s.id === 'STUN'));
    if (!actingEnemy) {
      this.endEnemyTurn();
      return;
    }

    // Simple AI: move toward nearest player, attack if in range
    this.executeEnemyAction(actingEnemy);
  }

  executeEnemyAction(enemy) {
    // Find nearest player
    let nearestPlayer = null;
    let minDist = Infinity;
    for (const player of this.playerUnits) {
      if (player.hp <= 0) continue;
      const dist = enemy.position.manhattan(player.position);
      if (dist < minDist) {
        minDist = dist;
        nearestPlayer = player;
      }
    }

    if (!nearestPlayer) {
      enemy.ap = 0;
      return;
    }

    // Check if can attack
    for (const ability of enemy.abilities) {
      if (ability.currentCooldown > 0 || enemy.ap < ability.apCost) continue;
      if (ability.type !== 'attack' && ability.type !== 'attack_aoe') continue;

      const range = ability.range || 1;
      if (minDist <= range) {
        // Attack!
        this.executeAttack(enemy, ability, nearestPlayer);
        this.addEffect('attack', enemy.position, nearestPlayer.position, 'enemy');
        enemy.ap -= ability.apCost;
        ability.currentCooldown = ability.cooldown;
        return;
      }
    }

    // Move toward player
    const moves = getValidMoves(enemy, this.terrainMap, this.gridWidth, this.gridHeight, this.allUnits);
    if (moves.length > 0) {
      // Find move that gets closest to player
      let bestMove = moves[0];
      let bestDist = bestMove.pos.manhattan(nearestPlayer.position);
      for (const m of moves) {
        const d = m.pos.manhattan(nearestPlayer.position);
        if (d < bestDist) {
          bestDist = d;
          bestMove = m;
        }
      }

      const oldPos = enemy.position.copy();
      enemy.position = bestMove.pos.copy();
      enemy.hasMoved = true;
      enemy.ap -= 1; // Simplified - should cost based on terrain
      this.addEffect('move', oldPos, bestMove.pos, 'enemy');
      this.checkTerrainHazards(enemy);
      return;
    }

    // No valid moves, end turn for this unit
    enemy.ap = 0;
  }

  /** Update loop */
  update(dt) {
    // Camera lerp
    this.camera.x += (this.camera.targetX - this.camera.x) * 0.15;
    this.camera.y += (this.camera.targetY - this.camera.y) * 0.15;

    // Screen shake decay
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 10);
    }

    // Update effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) this.effects.splice(i, 1);
      else {
        e.update(dt);
      }
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= dt * 30;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // AI turn processing
    if (this.state === GAME_STATE.ENEMY_TURN || (this.state === GAME_STATE.PLAYER_TURN && this.currentTurnTeam === 'enemy')) {
      this.processEnemyAI();
    }

    // Check turn end conditions
    if (this.currentTurnTeam === 'player' && this.state === GAME_STATE.PLAYER_TURN) {
      const hasAP = this.playerUnits.some(u => u.hp > 0 && u.ap > 0);
      if (!hasAP && this.phase === TURN_PHASE.ACTION) {
        this.endPlayerTurn();
      }
    }
  }

  /** Handle input */
  handleClick(gridPos) {
    if (this.state !== GAME_STATE.PLAYER_TURN && this.state !== GAME_STATE.DEPLOYMENT) return;
    if (this.currentTurnTeam !== 'player') return;

    // Check if clicking on a unit
    const clickedUnit = findUnitAt(gridPos, this.allUnits);
    if (clickedUnit && clickedUnit.team === 'player' && clickedUnit.hp > 0) {
      this.selectUnit(clickedUnit);
      return;
    }

    // If unit selected, try to move or attack
    if (this.selectedUnit) {
      if (this.selectedAbility) {
        // Check if target is in range
        const inRange = this.validAttacks.some(p => p.equals(gridPos));
        if (inRange) {
          this.executeAbility(this.selectedAbility.id, gridPos);
        }
      } else if (this.showMoveRange) {
        // Try to move
        const move = this.validMoves.find(m => m.pos.equals(gridPos));
        if (move) {
          this.moveUnit(this.selectedUnit, gridPos);
        }
      }
    }
  }

  handleRightClick() {
    // Cancel selection/ability
    this.selectedAbility = null;
    this.showAttackRange = false;
    this.validAttacks = [];
    if (this.selectedUnit) {
      this.showMoveRange = true;
    }
  }

  handleKey(key) {
    switch (key) {
      case ' ':
      case 'Enter':
        // End turn
        if (this.currentTurnTeam === 'player' && (this.state === GAME_STATE.PLAYER_TURN || this.state === GAME_STATE.DEPLOYMENT)) {
          this.endPlayerTurn();
        }
        break;
      case 'Escape':
        if (this.selectedAbility) {
          this.selectedAbility = null;
          this.showAttackRange = false;
          this.validAttacks = [];
        } else if (this.selectedUnit) {
          this.selectUnit(null);
        } else if (this.state === GAME_STATE.PLAYER_TURN) {
          this.state = GAME_STATE.PAUSED;
        }
        break;
      case 'Tab':
        // Cycle through player units
        const alivePlayers = this.playerUnits.filter(u => u.hp > 0);
        if (alivePlayers.length > 0) {
          const idx = alivePlayers.indexOf(this.selectedUnit);
          const next = alivePlayers[(idx + 1) % alivePlayers.length];
          this.selectUnit(next);
        }
        break;
    }
  }

  /** Set hovered tile for UI */
  setHoveredTile(gridPos) {
    this.hoveredTile = gridPos;
  }

  /** Add combat log entry */
  addLog(message, type = 'system') {
    this.combatLog.unshift({ message, type, time: Date.now() });
    if (this.combatLog.length > this.maxLogEntries) this.combatLog.pop();
  }

  /** Add visual effect */
  addEffect(type, fromPos, toPos, team) {
    const color = team === 'player' ? '#58a6ff' : '#f85149';
    const from = { x: fromPos.x * GRID.tileSize + GRID.tileSize/2, y: fromPos.y * GRID.tileSize + GRID.tileSize/2 };
    const to = { x: toPos.x * GRID.tileSize + GRID.tileSize/2, y: toPos.y * GRID.tileSize + GRID.tileSize/2 };

    this.effects.push({
      type,
      from,
      to,
      color,
      life: 0.5,
      maxLife: 0.5,
      update(dt) {
        // Effect-specific updates
      }
    });

    // Screen shake for attacks
    if (type === 'attack') this.screenShake = 4;
  }

  /** Add floating damage/heal text */
  addFloatingText(pos, text, color) {
    this.floatingTexts.push({
      x: pos.x * GRID.tileSize + GRID.tileSize/2,
      y: pos.y * GRID.tileSize + GRID.tileSize/2,
      text,
      color,
      life: 1.5,
      maxLife: 1.5,
    });
  }

  /** Get unit at screen position */
  getUnitAtScreen(screenX, screenY) {
    const gridX = Math.floor((screenX - this.camera.x) / GRID.tileSize);
    const gridY = Math.floor((screenY - this.camera.y) / GRID.tileSize);
    return findUnitAt(new IVec2(gridX, gridY), this.allUnits);
  }

  /** Screen to grid */
  screenToGrid(screenX, screenY) {
    return new IVec2(
      Math.floor((screenX - this.camera.x) / GRID.tileSize),
      Math.floor((screenY - this.camera.y) / GRID.tileSize)
    );
  }

  /** Grid to screen */
  gridToScreen(gridX, gridY) {
    return {
      x: gridX * GRID.tileSize + this.camera.x,
      y: gridY * GRID.tileSize + this.camera.y,
    };
  }

  /** Serialize for save */
  serialize() {
    return {
      state: this.state,
      turn: this.turn,
      currentTurnTeam: this.currentTurnTeam,
      campaignProgress: this.campaignProgress,
      currentMission: this.currentMission ? this.currentMission.id : null,
      difficulty: this.difficulty,
      playerGold: this.playerGold,
      playerXP: this.playerXP,
      unlockedClasses: this.unlockedClasses,
      unitRoster: this.unitRoster.map(u => ({
        classId: u.classId,
        level: u.level,
        xp: u.xp,
        maxHp: u.maxHp,
        hp: u.hp,
        armor: u.baseArmor,
        abilities: u.abilities.map(a => ({ id: a.id, currentCooldown: a.currentCooldown })),
      })),
    };
  }

  /** Deserialize from save */
  deserialize(data) {
    this.state = data.state;
    this.turn = data.turn;
    this.currentTurnTeam = data.currentTurnTeam;
    this.campaignProgress = data.campaignProgress;
    this.difficulty = data.difficulty;
    this.playerGold = data.playerGold;
    this.playerXP = data.playerXP;
    this.unlockedClasses = data.unlockedClasses;

    if (data.currentMission) {
      this.currentMission = CAMPAIGN_MISSIONS.find(m => m.id === data.currentMission);
    }

    // Restore unit roster
    this.unitRoster = data.unitRoster.map(ud => {
      const unit = createUnit(ud.classId, 'player', {x:0,y:0}, ud.level, this.rng);
      unit.maxHp = ud.maxHp;
      unit.hp = ud.hp;
      unit.baseArmor = ud.armor;
      unit.armor = ud.armor;
      unit.xp = ud.xp;
      for (const ad of ud.abilities) {
        const ability = unit.abilities.find(a => a.id === ad.id);
        if (ability) ability.currentCooldown = ad.currentCooldown;
      }
      return unit;
    });

    // Reload current mission if in progress
    if (this.currentMission && this.state !== GAME_STATE.MENU) {
      this.loadMission(this.currentMission.id);
      // Restore unit states
      for (const unit of this.playerUnits) {
        const saved = data.unitRoster.find(u => u.classId === unit.classId);
        if (saved) {
          unit.maxHp = saved.maxHp;
          unit.hp = saved.hp;
          unit.level = saved.level;
          unit.xp = saved.xp;
        }
      }
    }
  }
}
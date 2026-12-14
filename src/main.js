// Iron Tactics - Main entry point

import { GRID, GAME_STATE, CAMPAIGN_MISSIONS, SKIRMISH_MAPS, DIFFICULTY, UNIT_CLASSES, ABILITIES, STATUS_EFFECTS, COLORS } from './config.js';
import { SeededRNG, IVec2 } from './math.js';
import { World } from './world.js';
import { createRenderer } from './render.js';

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui-root');

const world = new World();
const { draw, resize } = createRenderer(canvas);

// UI Elements
const menuScreen = document.getElementById('menu-screen');
const victoryScreen = document.getElementById('victory-screen');
const victoryTitle = victoryScreen.querySelector('h1');
const victoryDetails = document.getElementById('victory-details');
const btnVictoryContinue = document.getElementById('btn-victory-continue');
const tooltip = document.getElementById('tooltip');

// Game state
let lastTime = 0;
let isRunning = true;

// Initialize UI
function initUI() {
  // Menu buttons
  document.getElementById('btn-new-game').addEventListener('click', () => {
    menuScreen.style.display = 'none';
    world.startCampaign();
    updateUI();
  });

  document.getElementById('btn-skirmish').addEventListener('click', () => {
    showSkirmishMenu();
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    showSettingsMenu();
  });

  btnVictoryContinue.addEventListener('click', () => {
    victoryScreen.style.display = 'none';
    if (world.currentMission) {
      // Next mission
      const idx = CAMPAIGN_MISSIONS.findIndex(m => m.id === world.currentMission.id);
      if (idx >= 0 && idx < CAMPAIGN_MISSIONS.length - 1) {
        world.loadMission(CAMPAIGN_MISSIONS[idx + 1].id);
      } else {
        // Campaign complete - back to menu
        menuScreen.style.display = 'flex';
      }
    } else {
      // Skirmish - back to menu
      menuScreen.style.display = 'flex';
    }
    updateUI();
  });

  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;

    switch (e.code) {
      case 'Space':
        e.preventDefault();
        if (world.currentTurnTeam === 'player' && (world.state === GAME_STATE.PLAYER_TURN || world.state === GAME_STATE.DEPLOYMENT)) {
          world.handleKey(' ');
        }
        break;
      case 'Escape':
        world.handleKey('Escape');
        if (world.state === GAME_STATE.PAUSED) {
          world.state = GAME_STATE.PLAYER_TURN;
        }
        break;
      case 'Tab':
        e.preventDefault();
        world.handleKey('Tab');
        break;
      case 'KeyZ':
        // Undo move (if not acted)
        break;
    }
  });

  // Mouse
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    world.inputState.mouseScreen = { x: screenX, y: screenY };
    const gridPos = world.screenToGrid(screenX + world.camera.x, screenY + world.camera.y);
    world.inputState.mouseGrid = gridPos;
    world.setHoveredTile(gridPos);

    // Update tooltip
    updateTooltip(gridPos, screenX + rect.left, screenY + rect.top);
  });

  canvas.addEventListener('click', (e) => {
    if (world.state !== GAME_STATE.PLAYER_TURN && world.state !== GAME_STATE.DEPLOYMENT) return;
    if (world.currentTurnTeam !== 'player') return;

    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const gridPos = world.screenToGrid(screenX + world.camera.x, screenY + world.camera.y);

    world.handleClick(gridPos);
    updateUI();
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    world.handleRightClick();
    updateUI();
  });

  // Touch support
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const screenX = touch.clientX - rect.left;
    const screenY = touch.clientY - rect.top;
    const gridPos = world.screenToGrid(screenX + world.camera.x, screenY + world.camera.y);
    world.handleClick(gridPos);
    updateUI();
  }, { passive: false });
}

function updateTooltip(gridPos, screenX, screenY) {
  // Check for unit
  const unit = world.allUnits.find(u => u.hp > 0 && u.position.equals(gridPos));
  if (unit) {
    showUnitTooltip(unit, screenX, screenY);
    return;
  }

  // Check for terrain
  if (gridPos.x >= 0 && gridPos.x < world.gridWidth && gridPos.y >= 0 && gridPos.y < world.gridHeight) {
    const terrain = world.getTerrain(gridPos.x, gridPos.y);
    showTerrainTooltip(terrain, screenX, screenY);
    return;
  }

  hideTooltip();
}

function showUnitTooltip(unit, x, y) {
  const info = getUnitDisplayInfo(unit);
  let html = `
    <div class="tooltip-title">${info.icon} ${info.name} (Lv.${unit.level})</div>
    <div class="tooltip-stats">
      <span class="tooltip-stat-label">HP:</span> <span>${info.hp}/${info.maxHp}</span>
      ${info.tempHp > 0 ? `<span class="tooltip-stat-label">Shield:</span> <span>${info.tempHp}</span>` : ''}
      <span class="tooltip-stat-label">AP:</span> <span>${info.ap}/${info.maxAp}</span>
      <span class="tooltip-stat-label">Armor:</span> <span>${info.armor}</span>
      <span class="tooltip-stat-label">Move:</span> <span>${unit.move}</span>
      <span class="tooltip-stat-label">Team:</span> <span style="color:${unit.team === 'player' ? COLORS.player : COLORS.enemy}">${unit.team}</span>
    </div>
  `;

  if (info.statusEffects.length > 0) {
    html += '<div style="margin-top:8px;"><strong>Status:</strong><br>';
    for (const se of info.statusEffects) {
      html += `<span style="color:${se.color}">${se.name} (${se.duration})</span> `;
    }
    html += '</div>';
  }

  html += '<div style="margin-top:8px;"><strong>Abilities:</strong><br>';
  for (const a of info.abilities) {
    const cd = a.cooldown > 0 ? ` [${a.cooldown}]` : '';
    const ap = a.apCost > 0 ? ` (${a.apCost} AP)` : '';
    html += `<span style="color:${a.cooldown > 0 ? COLORS.textMuted : COLORS.text}">${a.name}${ap}${cd}</span><br>`;
  }
  html += '</div>';

  tooltip.innerHTML = html;
  positionTooltip(x, y);
}

function showTerrainTooltip(terrain, x, y) {
  let html = `
    <div class="tooltip-title">${terrain.name}</div>
    <div class="tooltip-stats">
      <span class="tooltip-stat-label">Move Cost:</span> <span>${terrain.moveCost}</span>
      <span class="tooltip-stat-label">Defense:</span> <span>+${terrain.defense || 0}</span>
    </div>
  `;

  if (terrain.hazard) {
    html += `<div style="color:${COLORS.danger};margin-top:4px;">Hazard: ${terrain.hazard} damage/turn</div>`;
  }
  if (terrain.blocksMovement) {
    html += `<div style="color:${COLORS.textMuted};margin-top:4px;">Impassable</div>`;
  }
  if (terrain.blocksLOS) {
    html += `<div style="color:${COLORS.textMuted};margin-top:4px;">Blocks line of sight</div>`;
  }

  tooltip.innerHTML = html;
  positionTooltip(x, y);
}

function hideTooltip() {
  tooltip.style.display = 'none';
}

function positionTooltip(x, y) {
  tooltip.style.display = 'block';
  const rect = tooltip.getBoundingClientRect();
  let tx = x + 16;
  let ty = y - rect.height - 8;

  if (tx + rect.width > window.innerWidth) tx = x - rect.width - 16;
  if (ty < 0) ty = y + 16;

  tooltip.style.left = `${tx}px`;
  tooltip.style.top = `${ty}px`;
}

function getUnitDisplayInfo(unit) {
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

function updateUI() {
  // Update side panel
  uiRoot.innerHTML = buildSidePanel();

  // Update turn indicator
  updateTurnIndicator();

  // Attach event listeners to new UI elements
  attachUIListeners();
}

function buildSidePanel() {
  if (world.state === GAME_STATE.MENU) return '';
  if (world.state === GAME_STATE.VICTORY || world.state === GAME_STATE.DEFEAT) return '';

  let html = `
    <div style="position:fixed; right:16px; top:16px; width:280px; z-index:10;">
      <div class="panel" style="margin-bottom:12px;">
        <div class="turn-indicator">
          <span class="turn-badge ${world.currentTurnTeam}">${world.currentTurnTeam === 'player' ? 'PLAYER' : 'ENEMY'} TURN</span>
          <span style="color:${COLORS.textMuted}">Turn ${world.turn + 1}</span>
        </div>
        <div style="display:flex; gap:8px; margin-top:8px;">
          <button class="btn ${world.currentTurnTeam === 'player' ? 'primary' : ''}" id="btn-end-turn" ${world.currentTurnTeam !== 'player' ? 'disabled' : ''}>End Turn (Space)</button>
          <button class="btn" id="btn-save">Save</button>
        </div>
      </div>

      <div class="panel" style="margin-bottom:12px; max-height:300px; overflow-y:auto;">
        <h3>Your Units</h3>
        ${world.playerUnits.filter(u => u.hp > 0).map(u => `
          <div class="unit-card ${u === world.selectedUnit ? 'selected' : ''}" data-unit-id="${u.id}">
            <div class="unit-name">${u.icon} ${u.className} Lv.${u.level}</div>
            <div class="unit-class">HP: ${u.hp}/${u.maxHp} ${u.tempHp > 0 ? `+${u.tempHp}` : ''} | AP: ${u.ap}/${u.maxAp} | Armor: ${u.armor}</div>
            <div class="hp-bar"><div class="hp-bar-fill ${u.hp/u.maxHp < 0.3 ? 'low' : u.hp/u.maxHp < 0.6 ? 'mid' : ''}" style="width:${(u.hp/u.maxHp)*100}%"></div></div>
            ${u.statusEffects.length > 0 ? `<div style="margin-top:4px;font-size:10px;">${u.statusEffects.map(s => `<span style="color:${s.color}">${s.name}(${s.duration})</span>`).join(' ')}</div>` : ''}
          </div>
        `).join('')}
        ${world.playerUnits.filter(u => u.hp <= 0).map(u => `
          <div class="unit-card dead">
            <div class="unit-name">☠ ${u.className} (FALLEN)</div>
          </div>
        `).join('')}
      </div>

      <div class="panel" style="max-height:200px; overflow-y:auto;">
        <h3>Enemy Units</h3>
        ${world.enemyUnits.filter(u => u.hp > 0).map(u => `
          <div class="unit-card" style="opacity:0.8;">
            <div class="unit-name">${u.icon} ${u.className}</div>
            <div class="unit-class">HP: ${u.hp}/${u.maxHp} | AP: ${u.ap}/${u.maxAp} | Armor: ${u.armor}</div>
            <div class="hp-bar"><div class="hp-bar-fill ${u.hp/u.maxHp < 0.3 ? 'low' : u.hp/u.maxHp < 0.6 ? 'mid' : ''}" style="width:${(u.hp/u.maxHp)*100}%"></div></div>
          </div>
        `).join('')}
      </div>

      ${world.selectedUnit ? buildAbilityPanel() : ''}
    </div>

    <div style="position:fixed; left:16px; bottom:16px; width:320px; max-height:150px; z-index:10;">
      <div class="panel" style="max-height:150px; overflow-y:auto;">
        <h3>Combat Log</h3>
        ${world.combatLog.slice(0, 10).map(entry => `
          <div class="log-entry ${entry.type}">[T${world.turn+1}] ${entry.message}</div>
        `).join('')}
      </div>
    </div>
  `;

  return html;
}

function buildAbilityPanel() {
  const unit = world.selectedUnit;
  if (!unit) return '';

  let html = `
    <div class="panel" style="margin-bottom:12px;">
      <h3>${unit.icon} ${unit.className} - Abilities</h3>
      <div style="font-size:11px; color:${COLORS.textMuted}; margin-bottom:8px;">AP: ${unit.ap}/${unit.maxAp} | Move: ${unit.hasMoved ? 'Used' : unit.move} | ${unit.hasActed ? 'Acted' : 'Ready'}</div>
  `;

  for (const ability of unit.abilities) {
    const canUse = ability.currentCooldown === 0 && unit.ap >= ability.apCost && !unit.statusEffects.some(s => s.id === 'STUN');
    const isSelected = world.selectedAbility && world.selectedAbility.id === ability.id;

    html += `
      <button class="ability-btn ${isSelected ? 'selected' : ''} ${!canUse ? 'disabled' : ''}"
              data-ability="${ability.id}"
              ${!canUse ? 'disabled' : ''}>
        ${ability.name} ${ability.apCost > 0 ? `(${ability.apCost} AP)` : ''}
        ${ability.range > 0 ? `[Rng:${ability.range}]` : ''}
        ${ability.currentCooldown > 0 ? ` <span style="color:${COLORS.warning}">CD:${ability.currentCooldown}</span>` : ''}
      </button>
    `;
  }

  html += `
      <div style="margin-top:8px;">
        <button class="btn btn-danger" id="btn-cancel-action" style="width:100%;" ${!world.selectedAbility ? 'disabled' : ''}>Cancel</button>
      </div>
    </div>
  `;

  return html;
}

function attachUIListeners() {
  // Unit cards
  document.querySelectorAll('.unit-card[data-unit-id]').forEach(card => {
    card.addEventListener('click', () => {
      const unitId = card.dataset.unitId;
      const unit = world.playerUnits.find(u => u.id === unitId);
      if (unit) world.selectUnit(unit);
      updateUI();
    });
  });

  // Ability buttons
  document.querySelectorAll('.ability-btn[data-ability]').forEach(btn => {
    btn.addEventListener('click', () => {
      const abilityId = btn.dataset.ability;
      world.selectAbility(abilityId);
      updateUI();
    });
  });

  // End turn
  const btnEndTurn = document.getElementById('btn-end-turn');
  if (btnEndTurn) {
    btnEndTurn.addEventListener('click', () => {
      if (world.currentTurnTeam === 'player') world.handleKey(' ');
    });
  }

  // Save
  const btnSave = document.getElementById('btn-save');
  if (btnSave) {
    btnSave.addEventListener('click', () => saveGame());
  }

  // Cancel
  const btnCancel = document.getElementById('btn-cancel-action');
  if (btnCancel) {
    btnCancel.addEventListener('click', () => {
      world.handleRightClick();
      updateUI();
    });
  }
}

function updateTurnIndicator() {
  // Handled in side panel
}

function showSkirmishMenu() {
  menuScreen.innerHTML = `
    <h1>SKIRMISH</h1>
    <p>Choose your battle</p>
    <div style="display:flex; flex-direction:column; gap:8px; width:300px;">
      ${SKIRMISH_MAPS.map(map => `
        <button class="btn menu-btn" data-map="${map.id}">${map.name}</button>
      `).join('')}
      <div style="margin-top:16px;">
        <label style="color:${COLORS.textMuted};font-size:13px;">Difficulty: </label>
        <select id="skirmish-difficulty" style="background:#161b22;border:1px solid #30363d;color:#e6edf3;padding:8px;border-radius:6px;">
          ${Object.keys(DIFFICULTY).map(d => `<option value="${d}">${d}</option>`).join('')}
        </select>
      </div>
      <button class="btn menu-btn" id="btn-back-menu">Back</button>
    </div>
  `;

  document.querySelectorAll('[data-map]').forEach(btn => {
    btn.addEventListener('click', () => {
      const difficulty = document.getElementById('skirmish-difficulty').value;
      menuScreen.style.display = 'none';
      world.startSkirmish(btn.dataset.map, difficulty);
      updateUI();
    });
  });

  document.getElementById('btn-back-menu').addEventListener('click', () => {
    menuScreen.innerHTML = originalMenuHTML;
    initMenuButtons();
  });
}

const originalMenuHTML = menuScreen.innerHTML;
function initMenuButtons() {
  document.getElementById('btn-new-game').addEventListener('click', () => {
    menuScreen.style.display = 'none';
    world.startCampaign();
    updateUI();
  });
  document.getElementById('btn-skirmish').addEventListener('click', showSkirmishMenu);
  document.getElementById('btn-settings').addEventListener('click', showSettingsMenu);
}

function showSettingsMenu() {
  menuScreen.innerHTML = `
    <h1>SETTINGS</h1>
    <p>Game options</p>
    <div style="display:flex; flex-direction:column; gap:12px; width:300px;">
      <label><input type="checkbox" id="setting-animations" checked> Animations</label>
      <label><input type="checkbox" id="setting-tooltips" checked> Tooltips</label>
      <label><input type="checkbox" id="setting-grid" checked> Grid Lines</label>
      <label><input type="checkbox" id="setting-hp-bars" checked> HP Bars</label>
      <button class="btn menu-btn" id="btn-back-menu">Back</button>
    </div>
  `;
  document.getElementById('btn-back-menu').addEventListener('click', () => {
    menuScreen.innerHTML = originalMenuHTML;
    initMenuButtons();
  });
}

function saveGame() {
  const data = world.serialize();
  localStorage.setItem('iron-tactics-save', JSON.stringify(data));
  world.addLog('Game saved!', 'system');
  updateUI();
}

function loadGame() {
  const data = localStorage.getItem('iron-tactics-save');
  if (data) {
    try {
      world.deserialize(JSON.parse(data));
      world.addLog('Game loaded!', 'system');
      menuScreen.style.display = 'none';
      updateUI();
      return true;
    } catch (e) {
      console.error('Failed to load save:', e);
    }
  }
  return false;
}

// Check for save on start
if (loadGame()) {
  menuScreen.style.display = 'none';
} else {
  menuScreen.style.display = 'flex';
}

// Main loop
function gameLoop(time) {
  if (!isRunning) return;

  const dt = Math.min((time - lastTime) / 1000, 0.1);
  lastTime = time;

  world.update(dt);
  draw(world);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);

// Export for debugging
window.ironTactics = { world, canvas };
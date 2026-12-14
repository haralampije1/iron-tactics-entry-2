// Iron Tactics - Renderer

import { GRID, COLORS, TERRAIN_TYPES, UNIT_CLASSES, ABILITIES, STATUS_EFFECTS, GAME_STATE } from './config.js';
import { IVec2 } from './math.js';

const _tmp = { x: 0, y: 0 };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Font cache
  const fonts = new Map();
  function getFont(size, weight = 'normal') {
    const key = `${weight} ${size}px`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px system-ui, -apple-system, sans-serif`);
    return fonts.get(key);
  }

  function drawText(text, x, y, size, color, align = 'left', baseline = 'top', weight = 'normal') {
    ctx.font = getFont(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(text, x, y);
  }

  function drawTextStroke(text, x, y, size, color, strokeColor, align = 'left', weight = 'normal') {
    ctx.font = getFont(size, weight);
    ctx.fillStyle = color;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1, size * 0.12);
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / (GRID.width * GRID.tileSize), height / (GRID.height * GRID.tileSize));
    view.x = (width - GRID.width * GRID.tileSize * view.scale) / 2;
    view.y = (height - GRID.height * GRID.tileSize * view.scale) / 2;
  }

  function setGameTransform(camera) {
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x - camera.x * view.scale, view.y - camera.y * view.scale);
  }

  function setScreenTransform() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Draw terrain */
  function drawTerrain(world) {
    const tileSize = GRID.tileSize;

    for (let y = 0; y < world.gridHeight; y++) {
      for (let x = 0; x < world.gridWidth; x++) {
        const terrain = world.getTerrain(x, y);
        const screenX = x * tileSize;
        const screenY = y * tileSize;

        // Base color
        ctx.fillStyle = terrain.color;
        ctx.fillRect(screenX, screenY, tileSize, tileSize);

        // Darker variant for checkerboard
        if ((x + y) % 2 === 0 && terrain.colorDark) {
          ctx.fillStyle = terrain.colorDark;
          ctx.fillRect(screenX, screenY, tileSize, tileSize);
        }

        // Hazard indicator
        if (terrain.hazard) {
          ctx.fillStyle = 'rgba(248, 81, 73, 0.3)';
          ctx.fillRect(screenX, screenY, tileSize, tileSize);
          // Animated warning
          ctx.strokeStyle = '#f85149';
          ctx.lineWidth = 2;
          ctx.strokeRect(screenX + 2, screenY + 2, tileSize - 4, tileSize - 4);
        }

        // Wall rendering
        if (terrain.blocksMovement) {
          // Draw wall as raised block
          const wallColor = '#1a1a1a';
          const highlightColor = '#3a3a3a';
          const shadowColor = '#0a0a0a';

          // Top face
          ctx.fillStyle = highlightColor;
          ctx.beginPath();
          ctx.moveTo(screenX, screenY);
          ctx.lineTo(screenX + tileSize, screenY);
          ctx.lineTo(screenX + tileSize - 4, screenY + 4);
          ctx.lineTo(screenX + 4, screenY + 4);
          ctx.fill();

          // Right face
          ctx.fillStyle = wallColor;
          ctx.beginPath();
          ctx.moveTo(screenX + tileSize, screenY);
          ctx.lineTo(screenX + tileSize, screenY + tileSize);
          ctx.lineTo(screenX + tileSize - 4, screenY + tileSize - 4);
          ctx.lineTo(screenX + tileSize - 4, screenY + 4);
          ctx.fill();

          // Left face
          ctx.fillStyle = shadowColor;
          ctx.beginPath();
          ctx.moveTo(screenX, screenY);
          ctx.lineTo(screenX + 4, screenY + 4);
          ctx.lineTo(screenX + 4, screenY + tileSize - 4);
          ctx.lineTo(screenX, screenY + tileSize);
          ctx.fill();
        }

        // Grid lines (subtle)
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(screenX, screenY);
        ctx.lineTo(screenX + tileSize, screenY);
        ctx.lineTo(screenX + tileSize, screenY + tileSize);
        ctx.stroke();
      }
    }
  }

  /** Draw valid move range */
  function drawMoveRange(world) {
    if (!world.showMoveRange || world.validMoves.length === 0) return;

    ctx.fillStyle = COLORS.rangeMove;
    for (const move of world.validMoves) {
      const x = move.pos.x * GRID.tileSize;
      const y = move.pos.y * GRID.tileSize;
      ctx.fillRect(x + 2, y + 2, GRID.tileSize - 4, GRID.tileSize - 4);

      // Movement cost indicator
      if (move.cost > 0) {
        drawText(move.cost.toString(), x + GRID.tileSize/2, y + GRID.tileSize - 14, 10, COLORS.accent, 'center');
      }
    }
  }

  /** Draw attack/ability range */
  function drawAttackRange(world) {
    if (!world.showAttackRange || world.validAttacks.length === 0) return;

    const color = world.selectedAbility && world.selectedAbility.type.startsWith('support') ? COLORS.rangeMove : COLORS.rangeAttack;
    ctx.fillStyle = color;
    for (const pos of world.validAttacks) {
      const x = pos.x * GRID.tileSize;
      const y = pos.y * GRID.tileSize;
      ctx.fillRect(x + 2, y + 2, GRID.tileSize - 4, GRID.tileSize - 4);

      // Target indicator if enemy there
      const target = world.allUnits.find(u => u.hp > 0 && u.position.equals(pos) && u.team !== world.selectedUnit?.team);
      if (target) {
        ctx.strokeStyle = COLORS.highlightEnemy;
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 4, y + 4, GRID.tileSize - 8, GRID.tileSize - 8);
      }
    }
  }

  /** Draw hovered tile highlight */
  function drawHoverHighlight(world) {
    if (!world.hoveredTile) return;
    if (world.hoveredTile.x < 0 || world.hoveredTile.x >= world.gridWidth ||
        world.hoveredTile.y < 0 || world.hoveredTile.y >= world.gridHeight) return;

    const x = world.hoveredTile.x * GRID.tileSize;
    const y = world.hoveredTile.y * GRID.tileSize;

    ctx.strokeStyle = COLORS.highlight;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.strokeRect(x + 1, y + 1, GRID.tileSize - 2, GRID.tileSize - 2);
    ctx.setLineDash([]);
  }

  /** Draw unit */
  function drawUnit(unit, world, isSelected = false) {
    if (unit.hp <= 0) return;

    const tileSize = GRID.tileSize;
    const x = unit.position.x * tileSize;
    const y = unit.position.y * tileSize;
    const centerX = x + tileSize / 2;
    const centerY = y + tileSize / 2;
    const radius = tileSize * 0.38;

    // Selection ring
    if (isSelected) {
      ctx.strokeStyle = COLORS.highlight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + 6, 0, Math.PI * 2);
      ctx.stroke();

      // Pulsing ring
      const pulse = (Math.sin(Date.now() / 200) + 1) / 2;
      ctx.strokeStyle = `rgba(88, 166, 255, ${0.3 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + 10 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Overwatch indicator
    if (unit.statusEffects.some(s => s.id === 'OVERWATCH')) {
      ctx.fillStyle = 'rgba(88, 166, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(centerX, centerY - radius - 8, 6, 0, Math.PI * 2);
      ctx.fill();
      drawText('👁', centerX, centerY - radius - 14, 14, '#fff', 'center');
    }

    // Taunt indicator
    if (unit.statusEffects.some(s => s.id === 'TAUNTED')) {
      ctx.strokeStyle = '#f85149';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + radius * 0.6, radius * 0.7, radius * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body circle
    const teamColor = unit.team === 'player' ? COLORS.player : COLORS.enemy;
    const teamColorLight = unit.team === 'player' ? COLORS.playerLight : COLORS.enemyLight;

    ctx.fillStyle = teamColor;
    ctx.beginPath();
    ctx.arc(centerX, centerY - 2, radius, 0, Math.PI * 2);
    ctx.fill();

    // Armor indicator (ring)
    if (unit.armor > 0) {
      ctx.strokeStyle = '#79b8ff';
      ctx.lineWidth = Math.max(2, unit.armor);
      ctx.beginPath();
      ctx.arc(centerX, centerY - 2, radius + 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Class icon
    drawText(unit.icon, centerX, centerY - 2, radius * 1.1, '#fff', 'center', 'middle');

    // HP bar
    const barWidth = tileSize * 0.9;
    const barHeight = 5;
    const barX = x + (tileSize - barWidth) / 2;
    const barY = y + tileSize - barHeight - 2;

    // Background
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    // Temp HP (shield)
    if (unit.tempHp > 0) {
      const tempPct = Math.min(1, unit.tempHp / 30);
      ctx.fillStyle = 'rgba(121, 184, 255, 0.8)';
      ctx.fillRect(barX, barY - 3, barWidth * tempPct, 3);
    }

    // HP
    const hpPct = unit.hp / unit.maxHp;
    let hpColor = COLORS.hpHigh;
    if (hpPct < 0.3) hpColor = COLORS.hpLow;
    else if (hpPct < 0.6) hpColor = COLORS.hpMid;

    ctx.fillStyle = hpColor;
    ctx.fillRect(barX, barY, barWidth * hpPct, barHeight);

    // AP pips (small dots above unit)
    const pipY = y - 14;
    for (let i = 0; i < unit.maxAp; i++) {
      const pipX = centerX - (unit.maxAp - 1) * 5 + i * 10;
      ctx.fillStyle = i < unit.ap ? COLORS.apActive : COLORS.apSpent;
      ctx.beginPath();
      ctx.arc(pipX, pipY, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Status effect icons
    let statusX = x + tileSize - 12;
    const statusY = y - 2;
    for (const effect of unit.statusEffects.slice(0, 3)) {
      ctx.fillStyle = effect.color;
      ctx.beginPath();
      ctx.arc(statusX, statusY, 6, 0, Math.PI * 2);
      ctx.fill();
      drawText(effect.duration.toString(), statusX, statusY - 8, 8, '#fff', 'center');
      statusX -= 14;
    }
  }

  /** Draw all units */
  function drawUnits(world) {
    // Sort by Y for proper overlap
    const sorted = [...world.allUnits].filter(u => u.hp > 0).sort((a, b) => a.position.y - b.position.y);

    for (const unit of sorted) {
      drawUnit(unit, world, unit === world.selectedUnit);
    }
  }

  /** Draw effects */
  function drawEffects(world) {
    for (const effect of world.effects) {
      const alpha = effect.life / effect.maxLife;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = effect.color;
      ctx.fillStyle = effect.color;
      ctx.lineWidth = 3;

      switch (effect.type) {
        case 'attack':
          // Line from attacker to target
          ctx.beginPath();
          ctx.moveTo(effect.from.x, effect.from.y);
          ctx.lineTo(effect.to.x, effect.to.y);
          ctx.stroke();
          // Impact flash
          ctx.beginPath();
          ctx.arc(effect.to.x, effect.to.y, 15 * (1 - alpha), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'move':
          // Trail
          ctx.strokeStyle = effect.color;
          ctx.lineWidth = 4;
          ctx.setLineDash([5, 5]);
          ctx.lineDashOffset = Date.now() / 10;
          ctx.beginPath();
          ctx.moveTo(effect.from.x, effect.from.y);
          ctx.lineTo(effect.to.x, effect.to.y);
          ctx.stroke();
          ctx.setLineDash([]);
          break;
        case 'heal':
          // Green particles rising
          for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const dist = 20 * (1 - alpha);
            ctx.beginPath();
            ctx.arc(effect.to.x + Math.cos(angle) * dist, effect.to.y - dist, 3 * alpha, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        case 'summon':
          // Purple swirl
          ctx.strokeStyle = '#a371f7';
          ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            const r = 10 + i * 8 * (1 - alpha);
            ctx.beginPath();
            ctx.arc(effect.to.x, effect.to.y, r, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        case 'death':
          // Red collapse
          ctx.fillStyle = '#f85149';
          ctx.globalAlpha = alpha * 0.5;
          ctx.beginPath();
          ctx.arc(effect.to.x, effect.to.y, 20 * (1 - alpha), 0, Math.PI * 2);
          ctx.fill();
          break;
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Draw floating texts */
  function drawFloatingTexts(world) {
    setScreenTransform();
    for (const ft of world.floatingTexts) {
      const alpha = ft.life / ft.maxLife;
      const screenX = ft.x * view.scale + view.x;
      const screenY = ft.y * view.scale + view.y;

      ctx.font = getFont(16, 'bold');
      ctx.fillStyle = ft.color;
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ft.text, screenX, screenY - (1 - alpha) * 30);
      ctx.globalAlpha = 1;
    }
    setGameTransform(world.camera);
  }

  /** Draw screen shake */
  function applyScreenShake(camera) {
    if (camera && camera.screenShake > 0) {
      const shakeX = (Math.random() - 0.5) * camera.screenShake * 2;
      const shakeY = (Math.random() - 0.5) * camera.screenShake * 2;
      ctx.translate(shakeX, shakeY);
    }
  }

  /** Main draw function */
  function draw(world) {
    // Clear
    setScreenTransform();
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Game view
    setGameTransform(world.camera);
    applyScreenShake(world.camera);

    // Draw terrain
    drawTerrain(world);

    // Draw ranges
    drawMoveRange(world);
    drawAttackRange(world);

    // Draw hover highlight
    drawHoverHighlight(world);

    // Draw units
    drawUnits(world);

    // Draw effects
    drawEffects(world);

    // Draw floating texts
    drawFloatingTexts(world);

    // Reset transform for UI
    setScreenTransform();

    // Draw UI panels (handled by HTML/CSS, but we draw tooltips here)
    // Tooltip is drawn in main.js via DOM
  }

  resize();
  window.addEventListener('resize', resize);

  return { draw, resize };
}
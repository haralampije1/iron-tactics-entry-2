// Iron Tactics - Math utilities and seeded RNG

/** Mulberry32 - fast seeded PRNG */
export class SeededRNG {
  constructor(seed = 12345) {
    this.state = seed >>> 0;
  }

  /** Returns uint32 in [0, 2^32-1] */
  next() {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0);
  }

  /** Returns float in [0, 1) */
  nextFloat() {
    return this.next() / 0x100000000;
  }

  /** Returns int in [min, max] inclusive */
  nextInt(min, max) {
    return min + Math.floor(this.nextFloat() * (max - min + 1));
  }

  /** Returns boolean with given probability */
  nextBool(prob = 0.5) {
    return this.nextFloat() < prob;
  }

  /** Shuffle array in place (Fisher-Yates) */
  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  /** Pick random element */
  pick(array) {
    return array[this.nextInt(0, array.length - 1)];
  }

  /** Pick weighted random element */
  pickWeighted(array, weightFn) {
    const total = array.reduce((sum, item) => sum + weightFn(item), 0);
    let r = this.nextFloat() * total;
    for (const item of array) {
      r -= weightFn(item);
      if (r <= 0) return item;
    }
    return array[array.length - 1];
  }
}

/** 2D integer vector */
export class IVec2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  static create(x, y) { return new IVec2(x, y); }
  static from(obj) { return new IVec2(obj.x, obj.y); }

  copy() { return new IVec2(this.x, this.y); }
  clone() { return this.copy(); }

  set(x, y) { this.x = x; this.y = y; return this; }
  add(other) { this.x += other.x; this.y += other.y; return this; }
  sub(other) { this.x -= other.x; this.y -= other.y; return this; }
  scale(s) { this.x *= s; this.y *= s; return this; }

  equals(other) { return this.x === other.x && this.y === other.y; }

  /** Manhattan distance */
  manhattan(other) { return Math.abs(this.x - other.x) + Math.abs(this.y - other.y); }

  /** Chebyshev distance */
  chebyshev(other) { return Math.max(Math.abs(this.x - other.x), Math.abs(this.y - other.y)); }

  /** Euclidean distance */
  distance(other) {
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    return Math.hypot(dx, dy);
  }

  /** Distance squared */
  distanceSq(other) {
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    return dx * dx + dy * dy;
  }

  toString() { return `(${this.x},${this.y})`; }
}

/** 2D float vector for rendering */
export class Vec2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  static create(x, y) { return new Vec2(x, y); }
  static from(obj) { return new Vec2(obj.x, obj.y); }
  static lerp(a, b, t) { return new Vec2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }

  copy() { return new Vec2(this.x, this.y); }
  set(x, y) { this.x = x; this.y = y; return this; }
  add(other) { this.x += other.x; this.y += other.y; return this; }
  sub(other) { this.x -= other.x; this.y -= other.y; return this; }
  scale(s) { this.x *= s; this.y *= s; return this; }
  length() { return Math.hypot(this.x, this.y); }
  lengthSq() { return this.x * this.x + this.y * this.y; }
  normalize() { const l = this.length(); if (l > 0) { this.x /= l; this.y /= l; } return this; }
}

/** Grid utilities */
export const Grid = {
  /** Check if position is within grid bounds */
  inBounds(pos, width, height) {
    return pos.x >= 0 && pos.x < width && pos.y >= 0 && pos.y < height;
  },

  /** Get all positions in a radius (diamond shape for Manhattan) */
  getPositionsInRange(center, range, width, height, metric = 'manhattan') {
    const positions = [];
    for (let dx = -range; dx <= range; dx++) {
      for (let dy = -range; dy <= range; dy++) {
        const pos = new IVec2(center.x + dx, center.y + dy);
        if (!Grid.inBounds(pos, width, height)) continue;

        let dist;
        if (metric === 'manhattan') dist = Math.abs(dx) + Math.abs(dy);
        else if (metric === 'chebyshev') dist = Math.max(Math.abs(dx), Math.abs(dy));
        else dist = Math.hypot(dx, dy);

        if (dist <= range) positions.push(pos);
      }
    }
    return positions;
  },

  /** Get line of sight positions (Bresenham) */
  getLine(start, end) {
    const line = [];
    const dx = Math.abs(end.x - start.x);
    const dy = Math.abs(end.y - start.y);
    const sx = start.x < end.x ? 1 : -1;
    const sy = start.y < end.y ? 1 : -1;
    let err = dx - dy;
    let x = start.x;
    let y = start.y;

    while (true) {
      line.push(new IVec2(x, y));
      if (x === end.x && y === end.y) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
    return line;
  },

  /** Check if LOS is blocked by terrain */
  hasLOS(start, end, terrainMap, width, height) {
    const line = Grid.getLine(start, end);
    for (let i = 1; i < line.length - 1; i++) {
      const pos = line[i];
      if (!Grid.inBounds(pos, width, height)) return false;
      const idx = pos.y * width + pos.x;
      const terrain = terrainMap[idx];
      if (terrain && terrain.blocksLOS) return false;
    }
    return true;
  },

  /** A* pathfinding */
  findPath(start, goal, terrainMap, width, height, maxMove, unit) {
    const openSet = [];
    const cameFrom = new Map();
    const gScore = new Map();
    const fScore = new Map();

    const key = (pos) => `${pos.x},${pos.y}`;
    const heuristic = (pos) => pos.manhattan(goal);

    gScore.set(key(start), 0);
    fScore.set(key(start), heuristic(start));
    openSet.push(start);

    while (openSet.length > 0) {
      // Find lowest fScore
      let bestIdx = 0;
      let bestF = fScore.get(key(openSet[0])) || Infinity;
      for (let i = 1; i < openSet.length; i++) {
        const f = fScore.get(key(openSet[i])) || Infinity;
        if (f < bestF) { bestF = f; bestIdx = i; }
      }
      const current = openSet.splice(bestIdx, 1)[0];

      if (current.equals(goal)) {
        // Reconstruct path
        const path = [current];
        while (cameFrom.has(key(current))) {
          current = cameFrom.get(key(current));
          path.unshift(current);
        }
        return path;
      }

      // Check neighbors
      const dirs = [new IVec2(1,0), new IVec2(-1,0), new IVec2(0,1), new IVec2(0,-1)];
      for (const dir of dirs) {
        const neighbor = new IVec2(current.x + dir.x, current.y + dir.y);
        if (!Grid.inBounds(neighbor, width, height)) continue;

        const idx = neighbor.y * width + neighbor.x;
        const terrain = terrainMap[idx];
        if (terrain && terrain.blocksMovement) continue;

        // Check if occupied by other unit
        if (unit && unit.blocksMovement) {
          // Would need unit positions here - simplified for now
        }

        const moveCost = terrain ? terrain.moveCost : 1;
        const tentativeG = (gScore.get(key(current)) || 0) + moveCost;

        if (tentativeG > maxMove) continue;
        if (tentativeG < (gScore.get(key(neighbor)) || Infinity)) {
          cameFrom.set(key(neighbor), current);
          gScore.set(key(neighbor), tentativeG);
          fScore.set(key(neighbor), tentativeG + heuristic(neighbor));
          if (!openSet.some(p => p.equals(neighbor))) openSet.push(neighbor);
        }
      }
    }
    return null; // No path found
  },
};

/** Clamp value */
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** Lerp */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Normalize angle to [-PI, PI] */
export function normalizeAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
// Emberfall Tactics — rules engine: movement, ranges, combat forecast, status, enemy AI.
import { COLS, ROWS, TERRAIN, CLASSES, ABILITIES } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function terrainAt(map, x, y) { return TERRAIN[map.grid[y][x]] || TERRAIN['.']; }
export function unitAt(units, x, y) { return units.find(u => u.hp > 0 && u.x === x && u.y === y) || null; }

export function makeUnit(id, name, cls, side, x, y, mods = {}) {
  const c = CLASSES[cls];
  const maxHp = Math.round(c.hp * (mods.hpMul || 1)) + (mods.hpAdd || 0);
  return {
    id, name, cls, side, x, y, px: x, py: y,
    maxHp, hp: maxHp,
    atk: c.atk + (mods.atkAdd || 0), def: c.def + (mods.defAdd || 0),
    spd: c.spd, move: c.move + (mods.moveAdd || 0),
    range: c.range.slice(), abilities: c.abilities.slice(),
    cooldowns: {}, moved: false, acted: false, shield: 0,
    burn: 0, rooted: false, chilled: 0, rallied: 0, flash: 0, lunge: 0, facing: side === 'player' ? 1 : -1,
  };
}

export function effectiveMove(u) { return Math.max(1, u.move - (u.chilled > 0 ? 2 : 0)); }
export function effectiveAtk(u) { return Math.max(1, u.atk - (u.chilled > 0 ? 3 : 0) + (u.rallied > 0 ? 3 : 0)); }

// Dijkstra over terrain costs; occupied tiles block, allies may be passed but not stopped on.
export function reachableTiles(map, units, u) {
  const budget = u.rooted ? 0 : effectiveMove(u);
  const best = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, from: null }]]);
  const queue = [best.get(key(u.x, u.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(map, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(units, x, y);
      if (occ && occ.side !== u.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(x, y), prev = best.get(k);
      if (!prev || cost < prev.cost) {
        const node = { x, y, cost, from: cur };
        best.set(k, node); queue.push(node);
      }
    }
  }
  for (const [k, n] of [...best]) {
    const occ = unitAt(units, n.x, n.y);
    if (occ && occ !== u) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = []; let n = reach.get(key(x, y));
  while (n) { path.unshift({ x: n.x, y: n.y }); n = n.from; }
  return path;
}

// Hills extend ranged reach by 1 (min range unchanged).
export function rangeOf(map, u, range) {
  const [lo, hi] = range;
  const bonus = hi >= 2 && map.grid[u.y][u.x] === 'H' ? 1 : 0;
  return [lo, hi + bonus];
}

export function tilesInRange(map, u, range, from = u) {
  const [lo, hi] = rangeOf(map, { ...u, x: from.x, y: from.y }, range);
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= lo && d <= hi) out.push({ x, y });
  }
  return out;
}

// Flanking: an ally of the attacker stands on the far side of the defender.
export function isFlanking(units, attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  return units.some(u => u.hp > 0 && u.side === attacker.side && u !== attacker &&
    u.x === defender.x + dx && u.y === defender.y + dy);
}

export function forecast(map, units, attacker, defender, ability = null) {
  const power = ability ? ability.power : 0;
  const terr = terrainAt(map, defender.x, defender.y);
  const terrDef = ability && ability.pierce ? 0 : terr.def;
  const flank = isFlanking(units, attacker, defender);
  const downhill = map.grid[attacker.y][attacker.x] === 'H' && map.grid[defender.y][defender.x] !== 'H';
  let dmg = effectiveAtk(attacker) + power - defender.def - terrDef;
  if (flank) dmg += 3;
  if (downhill) dmg += 2;
  dmg = Math.max(1, dmg);
  const hit = Math.max(55, Math.min(100, 92 - terr.avoid + (flank ? 10 : 0) + (attacker.spd - defender.spd)));
  const crit = Math.max(0, Math.min(35, 5 + (attacker.spd - defender.spd) * 2 + (flank ? 10 : 0)));
  const counterRange = rangeOf(map, defender, defender.range);
  const d = dist(attacker, defender);
  const canCounter = defender.hp > 0 && d >= counterRange[0] && d <= counterRange[1] && (!ability || ability.kind === 'damage');
  let counter = 0;
  if (canCounter) {
    const aTerr = terrainAt(map, attacker.x, attacker.y);
    counter = Math.max(1, effectiveAtk(defender) - attacker.def - aTerr.def);
  }
  return { dmg, hit, crit, flank, downhill, terrDef, counter, canCounter,
           lethal: dmg >= defender.hp + defender.shield };
}

// Apply damage through shield; returns {dealt, absorbed, died}.
export function dealDamage(target, amount) {
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  const dealt = amount - absorbed;
  target.hp = Math.max(0, target.hp - dealt);
  target.flash = 1;
  return { dealt, absorbed, died: target.hp <= 0 };
}

// Enemy AI: pick the best (move, target) by expected value; prefer kills and soft targets.
export function planEnemy(map, units, u) {
  const heroes = units.filter(h => h.side === 'player' && h.hp > 0);
  if (!heroes.length) return { moveTo: { x: u.x, y: u.y }, target: null };
  const reach = reachableTiles(map, units, u);
  let best = null;
  for (const node of reach.values()) {
    const ghost = { ...u, x: node.x, y: node.y };
    for (const h of heroes) {
      const [lo, hi] = rangeOf(map, ghost, u.range);
      const d = dist(ghost, h);
      if (d < lo || d > hi) continue;
      const f = forecast(map, units, ghost, h);
      let score = f.dmg * (f.hit / 100) + (f.lethal ? 40 : 0) - f.counter * 0.45;
      score += (1 - h.hp / h.maxHp) * 6;               // finish the wounded
      if (h.cls === 'cleric') score += 4;              // hunt the healer
      if (h.cls === 'mage') score += 2;
      score -= node.cost * 0.05;
      if (!best || score > best.score) best = { score, moveTo: { x: node.x, y: node.y }, target: h };
    }
  }
  if (best) return best;
  // No attack in reach: advance toward the nearest hero, favouring cover.
  let bestMove = { x: u.x, y: u.y }, bestScore = -Infinity;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
    const terr = terrainAt(map, node.x, node.y);
    const score = -nearest * 3 + terr.def * 1.2 + terr.avoid * 0.04;
    if (score > bestScore) { bestScore = score; bestMove = { x: node.x, y: node.y }; }
  }
  return { moveTo: bestMove, target: null };
}

export function abilityById(id) { return ABILITIES[id]; }
export function turnOrder(units) {
  return units.filter(u => u.hp > 0).slice().sort((a, b) => b.spd - a.spd || a.name.localeCompare(b.name));
}

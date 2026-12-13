// Emberfall Tactics — all canvas rendering: terrain, units, panels, screens, effects.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, TERRAIN, CLASSES, ABILITIES } from './config.js';
import { terrainAt, turnOrder } from './engine.js';

export const W = 1280, H = 800;
export const PANEL_X = 824, PANEL_W = 428;
const FONT = '"Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

export function tileCenter(x, y) { return { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 }; }
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function text(c, s, x, y, size, color, align = 'left', weight = 600, font = FONT) {
  c.fillStyle = color; c.font = `${weight} ${size}px ${font}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function wrap(c, s, x, y, maxW, size, color, lh = size + 5, weight = 500) {
  c.font = `${weight} ${size}px ${FONT}`;
  const words = String(s).split(' '); let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + ' ' + w).width > maxW && line) { text(c, line, x, yy, size, color, 'left', weight); yy += lh; line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) text(c, line, x, yy, size, color, 'left', weight);
  return yy + lh;
}
// Deterministic per-tile pseudo-random for decoration.
function hash(x, y, n = 0) { let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }

export function drawBackground(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#171021'); g.addColorStop(0.55, '#241327'); g.addColorStop(1, '#120b18');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // drifting embers
  for (let i = 0; i < 70; i++) {
    const x = (hash(i, 7) * W + Math.sin(t / 1600 + i) * 18 + W) % W;
    const y = (hash(i, 13) * H - (t / 90 + i * 37) % H + H) % H;
    c.fillStyle = `rgba(255,${140 + (i % 5) * 20},60,${0.12 + (i % 4) * 0.07})`;
    c.beginPath(); c.arc(x, y, 1 + (i % 3) * 0.7, 0, 7); c.fill();
  }
}

function drawTerrainTile(c, S, x, y) {
  const ch = S.map.grid[y][x];
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const alt = (x + y) % 2 === 0;
  const base = { '.': alt ? '#4a3b33' : '#43352e', F: alt ? '#2c4632' : '#27402d', H: alt ? '#6b5138' : '#624a33',
                 R: '#1d4e6e', U: alt ? '#57504e' : '#504947', S: '#5c4033', B: '#3d4a55' }[ch] || '#444';
  c.fillStyle = base; c.fillRect(px, py, TILE, TILE);
  // ash speckle
  for (let i = 0; i < 5; i++) {
    c.fillStyle = `rgba(255,230,200,${0.05 + hash(x, y, i) * 0.06})`;
    c.fillRect(px + hash(x, y, i + 9) * 58, py + hash(x, y, i + 20) * 58, 3, 2);
  }
  const cx = px + 32, cy = py + 32;
  if (ch === 'F') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + i * 18 + hash(x, y, i) * 6, ty = py + 44 - (i % 2) * 14;
      c.fillStyle = '#3a2a1c'; c.fillRect(tx - 2, ty, 4, 10);
      c.fillStyle = i % 2 ? '#1f6b43' : '#278354';
      c.beginPath(); c.moveTo(tx, ty - 30); c.lineTo(tx - 13, ty + 2); c.lineTo(tx + 13, ty + 2); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,150,60,.55)';
      c.beginPath(); c.arc(tx + 4, ty - 12, 2, 0, 7); c.fill();
    }
  } else if (ch === 'H') {
    c.fillStyle = '#7d5f40';
    c.beginPath(); c.moveTo(px + 4, py + 56); c.lineTo(cx, py + 10); c.lineTo(px + 60, py + 56); c.closePath(); c.fill();
    c.fillStyle = '#96754e';
    c.beginPath(); c.moveTo(cx, py + 10); c.lineTo(px + 60, py + 56); c.lineTo(cx, py + 56); c.closePath(); c.fill();
    c.fillStyle = '#e8dcc8';
    c.beginPath(); c.moveTo(cx - 8, py + 24); c.lineTo(cx, py + 10); c.lineTo(cx + 8, py + 24); c.lineTo(cx + 2, py + 28); c.lineTo(cx - 3, py + 25); c.closePath(); c.fill();
  } else if (ch === 'R') {
    const g = c.createLinearGradient(px, py, px + TILE, py);
    g.addColorStop(0, '#1a5a82'); g.addColorStop(0.5, '#2b7fab'); g.addColorStop(1, '#1a5a82');
    c.fillStyle = g; c.fillRect(px, py, TILE, TILE);
    c.strokeStyle = 'rgba(190,235,255,.5)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18, off = Math.sin(S.time / 500 + x + i * 2) * 5;
      c.beginPath(); c.moveTo(px + 6 + off, wy); c.quadraticCurveTo(px + 22 + off, wy - 5, px + 38 + off, wy);
      c.quadraticCurveTo(px + 50 + off, wy + 4, px + 60, wy); c.stroke();
    }
  } else if (ch === 'B') {
    c.fillStyle = '#1d4e6e'; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#6e4f30';
    for (let i = 0; i < 5; i++) c.fillRect(px + 2, py + 6 + i * 12, TILE - 4, 9);
    c.fillStyle = 'rgba(0,0,0,.35)';
    for (let i = 0; i < 5; i++) c.fillRect(px + 2, py + 14 + i * 12, TILE - 4, 2);
    c.strokeStyle = '#3a2a1c'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(px, py + 4); c.lineTo(px + TILE, py + 4); c.moveTo(px, py + TILE - 4); c.lineTo(px + TILE, py + TILE - 4); c.stroke();
  } else if (ch === 'U') {
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(px + 6, py + 44, 52, 12);
    for (const [ox, hh] of [[12, 34], [30, 46], [47, 26]]) {
      c.fillStyle = '#8d857e'; c.fillRect(px + ox, py + 56 - hh, 9, hh);
      c.fillStyle = '#a89f96'; c.fillRect(px + ox - 2, py + 52 - hh, 13, 6);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(px + ox + 6, py + 56 - hh, 3, hh);
    }
  } else if (ch === 'S') {
    const pulse = 0.5 + Math.sin(S.time / 300 + x) * 0.2;
    const g = c.createRadialGradient(cx, cy, 2, cx, cy, 34);
    g.addColorStop(0, `rgba(255,190,80,${0.75 * pulse + 0.3})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#8d857e'; c.fillRect(cx - 16, cy + 12, 32, 8); c.fillRect(cx - 11, cy + 4, 22, 8);
    c.fillStyle = '#ffb347';
    c.beginPath(); c.moveTo(cx, cy - 24 - Math.sin(S.time / 180 + x * 2) * 3);
    c.quadraticCurveTo(cx + 9, cy - 6, cx + 5, cy + 4); c.quadraticCurveTo(cx, cy + 8, cx - 5, cy + 4);
    c.quadraticCurveTo(cx - 9, cy - 6, cx, cy - 24); c.fill();
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(cx, cy - 2, 4, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1;
  c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawHighlights(c, S) {
  const tile = (x, y, fill, stroke) => {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    c.fillStyle = fill; c.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6); }
  };
  if (S.mode === 'move' && S.reach) {
    for (const n of S.reach.values()) tile(n.x, n.y, 'rgba(56,150,255,.34)', 'rgba(140,205,255,.75)');
  }
  if ((S.mode === 'target' || S.mode === 'forecast') && S.targetTiles) {
    for (const t of S.targetTiles) tile(t.x, t.y, 'rgba(255,70,50,.30)', 'rgba(255,150,120,.8)');
  }
  if (S.pathPreview && S.pathPreview.length > 1) {
    c.fillStyle = '#ffe9a8';
    for (const p of S.pathPreview) { const cc = tileCenter(p.x, p.y); c.beginPath(); c.arc(cc.x, cc.y, 5, 0, 7); c.fill(); }
  }
  if (S.selected && S.selected.hp > 0) {
    const cc = tileCenter(S.selected.px, S.selected.py);
    const r = 29 + Math.sin(S.time / 220) * 2.5;
    c.strokeStyle = '#ffd166'; c.lineWidth = 3;
    c.beginPath(); c.arc(cc.x, cc.y, r, 0, 7); c.stroke();
  }
  if (S.forecast) {
    const cc = tileCenter(S.forecast.defender.px, S.forecast.defender.py);
    c.strokeStyle = '#ff4d4d'; c.lineWidth = 3;
    c.beginPath(); c.arc(cc.x, cc.y, 30 + Math.sin(S.time / 160) * 2, 0, 7); c.stroke();
    const a = tileCenter(S.forecast.attacker.px, S.forecast.attacker.py);
    c.strokeStyle = 'rgba(255,90,60,.85)'; c.lineWidth = 3; c.setLineDash([7, 6]);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(cc.x, cc.y); c.stroke(); c.setLineDash([]);
  }
  // keyboard cursor
  if (S.screen === 'battle') {
    const px = BOARD_X + S.cursor.x * TILE, py = BOARD_Y + S.cursor.y * TILE;
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.5;
    const L = 14;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      c.beginPath(); c.moveTo(px + ox + dx * L, py + oy); c.lineTo(px + ox, py + oy); c.lineTo(px + ox, py + oy + dy * L); c.stroke();
    }
  }
}

function drawUnit(c, S, u) {
  const cls = CLASSES[u.cls];
  const cc = tileCenter(u.px, u.py);
  const bob = u.hp > 0 ? Math.sin(S.time / 420 + u.x * 2 + u.y) * 1.6 : 0;
  const lungeX = u.lunge > 0 ? u.facing * Math.sin(u.lunge * Math.PI) * 14 : 0;
  const x = cc.x + lungeX, y = cc.y + bob;
  c.fillStyle = 'rgba(0,0,0,.4)';
  c.beginPath(); c.ellipse(cc.x, cc.y + 24, 21, 7, 0, 0, 7); c.fill();
  const done = u.side === 'player' && u.acted && S.phase === 'player';
  c.save();
  if (done) c.globalAlpha = 0.55;
  // body: cloaked figure
  const g = c.createLinearGradient(x, y - 26, x, y + 24);
  g.addColorStop(0, cls.color); g.addColorStop(1, cls.dark);
  c.fillStyle = u.flash > 0.4 ? '#ffffff' : g;
  c.beginPath();
  c.moveTo(x, y - 25);
  c.quadraticCurveTo(x + 19, y - 12, x + 16, y + 22);
  c.quadraticCurveTo(x, y + 27, x - 16, y + 22);
  c.quadraticCurveTo(x - 19, y - 12, x, y - 25);
  c.fill();
  c.strokeStyle = u.side === 'player' ? '#ffd166' : '#ff5a4d'; c.lineWidth = 2.5; c.stroke();
  // head
  c.fillStyle = u.side === 'player' ? '#f2c99a' : '#b8a89a';
  c.beginPath(); c.arc(x, y - 15, 8.5, 0, 7); c.fill();
  // class headgear / weapon
  c.strokeStyle = '#e8e2d4'; c.fillStyle = '#e8e2d4'; c.lineWidth = 3; c.lineCap = 'round';
  if (u.cls === 'blade' || u.cls === 'husk' || u.cls === 'warlord') {
    c.beginPath(); c.moveTo(x + u.facing * 12, y + 6); c.lineTo(x + u.facing * 24, y - 16); c.stroke();
    c.strokeStyle = '#8a6a3b'; c.beginPath(); c.moveTo(x + u.facing * 9, y + 2); c.lineTo(x + u.facing * 15, y + 8); c.stroke();
    if (u.cls === 'warlord') { c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(x - 9, y - 22); c.lineTo(x - 5, y - 31); c.lineTo(x, y - 24); c.lineTo(x + 5, y - 31); c.lineTo(x + 9, y - 22); c.closePath(); c.fill(); }
  } else if (u.cls === 'archer' || u.cls === 'stinger') {
    c.strokeStyle = '#a9743f'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(x + u.facing * 13, y - 4, 15, -1.2, 1.2, u.facing < 0); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x + u.facing * 18, y - 17); c.lineTo(x + u.facing * 18, y + 9); c.stroke();
  } else if (u.cls === 'mage') {
    c.strokeStyle = '#6d4c2f'; c.beginPath(); c.moveTo(x + u.facing * 13, y + 18); c.lineTo(x + u.facing * 17, y - 20); c.stroke();
    const glow = c.createRadialGradient(x + u.facing * 17, y - 23, 1, x + u.facing * 17, y - 23, 11);
    glow.addColorStop(0, 'rgba(255,210,120,.95)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(x + u.facing * 17, y - 23, 11, 0, 7); c.fill();
    c.fillStyle = '#4c1d95'; c.beginPath(); c.moveTo(x - 11, y - 18); c.lineTo(x + 3, y - 36); c.lineTo(x + 11, y - 18); c.closePath(); c.fill();
  } else if (u.cls === 'cleric') {
    c.strokeStyle = '#d9b45b'; c.beginPath(); c.moveTo(x + u.facing * 13, y + 18); c.lineTo(x + u.facing * 13, y - 18); c.stroke();
    c.beginPath(); c.moveTo(x + u.facing * 13 - 6, y - 12); c.lineTo(x + u.facing * 13 + 6, y - 12); c.stroke();
    c.strokeStyle = 'rgba(255,230,150,.9)'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y - 16, 12, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  } else if (u.cls === 'brute') {
    c.fillStyle = '#d6c7b2';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 7, y - 20); c.lineTo(x + s * 16, y - 30); c.lineTo(x + s * 12, y - 15); c.closePath(); c.fill(); }
    c.strokeStyle = '#9aa3ad'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x + u.facing * 14, y + 10); c.lineTo(x + u.facing * 22, y - 12); c.stroke();
  }
  // glyph badge
  c.fillStyle = 'rgba(10,6,16,.72)';
  c.beginPath(); c.arc(x - 15, y - 20, 9, 0, 7); c.fill();
  text(c, cls.glyph, x - 15, y - 19, 12, u.side === 'player' ? '#ffd166' : '#ff9a8a', 'center', 700);
  c.restore();
  // HP bar
  const bw = 46, bx = cc.x - bw / 2, by = cc.y + 27;
  c.fillStyle = 'rgba(0,0,0,.65)'; rr(c, bx - 1, by - 1, bw + 2, 9, 3); c.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  c.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#f87171';
  if (frac > 0) { rr(c, bx, by, bw * frac, 7, 3); c.fill(); }
  if (u.shield > 0) { c.fillStyle = '#7dd3fc'; rr(c, bx, by - 5, Math.min(bw, u.shield * 2.2), 4, 2); c.fill(); }
  text(c, `${u.hp}`, cc.x, by + 3.5, 10, '#fff', 'center', 800);
  // status icons
  let sx = cc.x + 14;
  const icons = [];
  if (u.burn > 0) icons.push(['♨', '#fb923c']);
  if (u.rooted) icons.push(['❧', '#4ade80']);
  if (u.chilled > 0) icons.push(['❄', '#7dd3fc']);
  if (u.rallied > 0) icons.push(['✦', '#ffd166']);
  if (u.shield > 0) icons.push(['⛨', '#7dd3fc']);
  for (const [ic, col] of icons) { text(c, ic, sx, cc.y - 24, 13, col, 'center', 800); sx += 14; }
}

function drawTopBar(c, S) {
  c.fillStyle = 'rgba(16,10,24,.88)'; c.fillRect(0, 0, W, 66);
  c.strokeStyle = 'rgba(255,190,100,.35)'; c.beginPath(); c.moveTo(0, 66); c.lineTo(W, 66); c.stroke();
  text(c, '⚔ EMBERFALL TACTICS', 26, 24, 21, '#ffd9a0', 'left', 800, SERIF);
  text(c, S.map ? `${S.map.name} · ${S.map.objectiveText}` : 'The Ashen Vale campaign', 26, 49, 13.5, '#cbb8d9');
  if (S.screen === 'battle') {
    const phaseTxt = S.phase === 'player' ? 'YOUR PHASE' : 'ENEMY PHASE';
    text(c, `Turn ${S.turn}`, 582, 24, 19, '#fff', 'center', 800);
    text(c, phaseTxt, 582, 49, 13, S.phase === 'player' ? '#7dd3fc' : '#ff9a8a', 'center', 800);
    const heroes = S.units.filter(u => u.side === 'player' && u.hp > 0).length;
    const foes = S.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
    text(c, `Heroes ${heroes}/4   ·   Enemies ${foes}`, 748, 36, 14.5, '#e8ddf2', 'center', 700);
  }
}

function drawTurnOrder(c, S) {
  const order = turnOrder(S.units);
  text(c, 'INITIATIVE', BOARD_X, 86, 11, '#a98fc0', 'left', 800);
  let x = BOARD_X + 92;
  for (const u of order) {
    const cls = CLASSES[u.cls];
    const active = S.selected === u || S.actingUnit === u;
    const done = u.side === 'player' ? u.acted : S.phase === 'player';
    c.save(); if (done && !active) c.globalAlpha = 0.45;
    c.fillStyle = active ? '#5b3a8c' : 'rgba(30,20,44,.92)';
    rr(c, x, 74, 54, 34, 7); c.fill();
    c.strokeStyle = u.side === 'player' ? '#ffd166' : '#ff5a4d'; c.lineWidth = active ? 2.5 : 1.2; rr(c, x, 74, 54, 34, 7); c.stroke();
    c.fillStyle = cls.color; c.beginPath(); c.arc(x + 14, 91, 10, 0, 7); c.fill();
    text(c, cls.glyph, x + 14, 91, 12, '#fff', 'center', 800);
    text(c, u.cls === 'warlord' ? 'Warlord' : u.name.slice(0, 7), x + 36, 84, 10, '#fff', 'center', 700);
    text(c, `${u.hp}hp`, x + 36, 98, 9.5, '#cbb8d9', 'center', 600);
    c.restore();
    x += 58;
    if (x > BOARD_X + COLS * TILE - 54) break;
  }
}

function unitCard(c, S, u, x, y, w) {
  const cls = CLASSES[u.cls];
  c.fillStyle = 'rgba(26,17,38,.94)'; rr(c, x, y, w, 118, 12); c.fill();
  c.strokeStyle = u.side === 'player' ? 'rgba(255,209,102,.6)' : 'rgba(255,90,77,.6)'; c.lineWidth = 1.5; rr(c, x, y, w, 118, 12); c.stroke();
  const g = c.createLinearGradient(x + 14, y + 14, x + 74, y + 104);
  g.addColorStop(0, cls.color); g.addColorStop(1, cls.dark);
  c.fillStyle = g; rr(c, x + 14, y + 14, 62, 90, 10); c.fill();
  text(c, cls.glyph, x + 45, y + 52, 38, '#fff', 'center', 800);
  text(c, u.side === 'player' ? 'HERO' : 'ENEMY', x + 45, y + 90, 10, 'rgba(255,255,255,.9)', 'center', 800);
  text(c, u.name, x + 90, y + 26, 21, '#fff', 'left', 800, SERIF);
  text(c, cls.name + (u.title ? ' · ' + u.title : ''), x + 90, y + 48, 12.5, '#cbb8d9');
  const stats = [['HP', `${u.hp}/${u.maxHp}`], ['ATK', u.atk], ['DEF', u.def], ['SPD', u.spd], ['MOVE', u.move], ['RANGE', `${u.range[0]}–${u.range[1]}`]];
  stats.forEach(([k, v], i) => {
    const sx = x + 90 + (i % 3) * 104, sy = y + 72 + Math.floor(i / 3) * 26;
    text(c, k, sx, sy, 10.5, '#a98fc0', 'left', 800);
    text(c, String(v), sx + 44, sy, 14, '#ffe9c4', 'left', 800);
  });
  const bits = [];
  if (u.shield) bits.push(`⛨ Shield ${u.shield}`);
  if (u.burn) bits.push('♨ Burning');
  if (u.rooted) bits.push('❧ Rooted');
  if (u.chilled) bits.push('❄ Chilled');
  if (u.rallied) bits.push('✦ Rallied +3 ATK');
  if (bits.length) text(c, bits.join('   '), x + w - 14, y + 26, 12, '#ffd166', 'right', 700);
  return y + 126;
}

function drawPanel(c, S) {
  const x = PANEL_X, w = PANEL_W;
  c.fillStyle = 'rgba(18,11,28,.82)'; rr(c, x - 10, 74, w + 20, H - 88, 14); c.fill();
  c.strokeStyle = 'rgba(255,190,100,.25)'; rr(c, x - 10, 74, w + 20, H - 88, 14); c.stroke();
  let y = 92;
  if (S.forecast) {
    const { attacker, defender, ability, f } = S.forecast;
    text(c, '⚔ DAMAGE FORECAST', x, y, 15, '#ffd166', 'left', 800); y += 22;
    y = unitCard(c, S, defender, x, y, w);
    c.fillStyle = 'rgba(60,20,26,.92)'; rr(c, x, y, w, 104, 12); c.fill();
    c.strokeStyle = 'rgba(255,120,90,.55)'; rr(c, x, y, w, 104, 12); c.stroke();
    text(c, `${attacker.name} → ${defender.name}${ability ? ' · ' + ability.name : ' · Attack'}`, x + 16, y + 20, 15, '#fff', 'left', 800);
    const rows = [
      ['Damage', `${f.dmg}${f.lethal ? '  ☠ LETHAL' : ''}`], ['Hit', `${f.hit}%`], ['Crit', `${f.crit}% (×1.5)`],
      ['Counter', f.canCounter ? `${f.counter} dmg` : 'none'],
    ];
    rows.forEach(([k, v], i) => {
      const rx = x + 16 + (i % 2) * 205, ry = y + 48 + Math.floor(i / 2) * 28;
      text(c, k, rx, ry, 12, '#e0b8c8', 'left', 700);
      text(c, v, rx + 74, ry, 15, k === 'Damage' ? '#ffb199' : '#fff', 'left', 800);
    });
    const notes = [];
    if (f.flank) notes.push('Flanking +3 dmg, +10 hit');
    if (f.downhill) notes.push('High ground +2 dmg');
    if (f.terrDef) notes.push(`Terrain DEF ${f.terrDef}`);
    if (ability && ability.splash) notes.push('Splashes neighbours');
    if (ability && ability.burn) notes.push('Applies Burning');
    if (notes.length) wrap(c, notes.join(' · '), x + 16, y + 88, w - 32, 12, '#ffd9a0', 15);
    y += 116;
  } else if (S.selected) {
    y = unitCard(c, S, S.selected, x, y, w);
    const hint = S.mode === 'move' ? 'Blue tiles: move range. Click a tile to move, or click an enemy in range to attack from here.'
      : S.mode === 'action' ? 'Choose an action below — or click a highlighted enemy.'
      : S.mode === 'target' ? `Choose a target for ${S.pendingAbility ? S.pendingAbility.name : 'Attack'} (red tiles). Esc cancels.`
      : 'Select a hero who has not acted yet.';
    y = wrap(c, hint, x + 2, y + 4, w - 6, 13.5, '#d9cbe8', 18) + 4;
  } else if (S.hoverUnit) {
    y = unitCard(c, S, S.hoverUnit, x, y, w);
  } else {
    text(c, 'OBJECTIVE', x, y, 13, '#a98fc0', 'left', 800); y += 20;
    y = wrap(c, S.map.objectiveText + '.', x, y, w, 16, '#ffe9c4', 21, 700) + 2;
    y = wrap(c, S.map.intro, x, y, w, 13.5, '#d9cbe8', 18) + 6;
    text(c, 'Click a hero to command them. Tab cycles heroes, Space ends your phase.', x, y, 12.5, '#a98fc0'); y += 22;
  }
  // terrain info for cursor tile
  const terr = terrainAt(S.map, S.cursor.x, S.cursor.y);
  // Action-menu buttons occupy the panel down to ~540; drop terrain/log below them.
  const ty = Math.max(y, S.mode === 'action' ? 556 : 470);
  c.fillStyle = 'rgba(255,255,255,.05)'; rr(c, x, ty, w, 58, 10); c.fill();
  text(c, `▦ ${terr.name}`, x + 14, ty + 17, 14, '#ffe9c4', 'left', 800);
  wrap(c, terr.desc, x + 14, ty + 38, w - 28, 12, '#cbb8d9', 15);
  // battle log
  let ly = ty + 76;
  text(c, 'BATTLE LOG', x, ly, 11, '#a98fc0', 'left', 800); ly += 17;
  c.font = `600 12.5px ${FONT}`;
  for (const line of S.log.slice(-6)) {
    let s = '· ' + line;
    while (s.length > 4 && c.measureText(s).width > w - 4) s = s.slice(0, -2);
    if (s !== '· ' + line) s = s.slice(0, -1) + '…';
    text(c, s, x, ly, 12.5, '#d9cbe8'); ly += 17;
  }
}

export function drawButtons(c, S) {
  for (const b of S.buttons) {
    const hover = S.mouse.x >= b.x && S.mouse.x <= b.x + b.w && S.mouse.y >= b.y && S.mouse.y <= b.y + b.h;
    c.save();
    if (b.disabled) c.globalAlpha = 0.42;
    const g = c.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    if (b.primary) { g.addColorStop(0, hover ? '#f59e0b' : '#d97706'); g.addColorStop(1, '#92400e'); }
    else if (b.danger) { g.addColorStop(0, hover ? '#dc2626' : '#b91c1c'); g.addColorStop(1, '#7f1d1d'); }
    else { g.addColorStop(0, hover ? '#4c3570' : '#382654'); g.addColorStop(1, '#241639'); }
    c.fillStyle = g; rr(c, b.x, b.y, b.w, b.h, 9); c.fill();
    c.strokeStyle = b.selected ? '#ffd166' : 'rgba(255,210,150,.45)'; c.lineWidth = b.selected ? 2.5 : 1.2;
    rr(c, b.x, b.y, b.w, b.h, 9); c.stroke();
    text(c, b.label, b.x + b.w / 2, b.y + (b.sub ? b.h / 2 - 9 : b.h / 2), b.fontSize || 15, '#fff', 'center', 800);
    if (b.sub) text(c, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 12, 11, 'rgba(255,240,214,.85)', 'center', 600);
    c.restore();
  }
}

function drawEffects(c, S) {
  for (const p of S.particles) {
    c.fillStyle = p.color; c.globalAlpha = Math.max(0, p.life);
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  for (const f of S.floaters) {
    c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
    text(c, f.text, f.x, f.y, f.size || 22, f.color, 'center', 900);
    c.restore();
  }
  if (S.banner && S.banner.t > 0) {
    const a = Math.min(1, S.banner.t / 0.4, (2.2 - S.banner.t) / 0.4 + 0.2);
    c.save(); c.globalAlpha = Math.max(0, Math.min(1, a));
    c.fillStyle = 'rgba(10,5,18,.72)'; c.fillRect(0, 320, W, 130);
    c.strokeStyle = 'rgba(255,190,100,.6)';
    c.beginPath(); c.moveTo(0, 320); c.lineTo(W, 320); c.moveTo(0, 450); c.lineTo(W, 450); c.stroke();
    text(c, S.banner.text, W / 2, 372, 46, '#ffd9a0', 'center', 800, SERIF);
    if (S.banner.sub) text(c, S.banner.sub, W / 2, 418, 17, '#e8ddf2', 'center', 600);
    c.restore();
  }
}

function drawBattle(c, S) {
  drawTopBar(c, S);
  drawTurnOrder(c, S);
  c.save();
  if (S.shake > 0) c.translate((Math.random() - 0.5) * S.shake * 10, (Math.random() - 0.5) * S.shake * 10);
  // board frame
  c.fillStyle = '#1c1129';
  rr(c, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); c.fill();
  c.strokeStyle = 'rgba(255,190,100,.5)'; c.lineWidth = 2;
  rr(c, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); c.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(c, S, x, y);
  drawHighlights(c, S);
  const sorted = S.units.filter(u => u.hp > 0).slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(c, S, u);
  c.restore();
  drawPanel(c, S);
  drawEffects(c, S);
  drawButtons(c, S);
  if (S.howto) drawHowTo(c, S);
}

function drawHowTo(c, S) {
  c.fillStyle = 'rgba(8,4,14,.86)'; c.fillRect(0, 0, W, H);
  const x = 290, y = 92, w = 700, h = 616;
  c.fillStyle = '#211536'; rr(c, x, y, w, h, 16); c.fill();
  c.strokeStyle = 'rgba(255,190,100,.6)'; c.lineWidth = 2; rr(c, x, y, w, h, 16); c.stroke();
  text(c, 'HOW TO PLAY', W / 2, y + 42, 32, '#ffd9a0', 'center', 800, SERIF);
  const lines = [
    ['Goal', 'Win all 3 maps: rout the ford, seize the shrine, defeat the Ashen Warlord.'],
    ['Your phase', 'Each hero moves once and acts once, in any order you like. Blue tiles are move range (terrain costs movement).'],
    ['Attacking', 'After moving, pick Attack or an ability, then a target in the red tiles. The forecast shows damage, hit, crit and the counterattack before you commit.'],
    ['Terrain', 'Emberwood +2 DEF/+15 avoid · Ruins +3 DEF · Hills +1 ranged range & +2 downhill damage · River is impassable · Shrine heals.'],
    ['Flanking', 'Attack with an ally on the far side of the enemy: +3 damage, +10 hit, +10 crit.'],
    ['Abilities', 'Every hero has 2 abilities with cooldowns — splash, burn, root, chill, heal, shield, rally.'],
    ['Keys', 'Arrows/WASD move cursor · Enter select/confirm · Esc cancel · Tab next hero · Space end phase · M mute · H help.'],
    ['Between maps', 'Choose one upgrade for the whole party. Heroes who fall are lost for the campaign — protect Sera, your healer.'],
  ];
  let ly = y + 88;
  for (const [k, v] of lines) {
    text(c, k, x + 36, ly, 15, '#ffd166', 'left', 800);
    ly = wrap(c, v, x + 150, ly, w - 186, 14.5, '#e8ddf2', 19) + 8;
  }
  drawButtons(c, S);
}

function drawTitle(c, S) {
  // scenic vale: sky, mountains, shrine hill, ember grid plain
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b1030'); sky.addColorStop(0.5, '#4a2140'); sky.addColorStop(0.78, '#8a3b2e'); sky.addColorStop(1, '#2a1626');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const sun = c.createRadialGradient(640, 458, 10, 640, 458, 300);
  sun.addColorStop(0, 'rgba(255,200,110,.9)'); sun.addColorStop(0.25, 'rgba(255,140,70,.45)'); sun.addColorStop(1, 'rgba(255,120,60,0)');
  c.fillStyle = sun; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffd9a0'; c.beginPath(); c.arc(640, 458, 42, 0, 7); c.fill();
  for (const [base, col, seed] of [[470, '#3a2145', 3], [520, '#2a1836', 9]]) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 80) c.lineTo(x, base - hash(x, seed) * 130);
    c.lineTo(W, H); c.closePath(); c.fill();
  }
  // checkered plain
  for (let r = 0; r < 5; r++) for (let colI = 0; colI < 16; colI++) {
    c.fillStyle = (r + colI) % 2 ? 'rgba(90,60,50,.55)' : 'rgba(60,40,52,.55)';
    const yy = 600 + r * 42, ww = 92;
    c.beginPath();
    c.moveTo(colI * ww - r * 22, yy); c.lineTo(colI * ww + ww - r * 22, yy);
    c.lineTo(colI * ww + ww - (r + 1) * 22, yy + 42); c.lineTo(colI * ww - (r + 1) * 22, yy + 42);
    c.closePath(); c.fill();
  }
  drawBackgroundEmbersOnly(c, S.time);
  text(c, 'EMBERFALL', W / 2, 128, 92, '#ffe3b3', 'center', 800, SERIF);
  text(c, 'T A C T I C S', W / 2, 196, 40, '#ffb37a', 'center', 800, SERIF);
  text(c, '— The Ashen Vale —', W / 2, 240, 20, '#e8cfe0', 'center', 600, SERIF);
  text(c, 'Four heroes. Three maps. Terrain, flanking, fire and frost — a complete turn-based tactics campaign.', W / 2, 282, 16.5, '#f2e4f5', 'center', 600);
  // hero showcase
  const heroes = [['Kael', 'blade'], ['Lyra', 'archer'], ['Mira', 'mage'], ['Sera', 'cleric']];
  heroes.forEach(([name, cls], i) => {
    const x = 400 + i * 160, y = 338;
    const fake = { cls, side: 'player', x: i, y: 0, px: 0, py: 0, hp: CLASSES[cls].hp, maxHp: CLASSES[cls].hp,
                   shield: 0, burn: 0, rooted: false, chilled: 0, rallied: 0, flash: 0, lunge: 0, facing: 1, acted: false };
    c.save(); c.translate(x, y); c.scale(1.25, 1.25); c.translate(-(BOARD_X + 32), -(BOARD_Y + 32));
    drawUnit(c, { ...S, phase: 'title' }, fake); c.restore();
    text(c, name, x, y + 74, 16, '#fff', 'center', 800);
    text(c, CLASSES[cls].name, x, y + 94, 12, '#e8cfe0', 'center', 600);
  });
  text(c, 'DIFFICULTY', W / 2, 478, 13, '#ffd9a0', 'center', 800);
  drawButtons(c, S);
  text(c, 'Mouse + keyboard · Tab cycles heroes · Space ends phase · H help · M mute', W / 2, 768, 13.5, 'rgba(255,240,230,.85)', 'center', 600);
  if (S.howto) drawHowTo(c, S);
}
function drawBackgroundEmbersOnly(c, t) {
  for (let i = 0; i < 60; i++) {
    const x = (hash(i, 21) * W + Math.sin(t / 1400 + i) * 22 + W) % W;
    const y = (hash(i, 31) * H - (t / 80 + i * 41) % H + H) % H;
    c.fillStyle = `rgba(255,${150 + (i % 5) * 18},70,${0.16 + (i % 4) * 0.08})`;
    c.beginPath(); c.arc(x, y, 1.2 + (i % 3), 0, 7); c.fill();
  }
}

function drawEndScreen(c, S, won) {
  drawBattleBase(c, S);
  c.fillStyle = won ? 'rgba(20,26,10,.78)' : 'rgba(26,6,10,.82)'; c.fillRect(0, 0, W, H);
  drawBackgroundEmbersOnly(c, S.time);
  text(c, won ? '✦ VICTORY ✦' : 'THE VALE FALLS', W / 2, 150, 68, won ? '#ffe3b3' : '#ff9a8a', 'center', 800, SERIF);
  text(c, won ? 'The Ashen Warlord is ash once more. The shrine burns bright over a free vale.'
              : 'The embers gutter out… but the vale remembers its heroes. Try again.',
       W / 2, 212, 18, '#f2e4f5', 'center', 600);
  // surviving heroes / party
  const party = S.units.filter(u => u.side === 'player');
  party.forEach((u, i) => {
    const x = 400 + i * 160, y = 330;
    c.save(); if (u.hp <= 0) c.globalAlpha = 0.35;
    c.translate(x, y); c.scale(1.3, 1.3); c.translate(-(BOARD_X + 32), -(BOARD_Y + 32));
    drawUnit(c, { ...S, phase: 'title', selected: null, forecast: null }, { ...u, px: 0, py: 0, acted: false, flash: 0, lunge: 0 });
    c.restore();
    text(c, u.name, x, y + 78, 17, '#fff', 'center', 800);
    text(c, u.hp > 0 ? `${u.hp}/${u.maxHp} HP` : 'Fallen', x, y + 100, 13, u.hp > 0 ? '#a7f3c9' : '#ff9a8a', 'center', 700);
  });
  const st = S.stats;
  const rows = [['Maps cleared', `${S.mapIndex + (won ? 1 : 0)} / 3`], ['Turns taken', st.turns], ['Enemies defeated', st.kills],
                ['Damage dealt', st.damageDealt], ['Damage taken', st.damageTaken], ['Healing done', st.healing],
                ['Difficulty', S.difficultyName], ['Upgrades', S.upgradesChosen.join(', ') || '—']];
  c.fillStyle = 'rgba(18,11,28,.92)'; rr(c, 330, 458, 620, 172, 14); c.fill();
  c.strokeStyle = 'rgba(255,190,100,.45)'; rr(c, 330, 458, 620, 172, 14); c.stroke();
  rows.forEach(([k, v], i) => {
    const x = 362 + (i % 2) * 312, y = 486 + Math.floor(i / 2) * 38;
    text(c, k, x, y, 14, '#cbb8d9', 'left', 700);
    text(c, String(v), x + 158, y, 14.5, '#ffe9c4', 'left', 800);
  });
  drawButtons(c, S);
}
function drawBattleBase(c, S) {
  if (!S.map) { drawBackground(c, S.time); return; }
  const keep = { buttons: S.buttons, banner: S.banner, howto: S.howto };
  S.buttons = []; S.banner = null; S.howto = false;
  drawBattle(c, S);
  S.buttons = keep.buttons; S.banner = keep.banner; S.howto = keep.howto;
}

function drawUpgrade(c, S) {
  drawBattleBase(c, S);
  c.fillStyle = 'rgba(10,5,18,.82)'; c.fillRect(0, 0, W, H);
  text(c, 'MAP CLEARED', W / 2, 150, 54, '#ffe3b3', 'center', 800, SERIF);
  text(c, `${S.map.name} is yours. Choose one blessing for the party before ${S.nextMapName}.`, W / 2, 206, 17, '#f2e4f5', 'center', 600);
  S.upgradeOptions.forEach((up, i) => {
    const x = 250 + i * 270, y = 280, w = 240, h = 250;
    const hover = S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h;
    c.fillStyle = hover ? '#3d2660' : '#281a42'; rr(c, x, y, w, h, 16); c.fill();
    c.strokeStyle = hover ? '#ffd166' : 'rgba(255,190,100,.5)'; c.lineWidth = hover ? 3 : 1.5; rr(c, x, y, w, h, 16); c.stroke();
    text(c, up.icon, x + w / 2, y + 66, 54, '#ffd166', 'center', 800);
    text(c, up.name, x + w / 2, y + 128, 21, '#fff', 'center', 800, SERIF);
    wrap(c, up.desc, x + 24, y + 166, w - 48, 15, '#e8ddf2', 21);
  });
  text(c, 'Click a blessing to march on. Fallen heroes stay fallen; the living are healed 40%.', W / 2, 600, 15, '#cbb8d9', 'center', 600);
  drawButtons(c, S);
}

export function draw(c, S) {
  c.clearRect(0, 0, W, H);
  if (S.screen === 'title') drawTitle(c, S);
  else if (S.screen === 'battle') { drawBackground(c, S.time); drawBattle(c, S); }
  else if (S.screen === 'upgrade') { drawBackground(c, S.time); drawUpgrade(c, S); }
  else if (S.screen === 'victory') { drawBackground(c, S.time); drawEndScreen(c, S, true); }
  else if (S.screen === 'defeat') { drawBackground(c, S.time); drawEndScreen(c, S, false); }
}
export { ABILITIES, TERRAIN };

// Emberfall Tactics — game state, input, turn flow, campaign, screenshot scenes.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, MAPS, HEROES, CLASSES, ABILITIES, UPGRADES, DIFFICULTIES } from './config.js';
import { makeRng, key, dist, unitAt, makeUnit, reachableTiles, pathTo, tilesInRange, forecast, dealDamage, planEnemy, terrainAt } from './engine.js';
import { draw, tileCenter, PANEL_X, PANEL_W } from './render.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;

const S = {
  screen: 'title', time: 0, mouse: { x: 0, y: 0 }, buttons: [], howto: false,
  difficulty: 'normal', difficultyName: 'Normal', mapIndex: 0, map: MAPS[0], nextMapName: '',
  units: [], turn: 1, phase: 'player', selected: null, hoverUnit: null, actingUnit: null,
  mode: 'select', reach: null, targetTiles: null, pendingAbility: null, forecast: null,
  cursor: { x: 1, y: 4 }, pathPreview: null, particles: [], floaters: [], log: [],
  banner: null, shake: 0, anim: null, party: null, upgradesChosen: [], upgradeOptions: [],
  stats: freshStats(), rng: makeRng(seed), busy: false,
};
function freshStats() { return { turns: 0, kills: 0, damageDealt: 0, damageTaken: 0, healing: 0 }; }
function log(msg) { S.log.push(msg); if (S.log.length > 30) S.log.shift(); }
function banner(text, sub = '') { S.banner = { text, sub, t: 2.2 }; }

// ---------- campaign setup ----------
function newParty() {
  return HEROES.map(h => ({ ...h, hp: CLASSES[h.cls].hp, mods: { hpAdd: 0, atkAdd: 0, defAdd: 0, moveAdd: 0 } }));
}
function startCampaign() {
  S.rng = makeRng(seed);
  S.party = newParty();
  S.upgradesChosen = [];
  S.stats = freshStats();
  S.difficultyName = DIFFICULTIES[S.difficulty].name;
  startMap(0);
}
function startMap(index) {
  S.mapIndex = index;
  S.map = MAPS[index];
  S.turn = 1; S.phase = 'player'; S.selected = null; S.forecast = null;
  S.mode = 'select'; S.reach = null; S.targetTiles = null; S.pendingAbility = null;
  S.log = []; S.particles = []; S.floaters = []; S.busy = false; S.anim = null;
  const diff = DIFFICULTIES[S.difficulty];
  S.units = [];
  S.map.heroes.forEach(([x, y], i) => {
    const p = S.party[i];
    const u = makeUnit(p.id, p.name, p.cls, 'player', x, y, p.mods);
    u.title = p.title;
    u.hp = Math.max(1, Math.min(u.maxHp, p.hp + (p.mods.hpAdd || 0) * 0));
    if (index === 0) u.hp = u.maxHp;
    S.units.push(u);
  });
  S.map.enemies.forEach(([cls, x, y], i) => {
    const u = makeUnit('e' + i, CLASSES[cls].name.replace(/^(Ash|Glass|Cinder) /, ''), cls, 'enemy', x, y,
      { hpMul: diff.enemyHp * (1 + index * 0.08), atkAdd: diff.enemyAtk + index });
    if (cls === 'warlord') u.name = 'Ashen Warlord';
    S.units.push(u);
  });
  S.cursor = { x: S.units[0].x, y: S.units[0].y };
  S.screen = 'battle';
  log(`${S.map.name} — ${S.map.objectiveText}.`);
  banner(S.map.name, S.map.objectiveText);
  sfx.turn();
}
function syncParty() {
  for (const u of S.units.filter(u => u.side === 'player')) {
    const p = S.party.find(p => p.id === u.id);
    if (p) p.hp = u.hp;
  }
}

// ---------- effects ----------
function burst(x, y, color, n = 16, speed = 130) {
  const c = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = S.rng() * Math.PI * 2, v = speed * (0.3 + S.rng() * 0.9);
    S.particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
      r: 2 + S.rng() * 3.5, color, life: 0.7 + S.rng() * 0.5 });
  }
}
function floater(x, y, text, color = '#fff', size = 22) {
  const c = tileCenter(x, y);
  S.floaters.push({ x: c.x, y: c.y - 34, text, color, size, life: 1.25 });
}

// ---------- selection & modes ----------
function selectUnit(u) {
  S.selected = u; S.forecast = null; S.pendingAbility = null; S.targetTiles = null;
  S.cursor = { x: u.x, y: u.y };
  if (u.side === 'player' && !u.acted && S.phase === 'player') {
    if (!u.moved) { S.mode = 'move'; S.reach = reachableTiles(S.map, S.units, u); }
    else { S.mode = 'action'; S.reach = null; }
  } else { S.mode = 'select'; S.reach = null; }
  sfx.select();
}
function clearSelection() {
  S.selected = null; S.mode = 'select'; S.reach = null;
  S.targetTiles = null; S.pendingAbility = null; S.forecast = null; S.pathPreview = null;
}
function beginTargeting(ability) {
  const u = S.selected; if (!u) return;
  if (ability && ability.kind === 'rally') { executeRally(u, ability); return; }
  S.pendingAbility = ability;
  const range = ability ? ability.range : u.range;
  S.targetTiles = tilesInRange(S.map, u, range);
  S.mode = 'target'; S.forecast = null;
  sfx.select();
}
function validTarget(u, ability, target) {
  if (!target || target.hp <= 0) return false;
  const range = ability ? ability.range : u.range;
  const tiles = tilesInRange(S.map, u, range);
  if (!tiles.some(t => t.x === target.x && t.y === target.y)) return false;
  if (ability && (ability.kind === 'heal' || ability.kind === 'shield')) return target.side === 'player';
  return target.side === 'enemy';
}
function openForecast(attacker, defender, ability) {
  S.forecast = { attacker, defender, ability, f: forecast(S.map, S.units, attacker, defender, ability) };
  S.mode = 'forecast';
  S.targetTiles = tilesInRange(S.map, attacker, ability ? ability.range : attacker.range);
  sfx.select();
}

// ---------- movement animation ----------
function animateMove(u, path, onDone) {
  if (!path || path.length < 2) { u.px = u.x; u.py = u.y; onDone && onDone(); return; }
  S.anim = { unit: u, path, i: 1, t: 0, onDone };
  sfx.move();
}
function updateAnim(dt) {
  const a = S.anim; if (!a) return;
  a.t += dt * 5.2;
  const from = a.path[a.i - 1], to = a.path[a.i];
  const k = Math.min(1, a.t);
  a.unit.px = from.x + (to.x - from.x) * k;
  a.unit.py = from.y + (to.y - from.y) * k;
  a.unit.facing = to.x > from.x ? 1 : to.x < from.x ? -1 : a.unit.facing;
  if (k >= 1) {
    a.i++; a.t = 0;
    if (a.i >= a.path.length) {
      a.unit.px = a.unit.x; a.unit.py = a.unit.y;
      const done = a.onDone; S.anim = null;
      done && done();
    }
  }
}

// ---------- combat ----------
function applyHit(attacker, defender, amount, opts = {}) {
  const res = dealDamage(defender, amount);
  if (attacker.side === 'player') S.stats.damageDealt += res.dealt + res.absorbed;
  else S.stats.damageTaken += res.dealt + res.absorbed;
  floater(defender.x, defender.y, opts.miss ? 'MISS' : `-${res.dealt + res.absorbed}${opts.crit ? ' CRIT!' : ''}`,
    opts.crit ? '#ffd166' : defender.side === 'player' ? '#ff9a8a' : '#ffe9c4', opts.crit ? 27 : 22);
  if (res.absorbed) floater(defender.x, defender.y, `⛨ absorbed ${res.absorbed}`, '#7dd3fc', 14);
  burst(defender.x, defender.y, opts.color || '#ffb37a', opts.crit ? 26 : 15);
  if (res.died) {
    burst(defender.x, defender.y, '#cbb8d9', 30, 170);
    floater(defender.x, defender.y, '☠ FALLEN', '#ff9a8a', 20);
    log(`${defender.name} has fallen.`);
    if (defender.side === 'enemy') S.stats.kills++;
    sfx.death();
  }
  return res;
}
function executeAttack(attacker, defender, ability) {
  const f = forecast(S.map, S.units, attacker, defender, ability);
  attacker.lunge = 1;
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  if (ability) attacker.cooldowns[ability.id] = ability.cd;
  const kind = attacker.cls;
  if (ability && ability.id === 'fireball') sfx.fire();
  else if (ability && ability.id === 'frost') sfx.frost();
  else if (kind === 'archer' || kind === 'stinger') sfx.bow();
  else sfx.sword();
  const hitRoll = S.rng() * 100;
  if (hitRoll > f.hit) {
    floater(defender.x, defender.y, 'MISS', '#cbb8d9', 20);
    log(`${attacker.name} misses ${defender.name} (${f.hit}% hit).`);
  } else {
    const crit = S.rng() * 100 < f.crit;
    const dmg = Math.round(f.dmg * (crit ? 1.5 : 1));
    const res = applyHit(attacker, defender, dmg, { crit, color: ability && ability.id === 'frost' ? '#a5e3ff' : '#ffb37a' });
    log(`${attacker.name}${ability ? ' uses ' + ability.name : ' attacks'} ${defender.name} for ${res.dealt + res.absorbed}${crit ? ' (crit!)' : ''}${f.flank ? ' — flanking!' : ''}.`);
    if (ability && ability.splash) {
      for (const other of S.units.filter(u => u.hp > 0 && u.side === defender.side && u !== defender && dist(u, defender) === 1)) {
        applyHit(attacker, other, 4, { color: '#ff9a5c' });
        log(`Splash catches ${other.name} for 4.`);
      }
    }
    if (defender.hp > 0 && ability) {
      if (ability.burn) { defender.burn = 2; floater(defender.x, defender.y, '♨ BURNING', '#fb923c', 16); }
      if (ability.kind === 'snare') { defender.rooted = true; floater(defender.x, defender.y, '❧ ROOTED', '#4ade80', 16); }
      if (ability.kind === 'frost') { defender.chilled = 1; floater(defender.x, defender.y, '❄ CHILLED', '#7dd3fc', 16); }
    }
  }
  S.shake = 0.55;
  // counterattack
  if (defender.hp > 0 && f.canCounter && S.rng() * 100 <= 88) {
    setTimeout(() => {
      if (attacker.hp <= 0 || S.screen !== 'battle') return;
      defender.lunge = 1; defender.facing = attacker.x >= defender.x ? 1 : -1;
      sfx.sword();
      applyHit(defender, attacker, f.counter, {});
      log(`${defender.name} counters ${attacker.name} for ${f.counter}.`);
      checkEnd();
    }, 480);
  }
}
function executeSupport(caster, target, ability) {
  caster.cooldowns[ability.id] = ability.cd;
  if (ability.kind === 'heal') {
    const healed = Math.min(ability.power, target.maxHp - target.hp);
    target.hp += healed; S.stats.healing += healed;
    floater(target.x, target.y, `✚ +${healed}`, '#4ade80', 24);
    burst(target.x, target.y, '#86efac', 18, 90);
    log(`${caster.name} mends ${target.name} for ${healed} HP.`);
    sfx.heal();
  } else if (ability.kind === 'shield') {
    target.shield += ability.power;
    floater(target.x, target.y, `⛨ +${ability.power} SHIELD`, '#7dd3fc', 18);
    burst(target.x, target.y, '#7dd3fc', 16, 90);
    log(`${caster.name} wards ${target.name} (+${ability.power} shield).`);
    sfx.shield();
  }
}
function executeRally(u, ability) {
  u.cooldowns[ability.id] = ability.cd;
  let n = 0;
  for (const ally of S.units.filter(a => a.side === 'player' && a.hp > 0 && dist(a, u) <= 2)) {
    ally.rallied = 1; n++;
    floater(ally.x, ally.y, '✦ +3 ATK', '#ffd166', 16);
    burst(ally.x, ally.y, '#ffd166', 10, 80);
  }
  log(`${u.name}'s Rallying Cry inspires ${n} ${n === 1 ? 'hero' : 'heroes'}.`);
  sfx.shield();
  finishHeroAction(u);
}
function finishHeroAction(u) {
  u.acted = true; u.moved = true;
  clearSelection();
  if (checkEnd()) return;
  const left = S.units.filter(h => h.side === 'player' && h.hp > 0 && !h.acted);
  if (!left.length && S.phase === 'player') setTimeout(endPlayerPhase, 650);
  else if (left.length) selectUnit(left[0]);
}

// ---------- end conditions ----------
function checkEnd() {
  if (S.screen !== 'battle') return true;
  const heroesAlive = S.units.some(u => u.side === 'player' && u.hp > 0);
  const foesAlive = S.units.filter(u => u.side === 'enemy' && u.hp > 0);
  const warlordDead = !S.units.some(u => u.cls === 'warlord' && u.hp > 0) && S.map.objective === 'commander';
  const seized = S.map.objective === 'seize' &&
    S.units.some(u => u.side === 'player' && u.hp > 0 && u.acted && S.map.grid[u.y][u.x] === 'S');
  if (!heroesAlive) {
    syncParty(); S.screen = 'defeat'; sfx.defeat(); return true;
  }
  if (!foesAlive.length || warlordDead || seized) {
    syncParty();
    if (S.mapIndex >= MAPS.length - 1) { S.screen = 'victory'; sfx.victory(); }
    else {
      S.nextMapName = MAPS[S.mapIndex + 1].name;
      const pool = UPGRADES.slice();
      S.upgradeOptions = [];
      while (S.upgradeOptions.length < 3 && pool.length) {
        S.upgradeOptions.push(pool.splice(Math.floor(S.rng() * pool.length), 1)[0]);
      }
      S.screen = 'upgrade'; sfx.victory();
    }
    return true;
  }
  return false;
}
function applyUpgrade(up) {
  S.upgradesChosen.push(up.name);
  for (const p of S.party) {
    if (p.hp <= 0) continue;
    if (up.id === 'vigor') { p.mods.hpAdd += 8; p.hp += 8; }
    if (up.id === 'edge') p.mods.atkAdd += 2;
    if (up.id === 'boots') p.mods.moveAdd += 1;
    if (up.id === 'ward') p.mods.defAdd += 2;
    const maxHp = CLASSES[p.cls].hp + p.mods.hpAdd;
    p.hp = Math.min(maxHp, p.hp + Math.ceil(maxHp * 0.4));
  }
  log(`Blessing chosen: ${up.name}.`);
  startMap(S.mapIndex + 1);
}

// ---------- phases ----------
function phaseStartEffects(side) {
  for (const u of S.units.filter(u => u.side === side && u.hp > 0)) {
    if (u.burn > 0) {
      u.burn--;
      const res = dealDamage(u, 3);
      floater(u.x, u.y, '♨ -3 burn', '#fb923c', 17);
      burst(u.x, u.y, '#fb923c', 12, 80);
      log(`${u.name} burns for 3.`);
      if (res.died) { log(`${u.name} succumbs to the flames.`); if (u.side === 'enemy') S.stats.kills++; }
    }
    if (side === 'player' && S.map.grid[u.y][u.x] === 'S' && u.hp > 0 && u.hp < u.maxHp) {
      const healed = Math.min(6, u.maxHp - u.hp);
      u.hp += healed; S.stats.healing += healed;
      floater(u.x, u.y, `✚ +${healed} shrine`, '#ffd166', 16);
    }
  }
}
function endPlayerPhase() {
  if (S.screen !== 'battle' || S.phase !== 'player' || S.busy) return;
  clearSelection();
  S.phase = 'enemy'; S.busy = true;
  banner('ENEMY PHASE', 'The ash stirs…');
  sfx.enemyTurn();
  phaseStartEffects('enemy');
  if (checkEnd()) { S.busy = false; return; }
  const queue = S.units.filter(u => u.side === 'enemy' && u.hp > 0)
    .sort((a, b) => b.spd - a.spd);
  let i = 0;
  const step = () => {
    if (S.screen !== 'battle') { S.busy = false; return; }
    if (checkEnd()) { S.busy = false; return; }
    while (i < queue.length && queue[i].hp <= 0) i++;
    if (i >= queue.length) { startPlayerPhase(); return; }
    const u = queue[i++];
    S.actingUnit = u; S.cursor = { x: u.x, y: u.y };
    const plan = planEnemy(S.map, S.units, u);
    const reach = reachableTiles(S.map, S.units, u);
    const path = pathTo(reach, plan.moveTo.x, plan.moveTo.y);
    u.x = plan.moveTo.x; u.y = plan.moveTo.y;
    animateMove(u, path, () => {
      if (plan.target && plan.target.hp > 0 && u.hp > 0) {
        executeAttack(u, plan.target, null);
        setTimeout(step, 720);
      } else setTimeout(step, 260);
    });
  };
  setTimeout(step, 950);
}
function startPlayerPhase() {
  S.busy = false; S.actingUnit = null;
  S.turn++; S.stats.turns = S.turn - 1;
  S.phase = 'player';
  for (const u of S.units) {
    if (u.side === 'player') {
      u.moved = false; u.acted = false;
      for (const id of Object.keys(u.cooldowns)) u.cooldowns[id] = Math.max(0, u.cooldowns[id] - 1);
      if (u.rallied > 0) u.rallied--;
    } else { u.rooted = false; if (u.chilled > 0) u.chilled--; }
  }
  phaseStartEffects('player');
  if (checkEnd()) return;
  banner(`TURN ${S.turn}`, S.map.objectiveText);
  sfx.turn();
  const first = S.units.find(u => u.side === 'player' && u.hp > 0);
  if (first) selectUnit(first);
}

// ---------- buttons ----------
function rebuildButtons() {
  const B = [];
  const add = (x, y, w, h, label, action, opts = {}) => B.push({ x, y, w, h, label, action, ...opts });
  if (S.howto) {
    add(540, 640, 200, 48, 'Close', () => { S.howto = false; }, { primary: true });
    S.buttons = B; return;
  }
  if (S.screen === 'title') {
    Object.keys(DIFFICULTIES).forEach((d, i) => {
      add(400 + i * 170, 500, 150, 52, DIFFICULTIES[d].name, () => { S.difficulty = d; sfx.select(); },
        { selected: S.difficulty === d, sub: DIFFICULTIES[d].desc, fontSize: 16 });
    });
    add(490, 580, 300, 62, '⚔  BEGIN THE CAMPAIGN', () => startCampaign(), { primary: true, fontSize: 19 });
    add(490, 656, 300, 50, 'How to Play', () => { S.howto = true; });
    add(1150, 24, 104, 42, isMuted() ? '🔇 Sound' : '🔊 Sound', () => toggleMute());
  } else if (S.screen === 'battle') {
    add(884, 12, 82, 42, '？ Help', () => { S.howto = true; }, { fontSize: 14 });
    add(974, 12, 82, 42, isMuted() ? '🔇' : '🔊 Sound', () => toggleMute(), { fontSize: 14 });
    add(1064, 12, 190, 42, 'End Phase ⏭', () => endPlayerPhase(),
      { primary: true, disabled: S.phase !== 'player' || S.busy, fontSize: 16 });
    const u = S.selected;
    if (u && u.side === 'player' && S.phase === 'player' && !S.busy && !S.anim) {
      if (S.mode === 'forecast' && S.forecast) {
        add(PANEL_X, 386, 208, 52, '⚔ Confirm Attack', () => {
          const { attacker, defender, ability } = S.forecast;
          S.forecast = null; executeAttack(attacker, defender, ability);
          setTimeout(() => finishHeroAction(attacker), 350);
        }, { danger: true, fontSize: 16 });
        add(PANEL_X + 220, 386, 208, 52, 'Cancel (Esc)', () => { S.forecast = null; S.mode = 'target'; });
      } else if (S.mode === 'move') {
        add(PANEL_X, 330, 208, 50, 'Stay & Act', () => { u.moved = true; S.mode = 'action'; S.reach = null; S.pathPreview = null; sfx.select(); }, { primary: true });
        add(PANEL_X + 220, 330, 208, 50, 'Wait', () => finishHeroAction(u));
        add(PANEL_X, 390, 428, 44, 'Attack / ability from here ↓', () => { u.moved = true; S.mode = 'action'; S.reach = null; S.pathPreview = null; });
      } else if (S.mode === 'action') {
        let y = 318;
        add(PANEL_X, y, 428, 50, `⚔ Attack  (range ${u.range[0]}–${u.range[1]})`, () => beginTargeting(null), { danger: true, fontSize: 16 }); y += 58;
        for (const id of u.abilities) {
          const ab = ABILITIES[id], cd = u.cooldowns[id] || 0;
          add(PANEL_X, y, 428, 50, `${ab.icon} ${ab.name}${cd ? `  ·  cooldown ${cd}` : ''}`,
            () => { if (!cd) beginTargeting(ab); },
            { disabled: cd > 0, sub: ab.desc, fontSize: 15 });
          y += 58;
        }
        add(PANEL_X, y, 208, 48, 'Wait', () => finishHeroAction(u));
        if (!u.moved) add(PANEL_X + 220, y, 208, 48, '← Move instead', () => selectUnit(u));
      } else if (S.mode === 'target') {
        add(PANEL_X, 386, 428, 50, 'Cancel (Esc)', () => { S.mode = 'action'; S.targetTiles = null; S.pendingAbility = null; });
      }
    }
  } else if (S.screen === 'upgrade') {
    S.upgradeOptions.forEach((up, i) => {
      add(250 + i * 270, 280, 240, 250, '', () => applyUpgrade(up), { invisible: true });
    });
  } else if (S.screen === 'victory' || S.screen === 'defeat') {
    add(490, 664, 300, 56, '↻ Play Again', () => { S.screen = 'title'; }, { primary: true, fontSize: 17 });
  }
  S.buttons = B.filter(b => !b.invisible || true);
}

// ---------- input ----------
function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (canvas.width / r.width);
  const my = (e.clientY - r.top) * (canvas.height / r.height);
  return { mx, my, tx: Math.floor((mx - BOARD_X) / TILE), ty: Math.floor((my - BOARD_Y) / TILE) };
}
function clickTile(tx, ty) {
  if (S.screen !== 'battle' || S.phase !== 'player' || S.busy || S.anim || S.howto) return;
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return;
  S.cursor = { x: tx, y: ty };
  const clicked = unitAt(S.units, tx, ty);
  const u = S.selected;
  if (S.mode === 'forecast') return; // confirm/cancel via buttons or Enter/Esc
  if (S.mode === 'target' && u) {
    if (validTarget(u, S.pendingAbility, clicked)) {
      const ab = S.pendingAbility;
      if (ab && (ab.kind === 'heal' || ab.kind === 'shield')) {
        executeSupport(u, clicked, ab);
        setTimeout(() => finishHeroAction(u), 300);
      } else openForecast(u, clicked, ab);
      return;
    }
    sfx.error(); return;
  }
  if (u && u.side === 'player' && !u.acted) {
    // attack directly from move/action mode
    if (clicked && clicked.side === 'enemy' && validTarget(u, null, clicked)) { openForecast(u, clicked, null); return; }
    if (S.mode === 'move' && S.reach && S.reach.has(key(tx, ty)) && !(tx === u.x && ty === u.y)) {
      const path = pathTo(S.reach, tx, ty);
      u.x = tx; u.y = ty; u.moved = true;
      S.reach = null; S.pathPreview = null; S.mode = 'action';
      animateMove(u, path, () => { log(`${u.name} moves to ${terrainAt(S.map, tx, ty).name}.`); });
      return;
    }
    if (clicked === u && S.mode === 'move') { u.moved = true; S.mode = 'action'; S.reach = null; return; }
  }
  if (clicked) selectUnit(clicked);
  else clearSelection();
}
canvas.addEventListener('pointermove', e => {
  const { mx, my, tx, ty } = tileFromEvent(e);
  S.mouse = { x: mx, y: my };
  if (S.screen === 'battle' && tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) {
    S.cursor = { x: tx, y: ty };
    S.hoverUnit = unitAt(S.units, tx, ty);
    if (S.mode === 'move' && S.reach && S.reach.has(key(tx, ty)))
      S.pathPreview = pathTo(S.reach, tx, ty);
    else S.pathPreview = null;
  }
});
canvas.addEventListener('pointerdown', e => {
  const { mx, my, tx, ty } = tileFromEvent(e);
  rebuildButtons();
  for (const b of S.buttons) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      if (!b.disabled) b.action();
      return;
    }
  }
  clickTile(tx, ty);
});
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (k === 'h') { S.howto = !S.howto; return; }
  if (S.howto) { if (k === 'escape' || k === 'enter') S.howto = false; return; }
  if (S.screen === 'title') { if (k === 'enter') startCampaign(); return; }
  if (S.screen !== 'battle') return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    e.preventDefault();
    S.cursor.x = Math.max(0, Math.min(COLS - 1, S.cursor.x + moves[k][0]));
    S.cursor.y = Math.max(0, Math.min(ROWS - 1, S.cursor.y + moves[k][1]));
    S.hoverUnit = unitAt(S.units, S.cursor.x, S.cursor.y);
    if (S.mode === 'move' && S.reach && S.reach.has(key(S.cursor.x, S.cursor.y)))
      S.pathPreview = pathTo(S.reach, S.cursor.x, S.cursor.y);
  } else if (k === 'enter') {
    e.preventDefault();
    if (S.mode === 'forecast' && S.forecast) {
      const { attacker, defender, ability } = S.forecast;
      S.forecast = null; executeAttack(attacker, defender, ability);
      setTimeout(() => finishHeroAction(attacker), 350);
    } else clickTile(S.cursor.x, S.cursor.y);
  } else if (k === 'escape') {
    if (S.mode === 'forecast') { S.forecast = null; S.mode = 'target'; }
    else if (S.mode === 'target') { S.mode = 'action'; S.targetTiles = null; S.pendingAbility = null; }
    else clearSelection();
  } else if (k === 'tab') {
    e.preventDefault();
    const ready = S.units.filter(u => u.side === 'player' && u.hp > 0 && !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(S.selected);
      selectUnit(ready[(idx + 1) % ready.length]);
    }
  } else if (k === ' ') {
    e.preventDefault(); endPlayerPhase();
  }
});

// ---------- screenshot scenes (real game state, set up deterministically) ----------
function place(u, x, y, hp) { u.x = x; u.y = y; u.px = x; u.py = y; if (hp != null) u.hp = hp; }
function shotSetup(name) {
  if (name === 'title') { S.screen = 'title'; return; }
  S.difficulty = 'normal';
  startCampaign();
  S.banner = null;
  const [kael, lyra, mira, sera] = S.units.filter(u => u.side === 'player');
  const foes = S.units.filter(u => u.side === 'enemy');
  if (name === 'battle') {
    S.turn = 3; S.stats.turns = 2;
    place(kael, 6, 3, 27); place(lyra, 5, 2, 24); place(mira, 4, 4, 19); place(sera, 5, 5, 26);
    sera.shield = 10; kael.rallied = 1;
    place(foes[0], 8, 3, 13); place(foes[1], 9, 5, 22); place(foes[2], 10, 2, 11);
    place(foes[3], 9, 6, 18); place(foes[4], 11, 4, 18); place(foes[5], 9, 4, 31); foes[5].burn = 1;
    place(foes[6], 10, 1, 9);
    log('Kael crosses the Burnt Bridge and rallies the party.');
    log('Mira\'s Cinderfall sets the Brute burning.');
    log('Sera wards herself with Aegis. Lyra to act — blue tiles are her move range.');
    selectUnit(lyra);
    S.cursor = { x: 8, y: 3 }; S.hoverUnit = foes[0];
    S.pathPreview = pathTo(S.reach, 6, 1);
  } else if (name === 'forecast') {
    startMap(2); S.banner = null; S.turn = 4; S.stats.turns = 3;
    const [k2, l2, m2, s2] = S.units.filter(u => u.side === 'player');
    const warlord = S.units.find(u => u.cls === 'warlord');
    place(k2, 9, 3, 30); place(l2, 5, 5, 21); place(m2, 6, 3, 22); place(s2, 6, 5, 24);
    k2.rallied = 1; s2.shield = 6;
    place(warlord, 8, 3, 38);
    log('Kael slips behind the Warlord — flanking position!');
    log('Mira readies Cinderfall from the pyre hill.');
    selectUnit(m2); m2.moved = true;
    openForecast(m2, warlord, ABILITIES.fireball);
    S.cursor = { x: 8, y: 3 };
  } else if (name === 'victory') {
    startMap(2); S.banner = null;
    S.units.forEach(u => { if (u.side === 'enemy') u.hp = 0; });
    const party = S.units.filter(u => u.side === 'player');
    place(party[0], 7, 3, 24); place(party[1], 5, 2, 18); place(party[2], 6, 4, 15); place(party[3], 6, 5, 22);
    S.upgradesChosen = ['Ember Vigor', 'Sharpened Edge'];
    S.stats = { turns: 17, kills: 23, damageDealt: 412, damageTaken: 168, healing: 74 };
    syncParty();
    S.screen = 'victory';
  }
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  S.time = now;
  updateAnim(dt);
  for (const u of S.units) {
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
    if (u.lunge > 0) u.lunge = Math.max(0, u.lunge - dt * 3.2);
    if (!S.anim || S.anim.unit !== u) { u.px += (u.x - u.px) * Math.min(1, dt * 10); u.py += (u.y - u.py) * Math.min(1, dt * 10); }
  }
  S.particles = S.particles.filter(p => (p.life -= dt) > 0);
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  S.floaters = S.floaters.filter(f => (f.life -= dt) > 0);
  for (const f of S.floaters) f.y -= 34 * dt;
  if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.8);
  rebuildButtons();
  // hide invisible upgrade hit-areas from drawing by clearing labels already empty;
  // render draws them as buttons, so filter for draw then restore for clicks:
  const all = S.buttons;
  S.buttons = all.filter(b => b.label !== '');
  draw(ctx, S);
  S.buttons = all;
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) shotSetup(shot);
requestAnimationFrame(frame);

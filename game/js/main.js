// Temple of the Nine Gates — game state, input, movement and the run loop.
// Nine seeded raycast mazes: find each Gate Key, gather relics, dodge guardians and
// traps, and reach the exit beacon while the temple counts your time and steps.

import { LEVELS, DIFFICULTIES, RELIC_TYPES } from './levels.js';
import { generateLevel, isSolid, CELL, bfsDistances } from './maze.js';
import { buildArt } from './textures.js';
import { drawScene } from './raycast.js';
import { drawHUD, drawFullMap, drawTitle, drawIntro, drawPause, drawGameOver, drawVictory } from './hud.js';
import { createGuardians, updateGuardians, updateProjectiles, updateTraps } from './entities.js';
import { TempleAudio } from './audio.js';
import { makeRng, hashSeed, clamp, formatTime } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = params.get('seed') || String(1000 + Math.floor(Math.random() * 9000));

const game = {
  seed: SEED,
  state: 'title',
  difficultyIndex: 1,
  difficulty: DIFFICULTIES[1],
  difficultyButtons: [{}, {}, {}],
  levelIndex: 0,
  level: null, art: null, palette: LEVELS[0].palette,
  player: { x: 1.5, y: 1.5, angle: 0, pitch: 0, health: 100, stamina: 100, bobPhase: 0, bobAmp: 0 },
  guardians: [], projectiles: [], particles: [],
  explored: new Uint8Array(0), exploredCount: 0,
  score: 0, scoreAtLevelStart: 0,
  levelTime: 0, totalTime: 0, steps: 0, totalSteps: 0, stepDistance: 0,
  hasGateKey: false, gateKeyTaken: false, brassKeys: 0,
  relicsFound: 0, relicsTotal: 0, totalRelics: 0, gatesCleared: 0,
  message: '', messageColor: '#f2e3b3', messageTime: 0,
  hurtFlash: 0, invulnerable: 0, lastDamageAt: -99, danger: 0, trapPulse: 0,
  time: 0, rng: makeRng(hashSeed(SEED)),
  audio: new TempleAudio(),
  keys: new Set(), lockedMsgCooldown: 0, footstepAcc: 0,
};

game.flashMessage = (text, color = '#f2e3b3') => {
  game.message = text;
  game.messageColor = color;
  game.messageTime = 3.2;
  statusEl.textContent = text;
};

game.spawnParticles = (x, y, count, color, speed = 1) => {
  for (let i = 0; i < count; i++) {
    const a = game.rng.range(0, Math.PI * 2);
    game.particles.push({
      x, y, z: game.rng.range(0.3, 0.9),
      vx: Math.cos(a) * game.rng.range(0.2, 0.9) * speed,
      vy: Math.sin(a) * game.rng.range(0.2, 0.9) * speed,
      vz: game.rng.range(0.4, 1.3),
      life: game.rng.range(0.4, 0.95), maxLife: 0.95,
      size: game.rng.range(0.012, 0.03), color,
    });
  }
};

game.damagePlayer = (amount, reason) => {
  if (game.state !== 'play' || game.invulnerable > 0) return;
  game.invulnerable = 0.4;
  game.lastDamageAt = game.time;
  game.player.health -= amount;
  game.hurtFlash = 1;
  game.audio.hurt();
  game.flashMessage(`${reason} (−${amount} health)`, '#ff8a6b');
  game.spawnParticles(game.player.x, game.player.y, 10, '#ff6b4d');
  if (game.player.health <= 0) {
    game.player.health = 0;
    game.state = 'gameover';
    game.audio.gameOver();
    document.exitPointerLock?.();
  }
};

function loadLevel(index, keepScore = true) {
  const def = LEVELS[index];
  game.levelIndex = index;
  game.palette = def.palette;
  const rng = makeRng(hashSeed(`${SEED}-gate-${index + 1}`));
  game.level = generateLevel(def, rng);
  game.art = buildArt(def.palette, hashSeed(SEED) + index * 17);
  game.guardians = createGuardians(game.level, def, rng);
  game.projectiles = [];
  game.particles = [];
  game.explored = new Uint8Array(game.level.w * game.level.h);
  game.exploredCount = 0;
  game.player.x = game.level.start.x + 0.5;
  game.player.y = game.level.start.y + 0.5;
  game.player.angle = !isSolid(game.level.grid, game.level.w, game.level.h, game.level.start.x + 1, game.level.start.y) ? 0 : Math.PI / 2;
  game.player.pitch = 0;
  game.player.health = 100;
  game.player.stamina = 100;
  game.hasGateKey = false;
  game.gateKeyTaken = false;
  game.brassKeys = 0;
  game.relicsFound = 0;
  game.relicsTotal = game.level.relics.length;
  game.levelTime = 0;
  game.steps = 0;
  game.stepDistance = 0;
  if (!keepScore) { game.score = 0; game.totalTime = 0; game.totalSteps = 0; game.totalRelics = 0; game.gatesCleared = 0; }
  game.scoreAtLevelStart = game.score;
  revealAroundPlayer(3.4);
}

function revealAroundPlayer(radius) {
  const { level, player } = game;
  const r = Math.ceil(radius);
  for (let cy = Math.floor(player.y) - r; cy <= Math.floor(player.y) + r; cy++) {
    for (let cx = Math.floor(player.x) - r; cx <= Math.floor(player.x) + r; cx++) {
      if (cx < 0 || cy < 0 || cx >= level.w || cy >= level.h) continue;
      if (Math.hypot(cx + 0.5 - player.x, cy + 0.5 - player.y) > radius) continue;
      const i = cy * level.w + cx;
      if (!game.explored[i]) { game.explored[i] = 1; game.exploredCount++; }
    }
  }
}

function tryMove(dx, dy) {
  const { level, player } = game;
  const r = 0.24;
  const nx = player.x + dx;
  if (!isSolid(level.grid, level.w, level.h, Math.floor(nx + Math.sign(dx) * r), Math.floor(player.y - r * 0.7)) &&
      !isSolid(level.grid, level.w, level.h, Math.floor(nx + Math.sign(dx) * r), Math.floor(player.y + r * 0.7))) {
    player.x = nx;
  } else bumpDoor(Math.floor(nx + Math.sign(dx) * (r + 0.1)), Math.floor(player.y));
  const ny = player.y + dy;
  if (!isSolid(level.grid, level.w, level.h, Math.floor(player.x - r * 0.7), Math.floor(ny + Math.sign(dy) * r)) &&
      !isSolid(level.grid, level.w, level.h, Math.floor(player.x + r * 0.7), Math.floor(ny + Math.sign(dy) * r))) {
    player.y = ny;
  } else bumpDoor(Math.floor(player.x), Math.floor(ny + Math.sign(dy) * (r + 0.1)));
}

function bumpDoor(cx, cy) {
  const { level } = game;
  if (cx < 0 || cy < 0 || cx >= level.w || cy >= level.h) return;
  if (level.grid[cy * level.w + cx] !== CELL.DOOR) return;
  if (game.brassKeys > 0) {
    game.brassKeys--;
    level.grid[cy * level.w + cx] = CELL.OPEN_DOOR;
    game.audio.door();
    game.flashMessage('Brass key turns — the locked door grinds open', '#ffd94d');
    game.spawnParticles(cx + 0.5, cy + 0.5, 22, '#c9b458');
    game.score += 75;
  } else if (game.lockedMsgCooldown <= 0) {
    game.lockedMsgCooldown = 2.2;
    game.audio.locked();
    game.flashMessage('Locked. A brass key would open this door.', '#ffb37a');
  }
}

function openNearbyDoor() {
  const { level, player } = game;
  const fx = Math.floor(player.x + Math.cos(player.angle) * 0.8);
  const fy = Math.floor(player.y + Math.sin(player.angle) * 0.8);
  bumpDoor(fx, fy);
}

function clearLevel() {
  const def = LEVELS[game.levelIndex];
  const par = def.par * game.difficulty.parScale;
  const timeBonus = Math.max(0, Math.round((par - game.levelTime) * 10));
  const clearScore = Math.round((500 + timeBonus) * game.difficulty.scoreScale);
  game.score += clearScore;
  game.gatesCleared++;
  game.totalTime += game.levelTime;
  game.totalSteps += game.steps;
  game.spawnParticles(game.level.exit.x + 0.5, game.level.exit.y + 0.5, 70, '#ffd94d', 1.6);
  if (game.levelIndex >= LEVELS.length - 1) {
    game.state = 'victory';
    game.audio.victory();
    document.exitPointerLock?.();
  } else {
    game.audio.levelClear();
    game.flashMessage(`${def.name} cleared! +${clearScore} (time bonus ${timeBonus})`, '#ffd94d');
    loadLevel(game.levelIndex + 1);
    game.state = 'intro';
    document.exitPointerLock?.();
  }
}

function checkPickupsAndExit() {
  const { level, player } = game;
  const near = (x, y, r = 0.62) => Math.hypot(player.x - x, player.y - y) < r;
  if (!game.gateKeyTaken && near(level.gateKey.x + 0.5, level.gateKey.y + 0.5)) {
    game.gateKeyTaken = true;
    game.hasGateKey = true;
    game.score += 250;
    game.audio.key();
    game.flashMessage('Gate Key claimed! Reach the exit beacon ◆', '#7ad4ff');
    game.spawnParticles(level.gateKey.x + 0.5, level.gateKey.y + 0.5, 30, '#7ad4ff');
  }
  for (const key of level.brassKeys) {
    if (!key.taken && near(key.x + 0.5, key.y + 0.5)) {
      key.taken = true;
      game.brassKeys++;
      game.score += 60;
      game.audio.pickup();
      game.flashMessage(`Brass key pocketed (${game.brassKeys})`, '#e8c766');
    }
  }
  for (const relic of level.relics) {
    if (!relic.taken && near(relic.x + 0.5, relic.y + 0.5)) {
      relic.taken = true;
      game.relicsFound++;
      game.totalRelics++;
      const value = Math.round(RELIC_TYPES[relic.type].score * game.difficulty.scoreScale);
      game.score += value;
      game.audio.pickup();
      game.flashMessage(`${RELIC_TYPES[relic.type].name} +${value}`, RELIC_TYPES[relic.type].color);
      game.spawnParticles(relic.x + 0.5, relic.y + 0.5, 18, RELIC_TYPES[relic.type].color);
    }
  }
  if (Math.floor(player.x) === level.exit.x && Math.floor(player.y) === level.exit.y) {
    if (game.hasGateKey) clearLevel();
    else if (game.lockedMsgCooldown <= 0) {
      game.lockedMsgCooldown = 2.6;
      game.audio.locked();
      game.flashMessage('The beacon gate is sealed — find the Gate Key ⚷ first', '#ffb37a');
    }
  }
}

function updatePlayer(dt) {
  const { player, keys } = game;
  const turn = (keys.has('arrowleft') || keys.has('q') ? -1 : 0) + (keys.has('arrowright') ? 1 : 0);
  if (turn) player.angle += turn * 2.3 * dt;
  let forward = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
  let strafe = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
  const sprinting = (keys.has('shift')) && forward > 0 && player.stamina > 1;
  const speed = sprinting ? 4.6 : 2.9;
  if (sprinting) player.stamina = Math.max(0, player.stamina - 26 * dt);
  else player.stamina = Math.min(100, player.stamina + 15 * dt);
  if (forward || strafe) {
    const len = Math.hypot(forward, strafe);
    forward /= len; strafe /= len;
    const dx = (Math.cos(player.angle) * forward - Math.sin(player.angle) * strafe) * speed * dt;
    const dy = (Math.sin(player.angle) * forward + Math.cos(player.angle) * strafe) * speed * dt;
    const beforeX = player.x, beforeY = player.y;
    tryMove(dx, dy);
    const moved = Math.hypot(player.x - beforeX, player.y - beforeY);
    game.stepDistance += moved;
    if (game.stepDistance >= 0.9) { game.stepDistance -= 0.9; game.steps++; }
    player.bobPhase += dt * (sprinting ? 11 : 8);
    player.bobAmp = Math.min(1, player.bobAmp + dt * 5);
    game.footstepAcc += moved;
    if (game.footstepAcc > 0.85) { game.footstepAcc = 0; game.audio.step(sprinting); }
    revealAroundPlayer(3.4);
  } else {
    player.bobAmp = Math.max(0, player.bobAmp - dt * 4);
  }
  if (game.time - game.lastDamageAt > 6 && player.health > 0 && player.health < 100) {
    player.health = Math.min(100, player.health + 2.2 * dt);
  }
}

function update(dt) {
  game.time += dt;
  game.messageTime = Math.max(0, game.messageTime - dt);
  game.hurtFlash = Math.max(0, game.hurtFlash - dt * 2.2);
  game.invulnerable = Math.max(0, game.invulnerable - dt);
  game.lockedMsgCooldown = Math.max(0, game.lockedMsgCooldown - dt);
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vz -= 2.4 * dt;
  }
  game.particles = game.particles.filter(p => p.life > 0);
  if (game.state !== 'play') return;
  game.levelTime += dt;
  updatePlayer(dt);
  updateGuardians(game, dt);
  updateProjectiles(game, dt);
  updateTraps(game, dt);
  checkPickupsAndExit();
  game.audio.update(dt, game.danger);
}

function render() {
  const W = canvas.width, H = canvas.height;
  drawScene(ctx, W, H, game);
  if (game.state === 'title') drawTitle(ctx, W, H, game);
  else if (game.state === 'intro') { drawHUD(ctx, W, H, game); drawIntro(ctx, W, H, game); }
  else if (game.state === 'play') drawHUD(ctx, W, H, game);
  else if (game.state === 'map') { drawHUD(ctx, W, H, game); drawFullMap(ctx, W, H, game); }
  else if (game.state === 'pause') { drawHUD(ctx, W, H, game); drawPause(ctx, W, H, game); }
  else if (game.state === 'gameover') drawGameOver(ctx, W, H, game);
  else if (game.state === 'victory') drawVictory(ctx, W, H, game);
}

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function startRun() {
  game.audio.ensure();
  game.difficulty = DIFFICULTIES[game.difficultyIndex];
  loadLevel(0, false);
  game.state = 'intro';
}

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) ev.preventDefault();
  game.keys.add(key === 'shift' ? 'shift' : key);
  if (game.state === 'title') {
    if (key === '1' || key === '2' || key === '3') game.difficultyIndex = Number(key) - 1;
    if (key === 'enter' || key === ' ') startRun();
  } else if (game.state === 'intro') {
    if (key === 'enter' || key === ' ') { game.state = 'play'; game.audio.ensure(); }
  } else if (game.state === 'play') {
    if (key === 'e') openNearbyDoor();
    if (key === 'm' || key === 'tab') { ev.preventDefault(); game.state = 'map'; }
    if (key === 'p' || key === 'escape') game.state = 'pause';
    if (key === 'n') game.flashMessage(game.audio.toggleMute() ? 'Audio muted' : 'Audio on');
    if (key === 'r') { game.score = game.scoreAtLevelStart; loadLevel(game.levelIndex); game.state = 'intro'; }
  } else if (game.state === 'map') {
    if (key === 'm' || key === 'escape' || key === 'tab') { ev.preventDefault(); game.state = 'play'; }
  } else if (game.state === 'pause') {
    if (key === 'p' || key === 'escape' || key === 'enter') game.state = 'play';
    if (key === 'r') { game.score = game.scoreAtLevelStart; loadLevel(game.levelIndex); game.state = 'intro'; }
    if (key === 'n') game.audio.toggleMute();
  } else if (game.state === 'gameover' || game.state === 'victory') {
    if (key === 'enter' || key === ' ') { game.state = 'title'; loadLevel(0, false); }
  }
});
window.addEventListener('keyup', (ev) => game.keys.delete(ev.key.toLowerCase()));

let dragging = false, lastMouseX = 0, lastMouseY = 0;
canvas.addEventListener('mousedown', (ev) => {
  game.audio.ensure();
  const rect = canvas.getBoundingClientRect();
  const mx = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const my = (ev.clientY - rect.top) * (canvas.height / rect.height);
  if (game.state === 'title') {
    for (let i = 0; i < 3; i++) {
      const b = game.difficultyButtons[i];
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        if (game.difficultyIndex === i) startRun();
        else game.difficultyIndex = i;
        return;
      }
    }
    return;
  }
  if (game.state === 'intro') { game.state = 'play'; return; }
  if (game.state === 'play') {
    dragging = true;
    lastMouseX = ev.clientX; lastMouseY = ev.clientY;
    if (canvas.requestPointerLock && document.pointerLockElement !== canvas) {
      canvas.requestPointerLock();
    }
  }
});
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (ev) => {
  if (game.state !== 'play') return;
  if (document.pointerLockElement === canvas) {
    game.player.angle += ev.movementX * 0.0022;
    game.player.pitch = clamp(game.player.pitch - ev.movementY * 0.0009, -0.16, 0.16);
  } else if (dragging) {
    game.player.angle += (ev.clientX - lastMouseX) * 0.005;
    game.player.pitch = clamp(game.player.pitch - (ev.clientY - lastMouseY) * 0.002, -0.16, 0.16);
    lastMouseX = ev.clientX; lastMouseY = ev.clientY;
  }
});

// ---- Deterministic screenshot scenes (?shot=start|play|map|end&seed=1) ----
function stageShotScene() {
  game.time = 12.35;
  if (SHOT === 'start') {
    loadLevel(0, false);
    game.state = 'title';
    game.player.angle = 0.35;
    return;
  }
  if (SHOT === 'end') {
    loadLevel(8, false);
    game.state = 'victory';
    game.score = 12480;
    game.gatesCleared = 9;
    game.totalTime = 1122;
    game.totalSteps = 3917;
    game.totalRelics = 87;
    game.player.angle = 0.2;
    game.spawnParticles(game.player.x + 2.2, game.player.y, 40, '#ffd94d', 1.4);
    return;
  }
  // play / map: Gate III, staged in a long torch-lit corridor with a sentinel ahead.
  loadLevel(2, false);
  const { level } = game;
  let best = null;
  for (let y = 1; y < level.h - 1; y++) for (let x = 1; x < level.w - 1; x++) {
    if (isSolid(level.grid, level.w, level.h, x, y)) continue;
    for (const [dx, dy, angle] of [[1, 0, 0], [-1, 0, Math.PI], [0, 1, Math.PI / 2], [0, -1, -Math.PI / 2]]) {
      let run = 0;
      while (!isSolid(level.grid, level.w, level.h, x + dx * (run + 1), y + dy * (run + 1))) run++;
      if (run >= 6 && (!best || run > best.run)) best = { x, y, dx, dy, angle, run };
    }
  }
  if (best) {
    game.player.x = best.x + 0.5;
    game.player.y = best.y + 0.5;
    game.player.angle = best.angle;
    const gx = best.x + best.dx * 5, gy = best.y + best.dy * 5;
    if (game.guardians[0]) {
      game.guardians[0].x = gx + 0.5; game.guardians[0].y = gy + 0.5;
      game.guardians[0].state = 'chase';
    }
    if (game.guardians[3]) { // a wraith further down the hall for depth
      game.guardians[3].x = best.x + best.dx * 7 + 0.5;
      game.guardians[3].y = best.y + best.dy * 7 + 0.5;
      game.guardians[3].state = 'chase';
    }
    const relic = level.relics.find(r => !r.taken);
    if (relic) { relic.x = best.x + best.dx * 3; relic.y = best.y + best.dy * 3; relic.type = 1; }
    // Wall torches flanking the staged corridor so the cover glows.
    for (const along of [1, 3, 5]) {
      for (const sideSign of [-1, 1]) {
        const tx = best.x + best.dx * along + Math.abs(best.dy) * sideSign;
        const ty = best.y + best.dy * along + Math.abs(best.dx) * sideSign;
        if (isSolid(level.grid, level.w, level.h, tx, ty)) {
          level.torches.push({ x: tx + 0.5 - Math.abs(best.dy) * sideSign * 0.42, y: ty + 0.5 - Math.abs(best.dx) * sideSign * 0.42, cellX: tx, cellY: ty });
        }
      }
    }
  }
  // Reveal a believable explored swathe for the fog-of-war minimap.
  const dist = bfsDistances(level.grid, level.w, level.h, Math.floor(game.player.x), Math.floor(game.player.y), true);
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] >= 0 && dist[i] <= (SHOT === 'map' ? 30 : 21)) {
      if (!game.explored[i]) { game.explored[i] = 1; game.exploredCount++; }
    }
  }
  game.state = SHOT === 'map' ? 'map' : 'play';
  game.score = 1850;
  game.levelTime = 83;
  game.steps = 214;
  game.player.health = 82;
  game.player.stamina = 64;
  game.brassKeys = 1;
  game.relicsFound = 4;
  game.player.bobPhase = 1.2;
  game.player.bobAmp = 0.7;
  game.flashMessage('Stone Sentinel has seen you — sprint or break line of sight!', '#ff9a5c');
  game.messageTime = 3;
  game.spawnParticles(game.player.x + Math.cos(game.player.angle) * 2.4, game.player.y + Math.sin(game.player.angle) * 2.4, 16, '#ffd94d');
}

if (SHOT) stageShotScene();
else loadLevel(0, false);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__templeReady = true;

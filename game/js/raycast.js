// First-person raycast renderer: DDA wall columns with procedural textures, distance fog
// and torchlight falloff, depth-sorted billboard sprites, particles, an exit beacon shaft
// and the explorer's own torch swaying at the edge of the frame.

import { CELL } from './maze.js';
import { clamp } from './rng.js';

const FOV = 1.15; // ~66 degrees

export function castRay(level, x, y, angle) {
  const dirX = Math.cos(angle), dirY = Math.sin(angle);
  let mapX = Math.floor(x), mapY = Math.floor(y);
  const deltaX = Math.abs(1 / (dirX || 1e-9)), deltaY = Math.abs(1 / (dirY || 1e-9));
  const stepX = dirX < 0 ? -1 : 1, stepY = dirY < 0 ? -1 : 1;
  let sideX = dirX < 0 ? (x - mapX) * deltaX : (mapX + 1 - x) * deltaX;
  let sideY = dirY < 0 ? (y - mapY) * deltaY : (mapY + 1 - y) * deltaY;
  let side = 0, cell = CELL.WALL;
  for (let i = 0; i < 96; i++) {
    if (sideX < sideY) { sideX += deltaX; mapX += stepX; side = 0; }
    else { sideY += deltaY; mapY += stepY; side = 1; }
    if (mapX < 0 || mapY < 0 || mapX >= level.w || mapY >= level.h) { cell = CELL.WALL; break; }
    cell = level.grid[mapY * level.w + mapX];
    if (cell === CELL.WALL || cell === CELL.MOSS || cell === CELL.TRIM || cell === CELL.DOOR) break;
  }
  const dist = side === 0 ? sideX - deltaX : sideY - deltaY;
  let wallX = side === 0 ? y + dist * dirY : x + dist * dirX;
  wallX -= Math.floor(wallX);
  return { dist: Math.max(0.02, dist), side, cell, wallX, mapX, mapY };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function drawScene(ctx, W, H, game) {
  const { level, player, art, palette, time } = game;
  const horizon = H * 0.52 + player.pitch * H + Math.sin(player.bobPhase) * player.bobAmp * H * 0.012;

  // Ceiling vault and stone floor with banded shading toward the horizon.
  const ceil = ctx.createLinearGradient(0, 0, 0, horizon);
  ceil.addColorStop(0, '#05080a');
  ceil.addColorStop(1, palette.ceil);
  ctx.fillStyle = ceil;
  ctx.fillRect(0, 0, W, horizon);
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, palette.fog);
  floor.addColorStop(0.35, palette.floor);
  floor.addColorStop(1, '#0c0f0a');
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizon, W, H - horizon);
  // Floor tile seams sweeping past (cheap floor-casting illusion).
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 14; i++) {
    const t = i / 14;
    const y = horizon + (H - horizon) * t * t;
    ctx.globalAlpha = 0.10 + t * 0.30;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Exit beacon: a shaft of light visible over the walls, marking the way out.
  const exitAngle = Math.atan2(level.exit.y + 0.5 - player.y, level.exit.x + 0.5 - player.x);
  let rel = exitAngle - player.angle;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < FOV * 0.75) {
    const bx = W / 2 + (rel / (FOV / 2)) * (W / 2);
    const beam = ctx.createLinearGradient(bx - 26, 0, bx + 26, 0);
    beam.addColorStop(0, 'rgba(255,196,80,0)');
    beam.addColorStop(0.5, `rgba(255,214,110,${0.20 + Math.sin(time * 2.2) * 0.06})`);
    beam.addColorStop(1, 'rgba(255,196,80,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(bx - 26, 0, 52, horizon + 4);
  }

  // Wall columns.
  const colW = 3;
  const columns = Math.ceil(W / colW);
  const zbuffer = new Float32Array(columns);
  const fog = hexToRgb(palette.fog);
  const flicker = 0.92 + Math.sin(time * 11) * 0.04 + Math.sin(time * 23.7) * 0.04;
  for (let i = 0; i < columns; i++) {
    const cameraX = (i / columns) * 2 - 1;
    const rayAngle = player.angle + cameraX * (FOV / 2);
    const hit = castRay(level, player.x, player.y, rayAngle);
    const corrected = hit.dist * Math.cos(rayAngle - player.angle);
    zbuffer[i] = corrected;
    const wallH = H / Math.max(0.05, corrected);
    const top = horizon - wallH / 2;
    const tex = art.walls[hit.cell] || art.walls[1];
    const texX = Math.floor(hit.wallX * (tex.width - 2));
    ctx.drawImage(tex, texX, 0, 2, tex.height, i * colW, top, colW + 1, wallH);
    // Shading: side, distance fog, torchlight falloff around the player.
    const light = clamp(1.38 - corrected * 0.135, 0.16, 1) * flicker;
    const sideShade = hit.side === 1 ? 0.78 : 1;
    const alpha = clamp(1 - light * sideShade, 0, 0.92);
    ctx.fillStyle = `rgba(${fog[0]},${fog[1]},${fog[2]},${alpha.toFixed(3)})`;
    ctx.fillRect(i * colW, top, colW + 1, wallH);
    if (corrected < 2.6) { // warm torch glow on near stone
      ctx.fillStyle = `rgba(255,170,80,${((2.6 - corrected) * 0.055 * flicker).toFixed(3)})`;
      ctx.fillRect(i * colW, top, colW + 1, wallH);
    }
  }

  drawSprites(ctx, W, H, horizon, game, zbuffer, colW);
  drawParticles(ctx, W, H, horizon, game, zbuffer, colW);
  drawHandTorch(ctx, W, H, game);

  // Vignette + hurt flash.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  if (game.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200,30,30,${(game.hurtFlash * 0.35).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function collectSprites(game) {
  const { level, art, time } = game;
  const sprites = [];
  for (const t of level.torches) sprites.push({ x: t.x, y: t.y, img: art.torch, scale: 0.62, lift: 0.30, glow: true });
  for (const r of level.relics) if (!r.taken) sprites.push({ x: r.x + 0.5, y: r.y + 0.5, img: art.relics[r.type], scale: 0.52, lift: 0.16 + Math.sin(time * 2.4 + r.bob) * 0.05, glow: true });
  if (!game.hasGateKey && !game.gateKeyTaken) sprites.push({ x: level.gateKey.x + 0.5, y: level.gateKey.y + 0.5, img: art.gateKey, scale: 0.6, lift: 0.2 + Math.sin(time * 3) * 0.05, glow: true });
  for (const k of level.brassKeys) if (!k.taken) sprites.push({ x: k.x + 0.5, y: k.y + 0.5, img: art.brassKey, scale: 0.45, lift: 0.14 + Math.sin(time * 2.8 + k.x) * 0.04, glow: true });
  for (const trap of level.traps) sprites.push({ x: trap.x + 0.5, y: trap.y + 0.5, img: art.spikes, scale: 0.85, lift: -0.34 });
  sprites.push({ x: level.exit.x + 0.5, y: level.exit.y + 0.5, img: art.exit, scale: 1.15, lift: 0.05, glow: true });
  for (const e of game.guardians) {
    const img = e.kind === 'wraith' ? art.wraith : e.kind === 'idol' ? art.idol : art.sentinel;
    sprites.push({ x: e.x, y: e.y, img, scale: e.kind === 'wraith' ? 0.95 : 1.0, lift: Math.sin(e.bob) * 0.02, guardian: e });
  }
  return sprites;
}

function drawSprites(ctx, W, H, horizon, game, zbuffer, colW) {
  const { player } = game;
  const sprites = collectSprites(game)
    .map(s => ({ ...s, d2: (s.x - player.x) ** 2 + (s.y - player.y) ** 2 }))
    .sort((a, b) => b.d2 - a.d2);
  const dirX = Math.cos(player.angle), dirY = Math.sin(player.angle);
  const planeX = -dirY * Math.tan(FOV / 2), planeY = dirX * Math.tan(FOV / 2);
  const invDet = 1 / (planeX * dirY - dirX * planeY);
  for (const s of sprites) {
    const relX = s.x - player.x, relY = s.y - player.y;
    const transformX = invDet * (dirY * relX - dirX * relY);
    const transformY = invDet * (-planeY * relX + planeX * relY);
    if (transformY < 0.12) continue;
    const screenX = (W / 2) * (1 + transformX / transformY);
    const size = Math.abs(H / transformY) * s.scale;
    if (screenX + size / 2 < 0 || screenX - size / 2 > W) continue;
    const bottom = horizon + (H / transformY) / 2 - size * (s.lift || 0);
    const top = bottom - size;
    const fogAlpha = clamp((transformY - 4.5) / 9, 0, 0.82);
    const x0 = Math.max(0, Math.floor((screenX - size / 2) / colW));
    const x1 = Math.min(zbuffer.length - 1, Math.ceil((screenX + size / 2) / colW));
    for (let i = x0; i <= x1; i++) {
      if (transformY >= zbuffer[i]) continue;
      const sliceX = i * colW;
      const u = (sliceX + colW / 2 - (screenX - size / 2)) / size;
      if (u < 0 || u > 1) continue;
      ctx.drawImage(s.img, u * s.img.width, 0, Math.max(1, s.img.width * colW / size), s.img.height, sliceX, top, colW + 1, size);
      if (fogAlpha > 0.02) {
        ctx.fillStyle = `rgba(8,12,10,${fogAlpha.toFixed(3)})`;
        ctx.fillRect(sliceX, top, colW + 1, size);
      }
    }
    if (s.guardian && s.guardian.state === 'chase' && transformY < 9) {
      ctx.fillStyle = '#ff5c4d';
      ctx.font = `bold ${Math.max(11, size * 0.16)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', screenX, top - 6);
    }
  }
  // Darts in flight: bright streaks.
  for (const p of game.projectiles) {
    const relX = p.x - player.x, relY = p.y - player.y;
    const transformX = invDet * (dirY * relX - dirX * relY);
    const transformY = invDet * (-planeY * relX + planeX * relY);
    if (transformY < 0.1) continue;
    const sx = (W / 2) * (1 + transformX / transformY);
    const sy = horizon + (H / transformY) * 0.08;
    const r = Math.max(2, H / transformY * 0.03);
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,163,0.6)';
    ctx.lineWidth = r * 0.7;
    ctx.beginPath(); ctx.moveTo(sx - r * 4, sy); ctx.lineTo(sx, sy); ctx.stroke();
  }
}

function drawParticles(ctx, W, H, horizon, game, zbuffer, colW) {
  const { player } = game;
  const dirX = Math.cos(player.angle), dirY = Math.sin(player.angle);
  const planeX = -dirY * Math.tan(FOV / 2), planeY = dirX * Math.tan(FOV / 2);
  const invDet = 1 / (planeX * dirY - dirX * planeY);
  for (const p of game.particles) {
    const relX = p.x - player.x, relY = p.y - player.y;
    const transformX = invDet * (dirY * relX - dirX * relY);
    const transformY = invDet * (-planeY * relX + planeX * relY);
    if (transformY < 0.1) continue;
    const col = Math.floor(((W / 2) * (1 + transformX / transformY)) / colW);
    if (col < 0 || col >= zbuffer.length || transformY >= zbuffer[col]) continue;
    const sx = (W / 2) * (1 + transformX / transformY);
    const sy = horizon - (p.z - 0.5) * (H / transformY);
    const r = Math.max(1.2, (H / transformY) * p.size);
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHandTorch(ctx, W, H, game) {
  const sway = Math.sin(game.player.bobPhase * 0.5) * W * 0.006;
  const x = W * 0.79 + sway, y = H * 1.02;
  const flick = 1 + Math.sin(game.time * 13) * 0.08 + Math.sin(game.time * 29) * 0.05;
  const glow = ctx.createRadialGradient(x, y - H * 0.30, 8, x, y - H * 0.30, H * 0.55);
  glow.addColorStop(0, 'rgba(255,190,90,0.34)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - H * 0.55, y - H * 0.85, H * 1.1, H * 1.1);
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = H * 0.035;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + W * 0.03, y); ctx.lineTo(x, y - H * 0.26); ctx.stroke();
  ctx.fillStyle = '#5d422a';
  ctx.beginPath();
  ctx.moveTo(x - H * 0.045, y - H * 0.26); ctx.lineTo(x + H * 0.045, y - H * 0.26);
  ctx.lineTo(x + H * 0.028, y - H * 0.17); ctx.lineTo(x - H * 0.028, y - H * 0.17);
  ctx.closePath(); ctx.fill();
  const flame = ctx.createRadialGradient(x, y - H * 0.34, 3, x, y - H * 0.34, H * 0.20 * flick);
  flame.addColorStop(0, 'rgba(255,248,210,0.98)');
  flame.addColorStop(0.4, 'rgba(255,176,66,0.9)');
  flame.addColorStop(1, 'rgba(232,106,44,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.ellipse(x, y - H * 0.33, H * 0.052 * flick, H * 0.125 * flick, Math.sin(game.time * 7) * 0.08, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,248,220,0.95)';
  ctx.beginPath(); ctx.ellipse(x, y - H * 0.30, H * 0.022, H * 0.055 * flick, 0, 0, 6.29); ctx.fill();
}

// HUD, fog-of-war minimap, full cartographer's map and every screen around the run:
// title with story and difficulty, gate intro dialogue cards, pause, game over, victory.

import { CELL } from './maze.js';
import { LEVELS, DIFFICULTIES, RELIC_TYPES, STORY } from './levels.js';
import { clamp, formatTime } from './rng.js';

const GOLD = '#e8c766', PARCH = '#f2e3b3', INK = 'rgba(10,14,10,0.78)';

export function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(10,16,12,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,199,102,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 7); ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (fw > 2) { ctx.beginPath(); ctx.roundRect(x + 2, y + 2, fw, h - 4, 4); ctx.fill(); }
  ctx.strokeStyle = 'rgba(242,227,179,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.stroke();
  ctx.fillStyle = PARCH;
  ctx.font = `bold ${h - 3}px Georgia, serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 8, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

export function drawCompass(ctx, W, game) {
  const w = Math.min(430, W * 0.42), x = W / 2 - w / 2, y = 12, h = 30;
  panel(ctx, x, y, w, h, 0.66);
  const points = [['N', -Math.PI / 2], ['NE', -Math.PI / 4], ['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4], ['W', Math.PI], ['NW', -3 * Math.PI / 4]];
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 3, w - 12, h - 6); ctx.clip();
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const [label, a] of points) {
    let rel = a - game.player.angle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    const px = W / 2 + (rel / 1.25) * (w / 2 - 18);
    ctx.fillStyle = label === 'N' ? '#ff8a6b' : PARCH;
    ctx.fillText(label, px, y + 21);
  }
  // Exit beacon marker and Gate Key marker ride the compass strip.
  const marker = (tx, ty, color, glyph) => {
    let rel = Math.atan2(ty - game.player.y, tx - game.player.x) - game.player.angle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) return;
    const px = W / 2 + (rel / 1.25) * (w / 2 - 18);
    ctx.fillStyle = color;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(glyph, px, y + 21);
  };
  marker(game.level.exit.x + 0.5, game.level.exit.y + 0.5, '#ffd94d', '◆');
  if (!game.hasGateKey) marker(game.level.gateKey.x + 0.5, game.level.gateKey.y + 0.5, '#7ad4ff', '⚷');
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 6, y + h + 1); ctx.lineTo(W / 2 + 6, y + h + 1); ctx.lineTo(W / 2, y + h + 9);
  ctx.closePath(); ctx.fill();
}

export function drawMinimap(ctx, x, y, size, game, full = false) {
  const { level, explored } = game;
  const cell = size / level.w;
  panel(ctx, x - 8, y - 8, size + 16, size + 16, full ? 0.92 : 0.72);
  for (let cy = 0; cy < level.h; cy++) for (let cx = 0; cx < level.w; cx++) {
    const seen = explored[cy * level.w + cx];
    if (!seen) {
      ctx.fillStyle = 'rgba(18,28,22,0.92)';
      ctx.fillRect(x + cx * cell, y + cy * cell, cell + 0.5, cell + 0.5);
      continue;
    }
    const c = level.grid[cy * level.w + cx];
    ctx.fillStyle = c === CELL.DOOR ? '#a86a2c'
      : c === CELL.FLOOR || c === CELL.OPEN_DOOR ? '#cbbd8f'
      : c === CELL.MOSS ? '#4d7a52' : c === CELL.TRIM ? '#b39a4e' : '#5a6257';
    ctx.fillRect(x + cx * cell, y + cy * cell, cell + 0.5, cell + 0.5);
  }
  const dot = (mx, my, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + mx * cell, y + my * cell, Math.max(2, cell * r), 0, 6.29); ctx.fill();
  };
  for (const trap of level.traps) if (explored[trap.y * level.w + trap.x]) dot(trap.x + 0.5, trap.y + 0.5, '#e0483c', 0.30);
  for (const r of level.relics) if (!r.taken && explored[r.y * level.w + r.x]) dot(r.x + 0.5, r.y + 0.5, RELIC_TYPES[r.type].color, 0.26);
  if (!game.hasGateKey && explored[level.gateKey.y * level.w + level.gateKey.x]) dot(level.gateKey.x + 0.5, level.gateKey.y + 0.5, '#7ad4ff', 0.38);
  // The exit beacon is always marked: the way out is worth finding, and worth seeing.
  dot(level.exit.x + 0.5, level.exit.y + 0.5, '#ffd94d', 0.46);
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x + (level.exit.x + 0.5) * cell, y + (level.exit.y + 0.5) * cell, Math.max(3, cell * 0.62), 0, 6.29); ctx.stroke();
  for (const e of game.guardians) {
    if (explored[Math.floor(e.y) * level.w + Math.floor(e.x)]) dot(e.x, e.y, e.state === 'chase' ? '#ff4d3c' : '#c46a4a', 0.34);
  }
  // Player arrow.
  const px = x + game.player.x * cell, py = y + game.player.y * cell;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.player.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cell * 0.62, 0); ctx.lineTo(-cell * 0.42, cell * 0.36); ctx.lineTo(-cell * 0.42, -cell * 0.36);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHUD(ctx, W, H, game) {
  const def = LEVELS[game.levelIndex];
  drawCompass(ctx, W, game);
  // Top-left: gate name, objective, run counters.
  panel(ctx, 14, 12, 308, 96, 0.72);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(def.name, 28, 38);
  ctx.fillStyle = PARCH;
  ctx.font = '14px Georgia, serif';
  ctx.fillText(game.hasGateKey ? 'Objective: reach the exit beacon ◆' : 'Objective: find the Gate Key ⚷', 28, 60);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`⏱ ${formatTime(game.levelTime)} / par ${formatTime(def.par * game.difficulty.parScale)}`, 28, 84);
  ctx.fillText(`Steps ${game.steps}`, 200, 84);
  // Top-right: score, keys, relics.
  panel(ctx, W - 252, 12, 238, 96, 0.72);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`Score ${game.score.toLocaleString('en-US')}`, W - 28, 40);
  ctx.fillStyle = PARCH;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`⚷ Gate Key: ${game.hasGateKey ? 'held' : 'missing'}   🗝 Brass: ${game.brassKeys}`, W - 28, 64);
  ctx.fillText(`Relics ${game.relicsFound}/${game.relicsTotal}   Gate ${game.levelIndex + 1}/9`, W - 28, 88);
  // Bottom-left: health and stamina.
  bar(ctx, 14, H - 66, 250, 22, game.player.health / 100, game.player.health > 30 ? '#c43c3c' : '#ff5c4d', '♥ Health', `${Math.ceil(game.player.health)}`);
  bar(ctx, 14, H - 38, 250, 22, game.player.stamina / 100, '#3f9e6e', '⚡ Sprint', `${Math.ceil(game.player.stamina)}`);
  // Bottom-right: fog-of-war minimap that fills as you explore.
  const mapSize = Math.min(168, H * 0.36);
  drawMinimap(ctx, W - mapSize - 22, H - mapSize - 22, mapSize, game);
  ctx.fillStyle = PARCH;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('M — full map', W - 22, H - mapSize - 30);
  // Centre message toast.
  if (game.message && game.messageTime > 0) {
    ctx.globalAlpha = clamp(game.messageTime, 0, 1);
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(game.message).width + 44;
    panel(ctx, W / 2 - tw / 2, H * 0.70, tw, 42, 0.8);
    ctx.fillStyle = game.messageColor || PARCH;
    ctx.fillText(game.message, W / 2, H * 0.70 + 29);
    ctx.globalAlpha = 1;
  }
  // Crosshair.
  ctx.strokeStyle = 'rgba(242,227,179,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, H / 2); ctx.lineTo(W / 2 - 3, H / 2);
  ctx.moveTo(W / 2 + 3, H / 2); ctx.lineTo(W / 2 + 9, H / 2);
  ctx.moveTo(W / 2, H / 2 - 9); ctx.lineTo(W / 2, H / 2 - 3);
  ctx.moveTo(W / 2, H / 2 + 3); ctx.lineTo(W / 2, H / 2 + 9);
  ctx.stroke();
}

export function drawFullMap(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,8,6,0.72)';
  ctx.fillRect(0, 0, W, H);
  const size = Math.min(H - 90, W * 0.52);
  drawMinimap(ctx, W / 2 - size / 2 - 150, H / 2 - size / 2, size, game, true);
  const lx = W / 2 + size / 2 - 118, ly = H / 2 - size / 2;
  panel(ctx, lx, ly, 252, size, 0.92);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText("Sari's Map", lx + 20, ly + 36);
  ctx.fillStyle = PARCH;
  ctx.font = '13.5px Georgia, serif';
  const exploredPct = Math.round(100 * game.exploredCount / (game.level.w * game.level.h));
  const lines = [
    LEVELS[game.levelIndex].name.replace(' — ', '\n'),
    `Explored: ${exploredPct}% of the hall`,
    `Time: ${formatTime(game.levelTime)}   Steps: ${game.steps}`,
    `Score: ${game.score.toLocaleString('en-US')}`,
    `Relics: ${game.relicsFound}/${game.relicsTotal}`,
    `Gate Key: ${game.hasGateKey ? 'held' : 'not yet found'}`,
    `Brass keys: ${game.brassKeys}`,
    '◆ gold ring — exit beacon',
    '⚷ blue — Gate Key',
    '● red — guardian / spike pit',
    '● bright — relic',
    '▦ brown — locked door',
    'The map fills in as you walk.',
    'M or Esc to return.',
  ];
  let y = ly + 62;
  for (const line of lines) {
    for (const part of line.split('\n')) { ctx.fillText(part, lx + 20, y); y += 19.5; }
  }
}

function titleBlock(ctx, W, y, scale = 1) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.font = `bold ${Math.round(54 * scale)}px Georgia, serif`;
  ctx.fillText('TEMPLE OF THE NINE GATES', W / 2 + 3, y + 3);
  const grad = ctx.createLinearGradient(0, y - 48 * scale, 0, y + 8);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.55, GOLD);
  grad.addColorStop(1, '#a87f2c');
  ctx.fillStyle = grad;
  ctx.fillText('TEMPLE OF THE NINE GATES', W / 2, y);
  ctx.fillStyle = PARCH;
  ctx.font = `italic ${Math.round(17 * scale)}px Georgia, serif`;
  ctx.fillText('a first-person maze expedition in nine torch-lit halls', W / 2, y + 30 * scale);
}

export function drawTitle(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,10,7,0.45)';
  ctx.fillRect(0, 0, W, H);
  titleBlock(ctx, W, 72);
  // Story panel, left.
  panel(ctx, W * 0.055, 118, W * 0.40, 176, 0.88);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('THE EXPEDITION', W * 0.055 + 22, 148);
  ctx.fillStyle = PARCH;
  ctx.font = '15.5px Georgia, serif';
  STORY.forEach((line, i) => ctx.fillText(line, W * 0.055 + 22, 178 + i * 24));
  // How to play, right.
  panel(ctx, W * 0.545, 118, W * 0.40, 176, 0.88);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('HOW TO PLAY', W * 0.545 + 22, 148);
  ctx.fillStyle = PARCH;
  ctx.font = '15.5px Georgia, serif';
  const controls = [
    'WASD / arrows — walk the maze',
    'Mouse (drag or click to lock) — look',
    'Shift — sprint (stamina)    E — open doors',
    'M — full map    P — pause    R — restart gate',
    'Find the Gate Key ⚷, then the beacon ◆.',
    'Brass keys open locked doors; relics score.',
    'Beware sentinels, wraiths, idols, spikes, darts.',
  ];
  controls.forEach((line, i) => ctx.fillText(line, W * 0.545 + 22, 172 + i * 19));
  // Difficulty select + start.
  const bw = 250, bh = 58, gap = 26;
  const totalW = bw * 3 + gap * 2;
  DIFFICULTIES.forEach((d, i) => {
    const x = W / 2 - totalW / 2 + i * (bw + gap), y = H - 140;
    const selected = game.difficultyIndex === i;
    panel(ctx, x, y, bw, bh, selected ? 0.95 : 0.75);
    if (selected) { ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 10); ctx.stroke(); }
    ctx.textAlign = 'center';
    ctx.fillStyle = selected ? '#fff3c4' : GOLD;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(`${i + 1} · ${d.name}`, x + bw / 2, y + 26);
    ctx.fillStyle = PARCH;
    ctx.font = '12.5px Georgia, serif';
    ctx.fillText(d.blurb, x + bw / 2, y + 46);
    game.difficultyButtons[i] = { x, y, w: bw, h: bh };
  });
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press ENTER or click a difficulty twice to enter Gate I', W / 2, H - 52);
  ctx.fillStyle = 'rgba(242,227,179,0.8)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`Seed ${game.seed} — share it with ?seed=${game.seed} for the same nine mazes`, W / 2, H - 28);
}

export function drawIntro(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,10,7,0.52)';
  ctx.fillRect(0, 0, W, H);
  const def = LEVELS[game.levelIndex];
  const w = Math.min(760, W * 0.72), x = W / 2 - w / 2, y = H * 0.20;
  panel(ctx, x, y, w, 252, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(def.name.toUpperCase(), W / 2, y + 52);
  ctx.fillStyle = PARCH;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`${def.size}×${def.size} maze · par ${formatTime(def.par * game.difficulty.parScale)} · ${def.guardians + def.wraiths + def.idols} guardians · ${def.traps} spike pits · ${def.darts} dart walls · ${def.doors} locked doors · ${def.relics} relics`, W / 2, y + 82);
  ctx.textAlign = 'left';
  let ly = y + 126;
  for (const [who, line] of def.intro) {
    ctx.fillStyle = who === 'Sari' ? '#9fd8b4' : '#ffb37a';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`${who}:`, x + 44, ly);
    ctx.fillStyle = PARCH;
    ctx.font = who === 'Sari' ? '16px Georgia, serif' : 'bold 15px Georgia, serif';
    ctx.fillText(`“${line}”`, x + 44 + ctx.measureText(`${who}: `).width + 6, ly);
    ly += 36;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('Find the Gate Key ⚷ — then reach the beacon ◆', W / 2, y + 216);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = 'rgba(242,227,179,0.85)';
  ctx.fillText('Press ENTER / click to step through the gate', W / 2, y + 242);
}

export function drawPause(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4,10,7,0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = 430, x = W / 2 - w / 2, y = H / 2 - 150;
  panel(ctx, x, y, w, 300, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('PAUSED', W / 2, y + 56);
  ctx.fillStyle = PARCH;
  ctx.font = '16px Georgia, serif';
  const lines = [
    LEVELS[game.levelIndex].name,
    `Time ${formatTime(game.levelTime)} · Steps ${game.steps} · Score ${game.score.toLocaleString('en-US')}`,
    '',
    'P / Esc — resume',
    'R — restart this gate',
    'M — full map',
    `Audio: ${game.audio.muted ? 'muted' : 'on'} (toggle with N)`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 98 + i * 28));
}

function statsPanel(ctx, W, H, game, heading, sub) {
  const w = 560, x = W / 2 - w / 2, y = H * 0.14;
  panel(ctx, x, y, w, 352, 0.93);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(heading, W / 2, y + 58);
  ctx.fillStyle = PARCH;
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText(sub, W / 2, y + 88);
  ctx.font = '17px Georgia, serif';
  const rows = [
    ['Final score', game.score.toLocaleString('en-US')],
    ['Gates cleared', `${game.gatesCleared} / 9`],
    ['Total time', formatTime(game.totalTime)],
    ['Total steps counted', game.totalSteps.toLocaleString('en-US')],
    ['Relics gathered', `${game.totalRelics}`],
    ['Difficulty', game.difficulty.name],
    ['Seed', String(game.seed)],
  ];
  rows.forEach(([k, v], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(242,227,179,0.85)';
    ctx.fillText(k, x + 70, y + 130 + i * 27);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(v, x + w - 70, y + 130 + i * 27);
    ctx.font = '17px Georgia, serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('Press ENTER to walk the nine gates again', W / 2, y + 130 + rows.length * 27 + 14);
}

export function drawGameOver(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(20,4,4,0.55)';
  ctx.fillRect(0, 0, W, H);
  statsPanel(ctx, W, H, game, 'THE TEMPLE KEEPS YOU', '“WHO WALKS, IS COUNTED.” — the count is finished.');
}

export function drawVictory(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(20,14,2,0.45)';
  ctx.fillRect(0, 0, W, H);
  titleBlock(ctx, W, 52, 0.68);
  statsPanel(ctx, W, H, game, 'NINE GATES, ONE NAME', 'Sari carves your name above the Heart Vault. You walked out counted — and alive.');
}

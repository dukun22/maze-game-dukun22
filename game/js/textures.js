// All art is drawn in code at load: procedural stone-block wall textures per gate palette
// and painted sprites for torches, relics, keys, guardians, traps and the exit beacon.
// No image files, no network — the temple paints itself.

import { makeRng } from './rng.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

export function makeWallTexture(palette, kind, seed) {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  const rng = makeRng(seed * 7919 + kind * 131);
  ctx.fillStyle = palette.dark;
  ctx.fillRect(0, 0, S, S);
  const rows = 4, rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 ? -S / 4 : 0;
    for (let col = -1; col < 3; col++) {
      const x = offset + col * (S / 2), y = row * rowH;
      const tone = rng.range(0.82, 1.14);
      ctx.fillStyle = shade(kind === 2 ? palette.accent : palette.stone, tone * (kind === 2 ? 0.62 : 1));
      ctx.fillRect(x + 3, y + 3, S / 2 - 6, rowH - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x + 3, y + 3, S / 2 - 6, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 3, y + rowH - 9, S / 2 - 6, 6);
      // Pitting and cracks.
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.07)';
        ctx.beginPath();
        ctx.arc(x + rng.range(8, S / 2 - 8), y + rng.range(6, rowH - 6), rng.range(1, 3.4), 0, 6.29);
        ctx.fill();
      }
      if (rng.chance(0.4)) {
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        let cx = x + rng.range(20, S / 2 - 20), cy = y + 4;
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) { cx += rng.range(-12, 12); cy += rowH / 4; ctx.lineTo(cx, cy); }
        ctx.stroke();
      }
    }
  }
  if (kind === 2) { // moss / vine growth creeping down the blocks
    for (let i = 0; i < 46; i++) {
      const x = rng.range(0, S), y = rng.range(0, S * 0.8);
      ctx.fillStyle = shade(palette.accent, rng.range(0.7, 1.35));
      ctx.beginPath();
      ctx.ellipse(x, y, rng.range(5, 17), rng.range(4, 11), rng.range(0, 3), 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = shade(palette.accent, 0.8);
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      let x = rng.range(0, S);
      ctx.beginPath(); ctx.moveTo(x, 0);
      for (let y = 0; y <= S; y += 32) { x += rng.range(-14, 14); ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
  if (kind === 3) { // gilded trim band with carved sun discs
    ctx.fillStyle = shade(palette.trim, 0.72);
    ctx.fillRect(0, S * 0.43, S, S * 0.14);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, S * 0.43, S, 4); ctx.fillRect(0, S * 0.57 - 4, S, 4);
    for (let i = 0; i < 4; i++) {
      const cx = S * (0.125 + i * 0.25), cy = S * 0.5;
      ctx.strokeStyle = shade(palette.dark, 1.15);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 6.29); ctx.stroke();
      for (let ray = 0; ray < 8; ray++) {
        const a = ray * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
        ctx.lineTo(cx + Math.cos(a) * 27, cy + Math.sin(a) * 27);
        ctx.stroke();
      }
    }
  }
  if (kind === 4) { // locked door: iron-banded timber with a great keyhole plate
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = shade('#5d422a', rng.range(0.85, 1.1));
      ctx.fillRect(i * (S / 5) + 2, 0, S / 5 - 4, S);
    }
    ctx.fillStyle = '#2c2f36';
    for (const y of [S * 0.14, S * 0.48, S * 0.82]) ctx.fillRect(0, y, S, 20);
    ctx.fillStyle = '#9aa3ad';
    for (const y of [S * 0.14 + 10, S * 0.48 + 10, S * 0.82 + 10])
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(22 + i * 43, y, 5, 0, 6.29); ctx.fill(); }
    ctx.fillStyle = '#c9a84c';
    ctx.beginPath(); ctx.arc(S / 2, S * 0.52, 30, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#241a08';
    ctx.beginPath(); ctx.arc(S / 2, S * 0.50, 10, 0, 6.29); ctx.fill();
    ctx.fillRect(S / 2 - 6, S * 0.50, 12, 30);
  }
  // Carved glyph frieze along the top of every wall.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.fillRect(0, 0, S, 26);
  ctx.strokeStyle = shade(palette.trim, 0.9);
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 8; i++) {
    const x = 16 + i * 32;
    ctx.beginPath();
    if (i % 3 === 0) { ctx.arc(x, 13, 7, 0, 6.29); }
    else if (i % 3 === 1) { ctx.moveTo(x - 7, 20); ctx.lineTo(x, 6); ctx.lineTo(x + 7, 20); }
    else { ctx.moveTo(x - 7, 7); ctx.lineTo(x + 7, 7); ctx.moveTo(x, 7); ctx.lineTo(x, 20); }
    ctx.stroke();
  }
  return c;
}

export function makeSprite(painter, size = 192) {
  const [c, ctx] = canvas(size, size);
  painter(ctx, size);
  return c;
}

export function torchSprite() {
  return makeSprite((ctx, S) => {
    const cx = S / 2;
    ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, S * 0.98); ctx.lineTo(cx, S * 0.46); ctx.stroke();
    ctx.fillStyle = '#5d422a';
    ctx.beginPath(); ctx.moveTo(cx - 20, S * 0.46); ctx.lineTo(cx + 20, S * 0.46); ctx.lineTo(cx + 12, S * 0.60); ctx.lineTo(cx - 12, S * 0.60); ctx.closePath(); ctx.fill();
    const flame = ctx.createRadialGradient(cx, S * 0.34, 4, cx, S * 0.34, S * 0.34);
    flame.addColorStop(0, 'rgba(255,246,200,0.95)');
    flame.addColorStop(0.35, 'rgba(255,176,66,0.85)');
    flame.addColorStop(0.7, 'rgba(232,106,44,0.45)');
    flame.addColorStop(1, 'rgba(232,106,44,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.ellipse(cx, S * 0.33, S * 0.20, S * 0.33, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.ellipse(cx, S * 0.38, S * 0.07, S * 0.16, 0, 0, 6.29); ctx.fill();
  });
}

export function relicSprite(type, color) {
  return makeSprite((ctx, S) => {
    const cx = S / 2, cy = S * 0.52;
    const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, S * 0.46);
    glow.addColorStop(0, color + 'cc'); glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.46, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(20,16,8,0.55)';
    ctx.beginPath(); ctx.ellipse(cx, S * 0.88, S * 0.26, S * 0.06, 0, 0, 6.29); ctx.fill();
    if (type === 0) { // sun coin
      ctx.fillStyle = '#e8b93c'; ctx.beginPath(); ctx.arc(cx, cy, S * 0.24, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#8a6414'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, S * 0.17, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#8a6414'; ctx.beginPath(); ctx.arc(cx, cy, S * 0.06, 0, 6.29); ctx.fill();
    } else if (type === 1) { // jade mask
      ctx.fillStyle = '#2fae72';
      ctx.beginPath(); ctx.ellipse(cx, cy, S * 0.20, S * 0.28, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#0d3d26';
      for (const dx of [-0.09, 0.09]) { ctx.beginPath(); ctx.ellipse(cx + dx * S, cy - S * 0.06, S * 0.045, S * 0.03, 0, 0, 6.29); ctx.fill(); }
      ctx.strokeStyle = '#0d3d26'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(cx, cy + S * 0.08, S * 0.10, 0.25, Math.PI - 0.25); ctx.stroke();
      ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(cx, cy - S * 0.20, S * 0.045, 0, 6.29); ctx.fill();
    } else if (type === 2) { // heart ruby
      ctx.fillStyle = '#e0284e';
      ctx.beginPath();
      ctx.moveTo(cx, cy - S * 0.26); ctx.lineTo(cx + S * 0.22, cy - S * 0.04); ctx.lineTo(cx, cy + S * 0.30); ctx.lineTo(cx - S * 0.22, cy - S * 0.04);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.moveTo(cx, cy - S * 0.26); ctx.lineTo(cx + S * 0.22, cy - S * 0.04); ctx.lineTo(cx, cy - S * 0.04); ctx.closePath(); ctx.fill();
    } else if (type === 3) { // dry scroll
      ctx.fillStyle = '#f2e3b3';
      ctx.fillRect(cx - S * 0.24, cy - S * 0.18, S * 0.48, S * 0.36);
      ctx.fillStyle = '#c9a84c';
      ctx.fillRect(cx - S * 0.28, cy - S * 0.22, S * 0.07, S * 0.44);
      ctx.fillRect(cx + S * 0.21, cy - S * 0.22, S * 0.07, S * 0.44);
      ctx.strokeStyle = '#8a6d2f'; ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cx - S * 0.16, cy - S * 0.10 + i * S * 0.08); ctx.lineTo(cx + S * 0.14, cy - S * 0.10 + i * S * 0.08); ctx.stroke(); }
    } else { // bell crystal
      ctx.fillStyle = '#5fc4ee';
      ctx.beginPath();
      ctx.moveTo(cx, cy - S * 0.32); ctx.lineTo(cx + S * 0.16, cy + S * 0.10); ctx.lineTo(cx + S * 0.08, cy + S * 0.28);
      ctx.lineTo(cx - S * 0.08, cy + S * 0.28); ctx.lineTo(cx - S * 0.16, cy + S * 0.10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.moveTo(cx, cy - S * 0.32); ctx.lineTo(cx + S * 0.05, cy + S * 0.26); ctx.lineTo(cx - S * 0.05, cy + S * 0.26); ctx.closePath(); ctx.fill();
    }
  });
}

export function keySprite(gold) {
  return makeSprite((ctx, S) => {
    const cx = S / 2, cy = S * 0.5;
    const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, S * 0.44);
    glow.addColorStop(0, gold ? 'rgba(255,217,77,0.8)' : 'rgba(201,168,76,0.55)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, S * 0.44, 0, 6.29); ctx.fill();
    ctx.strokeStyle = gold ? '#ffd94d' : '#c9a84c';
    ctx.lineWidth = gold ? 15 : 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx - S * 0.14, cy - S * 0.10, S * 0.15, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - S * 0.03, cy); ctx.lineTo(cx + S * 0.26, cy + S * 0.24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + S * 0.16, cy + S * 0.15); ctx.lineTo(cx + S * 0.24, cy + S * 0.07); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + S * 0.24, cy + S * 0.22); ctx.lineTo(cx + S * 0.32, cy + S * 0.14); ctx.stroke();
  });
}

export function guardianSprite(kind, palette) {
  return makeSprite((ctx, S) => {
    const cx = S / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(cx, S * 0.94, S * 0.30, S * 0.06, 0, 0, 6.29); ctx.fill();
    if (kind === 'wraith') {
      const body = ctx.createLinearGradient(0, S * 0.1, 0, S);
      body.addColorStop(0, 'rgba(88,176,138,0.95)');
      body.addColorStop(1, 'rgba(30,80,58,0.15)');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(cx, S * 0.08);
      ctx.quadraticCurveTo(cx + S * 0.30, S * 0.30, cx + S * 0.24, S * 0.92);
      ctx.lineTo(cx + S * 0.10, S * 0.80); ctx.lineTo(cx, S * 0.95); ctx.lineTo(cx - S * 0.10, S * 0.80); ctx.lineTo(cx - S * 0.24, S * 0.92);
      ctx.quadraticCurveTo(cx - S * 0.30, S * 0.30, cx, S * 0.08);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,110,76,0.9)'; ctx.lineWidth = 5;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + (i - 2) * S * 0.09, S * 0.14);
        ctx.quadraticCurveTo(cx + (i - 2) * S * 0.16, S * 0.5, cx + (i - 2) * S * 0.11, S * 0.86);
        ctx.stroke();
      }
      ctx.fillStyle = '#d8ffd0';
      for (const dx of [-0.09, 0.09]) { ctx.beginPath(); ctx.ellipse(cx + dx * S, S * 0.30, S * 0.035, S * 0.055, 0, 0, 6.29); ctx.fill(); }
      return;
    }
    // Stone sentinel / sun idol: broad carved body, glowing eyes, glyph chest.
    const stone = kind === 'idol' ? '#8a6d3a' : palette.stone;
    ctx.fillStyle = shade(stone, 0.78);
    ctx.fillRect(cx - S * 0.30, S * 0.38, S * 0.60, S * 0.56); // torso block
    ctx.fillStyle = shade(stone, 0.95);
    ctx.fillRect(cx - S * 0.30, S * 0.38, S * 0.60, S * 0.10);
    ctx.fillStyle = shade(stone, 0.62);
    ctx.fillRect(cx - S * 0.42, S * 0.42, S * 0.13, S * 0.46); // arms
    ctx.fillRect(cx + S * 0.29, S * 0.42, S * 0.13, S * 0.46);
    ctx.fillStyle = shade(stone, 1.05);
    ctx.fillRect(cx - S * 0.19, S * 0.10, S * 0.38, S * 0.30); // head
    ctx.fillStyle = shade(palette.trim, 0.95);
    ctx.fillRect(cx - S * 0.23, S * 0.04, S * 0.46, S * 0.08); // headdress
    for (let i = 0; i < 5; i++) ctx.fillRect(cx - S * 0.20 + i * S * 0.09, S * 0.0, S * 0.045, S * 0.06);
    const eye = kind === 'idol' ? '#ffd94d' : '#ff7a3c';
    ctx.fillStyle = eye;
    for (const dx of [-0.10, 0.10]) { ctx.beginPath(); ctx.arc(cx + dx * S, S * 0.24, S * 0.038, 0, 6.29); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(cx - S * 0.11, S * 0.33, S * 0.22, S * 0.035); // mouth slit
    ctx.strokeStyle = shade(palette.trim, 0.9); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, S * 0.64, S * 0.13, 0, 6.29); ctx.stroke();
    for (let ray = 0; ray < 8; ray++) {
      const a = ray * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * S * 0.15, S * 0.64 + Math.sin(a) * S * 0.15);
      ctx.lineTo(cx + Math.cos(a) * S * 0.20, S * 0.64 + Math.sin(a) * S * 0.20);
      ctx.stroke();
    }
    if (kind === 'idol') {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc(cx, S * 0.64, S * 0.055, 0, 6.29); ctx.fill();
    }
  }, 256);
}

export function exitSprite() {
  return makeSprite((ctx, S) => {
    const cx = S / 2;
    const glow = ctx.createRadialGradient(cx, S * 0.5, 8, cx, S * 0.5, S * 0.5);
    glow.addColorStop(0, 'rgba(255,240,190,0.95)');
    glow.addColorStop(0.45, 'rgba(255,196,80,0.55)');
    glow.addColorStop(1, 'rgba(255,170,50,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(cx, S * 0.52, S * 0.24, S * 0.40, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,77,0.75)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(cx, S * 0.52, S * 0.16, S * 0.31, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = 'rgba(255,248,220,0.9)';
    ctx.beginPath(); ctx.ellipse(cx, S * 0.52, S * 0.10, S * 0.24, 0, 0, 6.29); ctx.fill();
  }, 256);
}

export function spikeSprite() {
  return makeSprite((ctx, S) => {
    ctx.fillStyle = 'rgba(12,10,6,0.85)';
    ctx.beginPath(); ctx.ellipse(S / 2, S * 0.72, S * 0.44, S * 0.20, 0, 0, 6.29); ctx.fill();
    for (let i = 0; i < 9; i++) {
      const x = S * (0.16 + i * 0.085), hgt = S * (0.30 + ((i * 37) % 5) * 0.055);
      ctx.fillStyle = i % 2 ? '#b8bcc2' : '#8f959e';
      ctx.beginPath();
      ctx.moveTo(x - S * 0.035, S * 0.80); ctx.lineTo(x, S * 0.80 - hgt); ctx.lineTo(x + S * 0.035, S * 0.80);
      ctx.closePath(); ctx.fill();
    }
  });
}

export function buildArt(palette, seed) {
  return {
    walls: {
      1: makeWallTexture(palette, 1, seed),
      2: makeWallTexture(palette, 2, seed),
      3: makeWallTexture(palette, 3, seed),
      4: makeWallTexture(palette, 4, seed),
    },
    torch: torchSprite(),
    relics: [0, 1, 2, 3, 4].map(t => relicSprite(t, ['#ffd94d', '#3fd68f', '#ff4d6d', '#f2e3b3', '#7ad4ff'][t])),
    gateKey: keySprite(true),
    brassKey: keySprite(false),
    sentinel: guardianSprite('sentinel', palette),
    wraith: guardianSprite('wraith', palette),
    idol: guardianSprite('idol', palette),
    exit: exitSprite(),
    spikes: spikeSprite(),
  };
}

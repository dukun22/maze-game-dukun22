// Guardians, projectiles and traps. Three guardian kinds patrol the halls:
// stone sentinels walk waypoints and chase on sight, vine wraiths are fast and fragile
// chasers, sun idols keep their distance and spit darts down corridors.

import { findPath, isSolid } from './maze.js';
import { dist2 } from './rng.js';

export const GUARDIAN_KINDS = {
  sentinel: { name: 'Stone Sentinel', speed: 1.05, sight: 6.5, radius: 0.34, touch: 0.62 },
  wraith: { name: 'Vine Wraith', speed: 1.55, sight: 7.5, radius: 0.28, touch: 0.55 },
  idol: { name: 'Sun Idol', speed: 0.8, sight: 8.5, radius: 0.34, touch: 0.62 },
};

export function createGuardians(level, def, rng) {
  const kinds = [
    ...Array(def.guardians).fill('sentinel'),
    ...Array(def.wraiths).fill('wraith'),
    ...Array(def.idols).fill('idol'),
  ];
  return kinds.map((kind, i) => {
    const spawn = level.spawns[i % level.spawns.length];
    return {
      kind, x: spawn.x + 0.5, y: spawn.y + 0.5,
      homeX: spawn.x + 0.5, homeY: spawn.y + 0.5,
      angle: rng.range(0, Math.PI * 2),
      state: 'patrol', path: null, pathIndex: 0, repath: rng.range(0, 0.5),
      attackCooldown: 0, shootCooldown: rng.range(1, 2.5), bob: rng.range(0, 6.28),
      waypoint: null, alerted: false,
    };
  });
}

export function hasLineOfSight(level, ax, ay, bx, by) {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 4);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isSolid(level.grid, level.w, level.h, Math.floor(ax + (bx - ax) * t), Math.floor(ay + (by - ay) * t))) return false;
  }
  return true;
}

function moveToward(level, e, tx, ty, speed, dt) {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.04) return true;
  const step = Math.min(d, speed * dt);
  const nx = e.x + (dx / d) * step, ny = e.y + (dy / d) * step;
  const r = GUARDIAN_KINDS[e.kind].radius;
  if (!isSolid(level.grid, level.w, level.h, Math.floor(nx + Math.sign(dx) * r), Math.floor(e.y))) e.x = nx;
  if (!isSolid(level.grid, level.w, level.h, Math.floor(e.x), Math.floor(ny + Math.sign(dy) * r))) e.y = ny;
  e.angle = Math.atan2(dy, dx);
  return d < 0.22;
}

export function updateGuardians(game, dt) {
  const { level, player, difficulty, rng } = game;
  let nearest = Infinity;
  for (const e of game.guardians) {
    const spec = GUARDIAN_KINDS[e.kind];
    const dPlayer = Math.sqrt(dist2(e.x, e.y, player.x, player.y));
    nearest = Math.min(nearest, dPlayer);
    e.bob += dt * 3;
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.shootCooldown = Math.max(0, e.shootCooldown - dt);
    const sees = dPlayer < spec.sight && hasLineOfSight(level, e.x, e.y, player.x, player.y);
    if (sees && !e.alerted) { e.alerted = true; game.audio.guardian(); game.flashMessage(`${spec.name} has seen you!`, '#ff9a5c'); }
    if (sees) e.state = 'chase';
    else if (e.state === 'chase' && dPlayer > spec.sight + 3.5) { e.state = 'patrol'; e.alerted = false; e.path = null; }

    const lunge = e.kind === 'wraith' && e.state === 'chase' && dPlayer < 2.6 ? 1.45 : 1;
    const speed = spec.speed * difficulty.enemySpeed * (e.state === 'chase' ? 1.25 : 0.62) * lunge;
    if (e.state === 'chase') {
      e.repath -= dt;
      if (e.repath <= 0) {
        e.repath = 0.45;
        e.path = findPath(level.grid, level.w, level.h, Math.floor(e.x), Math.floor(e.y), Math.floor(player.x), Math.floor(player.y));
        e.pathIndex = 1;
      }
      if (e.kind === 'idol' && sees && dPlayer < 4.2) {
        // Idols back away to keep their firing lane open.
        moveToward(level, e, e.x + (e.x - player.x), e.y + (e.y - player.y), speed, dt);
      } else if (sees && dPlayer < 2.2) {
        moveToward(level, e, player.x, player.y, speed, dt);
      } else if (e.path && e.pathIndex < e.path.length) {
        const [cx, cy] = e.path[e.pathIndex];
        if (moveToward(level, e, cx + 0.5, cy + 0.5, speed, dt)) e.pathIndex++;
      }
      if (e.kind === 'idol' && sees && e.shootCooldown <= 0 && dPlayer > 1.6) {
        e.shootCooldown = 2.3;
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        game.projectiles.push({ x: e.x, y: e.y, vx: Math.cos(a) * 5.2, vy: Math.sin(a) * 5.2, life: 2.4, from: 'idol' });
        game.audio.dart();
      }
    } else {
      if (!e.waypoint || moveToward(level, e, e.waypoint.x, e.waypoint.y, speed, dt)) {
        const cell = rng.pick(level.relics.length ? level.torches : [{ x: e.homeX, y: e.homeY }]);
        e.waypoint = { x: Math.floor(cell.x) + 0.5, y: Math.floor(cell.y) + 0.5 };
        if (isSolid(level.grid, level.w, level.h, Math.floor(e.waypoint.x), Math.floor(e.waypoint.y))) {
          e.waypoint = { x: e.homeX, y: e.homeY };
        }
      }
    }

    if (dPlayer < spec.touch && e.attackCooldown <= 0) {
      e.attackCooldown = 0.9;
      game.damagePlayer(difficulty.enemyDamage, `${spec.name} strikes you`);
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      player.x += Math.cos(a) * 0.35;
      player.y += Math.sin(a) * 0.35;
    }
  }
  game.danger = nearest === Infinity ? 0 : Math.max(0, 1 - nearest / 8);
}

export function updateProjectiles(game, dt) {
  const { level, player, difficulty } = game;
  game.projectiles = game.projectiles.filter(p => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) return false;
    if (isSolid(level.grid, level.w, level.h, Math.floor(p.x), Math.floor(p.y))) {
      game.spawnParticles(p.x, p.y, 5, '#d8c27a');
      return false;
    }
    if (dist2(p.x, p.y, player.x, player.y) < 0.16) {
      game.damagePlayer(Math.round(difficulty.trapDamage * 0.9), 'A dart finds you');
      return false;
    }
    return true;
  });
}

export function updateTraps(game, dt) {
  const { level, player, difficulty } = game;
  // Spike pits bite while you stand in them, in pulses.
  for (const trap of level.traps) {
    if (Math.floor(player.x) === trap.x && Math.floor(player.y) === trap.y) {
      game.trapPulse = (game.trapPulse || 0) + dt;
      if (game.trapPulse > 0.55) {
        game.trapPulse = 0;
        game.audio.trap();
        game.damagePlayer(difficulty.trapDamage, 'Spikes rake your legs');
      }
    }
  }
  // Dart walls fire down their corridor on a timer when you cross the lane.
  for (const dart of level.darts) {
    dart.timer -= dt;
    if (dart.timer > 0) continue;
    dart.timer = dart.period;
    let inLane = false;
    for (let i = 1; i <= 5; i++) {
      const cx = dart.x + dart.dx * i, cy = dart.y + dart.dy * i;
      if (isSolid(level.grid, level.w, level.h, cx, cy)) break;
      if (Math.floor(player.x) === cx && Math.floor(player.y) === cy) inLane = true;
    }
    if (inLane) {
      game.projectiles.push({
        x: dart.x + 0.5 + dart.dx * 0.55, y: dart.y + 0.5 + dart.dy * 0.55,
        vx: dart.dx * 6.4, vy: dart.dy * 6.4, life: 1.4, from: 'wall',
      });
      game.audio.dart();
    }
  }
}

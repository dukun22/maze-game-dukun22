// Seeded maze generation: recursive-backtracker carving, a little braiding so chases have
// escape loops, then distance-based placement of the exit, Gate Key, locked doors, brass
// keys, relics, traps, dart walls, torches and guardian spawns.

export const CELL = { FLOOR: 0, WALL: 1, MOSS: 2, TRIM: 3, DOOR: 4, OPEN_DOOR: 5 };

export function isSolid(grid, w, h, x, y) {
  if (x < 0 || y < 0 || x >= w || y >= h) return true;
  const c = grid[y * w + x];
  return c === CELL.WALL || c === CELL.MOSS || c === CELL.TRIM || c === CELL.DOOR;
}

export function bfsDistances(grid, w, h, sx, sy, passDoors = false) {
  const dist = new Int32Array(w * h).fill(-1);
  const queue = [sx, sy];
  dist[sy * w + sx] = 0;
  for (let head = 0; head < queue.length; head += 2) {
    const x = queue[head], y = queue[head + 1];
    const d = dist[y * w + x] + 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (dist[ny * w + nx] !== -1) continue;
      const c = grid[ny * w + nx];
      if (c === CELL.WALL || c === CELL.MOSS || c === CELL.TRIM) continue;
      if (c === CELL.DOOR && !passDoors) continue;
      dist[ny * w + nx] = d;
      queue.push(nx, ny);
    }
  }
  return dist;
}

export function findPath(grid, w, h, sx, sy, tx, ty) {
  const prev = new Int32Array(w * h).fill(-2);
  const queue = [sx, sy];
  prev[sy * w + sx] = -1;
  for (let head = 0; head < queue.length; head += 2) {
    const x = queue[head], y = queue[head + 1];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (prev[ny * w + nx] !== -2) continue;
      if (isSolid(grid, w, h, nx, ny)) continue;
      prev[ny * w + nx] = y * w + x;
      queue.push(nx, ny);
    }
  }
  if (prev[ty * w + tx] === -2) return null;
  const path = [];
  let cur = ty * w + tx;
  while (cur !== -1) { path.push([cur % w, Math.floor(cur / w)]); cur = prev[cur]; }
  return path.reverse();
}

function carveMaze(size, rng) {
  const w = size, h = size;
  const grid = new Uint8Array(w * h).fill(CELL.WALL);
  const stack = [[1, 1]];
  grid[w + 1] = CELL.FLOOR;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = x + dx, ny = y + dy;
      if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && grid[ny * w + nx] === CELL.WALL) options.push([nx, ny, dx / 2, dy / 2]);
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, mx, my] = rng.pick(options);
    grid[(y + my) * w + (x + mx)] = CELL.FLOOR;
    grid[ny * w + nx] = CELL.FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: knock through some dead-end walls so a chase can loop instead of cornering.
  let braided = 0;
  for (let y = 1; y < h - 1 && braided < size; y++) {
    for (let x = 1; x < w - 1 && braided < size; x++) {
      if (grid[y * w + x] !== CELL.FLOOR) continue;
      const walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => grid[(y + dy) * w + x + dx] === CELL.WALL);
      if (walls.length === 3 && rng.chance(0.55)) {
        const [dx, dy] = rng.pick(walls);
        const bx = x + dx * 2, by = y + dy * 2;
        if (bx > 0 && by > 0 && bx < w - 1 && by < h - 1) { grid[(y + dy) * w + x + dx] = CELL.FLOOR; braided++; }
      }
    }
  }
  // Decorate walls: mossy stretches and gilded trim near junctions.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (grid[y * w + x] !== CELL.WALL) continue;
    const r = rng.next();
    if (r < 0.20) grid[y * w + x] = CELL.MOSS;
    else if (r > 0.965) grid[y * w + x] = CELL.TRIM;
  }
  return { grid, w, h };
}

export function generateLevel(def, rng) {
  const { grid, w, h } = carveMaze(def.size, rng);
  const start = { x: 1, y: 1 };
  const dist = bfsDistances(grid, w, h, start.x, start.y, true);
  const floors = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (grid[y * w + x] === CELL.FLOOR && dist[y * w + x] > 2) floors.push({ x, y, d: dist[y * w + x] });
  }
  const byFar = floors.slice().sort((a, b) => b.d - a.d);
  const exit = { x: byFar[0].x, y: byFar[0].y };
  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const claim = (cell) => { taken.add(`${cell.x},${cell.y}`); return cell; };
  const freeFar = (minD, count) => rng.shuffle(floors.filter(f => f.d >= minD && !taken.has(`${f.x},${f.y}`))).slice(0, count).map(claim);
  const freeAny = (count) => rng.shuffle(floors.filter(f => !taken.has(`${f.x},${f.y}`))).slice(0, count).map(claim);

  // Gate Key: far from start, but not beside the exit, so the route bends back on itself.
  const keySpot = byFar.find(f => Math.abs(f.x - exit.x) + Math.abs(f.y - exit.y) > def.size * 0.55 && !taken.has(`${f.x},${f.y}`)) || byFar[3];
  const gateKey = claim({ x: keySpot.x, y: keySpot.y });

  // Locked doors sit in wall cells between two floors: shortcuts and treasure cuts.
  const doorCandidates = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (grid[y * w + x] === CELL.FLOOR) continue;
    const horiz = grid[y * w + x - 1] === CELL.FLOOR && grid[y * w + x + 1] === CELL.FLOOR;
    const vert = grid[(y - 1) * w + x] === CELL.FLOOR && grid[(y + 1) * w + x] === CELL.FLOOR;
    if (horiz !== vert) doorCandidates.push({ x, y });
  }
  const doors = rng.shuffle(doorCandidates).slice(0, def.doors);
  for (const d of doors) grid[d.y * w + d.x] = CELL.DOOR;
  const brassKeys = freeAny(doors.length + 1).map(c => ({ x: c.x, y: c.y }));

  const relics = freeAny(def.relics).map((c, i) => ({ x: c.x, y: c.y, type: i % 5, taken: false, bob: rng.range(0, 6.28) }));
  const traps = freeFar(6, def.traps).map(c => ({ x: c.x, y: c.y, phase: rng.range(0, 6.28) }));

  // Dart walls: a wall cell with a straight corridor run in front of it.
  const dartCandidates = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!isSolid(grid, w, h, x, y) || grid[y * w + x] === CELL.DOOR) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let run = 0;
      while (run < 5 && !isSolid(grid, w, h, x + dx * (run + 1), y + dy * (run + 1))) run++;
      if (run >= 4) { dartCandidates.push({ x, y, dx, dy }); break; }
    }
  }
  const darts = rng.shuffle(dartCandidates).slice(0, def.darts)
    .map(d => ({ ...d, timer: rng.range(0.5, 2.6), period: rng.range(2.4, 3.6) }));

  // Torches mount on walls that face a corridor.
  const torchCandidates = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!isSolid(grid, w, h, x, y) || grid[y * w + x] === CELL.DOOR) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (grid[(y + dy) * w + x + dx] === CELL.FLOOR) { torchCandidates.push({ x: x + dx * 0.42, y: y + dy * 0.42, cellX: x, cellY: y }); break; }
    }
  }
  const torches = rng.shuffle(torchCandidates).slice(0, def.torches);

  const spawnCount = def.guardians + def.wraiths + def.idols;
  const spawns = freeFar(Math.floor(def.size * 0.7), spawnCount).map(c => ({ x: c.x, y: c.y }));
  while (spawns.length < spawnCount) spawns.push(...freeAny(1).map(c => ({ x: c.x, y: c.y })));

  return { grid, w, h, start, exit, gateKey, doors, brassKeys, relics, traps, darts, torches, spawns, dist };
}

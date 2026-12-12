# Temple of the Nine Gates

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/dukun22/maze-game-dukun22/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/dukun22/maze-game-dukun22/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A first-person raycast maze expedition through a jungle temple, built for the make.fun
"best maze game" bounty. Nine torch-lit gates, each a seeded maze you can see, a Gate Key
worth hunting, an exit beacon glowing over the walls, a cartographer's map that fills in
as you explore, and a run timed and step-counted from the first stride.

## What's inside

- **9 named gates** — from the Drowned Steps (15×15) to the Heart Vault (31×31), each with
  its own stone palette, carved glyph frieze, guardian mix and intro dialogue between
  Sari the cartographer and the voice above the gate.
- **Real raycasting** — DDA wall columns with procedural canvas textures (stone blocks,
  moss and vines, gilded trim, iron-banded locked doors), distance fog, torchlight
  falloff and flicker, depth-sorted sprites, particles and a swaying hand torch.
- **3 guardian kinds** — Stone Sentinels patrol and chase, Vine Wraiths run you down,
  Sun Idols keep their distance and spit darts. All pathfind through the maze.
- **Traps** — spike pits that bite in pulses and dart walls that fire down their corridor.
- **Keys and doors** — a Gate Key seals every exit; brass keys open locked shortcut doors.
- **5 relic types, 100 relics in a full run** — sun coins, jade masks, heart rubies, dry
  scrolls, bell crystals; 65 guardians, 64 spike pits, 30 dart walls and 21 locked doors
  wait across the nine gates.
- **Map that fills as you go** — fog-of-war minimap in the HUD plus a full map (M) with
  legend, explored percentage, timer and step count.
- **Timed and counted runs** — per-gate par times, time bonuses, step counter, score,
  health and sprint stamina, compass with beacon and key markers.
- **3 difficulties** — Explorer, Delver, Doomed; title/story screen, gate intro cards,
  pause, game over and victory screens with full run stats.
- **Procedural audio** — WebAudio footsteps, chimes, rumbles, dart whistles and a
  pentatonic temple ambience that quickens near guardians. No audio files.
- **Deterministic seeds** — `?seed=1234` rebuilds the same nine mazes for anyone.
- **Zero assets, zero network** — every texture and sprite is drawn in code; the game is
  plain static files under `game/` and plays offline in a desktop browser.

## Play

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

WASD/arrows to walk, mouse (drag or click to lock) to look, Shift to sprint, E to open
doors, M for the full map, P to pause, R to restart a gate, N to mute.

## Layout

- `game/index.html` + `game/js/` — the game (`maze.js` generation, `raycast.js` renderer,
  `entities.js` guardians/traps, `hud.js` screens and maps, `textures.js` painted art,
  `audio.js` synthesis, `levels.js` the nine gates, `main.js` the run loop).
- `main.ts` + `vendor/makefun-game.ts` — the make.fun entry program and kit library.
- `screenshots/` — real renders of the game's own code (`?shot=play|start|map|end&seed=1`).

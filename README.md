# NEON DRIFT: STARFALL SALVAGE

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/afteronesix/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/afteronesix/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A top-down neon arena shooter built for the make.fun [best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty ($100). You pilot a salvage drone in a glowing asteroid belt: blast rogue mining bots, vacuum up the salvage cores they drop, chain kills into a combo multiplier, and face a Dreadnought boss every fifth wave. How deep can you drift?

## Play

Open `game/index.html` in a desktop browser — no build step, no network. Or serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

## Controls

| Input | Action |
|---|---|
| WASD / Arrow keys | Fly (with drift) |
| Mouse | Aim |
| Click / Space | Shoot |
| Shift | Dash (brief invulnerability, cooldown shown) |
| B | Nova bomb (clears the screen, limited count) |
| P / Esc | Pause |
| M | Mute |
| Enter | Start / retry |
| R | Restart run |

## The game

- **Four rogue bots**: red Chasers that swarm you, orange Strafers that keep their distance and fire aimed bolts, purple Splitters that burst into fast minis, and the Dreadnought — a capital ship with radial bullet bursts, minion launches and a health bar.
- **Salvage economy**: kills drop glowing cores that magnet toward your drone for score and credits.
- **Combo scoring**: chain kills inside 2.6 s to climb to a ×5 multiplier; wave-clear bonuses pay out between waves.
- **Powerups**: rapid fire, a one-hit shield, extra nova bombs, and rare extra lives.
- **Juice**: particle explosions, muzzle flash, screen shake, engine trails, hit flashes, three parallax star layers, drifting nebula glow and foreground asteroid silhouettes.
- **Sound**: fully synthesized WebAudio SFX plus a looping bass-and-arpeggio synth track. No audio files.
- **Screens**: animated title/attract screen, pause overlay, and a game-over screen with final score, wave reached, bots scrapped and credits salvaged.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/config.js` — tuning constants and the seeded RNG.
- `game/src/world.js` — the simulation: player physics, enemy brains, waves, collisions, scoring.
- `game/src/render.js` — all canvas drawing: backdrop, ships, HUD, title, pause, game over.
- `game/src/input.js` — keyboard + mouse.
- `game/src/audio.js` — synth SFX and music.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=title|action|boss|gameover`).
- `game/src/main.js` — boot, fixed-step loop, screen state machine.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — real renders of the game (first by name is the cover).

## License

MIT — see [LICENSE](LICENSE).

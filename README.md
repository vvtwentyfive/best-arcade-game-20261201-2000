# Neon Reef Rescue

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/vvtwentyfive/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original arcade game for the make.fun "Make the best arcade game" bounty. Pilot a small
lantern sub through a neon reef, scoop drifting glow fish into your rescue net ring, and
dodge red mines and patrolling sharks. Fish swimming close to danger pay up to **x5** — the
live risk multiplier rides above every fish and in the HUD — so the best score means
swimming closest to the things that can sink you.

## How to play

- **Move:** WASD / arrow keys, or steer with the mouse (the sub swims toward the pointer).
- **Rescue:** touch a glow fish with the dashed green scoop ring. Points = 10 × risk multiplier.
- **Hull:** 3 points, shown top-right. A mine hit or a shark bite costs one, with a clear
  on-screen reason ("Mine hit!" / "Shark bite!"). The nearest threat wears a pulsing red ring.
- **Waves:** rescue the quota to clear a wave. Each wave adds mines, faster sharks and
  denser fish. Wave number and rescue progress sit top-centre; score sits top-left.
- **Pause:** P. **Mute:** M. **Restart:** R or click (instant, also from game over).
- **Start:** Space or click. Sound is WebAudio bleeps made by code — no audio files.

## Run it

Static files, no build step, no network: serve `game/` with any static server, e.g.
`node serve.ts`, then open http://localhost:8080 in desktop Chrome.
`?seed=N` fixes the reef layout; `?shot=start|play|risk|end&seed=N` stages the screenshot scenes.

Hand in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22, stdlib only).

## Structure

- `game/index.html` — the page (canvas + module entry).
- `game/src/config.js` — every tuning number and colour.
- `game/src/random.js` — seeded PRNG (mulberry32); no `Math.random` in the game.
- `game/src/input.js` — keyboard + pointer steering, one-shot action flags.
- `game/src/world.js` — rules and state: sub, fish, mines, sharks, risk scoring, waves.
- `game/src/render.js` — all drawing: vector sprites, HUD, panels, threat ring.
- `game/src/audio.js` — WebAudio bleeps generated in code.
- `game/src/shots.js` — autopilot scenes behind `?shot=` for screenshots.
- `game/src/main.js` — boot and the fixed-step loop.

License: MIT (see `LICENSE`).

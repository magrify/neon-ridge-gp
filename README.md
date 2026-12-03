# Neon Ridge GP

A top-down grand prix racing game on a canvas. Drive the yellow car against three rivals, Azure, Ember and Violet, over 3 laps of the Neon Ridge circuit. The track has kerbs, a checkered start and finish line, lap timing, a speed readout, race position, off-track slowdowns and rival cars to pass.

## Quickstart

One command, Node 22 or later, no install and no build step:

```
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

Drive with the arrow keys or WASD. Space starts or restarts a race, P pauses, R restarts. Finish all 3 laps to see your race time, best lap and final position.

## Hand-in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/index.html` - the page, a canvas and a status line.
- `game/src/config.js` - tuning numbers, track control points and colours.
- `game/src/world.js` - the smoothed circuit, car physics, rival AI, laps and timing.
- `game/src/render.js` - track, cars, HUD and the title, countdown, pause and finish screens.
- `game/src/input.js` - keyboard input.
- `game/src/shots.js` - the deterministic screenshot scenes behind `?shot=start|play|end&seed=1`.
- `game/src/main.js` - boot and the fixed-step game loop.
- `vendor/makefun-game.ts` - the dossier library, unchanged from the kit.

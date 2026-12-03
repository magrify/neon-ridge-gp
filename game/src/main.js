// Boot and main loop for Neon Ridge GP.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FINISH } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 12345;
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() { try { return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0; } catch { return 0; } }
function saveBest(v) { try { window.localStorage.setItem(BEST_KEY, String(v)); } catch {} }

if (shot) {
  const scene = stageShot(shot, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint); else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let acc = 0, last = performance.now();
  world.state.countdown = 0;
  function startGame() { world.reset(); screen = SCREEN_COUNT; status.textContent = 'Race starting. 3 laps.'; }
  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min((now - last) / 1000, MAX_FRAME); last = now;
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    if (screen === SCREEN_COUNT || screen === SCREEN_PLAY) {
      while (acc >= STEP) {
        const drive = screen === SCREEN_COUNT ? { throttle: 0, steer: 0 } : input.drive();
        const ev = world.step(STEP, drive);
        acc -= STEP;
        if (screen === SCREEN_COUNT && world.state.countdown <= 0) screen = SCREEN_PLAY;
        if (ev & EVENT_FINISH) {
          screen = SCREEN_OVER;
          if (!best || world.state.finishTime < best) { best = world.state.finishTime; saveBest(best); }
          status.textContent = `Finished. Time ${world.state.finishTime}.`;
          break;
        }
      }
    } else acc = 0;
    const shown = screen === SCREEN_COUNT ? SCREEN_COUNT : screen;
    renderer.draw(world.state, shown, best);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED; });
  status.textContent = 'Neon Ridge GP. Press Space to race.';
  requestAnimationFrame(frame);
}

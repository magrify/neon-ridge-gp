// Screenshot staging: ?shot=start|play|end with a seed.
import { STEP } from './config.js';
import { autopilotDrive } from './world.js';
import { SCREEN_COUNT, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

export function stageShot(name, world) {
  world.reset();
  world.state.countdown = 0;
  if (name !== 'play' && name !== 'end') {
    // grid scene: cars lined up at the start line, title over the track
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < 780; i++) world.step(STEP, autopilotDrive(world.state));
    return { screen: SCREEN_PLAY, best: world.state.bestLap };
  }
  // end: run a full race with the autopilot until finished (bounded)
  for (let i = 0; i < 14000 && !world.state.finished; i++) world.step(STEP, autopilotDrive(world.state));
  return { screen: SCREEN_OVER, best: world.state.bestLap };
}

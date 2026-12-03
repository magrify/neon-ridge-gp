// Keyboard input: held driving keys plus one-shot actions.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
export function createInput(target) {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;
  window.addEventListener('keydown', (e) => {
    if (UP.has(e.code)) held.up = true;
    else if (DOWN.has(e.code)) held.down = true;
    else if (LEFT.has(e.code)) held.left = true;
    else if (RIGHT.has(e.code)) held.right = true;
    else if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) actions |= ACTION_CONFIRM; }
    else if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) actions |= ACTION_PAUSE; }
    else if (e.code === 'KeyR') { if (!e.repeat) actions |= ACTION_RESTART; }
    else return;
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (UP.has(e.code)) held.up = false;
    else if (DOWN.has(e.code)) held.down = false;
    else if (LEFT.has(e.code)) held.left = false;
    else if (RIGHT.has(e.code)) held.right = false;
  });
  window.addEventListener('blur', () => { held.up = held.down = held.left = held.right = false; });
  target.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });
  return {
    drive() { return { throttle: (held.up ? 1 : 0) - (held.down ? 1 : 0), steer: (held.right ? 1 : 0) - (held.left ? 1 : 0), brake: held.down }; },
    takeActions() { const t = actions; actions = 0; return t; },
  };
}

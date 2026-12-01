// NEON DRIFT: STARFALL SALVAGE — keyboard + mouse input.
// Produces one plain input object per frame: movement keys, aim point in
// view coordinates, fire/dash/bomb held states, and one-shot UI actions.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

export function createInput(canvas, toView) {
  const keys = new Set();
  const input = {
    left: false, right: false, up: false, down: false,
    fire: false, dash: false, bomb: false,
    aimX: 640, aimY: 200,
  };
  const queued = [];
  let mouseDown = false;
  let bombQueued = false;

  function refresh() {
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.dash = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.fire = mouseDown || keys.has('Space');
    input.bomb = bombQueued;
    bombQueued = false;
  }

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Enter') queued.push(ACTION_CONFIRM);
    if (e.code === 'KeyP' || e.code === 'Escape') queued.push(ACTION_PAUSE);
    if (e.code === 'KeyM') queued.push(ACTION_MUTE);
    if (e.code === 'KeyR') queued.push(ACTION_RESTART);
    if (e.code === 'KeyB') bombQueued = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouseDown = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const v = toView(e.clientX, e.clientY);
    input.aimX = v.x;
    input.aimY = v.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      mouseDown = true;
      queued.push(ACTION_CONFIRM);
    }
    const v = toView(e.clientX, e.clientY);
    input.aimX = v.x;
    input.aimY = v.y;
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    read() {
      refresh();
      return input;
    },
    takeActions() {
      const out = queued.slice();
      queued.length = 0;
      return out;
    },
  };
}

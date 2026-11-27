// Keyboard and mouse, edge-triggered: the game loop takes the actions once per
// frame, so holding Space does not queue a dozen jumps.
export const ACTION_JUMP = 1;
export const ACTION_DASH = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DASH_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'KeyX', 'ArrowDown', 'KeyS']);
const CONFIRM_KEYS = new Set(['Enter', 'Space', 'ArrowUp', 'KeyW']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(canvas, onClick) {
  let queued = 0;
  let heldJump = false;

  function press(action) {
    queued |= action;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (JUMP_KEYS.has(event.code)) {
      press(ACTION_JUMP);
      heldJump = true;
    }
    if (DASH_KEYS.has(event.code)) press(ACTION_DASH);
    if (CONFIRM_KEYS.has(event.code)) press(ACTION_CONFIRM);
    if (PAUSE_KEYS.has(event.code)) press(ACTION_PAUSE);
    if (event.code === 'KeyM') press(ACTION_MUTE);
    if (JUMP_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
  }

  function onKeyUp(event) {
    if (JUMP_KEYS.has(event.code)) heldJump = false;
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    if (onClick) onClick(x, y);
    press(ACTION_JUMP);
    press(ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    get jumpHeld() {
      return heldJump;
    },
  };
}

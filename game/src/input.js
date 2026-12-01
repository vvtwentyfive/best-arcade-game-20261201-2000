// Keyboard and pointer input for the lantern sub. Held keys give a steering vector the same
// frame they are pressed; the pointer steers the sub toward itself while it moves. One-shot
// presses (confirm/restart, pause, mute) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

/**
 * @param {HTMLElement} target the canvas: pointer position is reported in canvas pixels and
 *   converted to field coordinates by the caller through `toField`.
 * @param {(px: number, py: number) => {x: number, y: number}} toField
 */
export function createInput(target, toField) {
  const held = { left: false, right: false, up: false, down: false };
  let actions = 0;
  let pointer = null;
  let pointerFresh = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.left = false;
    held.right = false;
    held.up = false;
    held.down = false;
    pointer = null;
  });

  function trackPointer(event) {
    const rect = target.getBoundingClientRect();
    const scaleX = target.width / Math.max(1, rect.width);
    const scaleY = target.height / Math.max(1, rect.height);
    pointer = toField((event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY);
    pointerFresh = 1.2;
  }
  target.addEventListener('pointermove', trackPointer);
  target.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Steering vector: x and y each in [-1, 1], from held keys (keyboard wins over pointer). */
    axis() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      return { x, y, keyboard: x !== 0 || y !== 0 };
    },
    /** The pointer's field position while it is fresh (moved within the last 1.2 s), else null. */
    pointerTarget(dt) {
      if (pointerFresh > 0) pointerFresh = Math.max(0, pointerFresh - dt);
      return pointerFresh > 0 ? pointer : null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

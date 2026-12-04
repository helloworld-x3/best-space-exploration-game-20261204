// Keyboard and pointer input. Held keys give the ship its thrust and turn;
// one-shot presses (launch, survey, pause, restart, map labels) are queued
// as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. A click also surveys or docks when the
// pointer is over a body the ship can reach.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_INTERACT = 8;
export const ACTION_LABELS = 16;

const THRUST = new Set(['KeyW', 'ArrowUp']);
const LEFT = new Set(['KeyA', 'ArrowLeft']);
const RIGHT = new Set(['KeyD', 'ArrowRight']);
const BRAKE = new Set(['KeyS', 'ArrowDown']);
const CONFIRM = new Set(['Space', 'Enter']);
const INTERACT = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const LABELS = new Set(['KeyM']);

export function createInput(canvas) {
  const held = { thrust: false, left: false, right: false, brake: false };
  let actions = 0;
  let click = null; // { x, y } in canvas CSS pixels, consumed once

  function keyHeld(code) {
    return THRUST.has(code) || LEFT.has(code) || RIGHT.has(code) || BRAKE.has(code);
  }

  window.addEventListener('keydown', (event) => {
    if (THRUST.has(event.code)) held.thrust = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (BRAKE.has(event.code)) held.brake = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (INTERACT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_INTERACT;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (LABELS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_LABELS;
    } else return;
    // Only swallow keys the game uses; let the browser keep the rest.
    if (keyHeld(event.code) || CONFIRM.has(event.code) || event.code === 'Space') event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (THRUST.has(event.code)) held.thrust = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (BRAKE.has(event.code)) held.brake = false;
  });

  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    held.thrust = false;
    held.left = false;
    held.right = false;
    held.brake = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    // Only the main button launches or interacts; a right-click stays the browser's.
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The keys currently held down, for the ship's physics. */
    held() {
      return held;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click position (canvas CSS pixels), or null; consumed once. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}

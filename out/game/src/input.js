// Keyboard and pointer input. Held keys give the flipper states and the
// plunger charge; one-shot presses (start, pause, mute, nudge) are queued as
// bit flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. The mouse plays too: press the left or right
// half of the table to flip, hold Space (or press and hold the plunger lane)
// to charge the launch.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_NUDGE = 8;

const LEFT_KEYS = new Set(['KeyZ', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['Slash', 'ArrowRight']);
const PLUNGE_KEYS = new Set(['Space']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);
const NUDGE_KEYS = new Set(['ArrowUp', 'KeyN']);

export function createInput(target) {
  let left = false;
  let right = false;
  let plunge = false;
  let actions = 0;
  let pointerFlipper = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT_KEYS.has(event.code)) left = true;
    else if (RIGHT_KEYS.has(event.code)) right = true;
    else if (PLUNGE_KEYS.has(event.code)) plunge = true;
    else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (NUDGE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_NUDGE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) left = false;
    else if (RIGHT_KEYS.has(event.code)) right = false;
    else if (PLUNGE_KEYS.has(event.code)) plunge = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    plunge = false;
    pointerFlipper = null;
  });

  // Pointer: the half of the table pressed is the flipper held, and pressing
  // the plunger lane charges the launch. Any press also confirms (start).
  function half(event) {
    const rect = target.getBoundingClientRect();
    return (event.clientX - rect.left) / rect.width < 0.5 ? 'left' : 'right';
  }
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    pointerFlipper = half(event);
    if (pointerFlipper === 'left') left = true;
    else right = true;
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => {
    if (pointerFlipper === 'left') left = false;
    else if (pointerFlipper === 'right') right = false;
    pointerFlipper = null;
  });

  return {
    left() {
      return left;
    },
    right() {
      return right;
    },
    plunge() {
      return plunge;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

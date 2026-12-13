// Keyboard and mouse: held directions for walking, one-shot actions for
// menus, and clicks mapped back into canvas coordinates for buttons and
// click-to-walk pathfinding.

const DIRECTION_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

const ACTION_KEYS = {
  Space: 'confirm',
  Enter: 'confirm',
  KeyP: 'pause',
  Escape: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
  Digit1: 'level1',
  Digit2: 'level2',
  Digit3: 'level3',
};

export function createInput(canvas, viewWidth, viewHeight) {
  const held = { up: false, down: false, left: false, right: false };
  const queuedActions = [];
  const queuedClicks = [];

  window.addEventListener('keydown', (event) => {
    const direction = DIRECTION_KEYS[event.code];
    if (direction) {
      held[direction] = true;
      event.preventDefault();
      return;
    }
    const action = ACTION_KEYS[event.code];
    if (action && !event.repeat) {
      queuedActions.push(action);
      if (action === 'confirm' || action === 'pause') event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    const direction = DIRECTION_KEYS[event.code];
    if (direction) held[direction] = false;
  });

  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    queuedClicks.push({
      x: ((event.clientX - rect.left) / rect.width) * viewWidth,
      y: ((event.clientY - rect.top) / rect.height) * viewHeight,
    });
  });

  return {
    // Unit-ish walk vector from the keys currently held.
    walkVector() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 && y === 0) return null;
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    anyDirectionHeld() {
      return held.up || held.down || held.left || held.right;
    },
    takeActions() {
      return queuedActions.splice(0, queuedActions.length);
    },
    takeClicks() {
      return queuedClicks.splice(0, queuedClicks.length);
    },
  };
}

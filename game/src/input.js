// Keyboard and mouse, read as one snapshot a step: held directions, the mouse aim
// in world coordinates, and edge-triggered actions the world consumes once.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const KEY = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let mouseX = VIEW.width / 2;
  let mouseY = VIEW.height / 2;
  let mouseSeen = false;
  let clicked = false;
  let actions = 0;

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const code = codeOf(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (!event.repeat) pressed.add(code);
    down.add(code);
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => {
    down.delete(codeOf(event));
  });
  window.addEventListener('blur', () => {
    down.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    mouseSeen = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    mouseSeen = true;
    clicked = true;
    actions |= ACTION_CONFIRM;
  });

  function axis(neg, pos) {
    let value = 0;
    for (const code of KEY[neg]) if (down.has(code)) value -= 1;
    for (const code of KEY[pos]) if (down.has(code)) value += 1;
    return value;
  }

  function take(code) {
    if (!pressed.has(code)) return false;
    pressed.delete(code);
    return true;
  }

  /**
   * One step's controls. `camera` is the world position of the view's top-left
   * corner and `scale` the view's scale, so the mouse aim lands in the world.
   * Edge actions are consumed here: each is true at most once per press.
   */
  function snapshot(camera, player) {
    const swing = take('Space') || clicked;
    clicked = false;
    const aimX = mouseSeen
      ? camera.x + mouseX / camera.scale
      : player.x + Math.cos(player.angle) * 90;
    const aimY = mouseSeen
      ? camera.y + mouseY / camera.scale
      : player.y + Math.sin(player.angle) * 90;
    return {
      dx: axis('left', 'right'),
      dy: axis('up', 'down'),
      aimX,
      aimY,
      swing,
      interact: down.has('KeyE'),
      buildFire: take('Digit1'),
      buildTrap: take('Digit2'),
      lightTorch: take('Digit3'),
      eat: take('KeyQ'),
    };
  }

  function takeActions() {
    const value = actions;
    actions = 0;
    return value;
  }

  return { snapshot, takeActions };
}

// input.js — keyboard and mouse, one small surface for every mode.
// WASD/arrows thrust and drive, Space scans, mouse plots routes and
// presses the brass buttons the renderer registers each frame.

export function createInput(canvas, view) {
  const keys = new Set();
  const input = {
    keys,
    mouse: { x: 0, y: 0, down: false, clicked: null },
    pressed: new Set(),
    axis() {
      const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0)
        - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0)
        - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      return { x, y };
    },
    takePressed(key) {
      if (!input.pressed.has(key)) return false;
      input.pressed.delete(key);
      return true;
    },
    takeClick() {
      const click = input.mouse.clicked;
      input.mouse.clicked = null;
      return click;
    },
  };

  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * view.width,
      y: (event.clientY - rect.top) / rect.height * view.height,
    };
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!keys.has(key)) input.pressed.add(key === ' ' ? 'space' : key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', (event) => Object.assign(input.mouse, toView(event)));
  canvas.addEventListener('mousedown', (event) => {
    Object.assign(input.mouse, toView(event));
    input.mouse.down = true;
    input.mouse.clicked = { ...input.mouse };
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  return input;
}

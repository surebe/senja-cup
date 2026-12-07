// input.js — keyboard + mouse state, in logical canvas coordinates.
// The canvas is 1280x720 internally; mouse positions are scaled from the
// displayed size so clicks always map to the same pitch point.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: [], // keydown queue (drained once per frame: quick taps survive)
    released: [], // keyup queue (drained once per frame)
    mouseX: 640, mouseY: 360,
    mouseMovedAt: -10,
    clicked: null, // {x, y, at} consumed by main.js each frame
  };

  function keyName(e) {
    return e.key.toLowerCase();
  }

  window.addEventListener('keydown', (e) => {
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(keyName(e))) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.keys.add(keyName(e));
      input.pressed.push(keyName(e));
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyName(e));
    input.released.push(keyName(e));
  });
  window.addEventListener('blur', () => input.keys.clear());

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseMovedAt = performance.now() / 1000;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseMovedAt = performance.now() / 1000;
    input.clicked = { x: p.x, y: p.y, at: performance.now() / 1000 };
  });
  return input;
}

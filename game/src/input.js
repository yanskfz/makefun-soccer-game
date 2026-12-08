// Keyboard and mouse state for the one human player: WASD or the arrow keys to
// run, the mouse to aim, hold and release the mouse button to charge a shot,
// Space to pass, Shift to sprint, E to slide in for the ball.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, pressedAt: 0 };
  let passQueued = false;
  let slideQueued = false;
  let restartQueued = false;

  const keyName = (event) => event.key.length === 1 ? event.key.toLowerCase() : event.key;

  window.addEventListener('keydown', (event) => {
    const name = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(name);
    if (name === ' ') passQueued = true;
    if (name === 'e' || name === 'x') slideQueued = true;
    if (name === 'Enter') restartQueued = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => keys.clear());

  const toWorld = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  canvas.addEventListener('pointermove', (event) => {
    const point = toWorld(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toWorld(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    mouse.pressedAt = performance.now();
    restartQueued = true; // a click also serves as "play again" on the end screen
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    mouse,
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      const length = Math.hypot(x, y);
      return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length };
    },
    sprinting: () => keys.has('Shift'),
    takePass: () => { const was = passQueued; passQueued = false; return was; },
    takeSlide: () => { const was = slideQueued; slideQueued = false; return was; },
    takeRestart: () => { const was = restartQueued; restartQueued = false; return was; },
  };
}

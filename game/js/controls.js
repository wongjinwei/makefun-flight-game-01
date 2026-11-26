// controls.js — keyboard input. W/S work the throttle, A/D or the arrow
// keys roll and pitch, R restarts, P pauses, M mutes. Menu buttons are
// plain DOM buttons; this file owns the keyboard only.
export function createControls() {
  const keys = new Set();
  const pressed = new Set();
  let throttle = 0.6;

  function onKeyDown(e) {
    if (e.repeat) return;
    keys.add(e.code);
    pressed.add(e.code);
    // Keep the arrows and space from scrolling the page.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function update(dt) {
    if (keys.has('KeyW')) throttle = Math.min(1, throttle + 0.6 * dt);
    if (keys.has('KeyS')) throttle = Math.max(0, throttle - 0.6 * dt);
  }

  function roll() {
    const right = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;
    const left = keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0;
    return right - left;
  }

  function pitch() {
    const up = keys.has('ArrowUp') ? 1 : 0;
    const down = keys.has('ArrowDown') ? 1 : 0;
    return up - down;
  }

  // Edge-triggered: true once per key press; callers clear each frame.
  function wasPressed(code) {
    return pressed.has(code);
  }

  function endFrame() {
    pressed.clear();
  }

  function setThrottle(v) {
    throttle = Math.min(1, Math.max(0, v));
  }

  return {
    update,
    roll,
    pitch,
    wasPressed,
    endFrame,
    setThrottle,
    get throttle() {
      return throttle;
    },
  };
}

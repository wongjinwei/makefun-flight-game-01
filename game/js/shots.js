// shots.js — deterministic screenshot setups, driven by ?shot=cover|menu|
// landing|vista. Each shot names a mission, a fixed plane pose, a camera
// mode and whether the HUD shows. No input is needed: main.js applies the
// preset and renders it.
export function getShot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return SHOTS[shot] ? shot : null;
}

export const SHOTS = {
  // Cover: mid-flight chase view, a ring ahead left, the strip ahead
  // right, HUD lit. This is the first screenshot by name.
  cover: {
    missionId: 'ring-run',
    plane: { x: -160, y: 200, z: 1250, heading: -0.1, speed: 52, throttle: 0.65 },
    ringsPassed: 0,
    camera: 'chase',
    hud: true,
    menu: false,
    message: 'RING 1 OF 8',
  },
  // Menu: title screen over the strip, plane parked on the runway.
  menu: {
    missionId: 'ring-run',
    plane: { x: 0, y: 6, z: 760, heading: 0, speed: 0, throttle: 0 },
    ringsPassed: 0,
    camera: { mode: 'fixed', pos: [-15, 12, 820], lookAt: [0, 6, 760] },
    hud: false,
    menu: true,
    message: '',
  },
  // Landing: on final approach to the strip, rings already done.
  landing: {
    missionId: 'delivery',
    plane: { x: 0, y: 75, z: 880, heading: 0, speed: 42, throttle: 0.3 },
    ringsPassed: 5,
    camera: 'chase',
    hud: true,
    menu: false,
    message: 'LAND ON THE STRIP',
  },
  // Vista: wide canyon view, the plane small against the walls.
  vista: {
    missionId: 'ring-run',
    plane: { x: 0, y: 130, z: 200, heading: 0, speed: 50, throttle: 0.6 },
    ringsPassed: 0,
    camera: { mode: 'fixed', pos: [620, 380, 1150], lookAt: [0, 60, 0] },
    hud: false,
    menu: false,
    message: '',
  },
};

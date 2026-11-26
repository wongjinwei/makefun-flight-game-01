// physics.js — arcade flight model: throttle sets target speed, roll banks
// the plane into a turn, pitch climbs and dives, speed decides the stall.
// Fuel burns with throttle, terrain hits cost damage, and a gentle
// touchdown on the strip counts as a landing.
import * as THREE from 'three';

export function createFlightState(start) {
  return {
    pos: new THREE.Vector3(start.x, start.y, start.z),
    heading: start.heading ?? 0, // 0 flies toward -z; +heading turns right
    pitch: 0, // radians, + is nose up
    roll: 0, // radians, + is banked right
    speed: start.speed ?? 45, // m/s
    throttle: start.throttle ?? 0.6, // 0..1
    fuel: 100, // percent
    damage: 0, // percent; 100 is a crash
    verticalSpeed: 0,
    invulnerableUntil: 0,
    time: 0,
  };
}

const MAX_PITCH = 0.55; // about 31 degrees
const MAX_ROLL = 0.9; // about 52 degrees
const STALL_SPEED = 24;

export function updateFlight(state, input, dt, world, now) {
  const events = [];
  state.time += dt;

  // Throttle: W/S set it in controls; here it just drives target speed.
  state.throttle = Math.min(1, Math.max(0, input.throttle));
  const targetSpeed = 18 + state.throttle * 62;
  state.speed += (targetSpeed - state.speed) * Math.min(1, 0.45 * dt);

  // Roll and pitch ease toward the pilot's input.
  const rollTarget = input.roll * MAX_ROLL;
  const pitchTarget = input.pitch * MAX_PITCH;
  state.roll += (rollTarget - state.roll) * Math.min(1, 3.2 * dt);
  // Pitch authority fades near the stall.
  const authority = Math.min(1, Math.max(0.35, state.speed / 30));
  state.pitch += (pitchTarget * authority - state.pitch) * Math.min(1, 2.6 * dt);

  // Banked turn: heading follows the roll, faster when flying faster.
  // Full bank turns at about 0.66 rad/s, a 75 m radius at cruise.
  state.heading += Math.sin(state.roll) * 0.85 * (state.speed / 50) * dt;

  // Fly along the nose.
  const cp = Math.cos(state.pitch);
  const dir = new THREE.Vector3(
    Math.sin(state.heading) * cp,
    Math.sin(state.pitch),
    -Math.cos(state.heading) * cp
  );
  const prevY = state.pos.y;
  state.pos.addScaledVector(dir, state.speed * dt);
  // Stall sink: below stall speed the plane mushes down.
  if (state.speed < STALL_SPEED) {
    state.pos.y -= (STALL_SPEED - state.speed) * 0.55 * dt;
  }
  state.verticalSpeed = (state.pos.y - prevY) / Math.max(dt, 0.001);

  // Fuel: full throttle burns fastest, so throttle is a decision. At full
  // throttle the tank lasts about 140 seconds — shorter than the Time
  // Trial clock — so holding it open the whole sortie runs you dry.
  if (state.fuel > 0) {
    state.fuel -= (0.12 + state.throttle * 0.88) * 0.7 * dt;
    if (state.fuel <= 0) {
      state.fuel = 0;
      state.throttle = 0;
      events.push('fuel-empty');
    }
  }

  // Ground and the strip.
  const ground = world.heightAt(state.pos.x, state.pos.z);
  const rw = world.runway;
  const overStrip =
    Math.abs(state.pos.x - rw.x) < rw.width / 2 + 6 &&
    Math.abs(state.pos.z - rw.z) < rw.length / 2;
  const groundY = overStrip ? rw.y : ground;
  const clearance = state.pos.y - groundY;

  if (clearance <= 1.8) {
    const gentle = Math.abs(state.roll) < 0.35 && Math.abs(state.pitch) < 0.22
      && state.speed < 55 && state.verticalSpeed > -6;
    if (overStrip && gentle) {
      state.pos.y = rw.y + 1.8;
      events.push('landed');
    } else if (now >= state.invulnerableUntil) {
      state.damage += 25;
      state.pos.y = groundY + 1.8;
      state.pitch = Math.max(state.pitch, 0.18);
      state.speed *= 0.6;
      state.invulnerableUntil = now + 1.5;
      events.push(state.damage >= 100 ? 'crash' : 'hit');
    } else {
      state.pos.y = groundY + 1.8;
    }
  }

  // Stay inside the canyon.
  const LIM = 2050;
  state.pos.x = Math.min(LIM, Math.max(-LIM, state.pos.x));
  state.pos.z = Math.min(LIM, Math.max(-LIM, state.pos.z));
  if (state.pos.y > 420) state.pos.y = 420;

  return events;
}

export function applyToPlane(state, planeGroup, prop, dt) {
  planeGroup.position.copy(state.pos);
  // Yaw, then pitch, then roll — the order a pilot feels.
  planeGroup.rotation.set(0, 0, 0);
  planeGroup.rotateY(state.heading);
  planeGroup.rotateX(-state.pitch);
  planeGroup.rotateZ(-state.roll);
  // Propeller spins faster with throttle.
  prop.rotation.z -= (4 + state.throttle * 46) * dt;
}

export function altitudeAGL(state, world) {
  return state.pos.y - world.heightAt(state.pos.x, state.pos.z);
}

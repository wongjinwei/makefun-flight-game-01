// main.js — Canyon Courier bootstrap, game loop and state machine.
// States: menu -> playing -> paused / result. A ?shot= preset freezes a
// posed frame for screenshots instead of playing.
import * as THREE from 'three';
import { createTerrain } from './terrain.js';
import { createPlane } from './plane.js';
import { createFlightState, updateFlight, applyToPlane, altitudeAGL } from './physics.js';
import { createRings, resetRings, checkRingPass, ringsLeft } from './rings.js';
import { MISSIONS, missionById, createSortie, scoreFor, objectiveText, START_POS } from './missions.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { createControls } from './controls.js';
import { getShot, SHOTS } from './shots.js';

// ---------------------------------------------------------------- setup
const canvasWrap = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
canvasWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 9000);

const sunLight = new THREE.DirectionalLight(0xffd9a0, 1.6);
sunLight.position.set(-2600, 900, -4800);
scene.add(sunLight);
// Cool fill from behind the chase camera so the plane's shadow side reads.
const fillLight = new THREE.DirectionalLight(0xbfd4ff, 0.5);
fillLight.position.set(800, 500, 3000);
scene.add(fillLight);
scene.add(new THREE.HemisphereLight(0x8fb4d9, 0xb0703f, 0.85));

const world = createTerrain(scene);
const { group: planeGroup, prop } = createPlane();
scene.add(planeGroup);

const hudCanvas = document.getElementById('hud');
const hud = createHud(hudCanvas);
const audio = createAudio();
const controls = createControls();

// ---------------------------------------------------------------- state
let state = 'menu'; // menu | playing | paused | result
let flight = null;
let course = null;
let sortie = null;
let cameraMode = 'chase';
let fixedCam = null;
let hudVisible = true;
let shotMode = null;
let prevPos = new THREE.Vector3();
let camPos = new THREE.Vector3(-160, 210, 1270);

const $ = (id) => document.getElementById(id);
const menuEl = $('menu');
const resultEl = $('result');
const pauseEl = $('pause');
const resultTitle = $('result-title');
const resultStats = $('result-stats');
const resultNote = $('result-note');

function show(el, on) {
  el.classList.toggle('hidden', !on);
}

function startPose(x, z, heading, speed, throttle) {
  const y = world.heightAt(x, z) + 45;
  return { x, y, z, heading, speed, throttle };
}

function startMission(missionId) {
  const mission = missionById(missionId);
  sortie = createSortie(mission, world.heightAt);
  if (course) {
    scene.remove(course.group);
    for (const r of course.rings) {
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
    }
  }
  course = createRings(scene, sortie.points);
  resetRings(course);
  const pose = startPose(START_POS.x, START_POS.z, START_POS.heading, 45, 0.6);
  flight = createFlightState(pose);
  controls.setThrottle(0.6);
  sortie.startTime = performance.now();
  sortie.elapsed = 0;
  cameraMode = 'chase';
  fixedCam = null;
  hudVisible = true;
  show(menuEl, false);
  show(resultEl, false);
  show(pauseEl, false);
  state = 'playing';
  hud.flash(mission.name.toUpperCase() + ' — ' + objectiveText(sortie, mission.ringCount, 0).toUpperCase(), 2200);
  audio.start();
}

function endSortie(outcome, note) {
  if (state !== 'playing') return;
  state = 'result';
  sortie.outcome = outcome;
  sortie.outcomeNote = note;
  const timeLeft = sortie.mission.timeLimit > 0
    ? Math.max(0, sortie.mission.timeLimit - sortie.elapsed) : 0;
  sortie.score = scoreFor(sortie, timeLeft);
  const titles = {
    landed: 'LANDED — NICE ONE',
    crashed: 'CRASHED',
    'out-of-fuel': 'OUT OF FUEL',
    'time-up': 'TIME UP',
    complete: 'COURSE COMPLETE',
  };
  resultTitle.textContent = titles[outcome] ?? outcome.toUpperCase();
  resultStats.innerHTML =
    `<div>Mission <b>${sortie.mission.name}</b></div>` +
    `<div>Rings <b>${sortie.ringsPassed} / ${sortie.mission.ringCount}</b></div>` +
    `<div>Time <b>${Math.round(sortie.elapsed)}s</b></div>` +
    `<div>Damage <b>${Math.round(flight.damage)}%</b></div>` +
    `<div>Fuel left <b>${Math.round(flight.fuel)}%</b></div>` +
    `<div class="score">SCORE <b>${sortie.score}</b></div>`;
  resultNote.textContent = note;
  show(resultEl, true);
  if (outcome === 'landed' || outcome === 'complete') audio.thud();
  if (outcome === 'crashed') audio.crash();
}

// Chase camera: behind and above the plane, smoothed so it never fights
// the pilot; looks ahead down the nose.
function updateChaseCamera(dt) {
  const cp = Math.cos(flight.pitch);
  const fwd = new THREE.Vector3(
    Math.sin(flight.heading) * cp,
    Math.sin(flight.pitch),
    -Math.cos(flight.heading) * cp
  );
  const want = new THREE.Vector3().copy(flight.pos).addScaledVector(fwd, -17);
  want.y += 5.2;
  const k = 1 - Math.exp(-5.5 * dt);
  camPos.lerp(want, k);
  camera.position.copy(camPos);
  const look = new THREE.Vector3().copy(flight.pos).addScaledVector(fwd, 34);
  look.y += 1.5;
  camera.lookAt(look);
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let ringPulse = 0;

function hudSnapshot() {
  const headingDeg = ((flight.heading * 180) / Math.PI % 360 + 360) % 360;
  const timeLeft = sortie.mission.timeLimit > 0
    ? Math.max(0, sortie.mission.timeLimit - sortie.elapsed) : 0;
  return {
    alt: altitudeAGL(flight, world),
    speed: flight.speed,
    headingDeg,
    fuel: flight.fuel,
    damage: flight.damage,
    ringsPassed: sortie.ringsPassed,
    ringsTotal: sortie.mission.ringCount,
    objective: objectiveText(sortie, ringsLeft(course), timeLeft),
    roll: flight.roll,
    pitch: flight.pitch,
  };
}

function stepPlaying(dt, now) {
  controls.update(dt);
  const input = {
    roll: controls.roll(),
    pitch: controls.pitch(),
    throttle: controls.throttle,
  };
  prevPos.copy(flight.pos);
  const events = updateFlight(flight, input, dt, world, now / 1000);
  sortie.elapsed = (now - sortie.startTime) / 1000;

  for (const ev of events) {
    if (ev === 'hit') {
      hud.flash('TERRAIN HIT — 25% DAMAGE');
      audio.thud();
    } else if (ev === 'crash') {
      endSortie('crashed', 'The canyon wins this time. Mind the walls, mind the fuel.');
      return;
    } else if (ev === 'landed') {
      if (sortie.mission.needLanding && sortie.ringsPassed < sortie.mission.ringCount) {
        endSortie('landed', 'Down safe — but the delivery rings were not all flown. Fly them first.');
      } else {
        endSortie('landed', 'Wheels on the strip. The courier delivers.');
      }
      return;
    } else if (ev === 'fuel-empty') {
      hud.flash('OUT OF FUEL — GLIDE AND LAND');
    }
  }

  const passed = checkRingPass(course, flight.pos, prevPos);
  if (passed) {
    sortie.ringsPassed += 1;
    audio.chime();
    hud.flash(`RING ${sortie.ringsPassed} OF ${sortie.mission.ringCount}`);
    if (sortie.ringsPassed >= sortie.mission.ringCount) {
      if (sortie.mission.needLanding) {
        hud.flash('ALL RINGS — LAND ON THE STRIP');
      } else {
        endSortie('complete', 'Every ring threaded. Clean flying.');
        return;
      }
    }
  }

  if (sortie.mission.timeLimit > 0) {
    const timeLeft = sortie.mission.timeLimit - sortie.elapsed;
    if (timeLeft <= 0) {
      endSortie('time-up', `The clock beat you with ${sortie.ringsPassed} of ${sortie.mission.ringCount} rings flown.`);
      return;
    }
  }

  if (flight.fuel <= 0 && flight.speed < 20 && altitudeAGL(flight, world) < 4) {
    endSortie('out-of-fuel', 'She glided down with dry tanks. Next time, mind the throttle.');
    return;
  }

  audio.update(flight.throttle, flight.speed, true);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const now = performance.now();
  ringPulse += dt;

  if (state === 'playing') {
    stepPlaying(dt, now);
    if (state === 'playing') {
      applyToPlane(flight, planeGroup, prop, dt);
      if (cameraMode === 'chase') updateChaseCamera(dt);
    }
  } else if (state === 'menu' || state === 'result' || state === 'paused') {
    // Idle motion: the propeller idles and the next ring breathes.
    if (flight) {
      prop.rotation.z -= (shotMode ? 2.5 : 1.2) * dt;
      planeGroup.position.copy(flight.pos);
      planeGroup.rotation.set(0, flight.heading, 0);
      planeGroup.rotateX(-flight.pitch);
      planeGroup.rotateZ(-flight.roll);
    }
    if (cameraMode === 'chase' && flight) updateChaseCamera(dt);
    if (fixedCam) {
      camera.position.set(...fixedCam.pos);
      camera.lookAt(new THREE.Vector3(...fixedCam.lookAt));
    }
    audio.update(0, 0, false);
  }

  // Next-ring pulse so the course reads from far away.
  if (course && course.rings[course.nextIndex]) {
    const r = course.rings[course.nextIndex];
    const s = 1 + 0.08 * Math.sin(ringPulse * 3);
    r.mesh.scale.setScalar(s);
  }

  if (hudVisible && flight && sortie) hud.draw(hudSnapshot());
  else hud.clear();

  // Global keys.
  if (controls.wasPressed('KeyP') && (state === 'playing' || state === 'paused')) {
    if (state === 'playing') {
      state = 'paused';
      show(pauseEl, true);
    } else {
      state = 'playing';
      show(pauseEl, false);
      clock.getDelta();
    }
  }
  if (controls.wasPressed('KeyM')) {
    audio.setMuted(!audio.isMuted());
    hud.flash(audio.isMuted() ? 'SOUND OFF' : 'SOUND ON', 900);
  }
  if (controls.wasPressed('KeyR') && (state === 'playing' || state === 'result' || state === 'paused')) {
    startMission(sortie.mission.id);
  }
  controls.endFrame();

  debugTitle();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- menu
function buildMenu() {
  const list = $('mission-list');
  for (const m of MISSIONS) {
    const btn = document.createElement('button');
    btn.className = 'mission-btn';
    btn.innerHTML = `<b>${m.name}</b><span>${m.blurb}</span>`;
    btn.addEventListener('click', () => {
      audio.click();
      startMission(m.id);
    });
    list.appendChild(btn);
  }
  $('again-btn').addEventListener('click', () => {
    audio.click();
    startMission(sortie.mission.id);
  });
  $('menu-btn').addEventListener('click', () => {
    audio.click();
    state = 'menu';
    show(resultEl, false);
    menuEl.classList.remove('shot-left');
    show(menuEl, true);
    applyMenuPose();
  });
  $('resume-btn').addEventListener('click', () => {
    state = 'playing';
    show(pauseEl, false);
    clock.getDelta();
  });
  $('mute-btn').addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    $('mute-btn').textContent = audio.isMuted() ? 'Sound: off (M)' : 'Sound: on (M)';
  });
}

// Parked on the strip behind the menu, so the title sits over the game.
function applyMenuPose() {
  const mission = missionById('ring-run');
  sortie = createSortie(mission, world.heightAt);
  if (course) scene.remove(course.group);
  course = createRings(scene, sortie.points);
  resetRings(course);
  const pose = { x: 0, y: world.runway.y + 1.8, z: 760, heading: 0, speed: 0, throttle: 0 };
  flight = createFlightState(pose);
  flight.pos.y = world.runway.y + 1.8;
  cameraMode = 'fixed';
  fixedCam = { pos: [-15, 12, 820], lookAt: [0, 6, 760] };
  hudVisible = false;
}

// ---------------------------------------------------------------- shots
function applyShot(name) {
  const preset = SHOTS[name];
  shotMode = name;
  const mission = missionById(preset.missionId);
  sortie = createSortie(mission, world.heightAt);
  if (course) scene.remove(course.group);
  course = createRings(scene, sortie.points);
  resetRings(course);
  // Mark the rings the preset says are already flown.
  for (let i = 0; i < preset.ringsPassed; i++) {
    const r = course.rings[i];
    if (!r) break;
    r.passed = true;
    r.mesh.material.color.setHex(0x37d67a);
    r.mesh.material.opacity = 0.35;
    r.beacon.material.color.setHex(0x37d67a);
  }
  course.nextIndex = Math.min(preset.ringsPassed, course.rings.length);
  highlightNextRing();
  const p = preset.plane;
  flight = createFlightState({ x: p.x, y: p.y, z: p.z, heading: p.heading, speed: p.speed, throttle: p.throttle });
  applyToPlane(flight, planeGroup, prop, 0);
  sortie.startTime = performance.now();
  sortie.elapsed = 0;
  sortie.ringsPassed = preset.ringsPassed;
  hudVisible = preset.hud;
  if (preset.camera === 'chase') {
    cameraMode = 'chase';
    fixedCam = null;
    camPos.copy(flight.pos).add(new THREE.Vector3(-Math.sin(p.heading) * -17, 5.2, Math.cos(p.heading) * 17));
    updateChaseCamera(1);
  } else {
    cameraMode = 'fixed';
    fixedCam = preset.camera;
    camera.position.set(...fixedCam.pos);
    camera.lookAt(new THREE.Vector3(...fixedCam.lookAt));
  }
  if (preset.message) hud.flash(preset.message, 60000);
  menuEl.classList.toggle('shot-left', name === 'menu');
  show(menuEl, preset.menu);
  state = preset.menu ? 'menu' : 'paused';
  document.body.setAttribute('data-shot', name);
}

function highlightNextRing() {
  for (const r of course.rings) {
    if (r.passed) continue;
    const isNext = r.index === course.nextIndex;
    r.mesh.material.color.setHex(isNext ? 0xffd94d : 0x8a6d1f);
    r.mesh.material.opacity = isNext ? 0.95 : 0.5;
    r.beacon.material.color.setHex(isNext ? 0xffd94d : 0x8a6d1f);
  }
}

// ---------------------------------------------------------------- boot
const DEBUG = new URLSearchParams(window.location.search).has('debug');
function debugTitle() {
  if (!DEBUG || !flight) return;
  const p = flight.pos;
  const c = camera.position;
  document.title = `plane ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} | cam ${c.x.toFixed(1)},${c.y.toFixed(1)},${c.z.toFixed(1)} | state ${state} | planeInScene ${planeGroup.parent === scene} visible ${planeGroup.visible}`;
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  hudCanvas.width = window.innerWidth;
  hudCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);

buildMenu();
applyMenuPose();
resize();

const shot = getShot();
if (shot) {
  applyShot(shot);
} else {
  state = 'menu';
  show(menuEl, true);
}

// Clear the HUD canvas so a hidden HUD leaves no stale frame.
hud.clear();
animate();

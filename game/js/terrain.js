// terrain.js — procedural desert canyon: heightfield, river valley, mesas,
// the landing strip, sunset sky. Everything is seeded, so the canyon is
// the same on every load.
import * as THREE from 'three';

export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORLD = 4200; // terrain spans -2100..2100 on x and z
const RUNWAY = { x: 0, z: 640, y: 4, length: 380, width: 34, heading: 0 };

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// The river meanders down the middle of the canyon, along x.
export function riverZ(x) {
  return 260 * Math.sin(x * 0.00055) + 90 * Math.sin(x * 0.0016 + 1.7);
}

// Mesa plateaus, placed once from the seed.
const MESAS = [];
{
  const rng = makeRng(20261126);
  for (let i = 0; i < 12; i++) {
    const mx = -1800 + rng() * 3600;
    const mz = -1800 + rng() * 3600;
    // Keep mesas clear of the river valley and the runway.
    if (Math.abs(mz - riverZ(mx)) < 420) continue;
    if (Math.abs(mx - RUNWAY.x) < 260 && Math.abs(mz - RUNWAY.z) < 420) continue;
    MESAS.push({ x: mx, z: mz, r: 130 + rng() * 160, h: 30 + rng() * 55 });
  }
}

export function heightAt(x, z) {
  const d = Math.abs(z - riverZ(x));
  // Valley floor near the river, canyon walls rising away from it.
  let h = 2 + 150 * smoothstep(140, 1300, d);
  // Rolling desert noise, stronger on the walls.
  h += (6 + 14 * smoothstep(140, 900, d)) * Math.sin(x * 0.0041 + 1.3) * Math.cos(z * 0.0033 + 0.6);
  h += 5 * Math.sin(x * 0.011 + 4.0) * Math.sin(z * 0.009 + 2.2);
  // Flat-topped mesas.
  for (const m of MESAS) {
    const r = Math.hypot(x - m.x, z - m.z);
    h += m.h * (1 - smoothstep(m.r * 0.55, m.r, r));
  }
  // Flatten the ground under the runway strip.
  const rx = Math.abs(x - RUNWAY.x);
  const rz = Math.abs(z - RUNWAY.z);
  const flat = (1 - smoothstep(RUNWAY.width * 0.9, RUNWAY.width * 2.2, rx))
    * (1 - smoothstep(RUNWAY.length * 0.55, RUNWAY.length * 0.8, rz));
  return h * (1 - flat) + RUNWAY.y * flat;
}

function groundColor(h, d, rngJitter) {
  // Valley floor: pale sand with a green tint near the river.
  // Walls: warm rock bands. High ground: darker caprock.
  const c = new THREE.Color();
  if (h < 7) {
    c.setHex(0xc9a86a);
    if (d < 130) c.lerp(new THREE.Color(0x8a9a5b), 0.45);
  } else if (h < 45) {
    c.setHex(0xb5763f);
  } else if (h < 95) {
    c.setHex(0x9c5a33);
  } else {
    c.setHex(0x7a4630);
  }
  const j = (rngJitter - 0.5) * 0.1;
  c.offsetHSL(0, 0, j);
  return c;
}

export function createTerrain(scene) {
  const rng = makeRng(777);
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, 170, 170);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const c = groundColor(h, Math.abs(z - riverZ(x)), rng());
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })
  );
  ground.name = 'canyon-ground';
  scene.add(ground);

  // River ribbon following the valley.
  const riverPts = [];
  const riverIdx = [];
  const N = 80;
  for (let i = 0; i <= N; i++) {
    const x = -2000 + (4000 * i) / N;
    const z = riverZ(x);
    riverPts.push(x, 1.6, z - 26, x, 1.6, z + 26);
    if (i < N) {
      const a = i * 2;
      riverIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(riverPts, 3));
  riverGeo.setIndex(riverIdx);
  riverGeo.computeVertexNormals();
  const river = new THREE.Mesh(
    riverGeo,
    new THREE.MeshStandardMaterial({ color: 0x2e6f8e, roughness: 0.25, metalness: 0.1 })
  );
  river.name = 'river';
  scene.add(river);

  // Runway strip: dark asphalt, white centre dashes and threshold bars.
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.width, RUNWAY.length),
    new THREE.MeshStandardMaterial({ color: 0x33363b, roughness: 0.9 })
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, RUNWAY.y + 0.15, RUNWAY.z);
  strip.name = 'runway-strip';
  scene.add(strip);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f2e8 });
  for (let i = 0; i < 9; i++) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 14), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, RUNWAY.y + 0.3, RUNWAY.z - RUNWAY.length / 2 + 24 + i * 40);
    scene.add(dash);
  }
  for (const dz of [-RUNWAY.length / 2 + 10, RUNWAY.length / 2 - 10]) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(RUNWAY.width - 6, 4), dashMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(RUNWAY.x, RUNWAY.y + 0.3, RUNWAY.z + dz);
    scene.add(bar);
  }

  // Windsock beside the strip.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 9, 8),
    new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.6 })
  );
  pole.position.set(RUNWAY.x + RUNWAY.width / 2 + 10, RUNWAY.y + 4.5, RUNWAY.z - 120);
  scene.add(pole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 7, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xe86a2c, roughness: 0.7, side: THREE.DoubleSide })
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(RUNWAY.x + RUNWAY.width / 2 + 14, RUNWAY.y + 8.4, RUNWAY.z - 120);
  sock.name = 'windsock';
  scene.add(sock);

  // Sunset sky dome: warm horizon, deep blue zenith.
  const skyGeo = new THREE.SphereGeometry(6000, 24, 14);
  const skyPos = skyGeo.attributes.position;
  const skyColors = new Float32Array(skyPos.count * 3);
  const top = new THREE.Color(0x2c4a6e);
  const mid = new THREE.Color(0xe88a4e);
  const low = new THREE.Color(0xffb36b);
  for (let i = 0; i < skyPos.count; i++) {
    const y = skyPos.getY(i) / 6000;
    const c = y > 0.25 ? top.clone().lerp(mid, 1 - (y - 0.25) / 0.75)
      : mid.clone().lerp(low, 1 - y / 0.25);
    skyColors[i * 3] = c.r;
    skyColors[i * 3 + 1] = c.g;
    skyColors[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })
  );
  sky.name = 'sunset-sky';
  scene.add(sky);

  // Low sun disc.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(180, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false })
  );
  sun.position.set(-2600, 700, -4800);
  sun.lookAt(0, 200, 0);
  sun.name = 'sun-disc';
  scene.add(sun);

  // A few drifting cloud puffs.
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfff2e0, transparent: true, opacity: 0.85, fog: false });
  const cloudRng = makeRng(4242);
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(40 + cloudRng() * 50, 10, 8), cloudMat);
      puff.position.set((j - 1) * 70 + cloudRng() * 30, cloudRng() * 12, cloudRng() * 30);
      puff.scale.y = 0.35;
      cloud.add(puff);
    }
    cloud.position.set(-2800 + cloudRng() * 5600, 480 + cloudRng() * 260, -2600 + cloudRng() * 3600);
    cloud.name = 'cloud-' + i;
    scene.add(cloud);
  }

  // Warm haze.
  scene.fog = new THREE.Fog(0xe8a06a, 500, 3400);

  return { heightAt, riverZ, runway: RUNWAY, world: WORLD };
}

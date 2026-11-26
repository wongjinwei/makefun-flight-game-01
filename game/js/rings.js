// rings.js — glowing target rings, placed along a winding course through
// the canyon. Fly through the lit ring; it turns green and the next one
// lights up. Passing a ring is a distance check against its centre plane.
import * as THREE from 'three';

const RING_RADIUS = 13;

export function createRings(scene, points) {
  const group = new THREE.Group();
  group.name = 'rings';
  const rings = points.map((p, i) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(RING_RADIUS, 1.1, 12, 40),
      new THREE.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: 0.55 })
    );
    mesh.position.set(p.x, p.y, p.z);
    // Rings face along the course: look at the next point.
    const next = points[Math.min(i + 1, points.length - 1)];
    mesh.lookAt(next.x, next.y, next.z);
    mesh.name = 'ring-' + i;
    group.add(mesh);
    // A small beacon light above each ring so it reads from far away.
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc23d })
    );
    beacon.position.set(p.x, p.y + RING_RADIUS + 4, p.z);
    group.add(beacon);
    return { mesh, beacon, pos: new THREE.Vector3(p.x, p.y, p.z), passed: false, index: i };
  });
  scene.add(group);
  return { group, rings, nextIndex: 0 };
}

export function resetRings(course) {
  for (const r of course.rings) {
    r.passed = false;
    r.mesh.material.color.setHex(0xffc23d);
    r.mesh.material.opacity = 0.55;
    r.beacon.material.color.setHex(0xffc23d);
  }
  course.nextIndex = 0;
  highlightNext(course);
}

export function highlightNext(course) {
  for (const r of course.rings) {
    if (r.passed) continue;
    const isNext = r.index === course.nextIndex;
    r.mesh.material.color.setHex(isNext ? 0xffd94d : 0x8a6d1f);
    r.mesh.material.opacity = isNext ? 0.95 : 0.5;
    r.beacon.material.color.setHex(isNext ? 0xffd94d : 0x8a6d1f);
  }
}

// Returns the ring just passed, or null. A pass counts when the plane is
// close to the ring's centre while crossing its plane.
export function checkRingPass(course, planePos, prevPos) {
  const ring = course.rings[course.nextIndex];
  if (!ring) return null;
  const toPrev = new THREE.Vector3().subVectors(prevPos, ring.pos);
  const toNow = new THREE.Vector3().subVectors(planePos, ring.pos);
  const axis = new THREE.Vector3();
  ring.mesh.getWorldDirection(axis); // torus faces +z out of its plane
  const crossed = Math.sign(toPrev.dot(axis)) !== Math.sign(toNow.dot(axis));
  const dist = planePos.distanceTo(ring.pos);
  if (crossed && dist < RING_RADIUS * 0.95) {
    ring.passed = true;
    ring.mesh.material.color.setHex(0x37d67a);
    ring.mesh.material.opacity = 0.35;
    ring.beacon.material.color.setHex(0x37d67a);
    course.nextIndex += 1;
    highlightNext(course);
    return ring;
  }
  return null;
}

export function ringsLeft(course) {
  return course.rings.length - course.nextIndex;
}

// A chained course down the canyon, anchored to the sortie start: the
// first ring sits 400 m straight ahead of the start, so the player lines
// up on it at once, and each next ring steps south with a bounded lateral
// turn, so the course snakes but never demands a snap turn. Height
// follows the terrain so every ring clears the ground.
export function coursePoints(count, seedOffset, heightAt, start) {
  const sx = start ? start.x : -150;
  const sz = start ? start.z : 1000;
  const step = 2100 / Math.max(1, count - 1); // course spans 2100 m south
  const pts = [];
  let x = sx;
  let z = sz - 400;
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      x += step * 0.9 * Math.sin(i * 1.35 + seedOffset);
      z -= step;
      x = Math.max(-950, Math.min(950, x));
    }
    const ground = heightAt ? heightAt(x, z) : 0;
    const y = ground + 48 + 12 * Math.sin(i * 1.7 + seedOffset * 2);
    pts.push({ x, y, z });
  }
  return pts;
}

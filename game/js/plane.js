// plane.js — the bush plane, built from three.js primitives: fuselage,
// high wing with struts, tail, spinning propeller, nav lights. No model
// files, no textures: the aircraft is assembled, not drawn.
import * as THREE from 'three';

export function createPlane() {
  const group = new THREE.Group();
  group.name = 'bush-plane';

  const paint = new THREE.MeshStandardMaterial({ color: 0xd94f30, roughness: 0.5, metalness: 0.15 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf2e8d5, roughness: 0.55, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.15, metalness: 0.4 });

  // Fuselage: a tapered cylinder pointing forward (-z is forward here,
  // matching the flight model: heading 0 flies toward -z).
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 6.4, 12), paint);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(0, 0, 0);
  group.add(fuselage);

  // Nose cone and engine cowling.
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.1, 12), cream);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, -3.6);
  group.add(nose);

  // Cockpit windows.
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 1.9), glass);
  canopy.position.set(0, 0.75, -0.9);
  group.add(canopy);

  // High wing.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 1.9), cream);
  wing.position.set(0, 1.05, -0.4);
  group.add(wing);
  // Wing struts.
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 6), dark);
    strut.position.set(s * 2.6, 0.35, -0.4);
    strut.rotation.z = s * 0.5;
    group.add(strut);
  }
  // Wingtip nav lights: red left, green right.
  const navL = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a })
  );
  navL.position.set(-5.75, 1.05, -0.4);
  group.add(navL);
  const navR = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x2aff66 })
  );
  navR.position.set(5.75, 1.05, -0.4);
  group.add(navR);

  // Tail: horizontal stabiliser and fin.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 1.1), cream);
  tailplane.position.set(0, 0.35, 3.0);
  group.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.7, 1.3), paint);
  fin.position.set(0, 0.9, 3.0);
  group.add(fin);

  // Fixed landing gear with chunky bush wheels.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    leg.position.set(s * 1.1, -0.9, -0.8);
    leg.rotation.z = s * 0.35;
    group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 1.35, -1.35, -0.8);
    group.add(wheel);
  }

  // Propeller: hub plus two blades; spins with throttle.
  const prop = new THREE.Group();
  prop.position.set(0, 0, -4.25);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 10), dark);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  for (const a of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.4, 0.1), dark);
    blade.rotation.z = a;
    blade.position.set(0, 0, -0.1);
    prop.add(blade);
  }
  // Faint prop disc so the spin reads at speed.
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 24),
    new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.13, side: THREE.DoubleSide })
  );
  disc.position.set(0, 0, -0.25);
  prop.add(disc);
  group.add(prop);

  // Tail position light.
  const tailLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  tailLight.position.set(0, 0.4, 3.55);
  group.add(tailLight);

  return { group, prop };
}

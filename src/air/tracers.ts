import * as THREE from "three";

interface Spot {
  x: number;
  y: number;
  z: number;
}
/** `x` east, `y` north and `z` from the sea up, and how fast it goes that way. */
interface Shot extends Spot {
  vx: number;
  vy: number;
  vz: number;
  t: number;
}
const MOST = 48,
  LASTS = 1.1,
  LONG = 16,
  THICK = 0.06,
  EVERY = 0.05;
const SPEED = 900;
/** The bright lines of a burst in the air. */
export const tracers = (scene: THREE.Scene) => {
  const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(LONG, THICK, THICK),
      new THREE.MeshBasicMaterial({ color: 0xffa632, toneMapped: false }),
      MOST,
    ),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    spin = new THREE.Quaternion(),
    one = new THREE.Vector3(1, 1, 1),
    ahead = new THREE.Vector3(1, 0, 0);
  Object.assign(mesh, { frustumCulled: false, count: 0, name: "tracers", renderOrder: 13 });
  scene.add(mesh);
  let shots: Shot[] = [],
    next = 0;
  return {
    /** One more leaves `from` for `to`, which moves with this speed itself; as many a second as a gun of a fighter shows. */
    fires: (from: Spot, to: Spot, { vx, vy, up }: { vx: number; vy: number; up: number }, t: number): void => {
      if (t < next) return;
      next = t + EVERY;
      const dx = to.x - from.x,
        dy = to.y - from.y,
        dz = to.z - from.z,
        far = Math.hypot(dx, dy, dz) || 1,
        v = SPEED / far;
      shots = [...shots, { ...from, vx: vx + dx * v, vy: vy + dy * v, vz: up + dz * v, t }].slice(-MOST);
    },
    step: (t: number): void => {
      if (!shots.length && !mesh.count) return;
      shots = shots.filter((s) => t - s.t < LASTS);
      shots.forEach((s, k) => {
        const age = t - s.t;
        mesh.setMatrixAt(
          k,
          place.compose(
            at.set(s.x + s.vx * age, s.z + s.vz * age, -(s.y + s.vy * age)),
            spin.setFromUnitVectors(ahead, way.set(s.vx, s.vz, -s.vy).normalize()),
            one,
          ),
        );
      });
      mesh.count = shots.length;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
};

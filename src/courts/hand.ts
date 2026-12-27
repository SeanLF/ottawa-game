import * as THREE from "three";
import type { Swing } from "./rally";

interface Pose {
  at: THREE.Vector3;
  axis: THREE.Vector3;
  face: THREE.Vector3;
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
  pose = (at: THREE.Vector3, axis: THREE.Vector3, face: THREE.Vector3): Pose => ({
    at,
    axis: axis.normalize(),
    face: face.addScaledVector(axis, -face.dot(axis)).normalize(),
  });
const REST = pose(v(0.24, -0.56, -0.52), v(0.2, 0.66, -0.72), v(-0.45, 0.5, 0.75)),
  MEETS = 0.45,
  AFTER = 0.34;
const FORE: [number, Pose][] = [
  [0, REST],
  [0.2, pose(v(0.5, -0.24, -0.22), v(0.82, 0.5, 0.05), v(0, 0, 1))],
  [MEETS, pose(v(0.3, -0.3, -0.62), v(0.88, 0.05, -0.42), v(-0.35, 0.05, 1))],
  [0.72, pose(v(-0.12, -0.06, -0.62), v(-0.5, 0.72, -0.4), v(0.75, 0.1, 0.5))],
  [1, REST],
];
const BACK: [number, Pose][] = [
  [0, REST],
  [0.2, pose(v(-0.24, -0.26, -0.34), v(-0.85, 0.45, 0.05), v(0, 0, 1))],
  [MEETS, pose(v(-0.1, -0.3, -0.6), v(-0.9, 0.05, -0.4), v(0.35, 0.05, 1))],
  [0.72, pose(v(0.42, -0.08, -0.55), v(0.6, 0.72, -0.3), v(-0.6, 0.1, 0.6))],
  [1, REST],
];
/** The racket of the person at the keys, in the lower right of the view. A swing meets the ball at the moment it was told. */
export const hand = (scene: THREE.Scene, shapes: Record<string, THREE.BufferGeometry>, look: THREE.Material) => {
  const mesh = new THREE.Mesh(shapes.tennis, look),
    at = v(0, 0, 0),
    axis = v(0, 0, 0),
    face = v(0, 0, 0),
    side = v(0, 0, 0),
    basis = new THREE.Matrix4(),
    turn = new THREE.Quaternion();
  let how: Swing | null = null,
    since = 0,
    meets = 0,
    bob = 0;
  Object.assign(mesh, { name: "my racket", visible: false, frustumCulled: false });
  scene.add(mesh);
  return {
    take: (sport: string): void => {
      mesh.geometry = shapes[sport];
      how = null;
    },
    busy: (): boolean => how !== null && since < meets,
    swing: (next: Swing, soon: number): void => {
      how = next;
      since = 0;
      meets = Math.max(0.1, soon);
    },
    step: (camera: THREE.Camera, dt: number, on: boolean, fast: number): void => {
      mesh.visible = on;
      if (!on) return;
      since += dt;
      bob += dt * Math.min(9, 3 + fast * 2.2);
      const u = how ? (since < meets ? (MEETS * since) / meets : MEETS + ((1 - MEETS) * (since - meets)) / AFTER) : 1,
        rows = how === "backhand" ? BACK : FORE;
      if (u >= 1) how = null;
      const k = Math.max(
          1,
          rows.findIndex(([t]) => t >= Math.min(1, u)),
        ),
        [t0, a] = rows[k - 1],
        [t1, b] = rows[k],
        raw = (Math.min(1, u) - t0) / (t1 - t0),
        t = raw * raw * (3 - 2 * raw),
        still = how ? 0 : Math.min(1, fast / 2);
      at.copy(a.at)
        .lerp(b.at, t)
        .add(side.set(Math.sin(bob) * 0.012 * still, -Math.abs(Math.cos(bob)) * 0.014 * still, 0));
      axis.copy(a.axis).lerp(b.axis, t).normalize();
      face.copy(a.face).lerp(b.face, t).addScaledVector(axis, -face.dot(axis)).normalize();
      mesh.position.copy(at).applyMatrix4(camera.matrixWorld);
      mesh.quaternion
        .copy(camera.quaternion)
        .multiply(turn.setFromRotationMatrix(basis.makeBasis(side.crossVectors(axis, face), axis, face)));
    },
  };
};

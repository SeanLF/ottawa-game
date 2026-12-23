import * as THREE from 'three/webgpu';
import { ROW } from '../core/people.js';
import { RAGDOLL_POINTS as P } from '../vendor/slop/ragdoll.js';

const HOLDS = [14, 18, 2, 4, 5, 7, 11, 8, 12, 9, 13, 15, 19, 16, 20, 17, 21];
const CROWN = 0.1;
const [HIPS, CHEST] = [0, 1];
const LIMBS = [
  { bones: [4, 5, 22, 23], from: P.NECK, to: P.HEAD, after: CHEST },
  { bones: [7], from: P.SHOULDER_L, to: P.ELBOW_L, after: CHEST },
  { bones: [8, 9], from: P.ELBOW_L, to: P.WRIST_L, after: 3 },
  { bones: [11], from: P.SHOULDER_R, to: P.ELBOW_R, after: CHEST },
  { bones: [12, 13], from: P.ELBOW_R, to: P.WRIST_R, after: 5 },
  { bones: [14], from: P.HIP_L, to: P.KNEE_L, after: HIPS },
  { bones: [15], from: P.KNEE_L, to: P.ANKLE_L, after: 7 },
  { bones: [16, 17], from: P.ANKLE_L, to: P.TOE_L, after: 8 },
  { bones: [18], from: P.HIP_R, to: P.KNEE_R, after: HIPS },
  { bones: [19], from: P.KNEE_R, to: P.ANKLE_R, after: 10 },
  { bones: [20, 21], from: P.ANKLE_R, to: P.TOE_R, after: 11 },
];
const [side, up, front, here, there] = Array.from({ length: 5 }, () => new THREE.Vector3());
const basis = new THREE.Matrix4();
const [turn, inverse] = [new THREE.Quaternion(), new THREE.Quaternion()];

function standing({ joints }) {
  const out = HOLDS.map((bone) => new THREE.Vector3().fromArray(joints, bone * 3));
  out[P.HEAD].y += CROWN;
  return out;
}

export function placed(data, row, person) {
  return standing(person).map((point, i) => {
    const o = (row * ROW + HOLDS[i] * 2) * 4;
    return point.applyQuaternion(turn.fromArray(data, o)).add(here.fromArray(data, o + 4));
  });
}

function trunk(out, points, low, high) {
  up.subVectors(points[high], low).normalize();
  side.subVectors(points[P.HIP_L], points[P.HIP_R]);
  if (high === P.NECK) side.subVectors(points[P.SHOULDER_L], points[P.SHOULDER_R]);
  side.addScaledVector(up, -side.dot(up)).normalize();
  front.crossVectors(side, up);
  return out.setFromRotationMatrix(basis.makeBasis(side, up, front));
}

const middle = (points) => points[P.HIP_L].clone().add(points[P.HIP_R]).multiplyScalar(0.5);

export function writeRow(person, points, data, row) {
  const rest = standing(person);
  const turns = [];
  const put = (bones, q, was, now) => {
    here.copy(was).applyQuaternion(q);
    there.subVectors(now, here);
    for (const bone of bones) {
      q.toArray(data, (row * ROW + bone * 2) * 4);
      there.toArray(data, (row * ROW + bone * 2 + 1) * 4);
    }
    turns.push(q);
  };
  const lay = (low, high) => {
    trunk(inverse, rest, low(rest), high).invert();
    return trunk(new THREE.Quaternion(), points, low(points), high).multiply(inverse);
  };
  put([0, 1], lay(middle, P.SPINE), middle(rest), middle(points));
  put(
    [2, 3, 6, 10, 24],
    lay((all) => all[P.SPINE], P.NECK),
    rest[P.SPINE],
    points[P.SPINE],
  );
  for (const { bones, from, to, after } of LIMBS) {
    here.subVectors(rest[to], rest[from]).applyQuaternion(turns[after]).normalize();
    there.subVectors(points[to], points[from]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(here, there).multiply(turns[after]);
    put(bones, q, rest[from], points[from]);
  }
  for (let bone = 25; bone < 30; bone++) data.set([0, 0, 0, 1, 0, 0, 0, 0], (row * ROW + bone * 2) * 4);
}

export function bodyOf(person, data, actor) {
  const rest = standing(person);
  const [a, b] = [actor.rowA, actor.rowB].map((row) => placed(data, row, person));
  const { x, y, z, yaw, scale, mix } = actor;
  const axis = new THREE.Vector3(0, 1, 0);
  const now = a.map((p, i) => p.lerp(b[i], mix).multiplyScalar(scale).applyAxisAngle(axis, yaw));
  return {
    points: Float64Array.from(now.flatMap((p) => [p.x + x, p.y + y, p.z + z])),
    bind: Float64Array.from(rest.flatMap((p) => [p.x * scale, p.y * scale, p.z * scale])),
  };
}

export function ownPoints(points, { x, y, z, yaw, scale }) {
  const axis = new THREE.Vector3(0, 1, 0);
  return HOLDS.map((_, i) =>
    new THREE.Vector3()
      .fromArray(points, i * 3)
      .sub(here.set(x, y, z))
      .applyAxisAngle(axis, -yaw)
      .divideScalar(scale),
  );
}

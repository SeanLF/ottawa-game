import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { topOf } from "../../base/drawing/geometry-height.ts";
import { moves } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { markLamps } from "../traffic/lamp-roles.ts";
import { type Coachwork, coachMesh } from "./coach-material.ts";
import type { blinds } from "./destination-signs.ts";

export { leaf } from "./coach-material.ts";

import { type Passengers, passengers } from "../people/passengers.ts";
import { POLE } from "../people/sitting.ts";
import rules from "./rules.json" with { type: "json" };
import { CAB, poseOf, seatsOf, standsOf, taken } from "./seats.ts";

export interface Section {
  id: string;
  front: number;
  rear: number;
  axles: number[];
  doors: number[];
  room: [ahead: number, behind: number];
}
export interface Look {
  roll: number;
  steer: number;
  door: number;
  bend: number;
  brake: number;
  sign: number;
  turn: number;
  seen: number;
  seed: number;
  load: number;
  kept?: number;
  mine?: boolean;
  ahead: [number, number, number];
}
type Blind = ReturnType<typeof blinds>;
const crews = new WeakMap<THREE.Scene, Promise<Passengers>>(),
  crew = (scene: THREE.Scene): Promise<Passengers> => {
    const made = crews.get(scene) ?? passengers(scene);
    crews.set(scene, made);
    return made;
  };
const shapeOf = async (loader: GLTFLoader, url: string): Promise<THREE.BufferGeometry> => {
  const { scene } = await loader.loadAsync(url),
    out = new THREE.BufferGeometry();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const from = o.geometry as THREE.BufferGeometry;
    for (const [name, size] of [
      ["position", 3],
      ["normal", 3],
      ["color", 4],
      ["_part", 4],
    ] as const) {
      const a = from.getAttribute(name),
        list = new Float32Array(a.count * size);
      for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) list[k * size + q] = a.getComponent(k, q);
      out.setAttribute(name, new THREE.BufferAttribute(list, size));
    }
    out.setIndex(from.getIndex());
    const at = out.getAttribute("position"),
      up = out.getAttribute("normal"),
      turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld),
      v = new THREE.Vector3();
    for (let k = 0; k < at.count; k += 1) {
      v.fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld);
      at.setXYZ(k, v.x, v.y, v.z);
      v.fromBufferAttribute(up, k).applyMatrix3(turn).normalize();
      up.setXYZ(k, v.x, v.y, v.z);
    }
  });
  return out;
};
export const coach = async (
  scene: THREE.Scene,
  section: Section,
  { map, cells }: Blind,
  [ahead, long]: [number, number],
  most: number,
) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    [near, far] = await Promise.all(
      ["near", "far"].map(async (t) => {
        const g = await shapeOf(loader, `/models/rides/${section.id}-${t}.glb`);
        markLamps(g, section.id, "transit");
        return g;
      }),
    );
  const coachwork: Coachwork = {
    map,
    cells,
    span: new THREE.Vector2(ahead, long),
    room: new THREE.Vector2(...section.room),
  };
  const many = (g: THREE.BufferGeometry) => {
      const shape = g.clone(),
        mesh = moves(coachMesh(shape, coachwork, most)),
        rows = new THREE.InstancedInterleavedBuffer(new Float32Array(most * 13), 13),
        own = new THREE.InterleavedBufferAttribute(rows, 4, 0),
        lamp = new THREE.InterleavedBufferAttribute(rows, 4, 4),
        riders = new THREE.InterleavedBufferAttribute(rows, 2, 8),
        facing = new THREE.InterleavedBufferAttribute(rows, 3, 10);
      shape
        .setAttribute("own", own)
        .setAttribute("lamp", lamp)
        .setAttribute("riders", riders)
        .setAttribute("ahead", facing);
      Object.assign(mesh, { frustumCulled: false, receiveShadow: true, count: 0, visible: false });
      scene.add(mesh);
      return { mesh, rows, own, lamp, riders, facing };
    },
    meshes = { near: many(near), far: many(far) },
    all = Object.values(meshes);
  const nose = ahead < 5,
    seats = seatsOf(section, nose),
    stands = standsOf(section, [POLE.x, POLE.z]),
    spot = new THREE.Matrix4(),
    turn = new THREE.Matrix4();
  let folk: Passengers | null = null;
  crew(scene)
    .then((c) => {
      folk = c;
    })
    .catch((e) => {
      console.warn("no passengers", String(e));
    });
  const occupied = (l: Pick<Look, "seed" | "load" | "kept">) =>
    [...seats, ...stands].flatMap((s, k) =>
      k !== l.kept && taken(s, l.seed) < (k < seats.length ? l.load : (l.load - 0.3) * 1.6) ? [{ s, k }] : [],
    );
  const tripOf = (seed: number): number => Math.floor(seed * 65536) * 64 + (nose ? 0 : 1) * 4096;
  const board = (place: THREE.Matrix4, l: Look, far2: number): boolean => {
    if (!folk || far2 > rules.folk || l.seen < 0.99) return false;
    const trip = tripOf(l.seed),
      { put } = folk;
    if (nose)
      put(spot.multiplyMatrices(place, turn.makeTranslation(CAB.x, CAB.y, CAB.z)), "drive", trip, Boolean(l.mine));
    for (const { s, k } of occupied(l))
      put(
        spot.multiplyMatrices(place, turn.makeRotationY(s.yaw).setPosition(s.x, s.y, s.z)),
        poseOf(s, l.seed),
        trip + k + 1,
        Boolean(l.mine),
      );
    return true;
  };
  return {
    section,
    top: topOf(near),
    nose,
    passengers: (l: Pick<Look, "seed" | "load" | "kept">): string[] =>
      occupied(l).flatMap(({ s, k }) => folk?.name(poseOf(s, l.seed), tripOf(l.seed) + k + 1) ?? []),
    begin: () => {
      for (const { mesh } of all) mesh.count = 0;
      folk?.begin();
    },
    put: (place: THREE.Matrix4, l: Look, far2: number) => {
      const real = board(place, l, far2);
      const { mesh, own, lamp, riders, facing } = far2 < rules.near ? meshes.near : meshes.far,
        k = mesh.count;
      if (k >= most) return;
      mesh.setMatrixAt(k, place);
      own.setXYZW(k, l.roll, l.steer, l.door, l.bend);
      lamp.setXYZW(k, l.brake, l.sign, l.turn, l.seen);
      riders.setXY(k, l.seed, real ? -1 : l.load);
      facing.setXYZ(k, ...l.ahead);
      mesh.count += 1;
    },
    end: () => {
      folk?.end();
      for (const { mesh, rows } of all) {
        mesh.visible = mesh.count > 0;
        if (mesh.count) {
          mesh.instanceMatrix.clearUpdateRanges();
          mesh.instanceMatrix.addUpdateRange(0, mesh.count * mesh.instanceMatrix.itemSize);
          mesh.instanceMatrix.needsUpdate = true;
          rows.clearUpdateRanges();
          rows.addUpdateRange(0, mesh.count * rows.stride);
          rows.needsUpdate = true;
        }
      }
    },
  };
};
export type Coach = Awaited<ReturnType<typeof coach>>;

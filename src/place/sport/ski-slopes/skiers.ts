import * as THREE from "three";
import { json } from "../../../base/core/fetch.ts";
import { uni } from "../../../base/core/runtime-globals.ts";
import { company } from "../../../life/people/instanced-people.ts";
import { DECK, pole, ski } from "../../../play/rides/ski-models.ts";
import type { Piste } from "./piste-data.ts";
import type { Held } from "./skier-poses.ts";
import { goers, type Habit } from "./trail-users.ts";

const LESSON = "skiing-1",
  SPARE = 1.28,
  HABIT: Habit = { every: 90, most: 12, pace: [2.1, 3.2], right: 1.08, left: -1.2, acts: ["ski", "ski"], seed: 6121 };
export const skiers = async (
  scene: THREE.Scene,
  trails: readonly Piste[],
  height: (x: number, y: number) => number | null,
  firm: number,
) => {
  const [folk, gear] = await Promise.all([
    company(scene),
    json<Record<string, [Held, Held][]>>(`/models/folk/${LESSON}-gear.json`),
  ]);
  await folk.learn(LESSON);
  const look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    many = (g: THREE.BufferGeometry, name: string) => {
      const m = new THREE.InstancedMesh(g, look, HABIT.most * 2);
      Object.assign(m, { name, count: 0, visible: false, receiveShadow: true });
      scene.add(m);
      return m;
    };
  const boards = many(ski(), "folk skis"),
    sticks = many(pole(SPARE), "folk poles"),
    place = new THREE.Matrix4(),
    root = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    dive = new THREE.Quaternion(),
    one = new THREE.Vector3(1, 1, 1),
    at = new THREE.Vector3(),
    tip = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    hang = new THREE.Vector3(0, -1, 0),
    side = new THREE.Vector3(1, 0, 0),
    quarter = new THREE.Quaternion().setFromAxisAngle(up, -Math.PI / 2);
  const step = goers(
    trails.filter((t) => t.classic),
    folk,
    HABIT,
    height,
    (p, { x, y, z: bare, face, rise }) => {
      const z = bare + firm,
        rows = gear[folk.list[p.kind].id.replace(/_\d+$/, "")],
        f = uni.uT.value * p.act[2] + p.act[3],
        low = Math.floor(f),
        part = f - low,
        a = rows[low % rows.length],
        b = rows[(low + 1) % rows.length];
      folk.put(p.kind, x, y, z + DECK, face, p.size, p.act, p.seed);
      turn.setFromAxisAngle(up, face + Math.PI / 2).multiply(dive.setFromAxisAngle(side, -rise));
      root.compose(at.set(x, z, -y), turn, tip.setScalar(p.size));
      for (const hand of [0, 1]) {
        const v = (q: number) => a[hand][q] * (1 - part) + b[hand][q] * part,
          n = boards.count;
        boards.setMatrixAt(
          n,
          place
            .compose(at.set(v(0), v(1), v(2)), dive.setFromAxisAngle(side, -v(3)).multiply(quarter), one)
            .premultiply(root),
        );
        at.set(v(4), v(5) + DECK, v(6));
        tip.set(v(7), v(8), v(9)).sub(at);
        const long = tip.length() / SPARE;
        sticks.setMatrixAt(
          n,
          place.compose(at, dive.setFromUnitVectors(hang, tip.normalize()), tip.set(1, long, 1)).premultiply(root),
        );
        boards.count = sticks.count = n + 1;
      }
    },
  );
  return (dt: number, lies: boolean): void => {
    folk.begin();
    boards.count = sticks.count = 0;
    step(dt, lies);
    boards.visible = sticks.visible = boards.count > 0;
    boards.instanceMatrix.needsUpdate = sticks.instanceMatrix.needsUpdate = boards.visible;
    boards.boundingSphere = sticks.boundingSphere = null;
  };
};

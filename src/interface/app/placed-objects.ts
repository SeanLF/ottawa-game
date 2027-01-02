import * as THREE from "three";
import { SOLAR } from "../../base/city-styles/city.ts";
import type { Post, Topped } from "../../base/core/body-collision.ts";
import { PUBLIC } from "../../base/core/public-paths.ts";
import { me, stands, uni } from "../../base/core/runtime-globals.ts";
import { dreamed } from "../../base/drawing/wave.ts";
import { fuse, loader, paint } from "../../place/ground/roads/road-materials.ts";
import type { Thing } from "./city-change-records.ts";
import { live } from "./live-city-updates.ts";
import type { About } from "./model-catalogue.ts";
import { type Foot, footing, spin, stance } from "./model-placement.ts";

interface Part {
  shape: THREE.BufferGeometry;
  look: THREE.Material | THREE.Material[];
  own: THREE.Matrix4;
}
interface Model {
  near: Part[];
  far: Part[];
  foot: Foot;
  tall: number;
}
interface Rack {
  model: Model;
  near: THREE.InstancedMesh[];
  far: THREE.InstancedMesh[];
  room: number;
  drawn: string;
}
type Level = "near" | "far";
const NEAR = 70,
  KNEE = 2,
  SEEN = 330,
  PER_METRE = 90,
  LEVELS: Level[] = ["near", "far"];
const LIT = "kit/",
  dull = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
const parts = (scene: THREE.Object3D, lit: boolean): Part[] => {
  const all: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) all.push(o);
  });
  const pictured = all.some((m) =>
    [m.material].flat().some((one) => one instanceof THREE.MeshStandardMaterial && one.map),
  );
  return pictured
    ? all.map((m) => ({ shape: m.geometry, look: m.material, own: m.matrixWorld.clone() }))
    : [{ shape: fuse(scene), look: lit ? paint : dull, own: new THREE.Matrix4() }];
};
const measure = (all: Part[]): { foot: Foot; tall: number } => {
  const low = new THREE.Box3(),
    v = new THREE.Vector3();
  let tall = 0;
  for (const { shape, own } of all)
    for (let k = 0, at = shape.attributes.position; k < at.count; k += 1) {
      v.fromBufferAttribute(at, k).applyMatrix4(own);
      tall = Math.max(tall, v.y);
      if (v.y < KNEE) low.expandByPoint(v);
    }
  return { foot: { west: low.min.x, east: low.max.x, back: low.min.z, front: low.max.z }, tall };
};
const shown = ({ world, x, y }: Thing): boolean =>
  world === "both" || (world === SOLAR) === dreamed(uni.uWave.value, x, y);

export type Things = ReturnType<typeof things>;
export const things = (scene: THREE.Scene) => {
  const group = new THREE.Group(),
    models = new Map<string, Promise<Model>>(),
    racks = new Map<string, Rack>(),
    solid = new Map<string, { thing: Thing; posts: Topped<Post>[] }>(),
    at = new THREE.Object3D(),
    full = new THREE.Matrix4();
  let shelf: Promise<About["shelf"]> | null = null,
    version = 0;
  group.name = "things";
  scene.add(stands(group, true));
  const ask = () =>
    (shelf = PUBLIC
      ? Promise.resolve<About["shelf"]>({})
      : fetch("/city/about")
          .then((r) => r.json() as Promise<About>)
          .then((a) => a.shelf));
  const load = async (name: string): Promise<Model> => {
    const levels = (await (shelf ?? ask()))[name] ?? (await ask())[name];
    if (!levels?.near || !levels.far) throw new Error(`no model ${name}`);
    const [near, far] = await Promise.all(
      [levels.near, levels.far].map(async (file) =>
        parts((await loader.loadAsync(`/models/${file}`)).scene, name.startsWith(LIT)),
      ),
    );
    return { near, far, ...measure(near) };
  };
  const want = (name: string): void => {
    if (models.has(name)) return;
    const making = load(name);
    models.set(name, making);
    making.then(
      (model) => {
        racks.set(name, { model, near: [], far: [], room: 0, drawn: "" });
      },
      (e) => {
        shelf = null;
        console.warn("no", name, String(e));
      },
    );
  };
  const make = (rack: Rack, room: number): void => {
    for (const level of LEVELS) {
      for (const m of rack[level]) {
        group.remove(m);
        m.dispose();
      }
      rack[level] = rack.model[level].map(({ shape, look }) => {
        const m = new THREE.InstancedMesh(shape, look as THREE.Material, room);
        m.castShadow = level === "near";
        m.receiveShadow = true;
        m.count = 0;
        group.add(m);
        return m;
      });
    }
    rack.room = room;
  };
  const step = (ground: (x: number, y: number) => number | null): void => {
    const heap = new Map<string, { id: string; thing: Thing; z: number; level: Level }[]>(),
      { thing: all } = live.get();
    for (const [id, thing] of Object.entries(all)) {
      want(thing.model);
      const rack = racks.get(thing.model),
        z = ground(thing.x, thing.y),
        away = Math.hypot(thing.x - me.x, thing.y - me.y);
      if (!rack || z === null) continue;
      if (solid.get(id)?.thing !== thing)
        solid.set(id, {
          thing,
          posts: footing(rack.model.foot, {
            tall: rack.model.tall * stance(thing.model).tall * thing.size,
            x: thing.x,
            y: thing.y,
            angle: spin(thing.model, thing.turn),
            size: thing.size * stance(thing.model).wide,
          }),
        });
      if (!shown(thing) || away > Math.max(SEEN, rack.model.tall * thing.size * PER_METRE)) continue;
      const rows = heap.get(thing.model),
        row = { id, thing, z, level: away < NEAR + rack.model.tall ? ("near" as const) : ("far" as const) };
      if (rows) rows.push(row);
      else heap.set(thing.model, [row]);
    }
    for (const id of solid.keys()) if (!Object.hasOwn(all, id)) solid.delete(id);
    for (const [name, rack] of racks) {
      const rows = heap.get(name) ?? [],
        drawn = JSON.stringify(rows);
      if (drawn === rack.drawn) continue;
      rack.drawn = drawn;
      version += 1;
      if (rows.length > rack.room) make(rack, Math.max(4, rows.length * 2));
      const { wide, tall } = stance(name);
      for (const level of LEVELS) {
        const mine = rows.filter((r) => r.level === level);
        rack[level].forEach((m, k) => {
          mine.forEach(({ thing: t, z }, n) => {
            at.position.set(t.x, z, -t.y);
            at.rotation.y = spin(name, t.turn);
            at.scale.set(wide, tall, wide).multiplyScalar(t.size);
            at.updateMatrix();
            m.setMatrixAt(n, full.multiplyMatrices(at.matrix, rack.model[level][k].own));
          });
          m.count = mine.length;
          m.userData.ids = mine.map((r) => r.id);
          m.instanceMatrix.needsUpdate = true;
          m.computeBoundingSphere();
        });
      }
    }
  };
  return {
    step,
    mark: () => version,
    posts: (x: number, y: number, room: number): Topped<Post>[] => {
      const out: Topped<Post>[] = [];
      for (const { thing, posts } of solid.values())
        for (const p of posts)
          if (Math.abs(p.x - x) < room + p.r && Math.abs(p.y - y) < room + p.r && shown(thing)) out.push(p);
      return out;
    },
    under: (ray: THREE.Raycaster): { id: string; far: number; at: THREE.Vector3 } | null => {
      const [first] = ray.intersectObject(group, true);
      return first
        ? { id: first.object.userData.ids[first.instanceId ?? 0], far: first.distance, at: first.point }
        : null;
    },
  };
};

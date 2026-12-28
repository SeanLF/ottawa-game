import * as THREE from "three";
import { rehearse } from "../draw/rehearse.ts";
import { dry } from "./dry.ts";

export type Work = Generator<"more" | "frame" | "wait", void>;
export type Put = (o: THREE.Object3D) => Work;
const LONGEST = 900,
  LAYER = 9,
  AT_ONCE = 6;
const only = (meshes: readonly THREE.Mesh[], what: () => void): void => {
  const kept = meshes.map((m) => ({
      mask: m.layers.mask,
      culled: m.frustumCulled,
      count: m instanceof THREE.InstancedMesh ? m.count : null,
    })),
    hidden = new Set<THREE.Object3D>();
  for (const m of meshes) {
    m.layers.set(LAYER);
    m.frustumCulled = false;
    if (m instanceof THREE.InstancedMesh && !m.count) m.count = 1;
    m.traverseAncestors((o) => {
      if (!o.visible) hidden.add(o);
    });
    if (!m.visible) hidden.add(m);
  }
  for (const o of hidden) o.visible = true;
  try {
    what();
  } finally {
    for (const o of hidden) o.visible = false;
    for (const [k, m] of meshes.entries()) {
      m.layers.mask = kept[k].mask;
      m.frustumCulled = kept[k].culled;
      if (m instanceof THREE.InstancedMesh) m.count = kept[k].count ?? 0;
    }
  }
};
export const ready = (
  renderer: Pick<THREE.WebGLRenderer, "initTexture">,
  scene: THREE.Scene,
  camera: THREE.Camera,
  dress: (m: THREE.Material, o: THREE.Mesh) => THREE.Material | undefined,
  draw = rehearse,
) => {
  const jobs: Work[] = [],
    known = new WeakSet<THREE.Object3D>();
  let fresh: THREE.Mesh[] = [];
  const pictures = function* (materials: ReadonlySet<THREE.Material>): Work {
    for (const m of materials)
      for (const t of Object.values(m))
        if (t instanceof THREE.Texture && t.image && t.version > 0) {
          renderer.initTexture(t);
          yield "more";
        }
  };
  const meshes = (o: THREE.Object3D): Set<THREE.Material> => {
    const materials = new Set<THREE.Material>();
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh) || known.has(m)) return;
      known.add(m);
      fresh.push(m);
      const next = [m.material].flat().map((one: THREE.Material) => dress(one, m) ?? one);
      m.material = Array.isArray(m.material) ? next : next[0];
      for (const one of next) materials.add(one);
    });
    return materials;
  };
  const into = (home: THREE.Object3D): Put =>
    function* (o) {
      yield* pictures(meshes(o));
      home.add(o);
      yield "more";
    };
  const warm = function* (): Work {
    yield* pictures(meshes(scene));
    if (!fresh.length) return;
    const list = fresh,
      lens = camera.clone();
    fresh = [];
    lens.layers.set(LAYER);
    scene.traverse((o) => {
      if (o instanceof THREE.Light) o.layers.enable(LAYER);
    });
    let waiting = 0;
    for (let k = 0; k < list.length; k += AT_ONCE) {
      waiting += 1;
      only(list.slice(k, k + AT_ONCE), () => {
        void draw(scene, lens).finally(() => {
          waiting -= 1;
        });
      });
      yield "more";
    }
    for (let k = 0; k < LONGEST && waiting; k += 1) yield "wait";
  };
  let left = 0,
    spent = 0;
  const run = (ms: number, hurry = false): void => {
    left = Math.min(ms, left + ms);
    if (left <= 0) return;
    const from = performance.now(),
      end = from + left;
    dry(() => {
      while (jobs.length && performance.now() < end) {
        const { done, value } = jobs[0].next();
        if (done) jobs.shift();
        else if (value === "wait" || (value === "frame" && !hurry)) break;
      }
    });
    const took = performance.now() - from;
    left -= took;
    spent += took;
  };
  return {
    add: (...w: Work[]) => {
      jobs.push(...w);
    },
    light: (l: THREE.Light) => {
      scene.add(l);
    },
    into,
    warm,
    run,
    busy: () => jobs.length > 0,
    spent: () => spent,
  };
};

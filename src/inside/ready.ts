import * as THREE from "three";
import { dry } from "./dry";

export type Work = Generator<"more" | "frame" | "wait", void>;
export type Put = (o: THREE.Object3D) => Work;
const LONGEST = 900;
type Compiler = Pick<THREE.WebGLRenderer, "compileAsync" | "initTexture">;
const whole = <T>(scene: THREE.Scene, what: () => T): T => {
  const kept: [THREE.Object3D, boolean, boolean][] = [];
  scene.traverse((o) => {
    if (o.visible && !o.frustumCulled) return;
    kept.push([o, o.visible, o.frustumCulled]);
    o.visible = true;
    o.frustumCulled = false;
  });
  try {
    return what();
  } finally {
    for (const [o, visible, culled] of kept) Object.assign(o, { visible, frustumCulled: culled });
  }
};
export const ready = (
  renderer: Compiler,
  scene: THREE.Scene,
  camera: THREE.Camera,
  dress: (m: THREE.Material, o: THREE.Mesh) => THREE.Material | undefined,
) => {
  const jobs: Work[] = [],
    known = new WeakSet<THREE.Object3D>();
  let fresh = false;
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
      fresh = true;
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
    if (!fresh) return;
    fresh = false;
    let done = false;
    void whole(scene, () => renderer.compileAsync(scene, camera))
      .catch((e: unknown) => {
        console.warn("a hall opens before its shaders", String(e));
      })
      .finally(() => {
        done = true;
      });
    for (let k = 0; k < LONGEST && !done; k += 1) yield "wait";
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

import * as THREE from "three";
import { roomShaders } from "../../../base/drawing/room-shaders.ts";
import { sizesLamps } from "./lamp-grid.ts";
export type Work = Generator<"more" | "frame" | "wait", void>;
export type Put = (o: THREE.Object3D) => Work;
const AGAIN = 500,
  SELDOM = 16_000;
const emptied = (home: THREE.Object3D): void => {
  home.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
  home.clear();
};
export const tries = function* (home: THREE.Object3D, make: () => Work, now = () => performance.now()): Work {
  for (let pause = AGAIN; ; pause *= 2) {
    try {
      yield* make();
      return;
    } catch (error) {
      reportError(error);
      emptied(home);
    }
    for (const from = now(); now() - from < pause; ) yield "wait";
  }
};
export const alongside = function* (works: readonly Work[], first: () => number): Work {
  const left = new Set(works),
    goes = (one: Work): "more" | "frame" | "wait" => {
      const { done, value } = one.next();
      if (!done) return value;
      left.delete(one);
      return "more";
    };
  while (left.size) {
    let said: ReturnType<typeof goes> = "wait";
    for (const one of [works[first()], ...works]) if (said === "wait" && left.has(one)) said = goes(one);
    yield said;
  }
};
export const patient = <T>(ask: () => Promise<T>, now = () => performance.now()): (() => Generator<"wait", T>) => {
  const answer: { is?: PromiseSettledResult<T> } = {},
    send = (): void => {
      void Promise.allSettled([ask()]).then(([is]) => {
        answer.is = is;
      });
    };
  send();
  return function* () {
    for (let pause = AGAIN; ; pause = Math.min(SELDOM, pause * 2)) {
      while (!answer.is) yield "wait";
      if (answer.is.status === "fulfilled") return answer.is.value;
      reportError(answer.is.reason);
      for (const from = now(); now() - from < pause; ) yield "wait";
      answer.is = undefined;
      send();
    }
  };
};
export const showing = (open: ReadonlySet<number>, work: () => void, look: () => void): void => {
  const had = open.size;
  work();
  if (open.size > had) look();
};
export const ready = (
  renderer: Pick<THREE.WebGLRenderer, "initTexture">,
  scene: THREE.Scene,
  camera: THREE.Camera,
  dress: (m: THREE.Material, o: THREE.Mesh) => THREE.Material | undefined,
  prepare = roomShaders,
) => {
  const jobs: Work[] = [],
    old: Work[] = [],
    known = new WeakSet<THREE.Object3D>();
  let compiling = 0;
  const pictures = function* (materials: ReadonlySet<THREE.Material>): Work {
    for (const m of materials)
      for (const t of Object.values(m))
        if (t instanceof THREE.Texture && t.image && t.version > 0) {
          renderer.initTexture(t);
          yield "more";
        }
  };
  const line = () => {
    let fresh: THREE.Mesh[] = [];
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
    const shaders = function* (): Work {
      if (!fresh.length) return;
      const batch = fresh;
      fresh = [];
      compiling += 1;
      let busy = true;
      sizesLamps(renderer as THREE.WebGLRenderer, scene);
      void prepare(scene, camera, batch)
        .catch((error) => reportError(error))
        .finally(() => {
          compiling -= 1;
          busy = false;
        });
      while (busy) yield "wait";
    };
    return { into, shaders };
  };
  let left = 0,
    spent = 0;
  const goes = (line: Work[], hurry: boolean): boolean => {
    if (!line.length) return false;
    const { done, value } = line[0].next();
    if (done) line.shift();
    return done || !(value === "wait" || (value === "frame" && !hurry));
  };
  const run = (ms: number, hurry = false, builds = true): void => {
    left = Math.min(ms, left + ms);
    if (left <= 0) return;
    const from = performance.now(),
      end = from + left;
    for (let more = true; more && performance.now() < end; ) more = goes(old.length || !builds ? old : jobs, hurry);
    const took = performance.now() - from;
    left -= took;
    spent += took;
  };
  return {
    add: (...w: Work[]) => {
      jobs.push(...w);
    },
    first: (w: Work) => {
      jobs.unshift(w);
    },
    lets: (w: Work) => {
      old.push(w);
    },
    clears: (ms: number) => {
      if (old.length) run(ms, false, false);
    },
    light: (l: THREE.Light) => {
      scene.add(l);
    },
    ...line(),
    line,
    run,
    busy: () => jobs.length + old.length > 0,
    compiling: () => compiling > 0,
    stop: () => {
      jobs.length = 0;
    },
    spent: () => spent,
  };
};

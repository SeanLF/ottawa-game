import * as THREE from "three";
import { dry } from "./dry";
import { stage, type Work } from "./stage";

export type { Work };
export type Put = (o: THREE.Object3D) => Work;
/** Does heavy work in small bites between frames. Nothing enters the scene before it has been drawn once out of sight. */
export const ready = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, dress: (m: THREE.Material) => void) => {
  const jobs: Work[] = [],
    known = new WeakSet<THREE.Object3D>(),
    { layer, light, prove, show } = stage(renderer, scene);
  const meshes = (o: THREE.Object3D): THREE.Mesh[] => {
    const list: THREE.Mesh[] = [];
    o.traverse((m) => {
      if (m instanceof THREE.Mesh && !known.has(m)) {
        known.add(m);
        for (const one of [m.material].flat()) dress(one);
        list.push(m);
      }
    });
    return list;
  };
  const into = (home: THREE.Object3D): Put =>
    function* (o) {
      const list = meshes(o);
      yield* prove(list);
      home.add(o);
      for (const m of list) {
        const was = home.visible;
        home.visible = true;
        show(m);
        home.visible = was;
        m.layers.set(layer);
        yield "frame";
      }
      for (const m of list) m.layers.set(0);
    };
  const warm = function* (): Work {
    const list = meshes(scene);
    yield* prove(list);
    for (const m of list) {
      show(m);
      yield "frame";
    }
  };
  let left = 0,
    spent = 0;
  /** One piece cannot be cut, so it may take longer than there is time. What it took too much is paid back in the next frames: on average it is never more than `ms` a frame. */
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
      light(l);
      scene.add(l);
    },
    into,
    warm,
    run,
    busy: () => jobs.length > 0,
    /** Milliseconds that all of it took until now. */ spent: () => spent,
  };
};

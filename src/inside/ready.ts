import * as THREE from "three";
import { stage, type Work } from "./stage";

export type { Work };
export type Put = (o: THREE.Object3D) => Work;
/** Does heavy work in small bites between frames. Nothing enters the scene before it has been drawn once out of sight. */
export const ready = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, dress: (m: THREE.Material) => void) => {
  const jobs: Work[] = [], known = new WeakSet<THREE.Object3D>(), { layer, light, prove, show } = stage(renderer, scene);
  const meshes = (o: THREE.Object3D): THREE.Mesh[] => { const list: THREE.Mesh[] = []; o.traverse((m) => { if (m instanceof THREE.Mesh && !known.has(m)) { known.add(m); for (const one of [m.material].flat()) dress(one); list.push(m); } }); return list; };
  const put: Put = function* (o) {
    const list = meshes(o);
    for (const m of list) yield* prove(m);
    scene.add(o);
    for (const m of list) { show(m); m.layers.set(layer); yield "frame"; }
    for (const m of list) m.layers.set(0);
  };
  const warm = function* (): Work { for (const m of meshes(scene)) { yield* prove(m); show(m); yield "frame"; } };
  const run = (ms: number): void => {
    const end = performance.now() + ms;
    while (jobs.length && performance.now() < end) {
      const { done, value } = jobs[0].next();
      if (done) jobs.shift();
      else if (value === "frame") break;
    }
  };
  return { add: (...w: Work[]) => { jobs.push(...w); }, light: (l: THREE.Light) => { light(l); scene.add(l); }, put, warm, run, busy: () => jobs.length > 0 };
};

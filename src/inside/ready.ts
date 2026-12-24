import * as THREE from "three";

export type Work = Generator<"more" | "frame", void>;
export type Put = (o: THREE.Object3D) => Work;
const LAYER = 9, SLOW = 25;
interface Known { isReady: () => boolean }
/** Does heavy work in small bites between frames: building, compiling, and showing each new thing to the graphics chip once before anybody looks at it. */
export const ready = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
  const jobs: Work[] = [], known = new WeakSet<THREE.Object3D>(), lens = new THREE.PerspectiveCamera(1, 1, 1, 2);
  lens.layers.set(LAYER);
  const compiled = (m: THREE.Material): boolean => (renderer.properties.get(m) as { currentProgram?: Known }).currentProgram?.isReady() ?? true;
  const show = (m: THREE.Mesh): void => {
    const was = { layers: m.layers.mask, culled: m.frustumCulled, visible: m.visible, count: m instanceof THREE.InstancedMesh ? m.count : 0 };
    m.layers.set(LAYER);
    m.frustumCulled = false;
    m.visible = true;
    if (m instanceof THREE.InstancedMesh && !was.count) m.count = 1;
    renderer.setViewport(0, 0, 1, 1);
    renderer.render(scene, lens);
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setViewport(0, 0, size.x, size.y);
    m.layers.mask = was.layers;
    m.frustumCulled = was.culled;
    m.visible = was.visible;
    if (m instanceof THREE.InstancedMesh) m.count = was.count;
  };
  const prove = function* (m: THREE.Mesh): Work {
    known.add(m);
    renderer.compile(m, lens, scene);
    yield "more";
    for (let k = 0; k < 600 && ![m.material].flat().every(compiled); k += 1) yield "frame";
  };
  const meshes = (o: THREE.Object3D): THREE.Mesh[] => { const list: THREE.Mesh[] = []; o.traverse((m) => { if (m instanceof THREE.Mesh && !known.has(m)) list.push(m); }); return list; };
  const put: Put = function* (o) {
    const list = meshes(o);
    for (const m of list) yield* prove(m);
    scene.add(o);
    for (const m of list) { show(m); m.layers.set(LAYER); yield "frame"; }
    for (const m of list) m.layers.set(0);
  };
  const warm = function* (): Work { for (const m of meshes(scene)) { yield* prove(m); show(m); yield "frame"; } };
  const run = (ms: number): boolean => {
    const end = performance.now() + Math.min(ms, SLOW);
    while (jobs.length && performance.now() < end) {
      const { done, value } = jobs[0].next();
      if (done) jobs.shift();
      else if (value === "frame") break;
    }
    return jobs.length === 0;
  };
  return { add: (...w: Work[]) => { jobs.push(...w); }, light: (l: THREE.Light) => { l.layers.enable(LAYER); scene.add(l); }, put, warm, run, busy: () => jobs.length > 0 };
};
export type Ready = ReturnType<typeof ready>;

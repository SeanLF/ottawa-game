import * as THREE from "three";

export type Work = Generator<"more" | "frame", void>;
const LAYER = 9, EVERY = 20, LONGEST = 600;
interface Known { isReady: () => boolean }
/** A world where a thing can be compiled and drawn once, one pixel large, before anybody looks at it. */
export const stage = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
  const lens = new THREE.PerspectiveCamera(1, 1, 1, 2), size = new THREE.Vector2();
  lens.layers.set(LAYER);
  const compiled = (m: THREE.Material): boolean => (renderer.properties.get(m) as { currentProgram?: Known }).currentProgram?.isReady() ?? true;
  const light = (l: THREE.Object3D): void => { if (l instanceof THREE.Light) l.layers.enable(LAYER); };
  const prove = function* (m: THREE.Mesh): Work {
    renderer.compile(m, lens, scene);
    yield "more";
    for (let k = 0; k < LONGEST && ![m.material].flat().every(compiled); k += 1) yield "frame";
  };
  const show = (m: THREE.Mesh): void => {
    const many = m instanceof THREE.InstancedMesh, was = { layers: m.layers.mask, culled: m.frustumCulled, visible: m.visible, count: many ? m.count : 0 };
    m.layers.set(LAYER);
    m.frustumCulled = false;
    m.visible = true;
    if (many && !was.count) m.count = 1;
    renderer.setViewport(0, 0, 1, 1);
    renderer.render(scene, lens);
    renderer.getSize(size);
    renderer.setViewport(0, 0, size.x, size.y);
    m.layers.mask = was.layers;
    m.frustumCulled = was.culled;
    m.visible = was.visible;
    if (many) m.count = was.count;
  };
  return { layer: LAYER, light, prove, show };
};

const kindOf = (o: THREE.Mesh, m: THREE.Material): string => `${m.uuid}${o instanceof THREE.InstancedMesh ? (o.instanceColor ? "c" : "i") : o instanceof THREE.BatchedMesh ? "b" : ""}${o.receiveShadow ? "s" : ""}`;
const placed = (o: THREE.Object3D, scene: THREE.Scene): boolean => { let up: THREE.Object3D | null = o; while (up && up !== scene) up = up.parent; return up === scene; };
const open = (o: THREE.Object3D): boolean => { for (let up = o.parent; up; up = up.parent) if (!up.visible) return false; return true; };
/** Does this for one wearer of every new material of a world, in the background. */
export const ahead = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
  const { light, prove, show } = stage(renderer, scene), known = new Set<string>(), waiting: THREE.Mesh[] = [];
  const find = (o: THREE.Object3D): void => {
    light(o);
    if (!(o instanceof THREE.Mesh) || !o.geometry.attributes.position?.count) return;
    const kinds = [o.material].flat().map((m: THREE.Material) => kindOf(o, m));
    if (kinds.every((k) => known.has(k)) || !open(o)) return;
    for (const k of kinds) known.add(k);
    waiting.push(o);
  };
  const work = function* (): Work {
    for (;;) {
      for (let k = 0; k < EVERY; k += 1) yield "frame";
      scene.traverse(find);
      while (waiting.length) {
        const m = waiting.shift() as THREE.Mesh;
        yield* prove(m);
        while (renderer.shadowMap.needsUpdate) yield "frame";
        if (placed(m, scene)) show(m);
        yield "frame";
      }
    }
  };
  const going = work();
  return () => { while (going.next().value === "more"); };
};

import * as THREE from "three";

/** A piece of work that pauses: "more" goes on at once if there is time, "frame" spreads the load over frames, "wait" is for something that is not there yet. */
export type Work = Generator<"more" | "frame" | "wait", void>;
const LAYER = 9,
  LONGEST = 600;
interface Known {
  isReady: () => boolean;
}
/** A world where a thing can be compiled and drawn once, one pixel large, before anybody looks at it. */
export const stage = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
  const lens = new THREE.PerspectiveCamera(1, 1, 1, 2),
    size = new THREE.Vector2();
  lens.layers.set(LAYER);
  const compiled = (m: THREE.Material): boolean =>
    (renderer.properties.get(m) as { currentProgram?: Known }).currentProgram?.isReady() ?? true;
  const light = (l: THREE.Object3D): void => {
    if (l instanceof THREE.Light) l.layers.enable(LAYER);
  };
  /** Its pictures go to the graphics card one by one, not all with the first drawing. */
  const pictures = function* (m: THREE.Material): Work {
    for (const t of Object.values(m))
      if (
        t instanceof THREE.Texture &&
        t.image &&
        t.version > 0 &&
        (renderer.properties.get(t) as { __version?: number }).__version !== t.version
      ) {
        renderer.initTexture(t);
        yield "more";
      }
  };
  const prove = function* (list: readonly THREE.Mesh[]): Work {
    for (const m of new Set(list.flatMap((one) => one.material))) yield* pictures(m);
    for (const m of list) {
      renderer.compile(m, lens, scene);
      yield "more";
    }
    for (let k = 0; k < LONGEST && !list.flatMap((m) => m.material).every(compiled); k += 1) yield "wait";
  };
  const show = (m: THREE.Mesh): void => {
    const many = m instanceof THREE.InstancedMesh,
      was = { layers: m.layers.mask, culled: m.frustumCulled, visible: m.visible, count: many ? m.count : 0 };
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

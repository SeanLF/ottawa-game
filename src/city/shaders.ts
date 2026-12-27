import * as THREE from "three";

export type Shown = (THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite) & {
  count?: number;
  customDepthMaterial?: THREE.Material;
};
export interface Program {
  id: number;
  isReady: () => boolean;
}
export interface Job {
  on: Shown;
  look: THREE.Material;
  cast: boolean;
}
type Depth = Pick<THREE.MeshDepthMaterial, "side" | "alphaTest" | "alphaMap" | "map">;

const REST = 24;
const TURNED = {
  [THREE.FrontSide]: THREE.BackSide,
  [THREE.BackSide]: THREE.FrontSide,
  [THREE.DoubleSide]: THREE.DoubleSide,
};
export const shadowed = (m: THREE.Material & Partial<Pick<Depth, "alphaMap" | "map">>): Depth => ({
  side: m.shadowSide ?? TURNED[m.side],
  alphaTest: m.alphaToCoverage ? 0.5 : m.alphaTest,
  alphaMap: m.alphaMap ?? null,
  map: m.map ?? null,
});
const form = (o: Shown) =>
  [
    ...["isInstancedMesh", "isBatchedMesh", "isSkinnedMesh"].filter((k) => k in o),
    "instanceColor" in o && o.instanceColor ? "tinted" : "",
    ...Object.keys((o.geometry as THREE.BufferGeometry).attributes).sort(),
  ].join(" ");
const plain = new Map<string, THREE.MeshDepthMaterial>();
export const depthOf = (o: Shown, m: THREE.Material): THREE.Material => {
  const how = shadowed(m);
  if (o.customDepthMaterial) return Object.assign(o.customDepthMaterial, how);
  const key = [how.side, how.alphaTest, how.alphaMap?.channel, how.map?.channel].join("|"),
    had = plain.get(key);
  if (had) return had;
  const made = Object.assign(new THREE.MeshDepthMaterial(), how);
  plain.set(key, made);
  return made;
};
export const jobs = (list: Iterable<Shown>): Job[] => {
  const all = new Map<string, Job>();
  for (const on of list) {
    const kind = form(on);
    for (const m of [on.material].flat())
      for (const job of [
        { on, look: m, cast: false },
        ...(on.castShadow ? [{ on, look: depthOf(on, m), cast: true }] : []),
      ]) {
        const key = `${job.look.uuid} ${job.cast} ${kind}`;
        if (!all.has(key)) all.set(key, job);
      }
  }
  return [...all.values()];
};
export const builder = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => {
  const target = new THREE.WebGLRenderTarget(1, 1),
    stage = new THREE.Object3D(),
    waiting = new Map<Program, number>();
  let last = 0,
    now: THREE.Object3D | null = null;
  stage.traverse = (each) => {
    if (now) each(now);
  };
  const programs = (m: THREE.Material): Iterable<Program> =>
    (renderer.properties.get(m) as { programs?: Map<string, Program> }).programs?.values() ?? [];
  const build = ({ on, look, cast }: Job): Program[] => {
    const had = new Set(programs(look)),
      most = newest(),
      back = renderer.getRenderTarget(),
      { fog } = scene;
    now = Object.create(on, { material: { value: look } }) as THREE.Object3D;
    if (cast) {
      renderer.setRenderTarget(target);
      scene.fog = null;
    }
    renderer.compile(stage, camera, scene);
    if (cast) {
      renderer.setRenderTarget(back);
      scene.fog = fog;
    }
    now = null;
    const fresh = [...programs(look)].filter((p) => !had.has(p) && p.id > most);
    if (fresh.length) last = performance.now();
    for (const p of fresh) waiting.set(p, last);
    return fresh;
  };
  const newest = () => (renderer.info.programs ?? []).reduce((most, p) => Math.max(most, p.id), -1);
  const poll = (): void => {
    for (const [p, since] of waiting) {
      if (performance.now() - since < REST || !p.isReady()) return;
      waiting.delete(p);
      last = performance.now();
    }
  };
  return {
    build,
    poll,
    done: ({ look }: Job) => [...programs(look)].every((p) => !waiting.has(p)),
    newest,
    last: () => last,
    waits: () => waiting.size,
  };
};

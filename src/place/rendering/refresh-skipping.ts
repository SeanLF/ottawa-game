import * as THREE from "three/webgpu";
import type { Pipeline, Used } from "./shader-cache.ts";

interface Monitor {
  renderId: number;
}
interface Item {
  object: THREE.Object3D;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  camera: THREE.Camera;
  initialCacheKey: unknown;
  bundle?: { version: number } | null;
  getMonitor: () => Monitor;
}
interface Nodes {
  nodeBuilderCache: ReadonlyMap<unknown, Used>;
  nodeFrame: { renderId: number; frameId: number };
  needsRefresh: (item: Item) => number;
}
export type Making = Promise<unknown>[];
interface Pipelines {
  getForRender: (item: Item, promises?: Making | null) => Pipeline;
}
export interface Inner {
  _attributes: { delete: (attribute: object) => unknown };
  _nodes: Nodes;
  _pipelines: Pipelines;
}
interface Seen {
  matrix: THREE.Matrix4;
  own: unknown;
  geometry: number;
  sum: number;
  still: number;
  drawn: number;
  recorded: number;
}
const NONE = 0,
  SHARED = 1,
  SETTLED = 3,
  AGAIN = 24,
  SPREAD = 8,
  NEVER = -1;
export const alive = new WeakSet<THREE.Material>();
const numbers = new WeakMap<object, number>();
let given = 0;
const numberOf = (one: object): number => {
  const had = numbers.get(one);
  if (had !== undefined) return had;
  given += 1;
  numbers.set(one, given);
  return given;
};
export const gone = (one: object): void => {
  numbers.delete(one);
};
const mixed = (sum: number, value: number): number => (Math.imul(sum, 31) + value) | 0;
export const versions = (o: THREE.Object3D, g: THREE.BufferGeometry): number => {
  let sum = g.index ? mixed(numberOf(g.index), g.index.version) : 0;
  for (const name in g.attributes) {
    const a = g.attributes[name],
      held = a instanceof THREE.InterleavedBufferAttribute ? a.data : (a as THREE.BufferAttribute);
    sum = mixed(mixed(sum, numberOf(held)), held.version);
  }
  if (o instanceof THREE.InstancedMesh)
    sum = mixed(mixed(mixed(sum, o.count), o.instanceMatrix.version), o.instanceColor?.version ?? 0);
  return sum;
};
const lively = ({ object, material, camera, bundle }: Item): boolean =>
  object instanceof THREE.BatchedMesh || alive.has(material) || !(camera instanceof THREE.PerspectiveCamera || bundle);
const inBundle = (had: Seen | undefined, { bundle, object }: Item, frame: number): boolean | null => {
  if (!had || !bundle) return null;
  const again = had.recorded !== bundle.version;
  if (!again && had.still < SETTLED) return null;
  if (!again && frame - had.drawn < AGAIN - (object.id % SPREAD)) return false;
  had.recorded = bundle.version;
  had.drawn = frame;
  return true;
};
export const resting = (nodes: Nodes): ((item: Item) => boolean) => {
  const all = new WeakMap<Item, Seen>(),
    full = nodes.needsRefresh.bind(nodes);
  let quiet: Item | null = null;
  const moved = (item: Item): boolean => {
    const { object, geometry } = item;
    if (lively(item)) return true;
    const had = all.get(item),
      bundled = inBundle(had, item, nodes.nodeFrame.frameId);
    if (bundled !== null) return bundled;
    const sum = versions(object, geometry),
      own: unknown = object.userData.gpu;
    if (!had) {
      all.set(item, {
        matrix: object.matrixWorld.clone(),
        own,
        geometry: geometry.id,
        sum,
        still: -(object.id % AGAIN),
        drawn: nodes.nodeFrame.frameId,
        recorded: NEVER,
      });
      return true;
    }
    const away = !item.bundle && nodes.nodeFrame.frameId - had.drawn > 1;
    had.drawn = nodes.nodeFrame.frameId;
    if (
      away ||
      had.sum !== sum ||
      had.own !== own ||
      had.geometry !== geometry.id ||
      !had.matrix.equals(object.matrixWorld)
    ) {
      had.matrix.copy(object.matrixWorld);
      Object.assign(had, { own, geometry: geometry.id, sum, still: 0 });
      return true;
    }
    had.still += 1;
    if (had.still >= SETTLED + AGAIN) had.still = SETTLED - 1;
    return had.still < SETTLED;
  };
  nodes.needsRefresh = (item) => {
    quiet = null;
    if (moved(item)) return full(item);
    quiet = item;
    const monitor = item.getMonitor(),
      { renderId } = nodes.nodeFrame;
    if (monitor.renderId === renderId) return NONE;
    monitor.renderId = renderId;
    return SHARED;
  };
  return (item) => item === quiet;
};

import * as THREE from "three/webgpu";

export type Project = Parameters<THREE.StandardDrawingPipeline["project"]>;
interface Seen {
  look: { visible: boolean; mask: number; count: number };
  geometry: THREE.BufferGeometry;
  index: THREE.BufferAttribute | null;
  material: THREE.Material | THREE.Material[];
}
export interface Known {
  seen: Seen[];
  slow: string;
  place: THREE.Matrix4;
  ball: THREE.Sphere;
  asked: number;
}
interface Bundled {
  bundle: THREE.BundleGroup | null;
  version: number;
  material: THREE.Material;
  needsUpdate: boolean;
  getBindings: () => object[];
}
interface Kept {
  group?: unknown;
  renderBundles?: object[];
  currentPass?: { executeBundles?: (all: object[]) => void };
  currentSets?: object;
}
export interface Insides {
  _bindings: { updateForRender: (item: Bundled) => void };
  backend: { get: (one: object) => Kept };
  info: { frame: number };
}
const known = new WeakMap<THREE.Object3D, Known>(),
  one = new THREE.Sphere();
const AGAIN = 24;
export const inside = (bundle: THREE.BundleGroup): THREE.Mesh[] =>
  bundle.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
const changed = ({ seen, place }: Known, bundle: THREE.BundleGroup): boolean => {
  const all = bundle.children;
  if (seen.length !== all.length || !place.equals(bundle.matrixWorld)) return true;
  for (let k = 0; k < seen.length; k += 1) {
    const { look, geometry, index, material } = seen[k],
      o = all[k];
    if (
      !(o instanceof THREE.Mesh) ||
      o.geometry !== geometry ||
      o.geometry.index !== index ||
      o.material !== material ||
      o.visible !== look.visible ||
      o.layers.mask !== look.mask ||
      o.geometry.drawRange.count !== look.count
    )
      return true;
  }
  return false;
};
const slow = (bundle: THREE.BundleGroup): string =>
  inside(bundle)
    .map(({ castShadow, receiveShadow, geometry, material }) =>
      [castShadow, receiveShadow, geometry.drawRange.start, [material].flat()[0].version].join(),
    )
    .join(";");
const learn = (bundle: THREE.BundleGroup): Known => {
  const ball = new THREE.Sphere(),
    all = inside(bundle);
  for (const { geometry, matrixWorld } of all) {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (geometry.boundingSphere) ball.union(one.copy(geometry.boundingSphere).applyMatrix4(matrixWorld));
  }
  return {
    seen: all.map(({ geometry, material, visible, layers: { mask } }) => ({
      look: { visible, mask, count: geometry.drawRange.count },
      geometry,
      index: geometry.index,
      material,
    })),
    slow: slow(bundle),
    place: bundle.matrixWorld.clone(),
    ball,
    asked: bundle.id % AGAIN,
  };
};
const drawnIn = new WeakMap<THREE.BundleGroup, number>(),
  stale = new WeakSet<THREE.BundleGroup>();
export const recordAgain = (bundle: THREE.BundleGroup, frame: number): void => {
  if (drawnIn.get(bundle) === frame) stale.add(bundle);
  else bundle.needsUpdate = true;
};
export const lookOf = (bundle: THREE.BundleGroup, frame = NaN): Known => {
  const had = known.get(bundle);
  if (had) had.asked += 1;
  if (had && !changed(had, bundle) && (had.asked % AGAIN !== 0 || had.slow === slow(bundle))) return had;
  const made = learn(bundle);
  known.set(bundle, made);
  if (had) recordAgain(bundle, frame);
  return made;
};
type Bundle = { bundleGroup: THREE.BundleGroup };
type Item = { material: THREE.Material };
interface Listed {
  bundles: Bundle[];
  opaque: Item[];
}
const over = new WeakMap<object, Bundle[]>();
export const inOrder = (
  opaque: Item[],
  objects: (some: Item[]) => void,
  bundles: (some: Bundle[]) => void,
  all = over.get(opaque),
): void => {
  if (!all) {
    objects(opaque);
    return;
  }
  const solid = opaque.findIndex(({ material }) => material.depthWrite),
    far = solid < 0 ? opaque.length : solid,
    late = all.findIndex(({ bundleGroup }) => bundleGroup.renderOrder > 0),
    low = late < 0 ? all.length : late;
  objects(opaque.slice(0, far));
  bundles(all.slice(0, low));
  objects(opaque.slice(far));
  bundles(all.slice(low));
};
const AWAY = 30;
const met = new WeakMap<THREE.Camera, WeakMap<THREE.BundleGroup, number>>();
export const comesBack = (bundle: THREE.BundleGroup, camera: THREE.Camera, frame: number): void => {
  const by = met.get(camera) ?? new WeakMap<THREE.BundleGroup, number>();
  met.set(camera, by);
  if (frame - (by.get(bundle) ?? frame) > AWAY) recordAgain(bundle, frame);
  by.set(bundle, frame);
};
export const isInView = (
  bundle: THREE.BundleGroup,
  view: THREE.Frustum,
  camera: THREE.Camera,
  frame: number,
): boolean => {
  if (drawnIn.get(bundle) !== frame && stale.delete(bundle)) bundle.needsUpdate = true;
  if (!view.intersectsSphere(lookOf(bundle, frame).ball)) return false;
  comesBack(bundle, camera, frame);
  drawnIn.set(bundle, frame);
  return true;
};
export const nearFirst = (list: unknown, eye: THREE.Vector3): void => {
  const { bundles, opaque } = list as Listed;
  over.delete(opaque);
  if (!bundles.length) return;
  const far = new Map(
      bundles.map(({ bundleGroup: b }) => {
        const ball = known.get(b)?.ball;
        return [b, ball ? ball.center.distanceTo(eye) - ball.radius : 0];
      }),
    ),
    farOf = (b: THREE.BundleGroup): number => far.get(b) ?? 0;
  bundles.sort(({ bundleGroup: a }, { bundleGroup: b }) => a.renderOrder - b.renderOrder || farOf(a) - farOf(b));
  if (opaque.length) over.set(opaque, bundles.splice(0));
};
export class CityDrawing extends THREE.StandardDrawingPipeline {
  private readonly eye = new THREE.Vector3();

  override begin(...args: Parameters<THREE.StandardDrawingPipeline["begin"]>): void {
    super.begin(...args);
    this.eye.setFromMatrixPosition(args[0].matrixWorld);
  }

  override project(...args: Project): void {
    const [object, camera] = args;
    if (
      object.visible &&
      object instanceof THREE.BundleGroup &&
      !isInView(object, this._frustum, camera, this.renderer?.info.frame ?? 0)
    )
      return;
    super.project(...args);
  }

  override finishRenderList(list: unknown): void {
    nearFirst(list, this.eye);
    super.finishRenderList(list);
  }
}
export const drawsNow = (pass: Kept): void => {
  const { renderBundles: waiting, currentPass } = pass;
  if (!waiting?.length || !currentPass?.executeBundles) return;
  currentPass.executeBundles(waiting);
  pass.renderBundles = [];
  pass.currentSets = { attributes: {}, bindingGroups: [], pipeline: null, index: null };
};
export const recordsAgain = (renderer: Insides): void => {
  const { _bindings: bindings, backend, info } = renderer,
    update = bindings.updateForRender.bind(bindings),
    recorded = new WeakMap<object, unknown[]>();
  bindings.updateForRender = (item) => {
    update(item);
    if (!item.bundle) return;
    const now = item.getBindings().map((group) => backend.get(group).group),
      had = recorded.get(item);
    recorded.set(item, now);
    if ((had && now.some((group, k) => group !== had[k])) || item.version !== item.material.version || item.needsUpdate)
      recordAgain(item.bundle, info.frame);
  };
};

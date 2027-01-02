import * as THREE from "three/webgpu";
import { MeshletDrawingPipeline } from "three/addons/pipelines/MeshletDrawingPipeline.js";
import { createMeshlets } from "three/addons/utils/MeshletGeometryUtils.js";
import { comesBack, inside, type Known, lookOf, nearFirst, type Project } from "./drawing.ts";
import { readsOwn } from "./own.ts";
import { alive } from "./rest.ts";

type Dress = (m: THREE.Material, o: THREE.Object3D, casts: boolean) => THREE.NodeMaterial | null;
interface Batch {
  meshes: THREE.Mesh[];
  prepassMeshes: THREE.Mesh[];
}
type Asked = [o: THREE.Object3D, shape: THREE.BufferGeometry, m: THREE.Material | null, part: unknown];
interface Inner {
  _capture: object | null;
  _meshletsEnabled: boolean;
  _shadowPass: boolean;
  _depth: number;
  _isMeshlet(...asked: Asked): boolean;
  _isSupportedMaterial: (m: THREE.Material) => boolean;
  _clusters: Map<THREE.BufferGeometry, object>;
  _onGeometryDispose: () => void;
  _updateGeometry(shape: THREE.BufferGeometry): void;
  createBatch(...entry: unknown[]): Batch;
}
type Made = THREE.StandardDrawingPipeline & Inner;
const Meshlets = MeshletDrawingPipeline as unknown as new () => Made,
  plainly = THREE.StandardDrawingPipeline.prototype;

interface Block {
  look: Known;
  taken: Set<THREE.Object3D>;
}
interface City {
  group: THREE.BundleGroup;
  blocks: Map<THREE.BundleGroup, Block>;
  met: Set<THREE.BundleGroup>;
  changed: boolean;
}
const NONE: ReadonlySet<THREE.Object3D> = new Set();
const standsIn = (o: THREE.Object3D, scene: THREE.Object3D): boolean => {
  let top = o;
  while (top.parent) top = top.parent;
  return top === scene;
};
const held = (shape: THREE.BufferGeometry): THREE.BufferGeometry | null => {
  const { position, normal } = shape.attributes,
    all = Object.entries(shape.attributes);
  if (!position || !normal || shape.index?.array.length === 0) return null;
  if (!all.every(([, a]) => a instanceof THREE.BufferAttribute && a.array.length)) return null;
  const same = ({ array, itemSize, normalized }: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) =>
      new THREE.BufferAttribute(array, itemSize, normalized),
    copy = new THREE.BufferGeometry();
  for (const [name, a] of all) copy.setAttribute(name, same(a));
  if (shape.index) copy.setIndex(same(shape.index));
  copy.boundingSphere = shape.boundingSphere;
  return copy;
};
export class CityMeshlets extends Meshlets {
  private readonly eye = new THREE.Vector3();
  private readonly cities = new WeakMap<object, City>();
  private pass: object = this;
  private readonly waiting = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  private readonly looks = new WeakSet<Known>();
  private readonly reads = new WeakMap<THREE.Material, boolean>();
  private city: City | null = null;
  private taken = NONE;
  private until = 0;

  private readonly dress: Dress;
  private readonly msEach: number;

  constructor(dress: Dress, msEach: number) {
    super();
    this.dress = dress;
    this.msEach = msEach;
  }

  private dressFor(o: THREE.Object3D): THREE.NodeMaterial | null {
    const source = (o as THREE.Mesh).material as THREE.Material,
      mine = this.dress(source, o, false);
    if (!mine || mine.positionNode) return null;
    let reads = this.reads.get(mine);
    if (reads === undefined) this.reads.set(mine, (reads = readsOwn(mine)));
    return reads ? null : mine;
  }

  private fits(o: THREE.Mesh): boolean {
    const known = this._clusters.has(o.geometry) || this.waiting.has(o.geometry),
      mine = known && !o.userData.casts ? this.dressFor(o) : null;
    return mine !== null && super._isMeshlet(o, o.geometry, mine, null);
  }

  private hold(bundle: THREE.BundleGroup): void {
    const look = lookOf(bundle);
    if (this.looks.has(look)) return;
    this.looks.add(look);
    for (const o of inside(bundle)) {
      const { geometry } = o;
      if (this._clusters.has(geometry) || this.waiting.has(geometry) || o.userData.casts) continue;
      const mine = this.dressFor(o),
        shape = mine && this._isSupportedMaterial(mine) ? held(geometry) : null;
      if (!shape) continue;
      this.waiting.set(geometry, shape);
      geometry.addEventListener("dispose", () => this.waiting.delete(geometry));
      geometry.addEventListener("dispose", this._onGeometryDispose);
    }
  }

  override _updateGeometry(): void {}

  private take(bundle: THREE.BundleGroup, city: City): ReadonlySet<THREE.Object3D> {
    const look = lookOf(bundle),
      had = city.blocks.get(bundle);
    city.met.add(bundle);
    if (had?.look === look) return had.taken;
    const fit = inside(bundle).filter((o) => o.visible && this.fits(o));
    for (const { geometry } of fit) {
      const shape = this.waiting.get(geometry);
      if (!shape) continue;
      if (performance.now() > this.until) {
        if (had) bundle.needsUpdate = city.changed = true;
        city.blocks.delete(bundle);
        return NONE;
      }
      this.waiting.delete(geometry);
      this._clusters.set(geometry, Object.assign(createMeshlets(shape), { geometry }));
    }
    const taken = new Set<THREE.Object3D>(fit);
    city.blocks.set(bundle, { look, taken });
    if (taken.size || had?.taken.size) bundle.needsUpdate = city.changed = true;
    return taken;
  }

  private settle(city: City, scene: THREE.Object3D): void {
    for (const [bundle, { look }] of city.blocks)
      if (!city.met.has(bundle) && (this._frustum.intersectsSphere(look.ball) || !standsIn(bundle, scene))) {
        city.blocks.delete(bundle);
        bundle.needsUpdate = city.changed = true;
      }
    city.met.clear();
    if (!city.changed) return;
    city.changed = false;
    city.group.children = [...city.blocks.values()].flatMap(({ taken }) => [...taken]);
    city.group.needsUpdate = true;
  }

  override begin(...args: Parameters<Made["begin"]>): void {
    super.begin(...args);
    const [camera, pass] = args;
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.pass = pass as object;
    this.until = performance.now() + this.msEach;
  }

  override project(...args: Project): void {
    const [object, camera, ...rest] = args;
    if (object instanceof THREE.Scene && !this.city && this._meshletsEnabled && this._depth === 1) {
      const city = this.cities.get(this.pass) ?? {
        group: new THREE.BundleGroup(),
        blocks: new Map(),
        met: new Set(),
        changed: false,
      };
      this.cities.set(this.pass, city);
      this.city = city;
      super.project(...args);
      this.city = null;
      this.settle(city, object);
      if (city.group.children.length) super.project(city.group, camera, ...rest);
      return;
    }
    if (!(object instanceof THREE.BundleGroup)) {
      super.project(...args);
      return;
    }
    if (!object.visible) return;
    this.hold(object);
    if (!this._frustum.intersectsSphere(lookOf(object).ball)) return;
    comesBack(object, camera, this.renderer?.info.frame ?? 0);
    this.taken = this.city ? this.take(object, this.city) : NONE;
    plainly.project.call(this, ...args);
    this.taken = NONE;
  }

  override _isMeshlet(...[o, shape, , part]: Asked): boolean {
    const mine = this._capture ? this.dressFor(o) : null;
    return mine !== null && super._isMeshlet(o, shape, mine, part);
  }

  override pushRenderItem(...args: Parameters<Made["pushRenderItem"]>): void {
    const [list, o, shape, material, ...rest] = args;
    if (this.taken.has(o)) return;
    super.pushRenderItem(list, o, shape, this._capture ? (this.dressFor(o) ?? material) : material, ...rest);
  }

  override finishRenderList(list: unknown): void {
    nearFirst(list, this.eye);
    super.finishRenderList(list);
  }

  override createBatch(...entry: unknown[]): Batch {
    const batch = super.createBatch(...entry);
    for (const { material } of [...batch.meshes, ...batch.prepassMeshes]) alive.add(material as THREE.Material);
    return batch;
  }
}

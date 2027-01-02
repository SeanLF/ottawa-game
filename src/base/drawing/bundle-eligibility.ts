import * as THREE from "three/webgpu";
import { MOVING } from "./shader-nodes/moving-objects.ts";

interface Facts {
  plain: boolean;
  stands: boolean;
  clear: boolean;
  hooked: boolean;
  moves: boolean;
  culled: boolean;
}
export const mayRest = ({ plain, stands, clear, hooked, moves, culled }: Facts): boolean =>
  plain && stands && culled && !clear && !hooked && !moves;
const factsOf = (o: THREE.Object3D): Facts => ({
  plain: o instanceof THREE.Mesh && o.constructor === THREE.Mesh && !o.children.length,
  stands: !o.matrixAutoUpdate && o.parent?.matrixAutoUpdate === false && "isGroup" in o.parent,
  clear: o instanceof THREE.Mesh && [o.material].flat().some((m: THREE.Material) => m.transparent),
  hooked:
    o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender ||
    o.onAfterRender !== THREE.Object3D.prototype.onAfterRender,
  moves: o.layers.isEnabled(MOVING),
  culled: o.frustumCulled,
});
const isBundle = (o: THREE.Object3D): o is THREE.BundleGroup => "isBundleGroup" in o;
const bundleIn = (home: THREE.Object3D, renderOrder: number): THREE.BundleGroup => {
  const had = home.children.filter(isBundle).find((b) => b.renderOrder === renderOrder);
  if (had) return had;
  const { matrixAutoUpdate, matrixWorldAutoUpdate } = home,
    made = Object.assign(new THREE.BundleGroup(), { renderOrder, matrixAutoUpdate, matrixWorldAutoUpdate });
  made.matrixWorld.copy(home.matrixWorld);
  made.parent = home;
  home.children.push(made);
  return made;
};
export const settle = (o: THREE.Object3D): void => {
  const { parent } = o;
  if (!parent || isBundle(parent) || !mayRest(factsOf(o))) return;
  const bundle = bundleIn(parent, o.renderOrder);
  parent.children.splice(parent.children.indexOf(o), 1);
  bundle.children.push(o);
  o.parent = bundle;
  bundle.needsUpdate = true;
};
export const meshesIn = (group: THREE.Object3D | null | undefined): THREE.Mesh[] =>
  (group?.children ?? [])
    .flatMap((o) => (isBundle(o) ? o.children : [o]))
    .filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);

import type * as THREE from "three";

export const MOVING = 4;
const all = new Set<THREE.Object3D>();
export const moves = <O extends THREE.Object3D>(o: O): O => {
  (o as THREE.EventDispatcher<{ dispose: object }>).addEventListener("dispose", () => {
    all.delete(o);
  });
  o.castShadow = true;
  o.layers.enable(MOVING);
  all.add(o);
  return o;
};
export const shown = (o: THREE.Object3D): void => {
  o.layers.set(0);
  if (all.has(o)) o.layers.enable(MOVING);
};
const specialBranch = (object: THREE.Object3D) =>
  "isLOD" in object || "isClippingGroup" in object || "isBundleGroup" in object;
const orderOf = (object: THREE.Object3D, root: THREE.Scene, layers: THREE.Layers, initial: number) => {
  let order: number | undefined,
    special = false;
  if (!object.visible) return undefined;
  for (let parent = object.parent; parent; parent = parent.parent) {
    if (!parent.visible) return undefined;
    if (parent === root) return special ? null : (order ?? initial);
    if (all.has(parent)) return undefined;
    special ||= specialBranch(parent);
    if ("isGroup" in parent && parent.layers.test(layers)) order ??= parent.renderOrder;
  }
  return undefined;
};
export const movingBranches = (root: THREE.Scene, layers: THREE.Layers, order: number) => {
  const found: [THREE.Object3D, number][] = [];
  for (const object of all) {
    const inherited = orderOf(object, root, layers, order);
    if (inherited === null) return null;
    if (inherited !== undefined) found.push([object, inherited]);
  }
  return found;
};
export const without = (work: () => void): void => {
  for (const o of all) o.castShadow = false;
  try {
    work();
  } finally {
    for (const o of all) o.castShadow = true;
  }
};

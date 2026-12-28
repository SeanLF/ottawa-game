import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { mismatches } from "./mismatch.ts";

type Dress = (m: THREE.Material, o: THREE.Object3D, casts: boolean) => THREE.NodeMaterial | null;
const UNTOUCHED = THREE.Material.prototype.onBeforeCompile;
const asked = new WeakMap<THREE.NodeMaterial, { needs: ReadonlySet<string>; pictures: boolean }>();
const looksAt = (m: THREE.NodeMaterial): { needs: ReadonlySet<string>; pictures: boolean } => {
  const had = asked.get(m);
  if (had) return had;
  const needs = new Set<string>();
  let pictures = false;
  for (const [slot, node] of Object.entries(m) as [string, Node | null][]) {
    if (!slot.endsWith("Node") || !node?.isNode) continue;
    node.traverse((n: Node) => {
      const one = n as Node & { isTextureNode?: boolean; getAttributeName?: (b: null) => string };
      if (one.isTextureNode) pictures = true;
      if (one.type === "AttributeNode" && one.getAttributeName) needs.add(one.getAttributeName(null));
    });
  }
  const found = { needs, pictures };
  asked.set(m, found);
  return found;
};
const called = (m: THREE.Material, o: THREE.Object3D): string =>
  m.name || o.name || m.customProgramCacheKey().slice(0, 40) || m.type;
export const census = (scene: THREE.Object3D, dress: Dress): Record<string, number> => {
  const found = new Map<string, number>();
  scene.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mesh = o as THREE.Mesh;
    for (const m of [mesh.material].flat()) {
      if ("isNodeMaterial" in m) continue;
      const mine = dress(m, mesh, false),
        seen = mine && looksAt(mine);
      const lines = mismatches({
        name: called(m, mesh),
        drawn: mine !== null,
        lost: m.onBeforeCompile !== UNTOUCHED && Boolean(mine?.name.startsWith("plain ")),
        picture: Boolean((m as THREE.MeshStandardMaterial).map) && seen !== null && !seen.pictures,
        needs: seen?.needs ?? new Set(),
        has: Object.keys(mesh.geometry.attributes),
      });
      for (const line of lines) found.set(line, (found.get(line) ?? 0) + 1);
    }
  });
  return Object.fromEntries([...found].sort(([a], [b]) => a.localeCompare(b)));
};

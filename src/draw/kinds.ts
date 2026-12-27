import type * as THREE from "three";

const nameOf = (o: THREE.Mesh): string => {
  const m = Array.isArray(o.material) ? o.material[0] : o.material,
    key = m.name || m.customProgramCacheKey();
  return key && key.length < 40 ? key : `${m.type} ${o.name || o.parent?.name || ""}`;
};
/** For tools/phone.py: which kinds of material are in the picture with how many triangles, and one of them left out until it asks for another. */
export const kinds = (scene: THREE.Scene) => {
  let out = "";
  const held = new Set<THREE.Object3D>(),
    each = (job: (o: THREE.Mesh, name: string) => void): void => {
      scene.traverseVisible((o) => {
        if ("isMesh" in o) job(o as THREE.Mesh, nameOf(o as THREE.Mesh));
      });
    };
  return {
    list: (): [string, number, number][] => {
      const all = new Map<string, [number, number]>();
      each((o, name) => {
        const {
            index,
            attributes: { position },
            drawRange,
          } = o.geometry,
          many = "isInstancedMesh" in o ? (o as THREE.InstancedMesh).count : 1,
          row = all.get(name) ?? [0, 0];
        all.set(name, [
          row[0] + 1,
          row[1] + (Math.min(index?.count ?? position?.count ?? 0, drawRange.count) / 3) * many,
        ]);
      });
      return [...all]
        .map(([name, [n, tris]]): [string, number, number] => [name, n, Math.round(tris)])
        .sort((a, b) => b[2] - a[2]);
    },
    leave: (name: string): void => {
      out = name;
    },
    /** Around the drawing of a picture, so whoever shows and hides things for the game never notices. */
    hide: (): void => {
      if (out)
        each((o, name) => {
          if (name === out) held.add(o);
        });
      for (const o of held) o.visible = false;
    },
    back: (): void => {
      for (const o of held) o.visible = true;
      held.clear();
    },
  };
};

import * as THREE from "three";
import { type Shape, shapeOf } from "../buildings/modelled";

interface Run {
  from: number;
  to: number;
}
/** Many far models in one mesh, so that they cost one draw: `show` says which of them stand there, and the list of triangles is written again only when that changes. */
export const flock = (whole: THREE.Object3D, material: THREE.Material) => {
  const at: number[] = [],
    wall: number[] = [],
    tone: number[] = [],
    index: number[] = [],
    runs = new Map<string, Run>(),
    p = new THREE.Vector3();
  whole.updateMatrixWorld(true);
  whole.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const { position, _wall, color } = o.geometry.attributes as Record<string, THREE.BufferAttribute>,
      start = at.length / 3,
      from = index.length,
      own = o.geometry.index,
      name = String(o.userData.name ?? o.name);
    for (let k = 0; k < position.count; k += 1) {
      p.fromBufferAttribute(position, k).applyMatrix4(o.matrixWorld);
      at.push(p.x, p.y, p.z);
      wall.push(_wall.getX(k), _wall.getY(k), _wall.getZ(k), _wall.getW(k));
      tone.push(color.getX(k), color.getY(k), color.getZ(k), color.getW(k));
    }
    for (let k = 0; k < (own?.count ?? position.count); k += 1) index.push(start + (own?.getX(k) ?? k));
    runs.set(name, { from, to: index.length });
  });
  const g = new THREE.BufferGeometry(),
    all = Uint32Array.from(index),
    live = new THREE.BufferAttribute(new Uint32Array(all.length), 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("_wall", new THREE.Float32BufferAttribute(wall, 4));
  g.setAttribute(
    "color",
    new THREE.BufferAttribute(
      Uint16Array.from(tone, (v) => Math.round(v * 65535)),
      4,
      true,
    ),
  );
  g.setIndex(live);
  g.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  let told = "";
  const show = (names: readonly string[]) => {
    const key = names.join();
    if (key === told) return;
    told = key;
    let to = 0;
    for (const n of names) {
      const r = runs.get(n);
      if (!r) continue;
      (live.array as Uint32Array).set(all.subarray(r.from, r.to), to);
      to += r.to - r.from;
    }
    live.needsUpdate = true;
    g.setDrawRange(0, to);
  };
  /** One of them alone, for whoever wants to know where it is solid. */
  const shape = (name: string): Shape | null => {
    const r = runs.get(name);
    return r
      ? shapeOf([
          {
            position: g.attributes.position as THREE.BufferAttribute,
            index: all.subarray(r.from, r.to),
            matrix: new THREE.Matrix4(),
          },
        ])
      : null;
  };
  return { mesh, show, shape, names: [...runs.keys()] };
};

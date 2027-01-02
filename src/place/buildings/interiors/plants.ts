import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { dFdx, dFdy, log2, texture, uniform, uv, vec3, vec4 } from "three/tsl";
import { MeshStandardNodeMaterial } from "three/webgpu";
import { AGAIN, packed } from "../../../base/asset-loading/ktx2-loader.ts";
import { picture } from "../../nature/plants/image-loading.ts";
import { lasting } from "./release.ts";

interface Grown {
  from: "tree" | "fern";
  high: number;
  foot: number;
}
const GROWN: Record<string, Grown> = {
  tree: { from: "tree", high: 3.1, foot: 0.45 },
  tree_big: { from: "tree", high: 9.2, foot: 0.36 },
  tree_bed: { from: "tree", high: 3.7, foot: 0.36 },
  fern: { from: "fern", high: 1.75, foot: 0.4 },
  planter: { from: "tree", high: 2.3, foot: 0.45 },
};
const CANVAS: Record<string, [number, number, number]> = {
  stall_orchard: [0.62, 0.27, 0.13],
  stall_bakery: [0.72, 0.47, 0.17],
  stall_flowers: [0.16, 0.38, 0.36],
  stall_corn: [0.36, 0.42, 0.16],
  stall_blooms: [0.5, 0.17, 0.3],
  stall_maple: [0.6, 0.12, 0.08],
  stage: [0.5, 0.17, 0.12],
};
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  kept = new Map<string, Promise<THREE.Mesh[]>>();
const leafy = (map: THREE.Texture, tone: number): MeshStandardNodeMaterial => {
  const { width, height } = map.source.data as { width: number; height: number },
    size = uniform(new THREE.Vector2(width || 1024, height || 512)),
    at = uv(),
    seen = texture(map, at),
    texel = at.mul(size),
    ddx = dFdx(texel),
    ddy = dFdy(texel),
    boost = log2(ddx.dot(ddx).max(ddy.dot(ddy)))
      .mul(0.5)
      .max(0)
      .mul(0.28)
      .add(1),
    tint = new THREE.Color(tone),
    m = new MeshStandardNodeMaterial({
      side: THREE.DoubleSide,
      alphaTest: 0.42,
      roughness: 0.8,
      envMapIntensity: 0.6,
    });
  m.colorNode = vec4(seen.rgb.mul(vec3(tint.r, tint.g, tint.b)), seen.a.mul(boost));
  return m;
};
const part = (root: THREE.Group, name: string, material: THREE.Material, over = false): THREE.Mesh => {
  root.updateMatrixWorld(true);
  const m = root.getObjectByName(name) as THREE.Mesh,
    g = new THREE.BufferGeometry();
  for (const a of ["position", "normal", "uv"]) {
    const was = m.geometry.getAttribute(a),
      data = new Float32Array(was.count * was.itemSize);
    for (let k = 0; k < was.count; k += 1)
      for (let q = 0; q < was.itemSize; q += 1)
        data[k * was.itemSize + q] =
          over && a === "uv" && q === 1 ? 1 - was.getComponent(k, q) : was.getComponent(k, q);
    g.setAttribute(a, new THREE.BufferAttribute(data, was.itemSize));
  }
  return new THREE.Mesh(g.setIndex(m.geometry.getIndex()).applyMatrix4(m.matrixWorld), material);
};
const make: Record<Grown["from"], () => Promise<THREE.Mesh[]>> = {
  tree: async () => {
    const [{ scene }, leaf, bark, rough] = await Promise.all([
      loader.loadAsync("/trees/locust.glb"),
      packed("trees-locust-leaf", true, AGAIN),
      packed("trees-bark-willow-color", true, AGAIN),
      packed("trees-bark-willow-normal", false, AGAIN),
    ]);
    for (const t of [bark, rough]) {
      t.repeat.set(2, 1);
      lasting.add(t);
    }
    return [
      part(scene, "near", leafy(leaf, 0xffffff)),
      part(scene, "bark", new THREE.MeshStandardMaterial({ map: bark, normalMap: rough, roughness: 0.95 })),
    ];
  },
  fern: async () => {
    const [{ scene }, page] = await Promise.all([
      loader.loadAsync("/low/fern.glb"),
      picture("/low/fern-page.webp", true),
    ]);
    return [part(scene, "near", leafy(page, 0xffffff), true)];
  },
};
export const broughtBy = (file: THREE.Object3D): Set<{ dispose: () => void }> => {
  const all = new Set<{ dispose: () => void }>();
  file.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    all.add(o.geometry as THREE.BufferGeometry);
    for (const m of [o.material].flat() as THREE.Material[]) {
      all.add(m);
      for (const t of Object.values(m)) if (t instanceof THREE.Texture && !lasting.has(t)) all.add(t);
    }
  });
  return all;
};
export const planted = async (id: string, root: THREE.Group): Promise<THREE.Group> => {
  const how = GROWN[id],
    cloth = CANVAS[id];
  if (cloth)
    root.traverse((o) => {
      const ink = o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).getAttribute("color") : null;
      if (ink)
        for (let k = 0; k < ink.count; k += 1)
          if (Math.round(ink.getW(k) * 10) === 4)
            ink.setXYZ(
              k,
              ...(cloth.map((c, q) => Math.min(1, c * (0.5 + ink.getComponent(k, q)))) as [number, number, number]),
            );
    });
  if (!how) return root;
  const own = kept.get(how.from) ?? make[how.from]();
  kept.set(how.from, own);
  for (const m of await own) {
    lasting.add(m.geometry);
    const mine = new THREE.Mesh(m.geometry, m.material);
    mine.position.y = how.foot;
    mine.scale.setScalar(how.high);
    root.add(mine);
  }
  return root;
};
const cards = (
  list: { wide: number; high: number; turn: number; u: [number, number]; hang: boolean; off: number }[],
): THREE.BufferGeometry => {
  const at: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (const { wide, high, turn, u, hang, off } of list) {
    const o = at.length / 3,
      c = Math.cos(turn),
      s = Math.sin(turn),
      [v0, v1] = hang ? [0, 1] : [0.02, 0.57];
    for (const [side, up] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      at.push((c * side * wide) / 2 + s * off, hang ? (up - 1) * high : up * high, (s * side * wide) / 2 + c * off);
      normal.push(s * 0.35, 0.86, c * 0.35);
      uv.push(side < 0 ? u[0] : u[1], up ? v1 : v0);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g.setIndex(index);
};
const bush = (wide: number, high: number) =>
  cards([
    { wide, high, turn: 0.1, u: [0, 0.5], hang: false, off: 0 },
    { wide, high, turn: 1.15, u: [0.5, 1], hang: false, off: 0 },
    { wide, high, turn: 2.2, u: [0.5, 0], hang: false, off: 0 },
  ]);
const SORTS = {
  fern: { page: "/low/fern-cards.webp", tone: 0xf0ffdc, make: () => bush(0.92, 0.5) },
  sedge: { page: "/low/sedge-cards.webp", tone: 0xe8f5d0, make: () => bush(0.8, 0.46) },
  pink: { page: "/low/pink-cards.webp", tone: 0xffffff, make: () => bush(0.8, 0.44) },
  daisy: { page: "/low/daisy-cards.webp", tone: 0xffffff, make: () => bush(0.8, 0.44) },
  vine: {
    page: "/trees/willow-clump.webp",
    tone: 0xa9d68f,
    make: () =>
      cards([
        { wide: 0.9, high: 1.25, turn: 0, u: [0.05, 0.95], hang: true, off: 0.03 },
        { wide: 0.7, high: 0.95, turn: 0.35, u: [0.95, 0.05], hang: true, off: 0.13 },
      ]).rotateY(Math.PI / 2),
  },
};
export type Sort = keyof typeof SORTS;
export interface Leaf {
  x: number;
  y: number;
  z: number;
  turn: number;
  size: number;
  sort: Sort;
}
const drawn = new Map<Sort, Promise<MeshStandardNodeMaterial>>();
export const leaves = async (all: readonly Leaf[]): Promise<THREE.InstancedMesh[]> => {
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    top = new THREE.Vector3(0, 1, 0),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    sorts = [...new Set(all.map((l) => l.sort))];
  return Promise.all(
    sorts.map(async (sort) => {
      const { page, tone, make: shape } = SORTS[sort],
        list = all.filter((l) => l.sort === sort),
        material = drawn.get(sort) ?? picture(page, true).then((t) => leafy(t, tone));
      drawn.set(sort, material);
      const mesh = new THREE.InstancedMesh(shape(), await material, list.length);
      list.forEach((l, k) => {
        mesh.setMatrixAt(k, m.compose(at.set(l.x, l.z, -l.y), q.setFromAxisAngle(top, l.turn), size.setScalar(l.size)));
      });
      mesh.computeBoundingSphere();
      return mesh;
    }),
  );
};

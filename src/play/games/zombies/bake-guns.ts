import { existsSync } from "node:fs";
import { Matrix4, Vector3 } from "three";
import { writer } from "../../../../tools/models/glb.ts";
import { io } from "../../../life/people/gltf-source.ts";

interface GunRow {
  file: string;
  by: number;
  grip: [number, number];
  slides: (box: number[]) => boolean;
}
const [from, out] = process.argv.slice(2),
  ROWS: Record<string, GunRow> = {
    pistol: { file: "pistol-1", by: 0.1126, grip: [-0.02, -0.02], slides: ([, low]: number[]) => low >= 0.41 },
    sawn: { file: "shotgun-sawedoff", by: 0.15, grip: [-0.04, 0.02], slides: () => false },
    shotgun: {
      file: "shotgun-2",
      by: 0.17,
      grip: [-0.02, -0.1],
      slides: ([left, , right]: number[]) => left > 1.3 && right < 2.45 && right > 2.3,
    },
    fast: { file: "submachinegun-2", by: 0.155, grip: [0.02, -0.02], slides: () => false },
    rifle: {
      file: "sniperrifle-6",
      by: 0.155,
      grip: [0, -0.12],
      slides: ([left, , right, , side]: number[]) => left > 0.2 && right < 0.32 && side > 0.25,
    },
  },
  write = writer(io, true),
  turn = new Matrix4().makeRotationY(-Math.PI / 2);
for (const [name, { file, by, grip, slides }] of Object.entries(ROWS)) {
  const path = `${out}/gun-1-${name}.glb`;
  if (existsSync(path)) {
    console.log(`${path} is there already`);
    continue;
  }
  const at: number[] = [],
    up: number[] = [],
    tone: number[] = [],
    index: number[] = [],
    own: number[] = [],
    of = new Map<string, number>(),
    root: number[] = [],
    find = (k: number) => {
      while (root[k] !== k) k = root[k] = root[root[k]];
      return k;
    };
  for (const node of (await io.read(`${from}/${file}.glb`)).getRoot().listNodes())
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const base = at.length / 3,
        P = p.getAttribute("POSITION"),
        N = p.getAttribute("NORMAL"),
        I = p.getIndices(),
        material = p.getMaterial();
      if (!material) throw new Error("no material");
      if (!P) throw new Error("no position");
      if (!N) throw new Error("no normal");
      if (!I) throw new Error("no indices");
      const paint = material.getBaseColorFactor(),
        m = new Matrix4().fromArray(node.getWorldMatrix());
      for (let k = 0; k < P.getCount(); k += 1) {
        const v = new Vector3(...P.getElement(k, [])).applyMatrix4(m),
          key = v
            .toArray()
            .map((q) => Math.round(q * 2000))
            .join();
        let idx = of.get(key);
        if (idx === undefined) {
          idx = root.length;
          of.set(key, idx);
          root.push(root.length);
        }
        own.push(idx);
        at.push(...v.toArray());
        up.push(...new Vector3(...N.getElement(k, [])).transformDirection(m).transformDirection(turn).toArray());
        tone.push(...paint);
      }
      for (let k = 0; k < I.getCount(); k += 3) {
        const t = [0, 1, 2].map((q) => base + I.getScalar(k + q));
        index.push(...t);
        root[find(own[t[0]])] = find(own[t[1]]);
        root[find(own[t[1]])] = find(own[t[2]]);
      }
    }
  const boxes = new Map<number, number[]>();
  own.forEach((o, k) => {
    const r = find(o),
      [x, y, z] = at.slice(k * 3, k * 3 + 3),
      b = boxes.get(r) ?? [9, 9, -9, -9, -9];
    boxes.set(r, [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y), Math.max(b[4], z)]);
  });
  const boxOf = (r: number) => {
    const box = boxes.get(r);
    if (!box) throw new Error("no box");
    return box;
  };
  const uv = own.flatMap((o) => [0, slides(boxOf(find(o))) ? 1 : 0]),
    v = new Vector3();
  let far = -9,
    high = -9;
  for (let k = 0; k < at.length; k += 3) {
    v.fromArray(at, k)
      .sub(new Vector3(...grip, 0))
      .multiplyScalar(by)
      .applyMatrix4(turn);
    v.toArray(at, k);
    far = Math.max(far, v.z);
    high = Math.max(high, v.y);
  }
  const tips: number[] = [];
  for (let k = 0; k < at.length; k += 3) if (at[k + 2] > far - 0.01) tips.push(at[k + 1]);
  console.log(
    name,
    await write(
      path,
      at,
      up,
      { COLOR_0: ["VEC4", 4, Float32Array, tone, false], TEXCOORD_0: ["VEC2", 2, Float32Array, uv, false] },
      index,
    ),
    "triangles, muzzle",
    [(Math.min(...tips) + Math.max(...tips)) / 2, far].map((q) => +q.toFixed(3)),
    "highest",
    +high.toFixed(3),
    "slides",
    uv.filter(Boolean).length,
  );
}

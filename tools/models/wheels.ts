import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { type Node as GltfNode, NodeIO, type Root } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { Matrix4, Quaternion, Vector3 } from "three";
import { type Extra, slim, writer } from "./glb.ts";

const [from, to] = process.argv.slice(2),
  here = createRequire(import.meta.url),
  lib = new URL("../../node_modules/three/examples/jsm/libs/draco/gltf/", import.meta.url).pathname,
  box: { exports: (() => unknown) | Record<string, unknown> } = { exports: {} };
new Function("module", "exports", "require", "__dirname", "__filename", readFileSync(`${lib}draco_decoder.js`, "utf8"))(
  box,
  box.exports,
  here,
  lib,
  "",
);
const decoder = box.exports;
if (typeof decoder !== "function") throw new TypeError("the draco decoder did not load");
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "draco3d.decoder": await decoder(), "meshopt.encoder": MeshoptEncoder });
mkdirSync(`${to}/rides`, { recursive: true });
const write = writer(io);
const gather = (root: Root) => {
  const at: number[] = [],
    up: number[] = [],
    uv: number[] = [],
    sort: number[] = [],
    bone: number[] = [],
    share: number[] = [],
    index: number[] = [],
    spots: [GltfNode, Matrix4][] = [],
    v = new Vector3(),
    m3 = new Matrix4();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(),
      skin = node.getSkin();
    if (!mesh) continue;
    const base = spots.length,
      world = new Matrix4().fromArray(node.getWorldMatrix());
    if (skin)
      skin.listJoints().forEach((j, k) => {
        const inverse = skin.getInverseBindMatrices();
        if (!inverse) throw new Error("a skin has no inverse bind matrices");
        spots.push([j, new Matrix4().fromArray(inverse.getElement(k, []))]);
      });
    else spots.push([node, new Matrix4()]);
    for (const p of mesh.listPrimitives()) {
      const start = at.length / 3,
        P = p.getAttribute("POSITION"),
        N = p.getAttribute("NORMAL"),
        U = p.getAttribute("TEXCOORD_0"),
        J = p.getAttribute("JOINTS_0"),
        W = p.getAttribute("WEIGHTS_0"),
        mat = p.getMaterial(),
        I = p.getIndices();
      if (!P || !mat) throw new Error("a primitive has no positions or material");
      for (let k = 0; k < P.getCount(); k += 1) {
        at.push(...P.getElement(k, []));
        up.push(...(N ? N.getElement(k, []) : [0, 1, 0]));
        uv.push(...(U && mat.getBaseColorTexture() ? U.getElement(k, []) : [-1, -1]));
        sort.push(/glass/i.test(mat.getName()) ? 1 : /emis/i.test(mat.getName()) ? 2 : 0);
        const j = J ? J.getElement(k, []) : [0, 0, 0, 0],
          w = W && skin ? W.getElement(k, []) : [1, 0, 0, 0],
          best = [0, 1, 2, 3].sort((a, b) => w[b] - w[a]).slice(0, 3),
          sum = best.reduce((a, q) => a + w[q], 0) || 1;
        bone.push(...best.map((q) => base + (skin ? j[q] : 0)));
        share.push(...best.map((q) => w[q] / sum));
      }
      if (I) for (let k = 0; k < I.getCount(); k += 1) index.push(start + I.getScalar(k));
      else for (let k = 0; k < P.getCount(); k += 1) index.push(start + k);
      if (!skin && !root.listAnimations().length)
        for (let k = start; k < at.length / 3; k += 1) {
          v.fromArray(at, k * 3)
            .applyMatrix4(world)
            .toArray(at, k * 3);
          v.fromArray(up, k * 3)
            .transformDirection(m3.copy(world))
            .toArray(up, k * 3);
        }
    }
  }
  return {
    at: new Float32Array(at),
    up: new Float32Array(up),
    uv,
    sort,
    bone,
    share,
    index: new Uint32Array(index),
    spots,
  };
};
const half = (v: number): number => {
  const f = new Float32Array([v]),
    x = new Uint32Array(f.buffer)[0],
    s = (x >>> 16) & 0x8000,
    e = ((x >>> 23) & 0xff) - 112,
    m = x & 0x7fffff;
  return e <= 0 ? (e < -10 ? s : s | ((m | 0x800000) >> (14 - e))) : e >= 31 ? s | 0x7c00 : s | (e << 10) | (m >> 13);
};
type Rider = {
  id: string;
  bones: number;
  frames: number;
  acts: { ride: [number, number, number, number] };
  tall: number;
  adult: boolean;
};
const riders: Rider[] = [],
  RATE = 24;
for (const [id, file, adult] of [
  ["ride1", "cyc1", 1],
  ["ride2", "cyc2", 1],
  ["ride3", "cyc3", 1],
  ["ride4", "cyc4", 1],
  ["ride5", "cyc5", 1],
  ["ride6", "cyc6", 1],
  ["ride7", "cyc8", 1],
  ["ride8", "cyc7", 0],
] as [string, string, number][]) {
  const root = (await io.read(`${from}/${file}.glb`)).getRoot(),
    g = gather(root),
    clip = root.listAnimations()[0],
    parent = new Map<GltfNode, GltfNode>();
  for (const n of root.listNodes()) for (const c of n.listChildren()) parent.set(c, n);
  const tracks = clip.listChannels().flatMap((c) => {
      const sampler = c.getSampler(),
        input = sampler?.getInput(),
        node = c.getTargetNode(),
        t = input?.getArray(),
        v = sampler?.getOutput();
      return t && v && node ? [{ node, path: c.getTargetPath(), t, v }] : [];
    }),
    long = Math.max(...tracks.map((t) => t.t[t.t.length - 1])),
    frames = Math.max(2, Math.round(long * RATE)),
    table = new Uint16Array(g.spots.length * 3 * frames * 4),
    low = new Vector3(),
    high = new Vector3(0, 0, 0);
  const sample = (time: number): Matrix4[] => {
    const own = new Map<GltfNode, { t: Vector3; r: Quaternion; s: Vector3 }>(
      root.listNodes().map((n) => [
        n,
        {
          t: new Vector3(...n.getTranslation()),
          r: new Quaternion(...n.getRotation()),
          s: new Vector3(...n.getScale()),
        },
      ]),
    );
    for (const { node, path, t, v } of tracks) {
      let k = 0;
      while (k < t.length - 2 && t[k + 1] < time) k += 1;
      const a = v.getElement(k, []),
        b = v.getElement(Math.min(k + 1, t.length - 1), []),
        f = Math.max(0, Math.min(1, (time - t[k]) / (t[Math.min(k + 1, t.length - 1)] - t[k] || 1))),
        o = own.get(node);
      if (!o) throw new Error("a track names an unknown node");
      if (path === "rotation") o.r.fromArray(a).slerp(new Quaternion(...b), f);
      else if (path === "translation") o.t.fromArray(a).lerp(new Vector3(...b), f);
      else if (path === "scale") o.s.fromArray(a).lerp(new Vector3(...b), f);
    }
    const done = new Map<GltfNode, Matrix4>(),
      world = (n: GltfNode): Matrix4 => {
        const known = done.get(n);
        if (known) return known;
        const spot = own.get(n);
        if (!spot) throw new Error("a joint names an unknown node");
        const { t, r, s } = spot,
          m = new Matrix4().compose(t, r, s),
          up = parent.get(n);
        if (up) m.premultiply(world(up));
        done.set(n, m);
        return m;
      };
    return g.spots.map(([n, back]) => world(n).clone().multiply(back));
  };
  for (let f = 0; f < frames; f += 1)
    sample((f / frames) * long).forEach((m, b) => {
      const e = m.elements;
      for (let row = 0; row < 3; row += 1)
        for (let q = 0; q < 4; q += 1) table[(f * g.spots.length * 3 + b * 3 + row) * 4 + q] = half(e[row + q * 4]);
    });
  const rest = sample(0),
    v = new Vector3(),
    sum = new Vector3();
  for (let k = 0; k < g.sort.length; k += 1) {
    sum.set(0, 0, 0);
    for (let q = 0; q < 3; q += 1)
      sum.addScaledVector(v.fromArray(g.at, k * 3).applyMatrix4(rest[g.bone[k * 3 + q]]), g.share[k * 3 + q]);
    low.min(sum);
    high.max(sum);
  }
  const n = g.sort.length,
    uv = new Float32Array(n * 2),
    four = new Uint8Array(n * 4),
    w4 = new Float32Array(n * 4),
    attr = new Float32Array(n * 5);
  for (let k = 0; k < n; k += 1) {
    uv.set(g.uv[k * 2] < 0 ? [485 / 512, 124 / 512] : [g.uv[k * 2], g.uv[k * 2 + 1]], k * 2);
    for (let q = 0; q < 3; q += 1) {
      four[k * 4 + q] = g.bone[k * 3 + q];
      w4[k * 4 + q] = g.share[k * 3 + q];
    }
    attr.set([g.up[k * 3], g.up[k * 3 + 1], g.up[k * 3 + 2], uv[k * 2] * 8, uv[k * 2 + 1] * 8], k * 5);
  }
  const extra: Extra = {
      TEXCOORD_0: ["VEC2", 2, Float32Array, uv, false],
      JOINTS_0: ["VEC4", 4, Uint8Array, four, false],
      WEIGHTS_0: ["VEC4", 4, Float32Array, w4, false],
    },
    near = await write(`${to}/folk/${id}-near.glb`, g.at, g.up, extra, g.index),
    far = await write(
      `${to}/folk/${id}-far.glb`,
      g.at,
      g.up,
      extra,
      slim(g.index, g.at, attr, 5, [0.1, 0.1, 0.1, 2, 2], 1400, 0.05),
    );
  writeFileSync(`${to}/folk/${id}.bones`, table);
  copyFileSync(`${from}/palette.webp`, `${to}/folk/${id}.webp`);
  riders.push({
    id,
    bones: g.spots.length,
    frames,
    acts: { ride: [0, frames, RATE, 4.6] },
    tall: +(high.y - low.y).toFixed(2),
    adult: Boolean(adult),
  });
  console.log(
    id,
    "bones",
    g.spots.length,
    "frames",
    frames,
    "long",
    long.toFixed(2),
    "near",
    near,
    "far",
    far,
    "box",
    high
      .toArray()
      .map((q, i) => (q - low.toArray()[i]).toFixed(2))
      .join("x"),
    "low",
    low.y.toFixed(2),
  );
}
writeFileSync(`${to}/folk/riders.json`, JSON.stringify(riders));

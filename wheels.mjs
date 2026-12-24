import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, copyFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier as S } from "meshoptimizer";
import { Matrix4, Quaternion, Vector3 } from "three";
const [from, to] = process.argv.slice(2), here = createRequire(import.meta.url), lib = new URL("./node_modules/three/examples/jsm/libs/draco/gltf/", import.meta.url).pathname, box = { exports: {} };
new Function("module", "exports", "require", "__dirname", "__filename", readFileSync(`${lib}draco_decoder.js`, "utf8"))(box, box.exports, here, lib, "");
await Promise.all([MeshoptEncoder.ready, S.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await box.exports(), "meshopt.encoder": MeshoptEncoder });
mkdirSync(`${to}/rides`, { recursive: true });
const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const write = async (path, at, up, extra, index) => {
  const n = at.length / 3, [remap, count] = MeshoptEncoder.reorderMesh(new Uint32Array(index), true, true), pick = (src, size, T) => { const out = new T(count * size); for (let k = 0; k < n; k += 1) if (remap[k] !== 0xffffffff) for (let q = 0; q < size; q += 1) out[remap[k] * size + q] = src[k * size + q]; return out; }, tri = index.map((k) => k);
  for (let k = 0; k < tri.length; k += 1) tri[k] = remap[tri[k]];
  const doc = new Document(), buffer = doc.createBuffer(), acc = (type, array, norm = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer), p = doc.createPrimitive().setIndices(acc("SCALAR", new Uint16Array(tri))).setAttribute("POSITION", acc("VEC3", pick(at, 3, Float32Array))).setAttribute("NORMAL", acc("VEC3", pick(up, 3, Float32Array)));
  for (const [name, [type, size, T, src, norm]] of Object.entries(extra)) p.setAttribute(name, acc(type, pick(src, size, T), norm));
  doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(p)));
  await io.write(path, doc);
  return tri.length / 3;
};
const slim = (index, at, attr, size, weights, goal, error) => { let [out] = S.simplifyWithAttributes(index, at, 3, attr, size, weights, null, Math.min(index.length, goal * 3), error, ["Prune"]); if (out.length > goal * 4) [out] = S.simplifySloppy(index, at, 3, null, goal * 3, 0.3); return new Uint32Array(out); };
const gather = (root) => {
  const at = [], up = [], uv = [], sort = [], bone = [], share = [], index = [], spots = [], v = new Vector3(), m3 = new Matrix4();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(), skin = node.getSkin();
    if (!mesh) continue;
    const base = spots.length, world = new Matrix4().fromArray(node.getWorldMatrix());
    if (skin) skin.listJoints().forEach((j, k) => { spots.push([j, new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(k, []))]); });
    else spots.push([node, new Matrix4()]);
    for (const p of mesh.listPrimitives()) {
      const start = at.length / 3, P = p.getAttribute("POSITION"), N = p.getAttribute("NORMAL"), U = p.getAttribute("TEXCOORD_0"), J = p.getAttribute("JOINTS_0"), W = p.getAttribute("WEIGHTS_0"), mat = p.getMaterial(), I = p.getIndices();
      for (let k = 0; k < P.getCount(); k += 1) {
        at.push(...P.getElement(k, [])); up.push(...(N ? N.getElement(k, []) : [0, 1, 0]));
        uv.push(...(U && mat.getBaseColorTexture() ? U.getElement(k, []) : [-1, -1]));
        sort.push(/glass/i.test(mat.getName()) ? 1 : /emis/i.test(mat.getName()) ? 2 : 0);
        const j = J ? J.getElement(k, []) : [0, 0, 0, 0], w = W && skin ? W.getElement(k, []) : [1, 0, 0, 0], best = [0, 1, 2, 3].sort((a, b) => w[b] - w[a]).slice(0, 3), sum = best.reduce((a, q) => a + w[q], 0) || 1;
        bone.push(...best.map((q) => base + (skin ? j[q] : 0))); share.push(...best.map((q) => w[q] / sum));
      }
      if (I) for (let k = 0; k < I.getCount(); k += 1) index.push(start + I.getScalar(k)); else for (let k = 0; k < P.getCount(); k += 1) index.push(start + k);
      if (!skin && !root.listAnimations().length) for (let k = start; k < at.length / 3; k += 1) { v.fromArray(at, k * 3).applyMatrix4(world).toArray(at, k * 3); v.fromArray(up, k * 3).transformDirection(m3.copy(world)).toArray(up, k * 3); }
    }
  }
  return { at: new Float32Array(at), up: new Float32Array(up), uv, sort, bone, share, index: new Uint32Array(index), spots };
};
const palette = (root) => { const t = root.listTextures()[0], h = createHash("md5").update(t.getImage()).digest("hex").slice(0, 8), rgb = readFileSync(`${from}/atlas-${h}.rgb`); return (u, v) => { const x = Math.min(511, Math.max(0, Math.floor((u - Math.floor(u)) * 512))), y = Math.min(511, Math.max(0, Math.floor((v - Math.floor(v)) * 512))), k = (y * 512 + x) * 3; return [rgb[k], rgb[k + 1], rgb[k + 2]]; }; };
const CARS = { sedan: ["sedan", 1], suv: ["suv", 1], hatch: ["toyota-prius", 1], van: ["mini-bus", 1], truck: ["box-truck", 1], taxi: ["sedan-taxi", 0], bus: ["flyer", 1], tram: ["tram", 1] }, cars = [];
for (const [id, [file, paints]] of Object.entries(CARS)) {
  const root = (await io.read(`${from}/${file}.glb`)).getRoot(), g = gather(root), ink = palette(root), n = g.sort.length, tone = new Uint8Array(n * 4), area = new Map(), a = new Vector3(), b = new Vector3(), c = new Vector3(), low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9];
  for (let k = 0; k < n * 3; k += 1) { low[k % 3] = Math.min(low[k % 3], g.at[k]); high[k % 3] = Math.max(high[k % 3], g.at[k]); }
  const raw = g.sort.map((s, k) => s === 1 ? [16, 22, 28] : ink(g.uv[k * 2], g.uv[k * 2 + 1])), key = (c2) => c2.map((q) => q >> 3).join();
  for (let k = 0; k < g.index.length; k += 3) { const [i, j, l] = [g.index[k], g.index[k + 1], g.index[k + 2]]; a.fromArray(g.at, i * 3); b.fromArray(g.at, j * 3).sub(a); c.fromArray(g.at, l * 3).sub(a); if (g.sort[i] !== 1 && a.y > low[1] + 0.45) { const t = key(raw[i]); area.set(t, (area.get(t) ?? 0) + b.cross(c).length()); } }
  const order = [...area].sort((x, y) => y[1] - x[1]), body = order.find(([t]) => { const [r, q, s] = t.split(",").map(Number); return Math.max(r, q, s) > 5; })?.[0];
  for (let k = 0; k < n; k += 1) {
    const [r, q, s] = raw[k], z = g.at[k * 3 + 2], end = Math.min(z - low[2], high[2] - z) < 0.5 && g.at[k * 3 + 1] < 1.4, bright = Math.max(r, q, s) > 200, red = r > 150 && q < 70 && s < 90, warm = r > 200 && q > 90 && s < 90, kind = g.sort[k] === 1 ? 64 : paints && key(raw[k]) === body ? 128 : end && red ? 255 : end && (bright && !warm) ? 191 : 0;
    tone.set(kind === 128 ? [255, 255, 255, kind] : [linear(r) * 255, linear(q) * 255, linear(s) * 255, kind], k * 4);
  }
  const attr = new Float32Array(n * 7); for (let k = 0; k < n; k += 1) attr.set([g.up[k * 3], g.up[k * 3 + 1], g.up[k * 3 + 2], tone[k * 4] / 255, tone[k * 4 + 1] / 255, tone[k * 4 + 2] / 255, tone[k * 4 + 3] / 255], k * 7);
  const big = id === "tram" ? 14000 : id === "bus" ? 7000 : 5000, extra = { COLOR_0: ["VEC4", 4, Uint8Array, tone, true] }, near = await write(`${to}/rides/${id}-near.glb`, g.at, g.up, extra, slim(g.index, g.at, attr, 7, [0.3, 0.3, 0.3, 1, 1, 1, 2], big, 0.01)), far = await write(`${to}/rides/${id}-far.glb`, g.at, g.up, extra, slim(g.index, g.at, attr, 7, [0.1, 0.1, 0.1, 0.8, 0.8, 0.8, 1.5], id === "tram" ? 1500 : 700, 0.12));
  cars.push({ id, paints: Boolean(paints), long: +(high[2] - low[2]).toFixed(2), wide: +(high[0] - low[0]).toFixed(2), tall: +(high[1] - low[1]).toFixed(2), front: +high[2].toFixed(2), rear: +low[2].toFixed(2) });
  console.log(id, "near", near, "far", far, "body", body, order.slice(0, 4).map(([t, s]) => `${t}:${s.toFixed(0)}`).join(" "));
}
writeFileSync(`${to}/rides/index.json`, JSON.stringify(cars));
const half = (v) => { const f = new Float32Array([v]), x = new Uint32Array(f.buffer)[0], s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff; return e <= 0 ? (e < -10 ? s : s | ((m | 0x800000) >> (14 - e))) : e >= 31 ? s | 0x7c00 : s | (e << 10) | (m >> 13); };
const riders = [], RATE = 24;
for (const [id, file, adult] of [["ride1", "cyc1", 1], ["ride2", "cyc2", 1], ["ride3", "cyc3", 1], ["ride4", "cyc4", 1], ["ride5", "cyc5", 1], ["ride6", "cyc6", 1], ["ride7", "cyc8", 1], ["ride8", "cyc7", 0]]) {
  const root = (await io.read(`${from}/${file}.glb`)).getRoot(), g = gather(root), clip = root.listAnimations()[0], parent = new Map();
  for (const n of root.listNodes()) for (const c of n.listChildren()) parent.set(c, n);
  const tracks = clip.listChannels().map((c) => ({ node: c.getTargetNode(), path: c.getTargetPath(), t: c.getSampler().getInput().getArray(), v: c.getSampler().getOutput() })), long = Math.max(...tracks.map((t) => t.t[t.t.length - 1])), frames = Math.max(2, Math.round(long * RATE)), table = new Uint16Array(g.spots.length * 3 * frames * 4), low = new Vector3(), high = new Vector3(0, 0, 0);
  const sample = (time) => {
    const own = new Map(root.listNodes().map((n) => [n, { t: new Vector3(...n.getTranslation()), r: new Quaternion(...n.getRotation()), s: new Vector3(...n.getScale()) }]));
    for (const { node, path, t, v } of tracks) { let k = 0; while (k < t.length - 2 && t[k + 1] < time) k += 1; const a = v.getElement(k, []), b = v.getElement(Math.min(k + 1, t.length - 1), []), f = Math.max(0, Math.min(1, (time - t[k]) / ((t[Math.min(k + 1, t.length - 1)] - t[k]) || 1))), o = own.get(node); if (path === "rotation") o.r.fromArray(a).slerp(new Quaternion(...b), f); else if (path === "translation") o.t.fromArray(a).lerp(new Vector3(...b), f); else if (path === "scale") o.s.fromArray(a).lerp(new Vector3(...b), f); }
    const done = new Map(), world = (n) => { if (done.has(n)) return done.get(n); const { t, r, s } = own.get(n), m = new Matrix4().compose(t, r, s), up = parent.get(n); if (up) m.premultiply(world(up)); done.set(n, m); return m; };
    return g.spots.map(([n, back]) => world(n).clone().multiply(back));
  };
  for (let f = 0; f < frames; f += 1) sample(f / frames * long).forEach((m, b) => { const e = m.elements; for (let row = 0; row < 3; row += 1) for (let q = 0; q < 4; q += 1) table[((f * g.spots.length * 3) + b * 3 + row) * 4 + q] = half(e[row + q * 4]); });
  const rest = sample(0), v = new Vector3(), sum = new Vector3();
  for (let k = 0; k < g.sort.length; k += 1) { sum.set(0, 0, 0); for (let q = 0; q < 3; q += 1) sum.addScaledVector(v.fromArray(g.at, k * 3).applyMatrix4(rest[g.bone[k * 3 + q]]), g.share[k * 3 + q]); low.min(sum); high.max(sum); }
  const n = g.sort.length, uv = new Float32Array(n * 2), four = new Uint8Array(n * 4), w4 = new Float32Array(n * 4), attr = new Float32Array(n * 5);
  for (let k = 0; k < n; k += 1) { uv.set(g.uv[k * 2] < 0 ? [485 / 512, 124 / 512] : [g.uv[k * 2], g.uv[k * 2 + 1]], k * 2); for (let q = 0; q < 3; q += 1) { four[k * 4 + q] = g.bone[k * 3 + q]; w4[k * 4 + q] = g.share[k * 3 + q]; } attr.set([g.up[k * 3], g.up[k * 3 + 1], g.up[k * 3 + 2], uv[k * 2] * 8, uv[k * 2 + 1] * 8], k * 5); }
  const extra = { TEXCOORD_0: ["VEC2", 2, Float32Array, uv, false], JOINTS_0: ["VEC4", 4, Uint8Array, four, false], WEIGHTS_0: ["VEC4", 4, Float32Array, w4, false] }, near = await write(`${to}/folk/${id}-near.glb`, g.at, g.up, extra, slim(g.index, g.at, attr, 5, [0.3, 0.3, 0.3, 2, 2], 5200, 0.01)), far = await write(`${to}/folk/${id}-far.glb`, g.at, g.up, extra, slim(g.index, g.at, attr, 5, [0.1, 0.1, 0.1, 2, 2], 900, 0.15));
  writeFileSync(`${to}/folk/${id}.bones`, table);
  copyFileSync(`${from}/palette.webp`, `${to}/folk/${id}.webp`);
  riders.push({ id, bones: g.spots.length, frames, acts: { ride: [0, frames, RATE, 4.6] }, tall: +(high.y - low.y).toFixed(2), adult: Boolean(adult) });
  console.log(id, "bones", g.spots.length, "frames", frames, "long", long.toFixed(2), "near", near, "far", far, "box", high.toArray().map((q, i) => (q - low.toArray()[i]).toFixed(2)).join("x"), "low", low.y.toFixed(2));
}
writeFileSync(`${to}/folk/riders.json`, JSON.stringify(riders));

import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [close, drawn, from, to, error = "0", plain] = process.argv.slice(2),
  FULL = 32767,
  STONE = /^sandstone/,
  COURSED = "sandstone_coursed",
  KNOWN = /^copper/,
  TINT = 0.05,
  BEND = 0.02,
  WALL = 0.2,
  NEAR = 0.008;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const body = (doc) => {
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getMesh());
  return { node, parts: node.getMesh().listPrimitives() };
};
const named = (parts, name) => parts.find((p) => name.test(p.getMaterial().getName()));
const list = (a, size) => {
  const out = new Float32Array(a.getCount() * size),
    one = [];
  for (let k = 0; k < a.getCount(); k += 1) {
    a.getElement(k, one);
    for (let c = 0; c < size; c += 1) out[k * size + c] = one[c];
  }
  return out;
};
const metres = (node, part) => {
  const scale = node.getWorldScale(),
    move = node.getWorldTranslation();
  return list(part.getAttribute("POSITION"), 3).map((v, k) => v * scale[k % 3] + move[k % 3]);
};
const weigh = (xyz, index) => {
  const sum = [0, 0, 0],
    mids = [];
  let whole = 0,
    xx = 0,
    zz = 0,
    xz = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => xyz.subarray(index[t + k] * 3, index[t + k] * 3 + 3)),
      u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]);
    const area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]),
      mid = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
    whole += area;
    mid.forEach((v, k) => {
      sum[k] += v * area;
    });
    mids.push([...mid, area]);
  }
  const at = sum.map((v) => v / whole);
  for (const [x, , z, area] of mids) {
    const p = x - at[0],
      q = z - at[2];
    xx += p * p * area;
    zz += q * q * area;
    xz += p * q * area;
  }
  return { at, way: Math.atan2(2 * xz, xx - zz) / 2 };
};
const old = body(await io.read(close)),
  raw = body(await io.read(drawn)),
  goal = metres(old.node, named(old.parts, KNOWN)),
  start = list(named(raw.parts, KNOWN).getAttribute("POSITION"), 3);
const a = weigh(start, named(raw.parts, KNOWN).getIndices().getArray()),
  b = weigh(goal, named(old.parts, KNOWN).getIndices().getArray());
const placed = (turn, from, onto) => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    spin = ([x, y, z]) => [x * c - z * s, y, x * s + z * c];
  return { turn, spin, put: (p) => spin(p.map((v, k) => v - from[k])).map((v, k) => v + onto[k]) };
};
const some = Array.from({ length: 600 }, (_, k) => {
  const at = 3 * Math.floor((k * start.length) / 1800);
  return [...start.subarray(at, at + 3)];
});
const meet = ({ put }) =>
  some.map((from) => {
    const p = put(from);
    let best = Infinity,
      at = 0;
    for (let j = 0; j < goal.length; j += 3) {
      const d = (goal[j] - p[0]) ** 2 + (goal[j + 1] - p[1]) ** 2 + (goal[j + 2] - p[2]) ** 2;
      if (d < best) {
        best = d;
        at = j;
      }
    }
    return { from, to: [...goal.subarray(at, at + 3)], off: Math.sqrt(best) };
  });
const worst = (pairs) => Math.max(...pairs.map(({ off }) => off));
const closer = (pairs) => {
  const mid = (of) => [0, 1, 2].map((k) => pairs.reduce((sum, p) => sum + p[of][k], 0) / pairs.length),
    f = mid("from"),
    t = mid("to");
  let along = 0,
    across = 0;
  for (const { from, to } of pairs) {
    const [x, , z] = from.map((v, k) => v - f[k]),
      [p, , q] = to.map((v, k) => v - t[k]);
    along += x * p + z * q;
    across += x * q - z * p;
  }
  return placed(Math.atan2(across, along), f, t);
};
let place = [0, Math.PI]
  .map((half) => placed(b.way - a.way + half, a.at, b.at))
  .map((p) => [p, worst(meet(p))])
  .sort((p, q) => p[1] - q[1])[0][0];
for (let k = 0; k < 6; k += 1) place = closer(meet(place));
const far = worst(meet(place));
console.log("the drawing lies on the model within", far.toFixed(4), "m");
if (far > NEAR) throw new Error("the drawing is not this model");

const doc = await io.read(from),
  { node, parts } = body(doc),
  mesh = node.getMesh(),
  buffer = doc.getRoot().listBuffers()[0],
  scale = node.getWorldScale(),
  move = node.getWorldTranslation(),
  count = (all) => all.reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
const was = { all: count(parts), stone: count(parts.filter((p) => STONE.test(p.getMaterial().getName()))) };
const accessor = (type, array, normalized) =>
  doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
const small = (v) => Math.max(-FULL, Math.min(FULL, Math.round(v * FULL)));
for (const p of raw.parts.filter((q) => STONE.test(q.getMaterial().getName()))) {
  const name = p.getMaterial().getName(),
    flat = name === COURSED,
    xyz = list(p.getAttribute("POSITION"), 3),
    up = list(p.getAttribute("NORMAL"), 3),
    rgba = p.getAttribute("COLOR_0").getArray(),
    n = xyz.length / 3;
  for (let k = 0; k < n; k += 1) {
    xyz.set(place.put(xyz.subarray(k * 3, k * 3 + 3)), k * 3);
    up.set(place.spin(up.subarray(k * 3, k * 3 + 3)), k * 3);
  }
  const allowed = Number(error) * (flat ? WALL : 1);
  const spot = new Int16Array(n * 3).map((_, k) => small((xyz[k] - move[k % 3]) / scale[k % 3])),
    way = Int16Array.from(up, small),
    bare = plain && !flat,
    kept = [],
    known = new Map();
  let index = Uint32Array.from(p.getIndices().getArray(), (v) => {
    const key = [
        ...spot.subarray(v * 3, v * 3 + 3),
        ...rgba.subarray(v * 4, v * 4 + 3),
        ...(bare ? [] : way.subarray(v * 3, v * 3 + 3)),
      ].join(),
      had = known.get(key);
    if (had !== undefined) return had;
    known.set(key, kept.length);
    return kept.push(v) - 1;
  });
  const pick = (array, size) => {
    const out = new array.constructor(kept.length * size);
    kept.forEach((v, k) => out.set(array.subarray(v * size, v * size + size), k * size));
    return out;
  };
  if (allowed) {
    const more = new Float32Array(kept.length * 6);
    kept.forEach((v, k) => {
      for (let c = 0; c < 3; c += 1) {
        more[k * 6 + c] = rgba[v * 4 + c] / 255;
        more[k * 6 + 3 + c] = up[v * 3 + c];
      }
    });
    [index] = MeshoptSimplifier.simplifyWithAttributes(
      index,
      pick(xyz, 3),
      3,
      more,
      6,
      [TINT, TINT, TINT, ...Array(3).fill(flat ? 1 : plain ? 0 : BEND)],
      null,
      0,
      allowed,
      ["ErrorAbsolute", "Permissive", "Prune"],
    );
  }
  const whole = [];
  for (let t = 0; t < index.length; t += 3)
    if (new Set(index.subarray(t, t + 3)).size === 3) whole.push(...index.subarray(t, t + 3));
  const mine = parts.find((q) => q.getMaterial().getName() === name),
    part =
      mine ?? doc.createPrimitive().setMaterial(doc.createMaterial(name).setRoughnessFactor(0.8).setMetallicFactor(0));
  part
    .setAttribute("POSITION", accessor("VEC3", pick(spot, 3), true))
    .setAttribute("COLOR_0", accessor("VEC4", pick(rgba, 4), true))
    .setAttribute("NORMAL", bare ? null : accessor("VEC3", pick(way, 3), true))
    .setIndices(accessor("SCALAR", new Uint32Array(whole), false));
  compactPrimitive(part);
  if (!mine) mesh.addPrimitive(part);
  console.log(name, p.getIndices().getCount() / 3, "->", whole.length / 3);
}
await doc.transform(prune());
await io.write(to, doc);
const now = mesh.listPrimitives();
console.log(
  "all",
  was.all,
  "->",
  count(now),
  "stone",
  was.stone,
  "->",
  count(now.filter((p) => STONE.test(p.getMaterial().getName()))),
);

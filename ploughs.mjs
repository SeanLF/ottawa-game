import { readFileSync, statSync, writeFileSync } from "node:fs";
import { BoxGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry, IcosahedronGeometry, Matrix4, Quaternion, Shape, Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { writer } from "./glb.mjs";
import { holes, smears, worst } from "./src/people/hull.ts";
import { looksOf, plainer } from "./src/people/plainer.mjs";
import { io, shellOf } from "./src/people/source.mjs";
const [rides] = process.argv.slice(2);
const write = writer(io, true), LIMIT = { near: [0.04, 0.001], far: [0.12, 0.005], ink: [0.35, 0.01] };
const KIND = { plain: 0, glass: 64, beacon: 96, paint: 128, lamp: 191, brake: 255 }, STEEL = "#8d959a", BLACK = "#17191b", BLADE = "#e2a21c", SAFETY = "#ff5a12", SNOW = "#eef3f8", SALT = "#9a8d78";
const heap = () => {
  const at = [], up = [], tone = [], part = [], index = [], rgb = new Color();
  const add = (g, colour, kind, m = new Matrix4()) => {
    const own = g.clone().applyMatrix4(m), P = own.attributes.position, N = own.attributes.normal, base = at.length / 3, n = P.count;
    rgb.set(colour);
    for (let k = 0; k < n; k += 1) { at.push(P.getX(k), P.getY(k), P.getZ(k)); up.push(N.getX(k), N.getY(k), N.getZ(k)); tone.push(...[rgb.r, rgb.g, rgb.b].map((v) => Math.round(v * 255)), kind); part.push(0); }
    for (let k = 0; k < (own.index?.count ?? n); k += 1) index.push(base + (own.index ? own.index.getX(k) : k));
  };
  return { at, up, tone, part, index, add };
};
const put = (x, y, z, rx = 0, ry = 0, rz = 0, size = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), typeof size === "number" ? new Vector3(size, size, size) : new Vector3(...size));
const box = (x, y, z) => new BoxGeometry(x, y, z), rod = (r, long, sides = 8) => new CylinderGeometry(r, r, long, sides);
const between = (a, b) => { const p = new Vector3(...a), q = new Vector3(...b), way = q.clone().sub(p); return { long: way.length(), m: new Matrix4().compose(p.add(q).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()), new Vector3(1, 1, 1)) }; };
const bar = (h, a, b, r, colour, kind = KIND.plain) => { const { long, m } = between(a, b); h.add(rod(r, long), colour, kind, m); };
const across = (points, wide) => { const s = new Shape(); points.forEach(([z, y], k) => { if (k) s.lineTo(-z, y); else s.moveTo(-z, y); }); return new ExtrudeGeometry(s, { depth: wide, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -wide / 2).rotateY(Math.PI / 2); };
const lump = (seed, detail = 1) => { const round = new IcosahedronGeometry(1, detail); round.deleteAttribute("uv"); round.deleteAttribute("normal"); const g = mergeVertices(round), P = g.attributes.position; for (let k = 0; k < P.count; k += 1) { const [x, y, z] = [P.getX(k), P.getY(k), P.getZ(k)], f = 1 + 0.16 * Math.sin(x * 5.1 + seed) * Math.cos(z * 4.3 + seed * 2) + 0.1 * Math.sin(y * 7 + seed * 3); P.setXYZ(k, x * f, y * f, z * f); } g.computeVertexNormals(); return g; };
const load = async (file) => { const { at, up, tone, part, index } = await shellOf(`${rides}/${file}.glb`), by = (list, size) => Array.from({ length: list.length / size }, (_, k) => list.slice(k * size, k * size + size)); return { at: by(at, 3), up: by(up, 3), tone: by(tone, 4), part, index }; };
const islands = (at, index) => {
  const key = (p) => p.map((v) => Math.round(v * 500)).join(), weld = new Map(), of = at.map((p, k) => { const t = key(p); if (!weld.has(t)) weld.set(t, k); return weld.get(t); }), up = at.map((_, k) => k), root = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; };
  for (let k = 0; k < index.length; k += 3) for (const q of [1, 2]) up[root(of[index[k]])] = root(of[index[k + q]]);
  return of.map((k) => root(k));
};
const cab = async (h) => {
  const t = await load("truck-near"), own = islands(t.at, t.index), size = new Map();
  own.forEach((o, k) => { const s = size.get(o) ?? { low: [9, 9, 9], high: [-9, -9, -9] }; for (let q = 0; q < 3; q += 1) { s.low[q] = Math.min(s.low[q], t.at[k][q]); s.high[q] = Math.max(s.high[q], t.at[k][q]); } size.set(o, s); });
  const cargo = (k) => { const s = size.get(own[k]); return s.high[2] < 2.02 && s.high[1] > 1.3; }, base = h.at.length / 3;
  t.at.forEach((p, k) => { h.at.push(...p); h.up.push(...t.up[k]); h.tone.push(...t.tone[k].map((v) => Math.round(v * 255))); h.part.push(t.part[k]); });
  for (let k = 0; k < t.index.length; k += 3) if (!cargo(t.index[k])) h.index.push(...[0, 1, 2].map((q) => base + t.index[k + q]));
};
const blade = (h, { wide, tall, turn, z, y = 0.08 }) => {
  const outer = [], inner = [], own = put(0, y, z, 0, turn, 0), r = tall * 0.72;
  for (let k = 0; k <= 7; k += 1) { const a = 2.42 + k / 7 * 1.72; outer.push([Math.cos(a) * r + r * 0.62, Math.sin(a) * r + r * 0.86]); inner.push([Math.cos(a) * (r + 0.06) + r * 0.62, Math.sin(a) * (r + 0.06) + r * 0.86]); }
  const face = across([...outer, ...inner.reverse()], wide), add = (g, c, m = new Matrix4(), kind = KIND.plain) => h.add(g, c, kind, own.clone().multiply(m));
  add(face, BLADE);
  add(box(wide, 0.16, 0.05), BLACK, put(0, 0.05, 0.03, 0.35));
  for (let k = 0; k < 6; k += 1) add(across([[-r * 0.36, 0.12], [-r * 0.44, r * 0.9], [-r * 0.1, r * 1.5], [-r * 0.62, r * 1.1], [-r * 0.66, r * 0.4]], 0.05), BLADE, put((k / 5 - 0.5) * (wide - 0.3), 0, 0));
  add(rod(0.06, wide - 0.2), BLACK, put(0, r * 0.75, -r * 0.62, 0, 0, Math.PI / 2));
  for (const s of [-1, 1]) { add(rod(0.018, 1.0, 5), SAFETY, put(s * (wide / 2 - 0.05), tall + 0.42, -0.08)); add(box(0.16, 0.12, 0.02), SAFETY, put(s * (wide / 2 - 0.05), tall + 0.86, -0.08)); }
  for (let k = 0; k < 9; k += 1) { const u = k / 8, big = 0.2 + 0.2 * (1 - u) + 0.05 * Math.sin(k * 2.3); add(lump(k * 1.7), SNOW, put((0.5 - u) * wide * 0.98 - 0.05, big * 0.5, 0.24 + 0.05 * Math.sin(k * 3.1), k, k * 2, 0, [wide / 11, big, big * 0.95])); }
  const end = new Vector3(-wide / 2, 0, 0).applyMatrix4(own);
  for (let k = 0; k < 5; k += 1) h.add(lump(k * 2.9 + 1), SNOW, KIND.plain, put(end.x - 0.14 - k * 0.03, 0.12, end.z - 0.1 - k * 0.42, 0, k, 0, [0.3, 0.27 - k * 0.02, 0.34]));
};
const beacon = (h, lamps, x, y, z, r = 0.09) => { h.add(rod(r * 1.15, 0.05, 10), BLACK, KIND.plain, put(x, y, z)); h.add(rod(r, 0.17, 10), "#ff8a00", KIND.beacon, put(x, y + 0.1, z)); lamps.push([x, +(y + 0.1).toFixed(2), z]); };
const chevrons = (h, x, y, z, wide, tall) => { h.add(box(wide, tall, 0.04), "#f2d21b", KIND.plain, put(x, y, z)); const n = Math.max(2, Math.round(wide / 0.32)); for (let k = 0; k < n; k += 1) { const s = Math.sign(k + 0.5 - n / 2), w = wide / n * 0.52, u = (k + 0.5) / n * wide - wide / 2, slant = s * tall * 0.35, shape = new Shape([[u - w / 2 - slant, -tall / 2], [u + w / 2 - slant, -tall / 2], [u + w / 2 + slant, tall / 2], [u - w / 2 + slant, tall / 2]].map(([a, b]) => ({ x: Math.max(-wide / 2, Math.min(wide / 2, a)), y: b }))); h.add(new ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false }).rotateY(Math.PI), "#c81f14", KIND.plain, put(x, y, z - 0.02)); } };
const MACHINES = {
  plough: async (h, lamps) => {
    await cab(h);
    const from = -2.95, to = 1.55, long = to - from, mid = (from + to) / 2, hopper = (low, high, y0, y1, l) => new ExtrudeGeometry(new Shape([[-low, y0], [low, y0], [high, y1], [-high, y1]].map(([x, y]) => ({ x, y }))), { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2);
    h.add(box(2.36, 0.12, long + 0.1), BLACK, KIND.plain, put(0, 1.12, mid));
    h.add(hopper(0.46, 1.16, 1.2, 2.55, long - 0.35), STEEL, KIND.plain, put(0, 0, mid));
    for (let k = 0; k < 7; k += 1) for (const s of [-1, 1]) { const z = from + 0.3 + k / 6 * (long - 0.6); bar(h, [s * 0.52, 1.2, z], [s * 1.2, 2.5, z], 0.045, "#737b80"); if (k % 2 === 0) bar(h, [s * 1.1, 1.18, z], [s * 1.17, 2.44, z], 0.035, "#737b80"); }
    for (const s of [-1, 1]) h.add(box(0.12, 0.14, long - 0.3), "#6a7277", KIND.plain, put(s * 1.17, 2.56, mid));
    for (const z of [from + 0.2, to - 0.2]) h.add(box(2.4, 0.14, 0.12), "#6a7277", KIND.plain, put(0, 2.56, z));
    h.add(lump(4, 2), SALT, KIND.plain, put(0, 2.38, mid + 0.35, 0, 0.4, 0, [1.0, 0.36, 1.65]));
    h.add(box(0.62, 0.75, 0.4), "#5f676b", KIND.plain, put(0, 1.1, from - 0.2));
    h.add(rod(0.05, 0.5), BLACK, KIND.plain, put(0, 0.68, from - 0.38));
    h.add(rod(0.34, 0.05, 12), STEEL, KIND.plain, put(0, 0.46, from - 0.38));
    for (const s of [-1, 1]) { chevrons(h, s * 0.78, 1.62, from - 0.08, 0.7, 0.62); h.add(box(0.2, 0.12, 0.05), "#c00b06", KIND.brake, put(s * 1.02, 1.2, from - 0.08)); h.add(box(0.5, 0.5, 0.02), BLACK, KIND.plain, put(s * 0.98, 0.52, from + 0.02)); beacon(h, lamps, s * 1.02, 2.64, from + 0.2); }
    beacon(h, lamps, 0.62, 2.76, 2.75); beacon(h, lamps, -0.62, 2.76, 2.75);
    h.add(box(1.7, 0.42, 0.18), BLADE, KIND.plain, put(0, 0.62, 3.88));
    for (const s of [-1, 1]) { bar(h, [s * 0.55, 0.42, 3.8], [s * 0.42, 0.45, 4.75 + s * 0.2], 0.07, BLADE); bar(h, [s * 0.3, 1.05, 3.9], [s * 0.16, 0.8, 4.5], 0.05, BLACK); }
    blade(h, { wide: 3.35, tall: 1.12, turn: -0.44, z: 5.0 });
  },
};
const rows = [], { wheels } = JSON.parse(readFileSync(`${rides}/index.json`, "utf8")).find((v) => v.id === "truck");
let sound = true;
for (const [id, build] of Object.entries(MACHINES)) {
  const h = heap(), lamps = [];
  await build(h, lamps);
  const at = new Float32Array(h.at), up = new Float32Array(h.up), index = new Uint32Array(h.index), low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9], attr = looksOf(up, h.tone), extra = { COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true], _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false] }, told = [], truth = { at, index, tone: h.tone.map((v) => v / 255) };
  for (const k of new Set(h.index)) for (let q = 0; q < 3; q += 1) { low[q] = Math.min(low[q], at[k * 3 + q]); high[q] = Math.max(high[q], at[k * 3 + q]); }
  for (const [level, goal, error] of [["near", 10500, 0.004], ["far", 4200, 0.12]]) {
    const path = `${rides}/${id}-${level}.glb`, count = await write(path, at, up, extra, plainer(index, at, h.tone, attr, goal, error)), [slack, most] = LIMIT[level], made = await shellOf(path), bad = worst(holes(truth, made, slack)), ink = worst(smears(truth, made, LIMIT.ink[0]));
    if (bad > most || ink > LIMIT.ink[1]) sound = false;
    told.push(`${level} ${count} tris ${(statSync(path).size / 1e3).toFixed(0)} KB, holes ${(bad * 100).toFixed(2)}%, wrong colour ${(ink * 100).toFixed(2)}%`);
  }
  rows.push({ id, paints: true, long: +(high[2] - low[2]).toFixed(2), wide: +(high[0] - low[0]).toFixed(2), tall: +(high[1] - low[1]).toFixed(2), front: +high[2].toFixed(2), rear: +low[2].toFixed(2), lamps, wheels });
  console.log(id, index.length / 3, "tris raw;", told.join("; "));
}
if (!sound) process.exitCode = 1;
writeFileSync(`${rides}/machines.json`, JSON.stringify(rows));

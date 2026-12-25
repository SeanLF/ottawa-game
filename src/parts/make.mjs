/** Buildings out of their mapped parts: node src/parts/make.mjs /full/path/grow. Reads grow/cache/parts/parts.json (grow/parts.py), writes grow/page/models/kit/parts<version>-<file>-near.glb and -far.glb, and the rows of all of them to kit/parts-<version>.json. They do not stand in models/index.json, because the block builder reads that one. A look can carry the number of its window kind ("storeys:3"). cities says where the model stands; without a city the row waits. Give looks.json a new version with every new look: a page with older code keeps its own list then. */
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import buildings from "./buildings.json" with { type: "json" };
import table from "./looks.json" with { type: "json" };
import { battlements, bays, doors, dormers, eaves, framed, letters, lined, mast, panel, recess, traced, vault } from "./extras.mjs";
import { word } from "./word.mjs";
import { maman } from "./maman.mjs";
import { roofsOf } from "./roofs.mjs";
import { covers, edges, inside, normal, topAt, wallsOf } from "./shape.mjs";

const [grow] = process.argv.slice(2), STEPS = table.steps, DORMER = { every: 4.4, wide: 1.5, high: 1.7, above: 8 }, CROWN = { every: 1.9, wide: 1.0, high: 0.75 }, SPIDER = { name: "Maman", file: "maman", x: -34.93, y: 965.15, z: 65.1 };
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const all = JSON.parse(readFileSync(`${grow}/cache/parts/parts.json`));
const sizeOf = (ring) => Math.abs(ring.reduce((s, p, k) => { const q = ring[(k + 1) % ring.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0)) / 2;
const middle = (ring) => ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const sheet = (ox, oy) => {
  const heap = { solid: { at: [], up: [], wall: [], tone: [], index: [] }, glass: { at: [], up: [], wall: [], tone: [], index: [] } };
  const put = (kind, points, n, walls, look, tone) => {
    const h = heap[kind], o = h.at.length / 3, [plain, sort = "0"] = String(look).split(":"), c = tone ?? table.tones[plain] ?? [1, 1, 1], id = kind === "glass" ? look : table.looks.indexOf(plain) + sort / 8;
    if (id < 0) throw new Error(`no look ${look}`);
    points.forEach(([x, y, z], k) => { h.at.push(x - ox, z, oy - y); h.up.push(n[0], n[2], -n[1]); h.wall.push(...walls[k]); h.tone.push(...c, id / STEPS); });
    for (let k = 2; k < points.length; k += 1) h.index.push(o, o + k - 1, o + k);
  };
  const wall = (kind, { a, b, down, n }, look, tone) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]), top = Math.max(a[2], b[2]); put(kind, [[a[0], a[1], down[0]], [b[0], b[1], down[1]], b, a], [...n, 0], [[0, down[0], long, top], [long, down[1], long, top], [long, b[2], long, top], [0, a[2], long, top]], look, tone); };
  const roof = (kind, list, look, tone) => {
    const planes = new Map();
    for (const t of list) { let n = normal(t), q = t; if (n[2] < 0) { q = [t[0], t[2], t[1]]; n = normal(q); } const key = n.map((v) => v.toFixed(2)).join(); planes.set(key, [...(planes.get(key) ?? []), { q, n }]); }
    for (const same of planes.values()) {
      const [{ n }] = same, along = Math.abs(n[2]) > 0.999 ? [1, 0, 0] : unit(cross([0, 0, 1], n)), rise = cross(n, along), us = same.flatMap(({ q }) => q.map((p) => dot(p, along))), vs = same.flatMap(({ q }) => q.map((p) => dot(p, rise))), u0 = Math.min(...us), v0 = Math.min(...vs), wide = Math.max(...us) - u0, tall = Math.max(...vs) - v0;
      for (const { q } of same) put(kind, q, n, q.map((p) => [dot(p, along) - u0, dot(p, rise) - v0, wide, -tall]), look, tone);
    }
  };
  const bar = (a, b, w, look, up = [0, 0, 1], tall = w, tone = undefined) => {
    const way = unit(b.map((v, k) => v - a[k])), side = unit(Math.abs(dot(way, up)) > 0.98 ? cross(way, [1, 0, 0]) : cross(way, up)), over = cross(side, way), long = Math.hypot(...b.map((v, k) => v - a[k])), ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => side.map((v, k) => (v * p * w + over[k] * q * tall) / 2));
    ring.forEach((r, k) => { const s = ring[(k + 1) % 4], n = unit(r.map((v, q) => v + s[q])), at = (p, q) => p.map((v, e) => v + q[e]), points = [at(a, r), at(b, r), at(b, s), at(a, s)], [p, q, e] = points; const fine = dot(cross(q.map((v, i) => v - p[i]), e.map((v, i) => v - q[i])), n) > 0; const flat = [[0, 0, w, long], [0, long, w, long], [w, long, w, long], [w, 0, w, long]]; put("solid", fine ? points : points.reverse(), n, fine ? flat : flat.reverse(), look, tone); });
    for (const [p, s] of [[a, -1], [b, 1]]) { const q = ring.map((r) => p.map((v, k) => v + r[k])), n = way.map((v) => v * s); put("solid", dot(cross(q[1].map((v, k) => v - q[0][k]), q[2].map((v, k) => v - q[1][k])), n) > 0 ? q : q.reverse(), n, [[0, 0, w, 0.5], [w, 0, w, 0.5], [w, tall, w, 0.5], [0, tall, w, 0.5]], look, tone); }
  };
  const mesh = ({ at, up, index, look }, x, y) => {
    const h = heap.solid, o = h.at.length / 3, id = table.looks.indexOf(look);
    at.forEach((p, k) => { h.at.push(p[0] + x - ox, p[2], oy - p[1] - y); h.up.push(up[k][0], up[k][2], -up[k][1]); h.wall.push(0, 0, 0, 0); h.tone.push(...table.tones[look], id / STEPS); });
    for (const k of index) h.index.push(o + k);
  };
  return { heap, put, wall, roof, bar, mesh };
};

const colonnade = (s, part, row, DEEP) => {
  const { side: want, every, gap, out, wide, high, beams, floor, banners } = row, sides = part.ring.map((a, k) => { const b = part.ring[(k + 1) % part.ring.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, long, n: [(b[1] - a[1]) / long, (a[0] - b[0]) / long] }; }).filter(({ n }) => n[0] * want[0] + n[1] * want[1] > 0.95).sort((p, q) => q.long - p.long), { a, b, long, n } = sides[0], way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], count = Math.round(long / every), step = long / count, at = (u, d, z) => [a[0] + way[0] * u + n[0] * d, a[1] + way[1] * u + n[1] * d, z];
  for (let k = 0; k <= count; k += 1) for (const e of [-gap / 2, gap / 2]) {
    const u = Math.min(long, Math.max(0, k * step + e));
    s.bar(at(u, out, DEEP), at(u, out, high), wide, "post", [...n, 0]);
    s.bar(at(u, 0.1, DEEP), at(u, 0.1, high), wide * 0.8, "post", [...n, 0]);
    for (const z of [...beams, high - wide / 2]) s.bar(at(u, 0, z), at(u, out, z), wide * 0.7, "post", [0, 0, 1], wide);
  }
  for (let k = 0; k <= count; k += 1) s.bar(at(Math.max(0, k * step - gap / 2), out, high - wide / 2), at(Math.min(long, k * step + gap / 2), out, high - wide / 2), wide * 0.8, "post", [0, 0, 1], wide);
  banners.forEach((c, k) => { const u = (Math.floor(((k + 1) * count) / (banners.length + 1)) + 0.5) * step, w = 0.8, p = [at(u - w, out * 0.55, 7), at(u + w, out * 0.55, 7), at(u + w, out * 0.55, 13.2), at(u - w, out * 0.55, 13.2)]; s.put("solid", p, [...n, 0], [[0, 0, 2, 0], [2, 0, 2, 0], [2, 6, 2, 0], [0, 6, 2, 0]], "cloth", c); });
  const [f0, f1] = floor, deep = Math.min(...part.ring.map(([x, y]) => (x - a[0]) * n[0] + (y - a[1]) * n[1])), west = a[0] < b[0], z = (u) => (west ? f0 + (f1 - f0) * (u / long) : f1 + (f0 - f1) * (u / long)), p = [at(0, 0, z(0)), at(long, 0, z(long)), at(long, deep, z(long)), at(0, deep, z(0))];
  s.put("solid", p, [0, 0, 1], [[0, 0, 0, 0], [long, 0, 0, 0], [long, -deep, 0, 0], [0, -deep, 0, 0]], "floor");
};

const build = async (row, detail) => {
  const from = all.find((b) => b.own === row.own), own = row.parts ?? {}, DEEP = row.deep ?? -4, tone = (look) => row.tones?.[look.split(":")[0]], flat = (p) => !p.shape || p.shape === "flat";
  const parts = [...from.parts, ...(row.more ?? []).map((p) => traced(framed(row.frame ?? 0, p)))].map((q, k) => { const p = { ...q, ...own[k] }, m = middle(p.ring), size = sizeOf(p.ring), slab = !p.wall && !p.roof, cluster = Boolean(row.posts) && slab && size < row.posts.most && p.ring.length === 4 && flat(p), high = p.height === undefined || (row.scan && k < from.parts.length && !own[k]?.height) ? Math.max(3.5, p.measured[1]) : flat(p) && !cluster && p.wall === "stone" && Math.abs(p.measured[1] - p.height) < 5 ? p.measured[1] : p.height; return { ...p, m, size, cluster, high, glass: p.wall === "glass" || (p.roof === "glass" && Boolean(p.min)) || cluster, box: [Math.min(...p.ring.map((q) => q[0])), Math.min(...p.ring.map((q) => q[1])), Math.max(...p.ring.map((q) => q[0])), Math.max(...p.ring.map((q) => q[1]))] }; });
  const roofs = await roofsOf(`${grow}/cache/parts/osm2world-core-web.mjs`, parts), box = [0, 1, 2, 3].map((k) => (k < 2 ? Math.min : Math.max)(...parts.map((p) => p.box[k]))), ox = (box[0] + box[2]) / 2, oy = (box[1] + box[3]) / 2, s = sheet(ox, oy), bars = new Set();
  parts.forEach((p, k) => { p.roof3 = p.roof; p.roof = roofs[k]; });
  for (const p of parts) if (p.cluster) p.open = p.ring.some(([x, y], q) => { const [u, v] = p.ring[(q + 1) % 4], mx = (x + u) / 2, my = (y + v) / 2, long = Math.hypot(mx - p.m[0], my - p.m[1]), ex = mx + ((mx - p.m[0]) / long) * 0.4, ey = my + ((my - p.m[1]) / long) * 0.4; return !parts.some((o) => o !== p && o.glass && covers(o, ex, ey)); });
  const bodies = parts.filter((p) => !p.open);
  const near = (q, w, r = 6) => Math.hypot(q.m[0] - w.x, q.m[1] - w.y) < r, inHall = (p) => row.hall && p.glass && near(p, row.hall, row.hall.reach) && p.size < 40, steel = (a, b) => { if (!detail) return; const key = [a, b].map((p) => p.map((v) => Math.round(v * 5)).join()).sort().join("|"); if (bars.has(key) || Math.hypot(...a.map((v, q) => v - b[q])) < 0.3) return; bars.add(key); s.bar(a, b, 0.14, "steel"); };
  parts.forEach((p) => {
    const floor = inHall(p) ? row.hall.floor : null, stone = p.look ?? table.walls[p.wall] ?? row.plain;
    if (p.cluster) {
      const top = p.high + row.posts.over, posts = p.ring.map(([x, y]) => [x + (p.m[0] - x) * 0.12, y + (p.m[1] - y) * 0.12]);
      posts.forEach(([x, y], q) => { const [u, v] = posts[(q + 1) % 4], way = unit([u - x, v - y, 0]); s.bar([x, y, DEEP], [x, y, top], row.posts.wide, "post", way); for (const z of [top - 0.35, ...(p.high < 19 ? [p.high * 0.55] : [])]) s.bar([x, y, z], [u, v, z], row.posts.wide * 0.6, "post", [0, 0, 1], row.posts.wide); });
      if (p.open) return;
    }
    for (const w of wallsOf(bodies, bodies.indexOf(p), DEEP)) {
      if (detail && p.edge) for (const e of p.edge) lined(s, w, e, tone(e.look));
      const open = (p.bays ?? []).find((q) => { const t = ((q.side + (row.frame ?? 0)) * Math.PI) / 180; return w.n[0] * Math.cos(t) + w.n[1] * Math.sin(t) > 0.9; });
      if (open) { bays(s, w, open.rows, { look: stone, tone: p.tone ?? tone(stone) ?? table.tones[stone.split(":")[0]], frame: row.frame, detail }); continue; }
      if (p.band && !p.glass) { recess(s, w, p.band, { wall: stone, tone: tone(stone), detail }); continue; }
      if (!p.glass) { const wing = (row.windows ?? []).some((q) => near(p, q) && (!q.north || w.n[1] > 0.3)); s.wall("solid", w, wing ? "windowed" : stone, p.tone ?? tone(wing ? "windowed" : stone)); if (detail && (p.crown ?? row.crown) && flat(p)) battlements(s, w, { ...CROWN, ...row.crown }, row.trim ?? stone, tone(row.trim ?? stone)); continue; }
      const line = floor ?? p.decks?.[0] ?? (p.min ? -99 : 0.35);
      if (Math.min(...w.down) < line) s.wall("solid", { ...w, a: [w.a[0], w.a[1], line], b: [w.b[0], w.b[1], line], down: w.down.map((v) => Math.min(v, line)) }, row.plain, tone(row.plain));
      const up = { ...w, down: w.down.map((v) => Math.max(v, line)) };
      if (Math.max(up.a[2] - up.down[0], up.b[2] - up.down[1]) < 0.05) continue;
      s.wall("glass", up, 1);
      steel([up.a[0], up.a[1], up.down[0]], up.a);
      steel([up.b[0], up.b[1], up.down[1]], up.b);
      if (Math.min(...up.down) > line) steel([up.a[0], up.a[1], up.down[0]], [up.b[0], up.b[1], up.down[1]]);
    }
    const clear = p.roof3 === "glass" || (p.glass && !p.roof3), { rim, creases } = edges(p.roof);
    if (clear) { s.roof("glass", p.roof, 2); for (const e of [...rim, ...creases]) steel(e.a, e.b); } else { const over = table.roofs[p.roof3] ?? row.cover ?? "flat"; s.roof("solid", p.roof, over, tone(over)); if (detail && (row.dormers ?? p.dormers) && !p.min && over !== "flat") for (const e of eaves(bodies, p, 3.4, DORMER.above)) dormers(s, e, { ...DORMER, ...row.dormers }, { wall: stone, roof: over }, { wall: tone(stone), roof: tone(over) }); }
    for (const z of p.decks ?? []) s.roof("solid", p.roof.map((t) => t.map(([x, y]) => [x, y, z])), "floor", tone("floor"));
    if (floor !== null) s.put("solid", p.ring.map(([x, y]) => [x, y, floor]), [0, 0, 1], p.ring.map(([x, y]) => [x, y, 0, 0]), "floor");
  });
  for (const p of parts) if (p.cluster && inHall(p)) s.put("solid", p.ring.map(([x, y]) => [x, y, row.hall.floor]), [0, 0, 1], p.ring.map(([x, y]) => [x, y, 0, 0]), "floor");
  for (const c of row.columns ?? []) {
    const { ring } = parts[c.part], seen = wallsOf(bodies, bodies.indexOf(parts[c.part]), DEEP).filter((w) => Math.min(...w.down) < 0.5);
    let left = c.every / 2;
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; left < long; left += c.every) {
        const x = a[0] + ((b[0] - a[0]) * left) / long, y = a[1] + ((b[1] - a[1]) * left) / long, w = seen.find((q) => { const t = ((x - q.a[0]) * (q.b[0] - q.a[0]) + (y - q.a[1]) * (q.b[1] - q.a[1])) / ((q.b[0] - q.a[0]) ** 2 + (q.b[1] - q.a[1]) ** 2); return t > 0 && t < 1 && Math.abs((x - q.a[0]) * q.n[0] + (y - q.a[1]) * q.n[1]) < 0.1; });
        if (w && !(c.side && w.n[0] * c.side[0] + w.n[1] * c.side[1] < 0.2)) s.bar([x + w.n[0] * c.out, y + w.n[1] * c.out, DEEP], [x + w.n[0] * c.out, y + w.n[1] * c.out, Math.max(w.a[2], w.b[2]) + (c.over ?? 0)], c.wide, c.look ?? row.plain, [...w.n, 0], c.deep ?? c.wide);
      }
      left -= long;
    });
  }
  for (const p of row.panels ?? []) panel(s, framed(row.frame ?? 0, p));
  for (const p of row.doors ?? []) doors(s, framed(row.frame ?? 0, p), detail);
  for (const p of row.pillars ?? []) { const { at: [x, y], from, to, wide, tone: c } = framed(row.frame ?? 0, p); s.bar([x, y, from], [x, y, to], wide, "steel", [1, 0, 0], wide, c); }
  for (const p of row.vaults ?? []) vault(s, framed(row.frame ?? 0, p), detail);
  for (const p of row.words ?? []) letters(s, framed(row.frame ?? 0, p), word(p.text, p.high), detail);
  for (const { a, b, wide, tall, look = "steel", tone: c } of row.bars ?? []) { const [p, q] = [a, b].map(([u, v, z]) => [...framed(row.frame ?? 0, { uv: [u, v] }).at, z]); s.bar(p, q, wide, look, [0, 0, 1], tall ?? wide, c); }
  if (row.mast) mast(s, framed(row.frame ?? 0, row.mast));
  if (row.ramp) colonnade(s, parts.find((p) => near(p, row.ramp)), row.ramp, DEEP);
  return { heap: s.heap, mark: { name: row.name, file: `kit/parts${table.version}-${row.file}`, x: +ox.toFixed(2), y: +oy.toFixed(2), z: +(from.base + (row.lift ?? 0)).toFixed(2), turn: 0, own: [row.own], r: +(Math.max(box[2] - box[0], box[3] - box[1]) / 2).toFixed(1), mx: +ox.toFixed(1), my: +oy.toFixed(1), levels: ["near", "far"], cities: row.cities } };
};
const save = async (path, heap) => {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)), buffer = doc.createBuffer(), scene = doc.createScene();
  let count = 0;
  for (const [kind, h] of Object.entries(heap)) {
    if (!h.index.length) continue;
    const p = doc.createPrimitive().setMaterial(doc.createMaterial(`parts_${kind}`).setDoubleSided(true)), acc = (type, array, norm = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
    p.setAttribute("POSITION", acc("VEC3", new Float32Array(h.at))).setAttribute("NORMAL", acc("VEC3", new Float32Array(h.up))).setAttribute("_WALL", acc("VEC4", new Float32Array(h.wall))).setAttribute("COLOR_0", acc("VEC4", Uint16Array.from(h.tone, (v) => Math.round(Math.min(1, v) * 65535)), true)).setIndices(acc("SCALAR", new Uint32Array(h.index)));
    scene.addChild(doc.createNode(kind).setMesh(doc.createMesh(kind).addPrimitive(p)));
    count += h.index.length / 3;
  }
  doc.getRoot().setDefaultScene(scene);
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 16, quantizeColor: 16, quantizeGeneric: 16 }));
  await io.write(path, doc);
  return `${count} triangles, ${Math.round(statSync(path).size / 1000)} kB`;
};
const rows = [];
for (const { name, file, x, y, z } of [SPIDER]) {
  for (const tag of ["near", "far"]) { const s = sheet(x, y); for (const part of maman(tag === "near")) s.mesh(part, x, y); console.error(name, tag, await save(`${grow}/page/models/kit/parts${table.version}-${file}-${tag}.glb`, s.heap)); }
  rows.push({ name, file: `kit/parts${table.version}-${file}`, x, y, z, turn: 0, own: [], r: 5, mx: x, my: y, clear: 6, levels: ["near", "far"] });
}
for (const row of buildings.filter((b) => b.cities.length)) {
  for (const tag of ["near", "far"]) { const { heap, mark } = await build(row, tag === "near"); console.error(row.name, tag, await save(`${grow}/page/models/kit/parts${table.version}-${row.file}-${tag}.glb`, heap)); if (tag === "near") rows.push(mark); }
}
writeFileSync(`${grow}/page/models/kit/parts-${table.version}.json`, `${JSON.stringify(rows)}\n`);

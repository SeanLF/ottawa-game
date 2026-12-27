// @ts-nocheck
/**
 * Finds the outside steps of the landmark models by walking up them: from the ground round each model, cell by cell, to every floor that is one step higher or lower, has room for a head over it and no wall before it. What he reaches over the ground is a stair, a landing or a terrace. Its treads, the walls beside it and the piece of the house it lies on go to src/steps/steps.json.
 * Run again after a bake that changes steps: node src/steps/find.ts <folder grow> [part of a file name] > src/steps/steps.json
 */
import { readdirSync, readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import rules from "./rules.json" with { type: "json" };

const {
    cell: C,
    step: STEP,
    head: HEAD,
    least,
    round,
    drop: DROP,
    fence: FENCE,
    ledge: LEDGE,
    beside: BESIDE,
    most,
    skip,
  } = rules,
  BLOCK = 128,
  LEVEL = 0.25,
  LEVELS = 64,
  /** A person needs three cells of width, or it is a ledge. */ FEET = [-1, 0, 1].flatMap((j) =>
    [-1, 0, 1].map((i) => [i, j]),
  );
const [grow, only] = process.argv.slice(2),
  read = (p) => JSON.parse(readFileSync(p, "utf8")),
  floats = (c) => new Float32Array(Uint8Array.from(Buffer.from(c, "base64")).buffer),
  blocks = new Map(),
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
await MeshoptDecoder.ready;
const prefix = Math.max(
  ...readdirSync(`${grow}/cache`).map((f) => Number(/^t(\d+)_-?\d+_-?\d+\.json$/.exec(f)?.[1] ?? 0)),
);
const block = (i, j) => {
  const k = `${i}_${j}`;
  if (!blocks.has(k)) {
    let t = null;
    try {
      const d = read(`${grow}/cache/t${prefix}_${k}.json`);
      t = { n: d.n, own: d.own, walls: floats(d.walls), ground: floats(d.ground) };
    } catch {
      t = null;
    }
    blocks.set(k, t);
  }
  return blocks.get(k);
};
const ground = (x, y) => {
  const i = Math.floor(x / BLOCK),
    j = Math.floor(y / BLOCK),
    t = block(i, j);
  if (!t) return NaN;
  const u = (x - i * BLOCK) / 2,
    v = (y - j * BLOCK) / 2,
    a = Math.min(t.n - 2, Math.floor(u)),
    b = Math.min(t.n - 2, Math.floor(v)),
    p = u - a,
    q = v - b,
    o = b * t.n + a,
    z = t.ground;
  return (z[o] * (1 - p) + z[o + 1] * p) * (1 - q) + (z[o + t.n] * (1 - p) + z[o + t.n + 1] * p) * q;
};
const version = read(new URL("../parts/looks.json", import.meta.url)).version,
  marks = [...read(`${grow}/page/models/index.json`), ...read(`${grow}/page/models/kit/parts-${version}.json`)].filter(
    (m) =>
      (m.own.length || m.walls?.length) &&
      m.r > 8 &&
      !/shelter-|station-/.test(m.file) &&
      (!only || m.file.includes(only)),
  );
const put = (map, k, z) => {
    const had = map.get(k);
    if (had) had.push(z);
    else map.set(k, [z]);
  },
  short = (v) => +v.toFixed(2);

const file = (m) => m.file.replace(/^kit\/parts\d+-/, "");
const walk = async (m) => {
  let doc = null;
  for (const tag of ["near", "close"])
    if (!doc)
      try {
        doc = await io.read(`${grow}/page/models/${m.file}-${tag}.glb`);
      } catch {
        doc = null;
      }
  if (!doc) return [];
  const segs = [];
  for (let i = Math.floor((m.mx - m.r) / BLOCK); i <= Math.floor((m.mx + m.r) / BLOCK); i += 1)
    for (let j = Math.floor((m.my - m.r) / BLOCK); j <= Math.floor((m.my + m.r) / BLOCK); j += 1) {
      const t = block(i, j);
      if (t)
        for (let k = 0; k < t.walls.length; k += 8)
          if (!t.walls[k + 4] && m.own.includes(t.own[t.walls[k + 7]])) segs.push(t.walls.subarray(k, k + 4));
    }
  const inside = (x, y) =>
      segs.reduce(
        (odd, [ax, ay, bx, by]) => (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd),
        false,
      ),
    long = new Map();
  for (const [ax, ay, bx, by] of segs) {
    const t = Math.round((((Math.atan2(by - ay, bx - ax) * 180) / Math.PI + 360) % 90) * 2) / 2;
    long.set(t, (long.get(t) ?? 0) + Math.hypot(bx - ax, by - ay));
  }
  const turn = [...long].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 30,
    c = Math.cos((turn * Math.PI) / 180),
    s = Math.sin((turn * Math.PI) / 180),
    uv = (x, y) => [(x - m.mx) * c + (y - m.my) * s, (y - m.my) * c - (x - m.mx) * s],
    xy = (u, v) => [m.mx + u * c - v * s, m.my + u * s + v * c];
  const R = Math.ceil(m.r + 14),
    N = Math.round((2 * R) / C),
    at = (u) => Math.floor((u + R) / C),
    mid = (k) => [((k % N) + 0.5) * C - R, (Math.floor(k / N) + 0.5) * C - R],
    foot = (ground(m.mx, m.my) || m.z) - 6,
    ups = new Map(),
    any = new Map(),
    cross = new Map();
  const slab = (a, b, d, flat) => {
    const e = b.map((v, k) => v - a[k]),
      f = d.map((v, k) => v - a[k]),
      nz = e[0] * f[1] - e[1] * f[0],
      [i0, i1, j0, j1] = [
        Math.max(0, at(Math.min(a[0], b[0], d[0]))),
        Math.min(N - 1, at(Math.max(a[0], b[0], d[0]))),
        Math.max(0, at(Math.min(a[1], b[1], d[1]))),
        Math.min(N - 1, at(Math.max(a[1], b[1], d[1]))),
      ];
    for (let j = j0; j <= j1; j += 1)
      for (let i = i0; i <= i1; i += 1) {
        const [u, v] = mid(j * N + i),
          p = ((u - a[0]) * f[1] - (v - a[1]) * f[0]) / nz,
          q = ((v - a[1]) * e[0] - (u - a[0]) * e[1]) / nz;
        if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue;
        const z = a[2] + e[2] * p + f[2] * q;
        put(any, j * N + i, z);
        if (flat) put(ups, j * N + i, z);
      }
  };
  const stand = (a, b, d) => {
    const lo = Math.min(a[2], b[2], d[2]),
      hi = Math.max(a[2], b[2], d[2]);
    for (
      let l = Math.max(0, Math.ceil((lo - foot) / LEVEL));
      l <= Math.min(LEVELS - 1, Math.floor((hi - foot) / LEVEL));
      l += 1
    ) {
      const z = foot + l * LEVEL,
        cut = [
          [a, b],
          [b, d],
          [d, a],
        ]
          .filter(([p, q]) => p[2] > z !== q[2] > z)
          .map(([p, q]) => {
            const t = (z - p[2]) / (q[2] - p[2]);
            return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t].map((v) => (v + R) / C - 0.5);
          });
      if (cut.length < 2) continue;
      const [[x0, y0], [x1, y1]] = cut,
        mark = (key) => {
          const h = cross.get(key) ?? [0, 0];
          h[l >> 5] |= 1 << (l & 31);
          cross.set(key, h);
        };
      for (let i = Math.ceil(Math.min(x0, x1)); i <= Math.floor(Math.max(x0, x1)); i += 1)
        mark((Math.floor(x1 === x0 ? y0 : y0 + ((i - x0) / (x1 - x0)) * (y1 - y0)) * N + i) * 2 + 1);
      for (let j = Math.ceil(Math.min(y0, y1)); j <= Math.floor(Math.max(y0, y1)); j += 1)
        mark((j * N + Math.floor(y1 === y0 ? x0 : x0 + ((j - y0) / (y1 - y0)) * (x1 - x0))) * 2);
    }
  };
  const ct = Math.cos(m.turn),
    st = Math.sin(m.turn);
  for (const node of doc.getRoot().listNodes())
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const M = node.getWorldMatrix(),
        pos = p.getAttribute("POSITION"),
        order = p.getIndices(),
        q = [0, 0, 0],
        corner = (k) => {
          pos.getElement(order ? order.getScalar(k) : k, q);
          const [X, Y, Z] = [0, 1, 2].map((r) => M[r] * q[0] + M[4 + r] * q[1] + M[8 + r] * q[2] + M[12 + r]);
          return [...uv(m.x + X * ct + Z * st, m.y + X * st - Z * ct), m.z + Y];
        };
      for (let k = 0; k < (order ?? pos).getCount(); k += 3) {
        const a = corner(k),
          b = corner(k + 1),
          d = corner(k + 2);
        if (Math.min(a[2], b[2], d[2]) > foot + 20 || Math.max(a[2], b[2], d[2]) < foot) continue;
        const e = b.map((v, i) => v - a[i]),
          f = d.map((v, i) => v - a[i]),
          nz = e[0] * f[1] - e[1] * f[0],
          size = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], nz),
          up = Math.abs(nz) / size;
        if (size < 1e-7) continue;
        if (up > 0.35) slab(a, b, d, up > 0.75);
        if (up < 0.75) stand(a, b, d);
      }
    }
  const walled = (edge, z) => {
    const h = cross.get(edge);
    if (h)
      for (let l = Math.ceil((z + 0.45 - foot) / LEVEL); l <= Math.floor((z + 1.7 - foot) / LEVEL); l += 1)
        if (l >= 0 && l < LEVELS && h[l >> 5] & (1 << (l & 31))) return true;
    return false;
  };
  const earth = Float32Array.from({ length: N * N }, (_, k) => ground(...xy(...mid(k)))),
    within = new Map(),
    home = (k) => {
      if (!within.has(k)) within.set(k, inside(...xy(...mid(k))));
      return within.get(k);
    },
    floors = new Map();
  const floorsAt = (k) => {
    if (!floors.has(k))
      floors.set(k, [
        ...new Set(
          [earth[k], ...(ups.get(k) ?? []).filter((z) => z > earth[k] - 0.3)]
            .filter((z) => !any.get(k)?.some((w) => w > z + 0.04 && w < z + HEAD))
            .map((z) => Math.round(z * 50) / 50),
        ),
      ]);
    return floors.get(k);
  };
  const sides = (k) => {
    const i = k % N,
      j = (k - i) / N;
    return [
      [i + 1 < N, k + 1, k * 2, 1, 0],
      [i > 0, k - 1, (k - 1) * 2, -1, 0],
      [j + 1 < N, k + N, k * 2 + 1, 0, 1],
      [j > 0, k - N, (k - N) * 2 + 1, 0, -1],
    ]
      .filter((r) => r[0])
      .map(([, ...r]) => r);
  };
  /** The floor beside this one that he can step to, or null. */
  const next = (z, q, edge) =>
    floorsAt(q).find((w) => Math.abs(w - z) <= STEP && !walled(edge, Math.max(z, w))) ?? null;
  const seen = new Map(),
    stack = [],
    meets = (k, q, edge) =>
      Math.abs(high.get(q) - high.get(k)) <= STEP && !walled(edge, Math.max(high.get(k), high.get(q)));
  for (let k = 0; k < N * N; k += 1)
    if ((k < N || k >= N * (N - 1) || k % N === 0 || k % N === N - 1) && !home(k)) {
      const z = floorsAt(k)[0];
      if (z !== undefined && Math.abs(z - earth[k]) < 0.05) {
        seen.set(k, [z]);
        stack.push([k, z]);
      }
    }
  while (stack.length) {
    const [k, z] = stack.pop();
    for (const [q, edge] of sides(k))
      for (const w of floorsAt(q))
        if (Math.abs(w - z) <= STEP && !seen.get(q)?.includes(w) && !walled(edge, Math.max(z, w))) {
          put(seen, q, w);
          stack.push([q, w]);
        }
  }
  const high = new Map([...seen].map(([k, zs]) => [k, Math.max(...zs)]).filter(([k, z]) => z > earth[k] + 0.1)),
    done = new Set(),
    out = [];
  for (const from of high.keys()) {
    if (done.has(from)) continue;
    const grown = new Set([from]),
      todo = [from];
    while (todo.length) {
      const k = todo.pop();
      for (const [q, edge] of sides(k))
        if (high.has(q) && !grown.has(q) && meets(k, q, edge)) {
          grown.add(q);
          todo.push(q);
        }
    }
    for (const k of grown) done.add(k);
    const body = (k) => FEET.map(([i, j]) => k + j * N + i),
      group = new Set([...grown].filter((k) => body(k).every((q) => grown.has(q))).flatMap(body));
    if (!group.size) continue;
    const top = Math.max(...[...group].map((k) => high.get(k) - earth[k]));
    if (group.size * C * C < least.area || top < least.up || new Set([...group].map((k) => high.get(k))).size < 3)
      continue;
    let near = new Set(group);
    for (let n = 0; n < Math.round(round / C); n += 1)
      near = new Set([...near, ...[...near].flatMap((k) => sides(k).map(([q]) => q)).filter((q) => seen.has(q))]);
    out.push({ group, near, top });
  }
  /** Floors of one height, as few boxes as rows of cells allow. */
  const boxes = (cells, zOf) => {
    const left = new Set(cells),
      list = [];
    for (const k of [...left].sort((a, b) => a - b)) {
      if (!left.has(k)) continue;
      const z = zOf(k),
        fits = (q) => left.has(q) && zOf(q) === z;
      let w = 1,
        h = 1;
      while ((k + w) % N && fits(k + w)) w += 1;
      while (Array.from({ length: w }, (_, i) => k + h * N + i).every(fits)) h += 1;
      for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) left.delete(k + j * N + i);
      list.push([k % N, Math.floor(k / N), w, h, ...(z === undefined ? [] : [short(z)])]);
    }
    return list;
  };
  return out.map(({ group, near, top }) => {
    const lines = new Map();
    for (const k of near)
      for (const z of group.has(k) ? [high.get(k)] : seen.get(k))
        for (const [q, edge, di, dj] of sides(k)) {
          if (next(z, q, edge) !== null) continue;
          const lower = Math.max(-Infinity, ...(seen.get(q) ?? []).filter((w) => w < z)),
            upper = Math.min(Infinity, ...(seen.get(q) ?? []).filter((w) => w > z)),
            shut = walled(edge, z);
          if (!shut && lower > -Infinity && z - lower < DROP) continue;
          if (!group.has(k) && home(q) && !near.has(q)) continue;
          const low = !shut && upper < Infinity,
            i = k % N,
            j = (k - i) / N;
          put(lines, di ? `v${i + (di > 0 ? 1 : 0)}` : `h${j + (dj > 0 ? 1 : 0)}`, [di ? j : i, z, low]);
        }
    const walls = [...lines].flatMap(([key, list]) => {
        const n = Number(key.slice(1)),
          runs = [];
        for (const [a, z, low] of list.sort((p, q) => p[0] - q[0] || p[1] - q[1])) {
          const r = runs.find(
            (q) => q.to === a && q.low === low && Math.max(q.top, z) - Math.min(q.z, z) < (low ? 0.2 : 0.6),
          );
          if (r) {
            r.to = a + 1;
            r.z = Math.min(r.z, z);
            r.top = Math.max(r.top, z);
          } else runs.push({ from: a, to: a + 1, z, top: z, low });
        }
        return runs.map((r) => [
          ...(key[0] === "v" ? [n, r.from, n, r.to] : [r.from, n, r.to, n]),
          short(r.z),
          short(r.top - r.z + (r.low ? LEDGE : FENCE)),
        ]);
      }),
      own = [...near].filter(home),
      wider = (cells, by) => {
        let all = new Set(cells);
        for (let n = 0; n < by; n += 1) all = new Set([...all].flatMap((k) => FEET.map(([i, j]) => k + j * N + i)));
        return boxes(all, () => undefined);
      };
    return {
      name: m.name,
      file: file(m),
      own: m.own[0] ?? null,
      up: short(top),
      at: xy(-R, -R).map((v) => +v.toFixed(3)),
      turn,
      treads: boxes(group, (k) => high.get(k)),
      walls,
      room: wider(own, 1),
      open: wider(own, Math.ceil(BESIDE / C)),
    };
  });
};
const rows = [];
for (const m of marks)
  if (!Object.keys(skip).some((s) => file(m) === s || (s === "sawmill" && file(m).startsWith(s)))) {
    const all = await walk(m),
      found = all.filter((r) => r.treads.length <= most);
    for (const r of all) if (r.treads.length > most) console.error("too many", r.name, r.treads.length, r.up);
    for (const r of found) {
      rows.push(r);
      console.error(r.name, "up", r.up, "treads", r.treads.length, "walls", r.walls.length, "open", r.open.length);
    }
    if (!found.length) console.error("-", m.name);
  }
const why =
  "Written by src/steps/find.ts from the near models. One row for each stair or terrace of a landmark: `at` is the corner of its cells on the map and `turn` how the cells lie, in degrees. `treads`: [across, along, how many cells wide, how many long, height in metres]. `walls`: [from, to, base, height over it], what stops him. `room`: cells of the house on the map that the steps lie on, `open`: the same with a strip round them, because the page knows houses by the metre.";
process.stdout.write(
  `{\n "why": ${JSON.stringify(why)},\n "rows": [\n${rows.map((r) => `  ${JSON.stringify(r)}`).join(",\n")}\n ]\n}\n`,
);

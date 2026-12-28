import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { init } from "@matthewjacobson/str8";
import { heightIn } from "../design/field.ts";
import { type Plan, plan } from "../design/roofplan.ts";

const [cache, out] = process.argv.slice(2),
  SPAN = { west: -900, east: 1000, south: -700, north: 1150 },
  LEAST = 1000,
  CELL = 128;
const read = (url: URL | string): unknown => JSON.parse(readFileSync(url, "utf8")),
  floats = (t: string): Float32Array => new Float32Array(new Uint8Array(Buffer.from(t, "base64")).buffer);
interface StyleRow {
  root: number;
  elements: { props: { eave: number } }[];
}
interface PageModel {
  own: number[];
}
const styles = (read(new URL("../design/styles.json", import.meta.url)) as StyleRow[]).map((s, k) => ({
    timber: k % 6,
    eave: s.elements[s.root].props.eave,
  })),
  marks = new Set((read(`${cache}/../page/models/index.json`) as PageModel[]).flatMap((m) => m.own));
await init();
const newest = new Map<string, number>();
for (const f of readdirSync(cache)) {
  const m = /^t(\d+)_(-?\d+)_(-?\d+)\.json$/.exec(f);
  if (!m) continue;
  const key = `${m[2]}_${m[3]}`;
  if (+m[1] > (newest.get(key) ?? 0)) newest.set(key, +m[1]);
}
const dice = (seed: number): (() => number) => {
    let s = (Math.abs(seed) % 2147483646) + 1;
    return () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
  },
  round = (v: number, n = 100): number => Math.round(v * n) / n;
const inside = (t: number[], x: number, y: number): boolean => {
  let neg = false,
    pos = false;
  for (let k = 0; k < 3; k += 1) {
    const n = (k + 1) % 3,
      c = (t[n * 2] - t[k * 2]) * (y - t[k * 2 + 1]) - (t[n * 2 + 1] - t[k * 2 + 1]) * (x - t[k * 2]);
    neg ||= c < 0;
    pos ||= c > 0;
  }
  return !(neg && pos);
};
type RoofRow = number[];
const MODELS = [
    "roof_path",
    "stair_house",
    "glasshouse",
    "roof_pergola",
    "table_shade",
    "bench_rib",
    "roof_border",
    "roof_shrub",
    "asters",
  ],
  roofsOf: Record<string, RoofRow[]> = {},
  told: Record<string, number> = {},
  seen = new Set<string>(),
  used = new Set<string>(),
  square = ([x, y]: number[]): string => `${Math.floor(x)},${Math.floor(y)}`;

const garden = (own: number, triangles: Float32Array[], walls: number[][], field: Plan["dream"]): boolean => {
  const roll = dice(own),
    longest = walls.reduce((a, b) =>
      Math.hypot(b[2] - b[0], b[3] - b[1]) > Math.hypot(a[2] - a[0], a[3] - a[1]) ? b : a,
    ),
    turn = Math.atan2(longest[3] - longest[1], longest[2] - longest[0]),
    c = Math.cos(turn),
    s = Math.sin(turn);
  const uv = (x: number, y: number): [number, number] => [x * c + y * s, y * c - x * s],
    xy = (u: number, v: number): [number, number] => [u * c - v * s, u * s + v * c],
    flat: number[][] = triangles.map((t) => [...uv(t[0], t[1]), ...uv(t[2], t[3]), ...uv(t[4], t[5])]),
    us = flat.flatMap((t) => [t[0], t[2], t[4]]),
    vs = flat.flatMap((t) => [t[1], t[3], t[5]]);
  const u0 = Math.min(...us),
    v0 = Math.min(...vs),
    W = Math.ceil(Math.max(...us) - u0),
    D = Math.ceil(Math.max(...vs) - v0),
    room = new Float32Array(W * D),
    high = new Float32Array(W * D).fill(NaN),
    tally = new Map<number, number>(),
    at = (u: number, v: number): number => (u >= 0 && v >= 0 && u < W && v < D ? room[v * W + u] : 0);
  for (const t of flat)
    for (
      let v = Math.max(0, Math.floor(Math.min(t[1], t[3], t[5]) - v0));
      v <= Math.min(D - 1, Math.max(t[1], t[3], t[5]) - v0);
      v += 1
    )
      for (
        let u = Math.max(0, Math.floor(Math.min(t[0], t[2], t[4]) - u0));
        u <= Math.min(W - 1, Math.max(t[0], t[2], t[4]) - u0);
        u += 1
      )
        if (Number.isNaN(high[v * W + u]) && inside(t, u0 + u + 0.5, v0 + v + 0.5)) {
          const z = heightIn(field, ...xy(u0 + u + 0.5, v0 + v + 0.5));
          if (z === null) continue;
          high[v * W + u] = z;
          const step = Math.round(z * 20);
          tally.set(step, (tally.get(step) ?? 0) + 1);
        }
  const foot: number = [...tally].reduce<[number, number]>((a, b) => (b[1] > a[1] ? b : a), [0, 0])[0] / 20;
  high.forEach((z, k) => {
    if (Math.abs(z - foot) < 0.08 && !used.has(square(xy(u0 + (k % W) + 0.5, v0 + Math.floor(k / W) + 0.5))))
      room[k] = 99;
  });
  for (let pass = 0; pass < 2; pass += 1)
    for (let k = 0; k < W * D; k += 1) {
      const i = pass ? W * D - 1 - k : k,
        u = i % W,
        v = (i - u) / W,
        d = pass ? 1 : -1;
      room[i] = Math.min(room[i], at(u + d, v) + 1, at(u, v + d) + 1, at(u + d, v + d) + 1.41, at(u - d, v + d) + 1.41);
    }
  const open = room.reduce((n, d) => n + (d > 0 ? 1 : 0), 0);
  if (open < LEAST * 0.6) return false;
  const busy = new Uint8Array(W * D),
    fits = (u: number, v: number, a: number, b: number, edge = 1.6): boolean => {
      for (let y = Math.floor(v - b); y <= v + b; y += 1)
        for (let x = Math.floor(u - a); x <= u + a; x += 1) if (at(x, y) < edge || busy[y * W + x]) return false;
      return true;
    },
    take = (u: number, v: number, a: number, b: number) => {
      for (let y = Math.max(0, Math.floor(v - b)); y <= Math.min(D - 1, v + b); y += 1)
        for (let x = Math.max(0, Math.floor(u - a)); x <= Math.min(W - 1, u + a); x += 1) busy[y * W + x] = 1;
    };
  const mine = (roofsOf[`${own}-${Math.round(foot)}`] ??= []);
  const put = (model: string, u: number, v: number, face: number, size = 1) => {
      const [x, y] = xy(u0 + u + 0.5, v0 + v + 0.5);
      mine.push([
        MODELS.indexOf(model),
        round(x, 10),
        round(y, 10),
        round((((turn + face) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)),
        ...(size === 1 ? [] : [round(size)]),
      ]);
      told[model] = (told[model] ?? 0) + 1;
    },
    UP = Math.PI / 2;
  const line = (v: number): number[] => {
    let best = [0, 0],
      from = -1;
    for (let u = 0; u <= W; u += 1) {
      const good = at(u, v) >= 2.4;
      if (good && from < 0) from = u;
      if (!good && from >= 0) {
        if (u - from > best[1] - best[0]) best = [from, u];
        from = -1;
      }
    }
    return best;
  };
  const lines: { v: number; a: number; b: number; worth: number }[] = [],
    score = Array.from({ length: D }, (_, v) => line(v)).map(([a, b], v) => ({
      v,
      a,
      b,
      worth: b - a + Math.min(at(Math.floor((a + b) / 2), v), 9),
    }));
  for (const l of [...score].sort((p, q) => q.worth - p.worth)) {
    if (l.b - l.a < 12 || lines.some((o) => Math.abs(o.v - l.v) < 17) || lines.length > 5) continue;
    lines.push(l);
  }
  if (!lines.length) return false;
  for (let k = 0; k < W * D; k += 1)
    if (room[k] > 0)
      for (const [a, b] of [
        [0.2, 0.2],
        [0.8, 0.2],
        [0.2, 0.8],
        [0.8, 0.8],
      ])
        used.add(square(xy(u0 + (k % W) + a, v0 + Math.floor(k / W) + b)));
  for (const l of lines)
    for (let u = l.a + 4; u + 4 <= l.b; u += 8) {
      put("roof_path", u - 0.5, l.v, UP);
      take(u, l.v, 4, 1);
    }
  const main = lines[0],
    span = (l: { a: number; b: number }): number => l.b - l.a,
    face = (side: number): number => (side > 0 ? -UP : UP);
  const beside = (
    l: { v: number; a: number; b: number },
    u: number,
    off: number,
    a: number,
    b: number,
    model: string,
    edge?: number,
  ): boolean => {
    for (const side of roll() < 0.5 ? [1, -1] : [-1, 1]) {
      const v = l.v + side * off;
      if (fits(u, v, a, b, edge)) {
        put(model, u, v, face(side));
        take(u, v, a, b);
        return true;
      }
    }
    return false;
  };
  const somewhere = (l: { v: number; a: number; b: number }, off: number, a: number, b: number, model: string) => {
    for (let t = 0; t < 14; t += 1)
      if (beside(l, Math.round(l.a + span(l) * (0.15 + 0.7 * roll())), off, a, b, model)) return true;
    return false;
  };
  for (let u = main.a + 3; u < main.b - 3; u += 2) if (beside(main, u, 4, 2.6, 2.2, "stair_house")) break;
  if (open > 1400)
    for (let k = 0; k < Math.min(3, Math.ceil(open / 2600)); k += 1)
      somewhere(lines[k % lines.length], 4.4, 4.6, 2.6, "glasshouse");
  for (let k = 0; k < Math.min(4, Math.ceil(open / 1800)); k += 1)
    somewhere(lines[(k + 1) % lines.length], 3.8, 3.2, 2.3, "roof_pergola");
  for (let k = 0; k < Math.min(7, Math.ceil(open / 800)); k += 1)
    somewhere(lines[k % lines.length], 3.3, 1.9, 1.9, "table_shade");
  for (const [k, l] of lines.entries())
    for (let u = l.a + 3, step = 0; u < l.b - 3; u += 5, step += 1) {
      const what = (step + k) % 3;
      if (what === 0) {
        beside(l, u, 2.8, 1.2, 0.7, "bench_rib");
        beside(l, u + 1, 3, 2.1, 0.8, "roof_border");
      } else {
        beside(l, u, 3, 2.1, 0.8, "roof_border");
        if (what === 1) beside(l, u, 3, 2.1, 0.8, "roof_border");
      }
    }
  for (let v = 3; v < D - 3; v += 1)
    for (let u = 3; u < W - 3; u += 1)
      if (at(u, v) > 2.2 && roll() < 0.035 && fits(u, v, 2.6, 2.6, 1.2)) {
        put("roof_shrub", u, v, roll() * 6.28, 0.85 + 0.5 * roll());
        take(u, v, 2.6, 2.6);
        if (roll() < 0.4 && fits(u + 3.4, v, 0.6, 0.6)) put("asters", u + 3.4, v, roll() * 6.28);
      }
  if (open > 2600)
    for (let v = 4; v < D - 4; v += 3)
      for (let u = 4; u < W - 4; u += 6)
        if (at(u, v) > 5 && Math.sin(u * 0.05 + own) > 0.2 && fits(u, v, 2.2, 0.9, 3)) {
          put("roof_border", u, v, UP);
          take(u, v, 2.2, 0.9);
        }
  return true;
};

let roofs = 0,
  bare = 0;
for (const [name, version] of newest) {
  const [i, j] = name.split("_").map(Number);
  if ((i + 1) * CELL < SPAN.west || i * CELL > SPAN.east || (j + 1) * CELL < SPAN.south || j * CELL > SPAN.north)
    continue;
  const d = read(`${cache}/t${version}_${name}.json`) as {
      walls: string;
      roofs: string;
      own: number[];
      links?: string;
    },
    W = floats(d.walls),
    R = floats(d.roofs);
  if (!W.length) continue;
  const lists = new Map<string, Float32Array[]>();
  for (let k = 0; k < R.length; k += 9) {
    const key = `${R[k + 8]} ${R[k + 6]}`,
      l = lists.get(key) ?? [];
    l.push(R.subarray(k, k + 9));
    lists.set(key, l);
  }
  const big = [...lists].filter(
    ([key, l]) =>
      !marks.has(d.own[Number(key.split(" ")[0])]) &&
      l.reduce((n, t) => n + Math.abs((t[2] - t[0]) * (t[5] - t[1]) - (t[3] - t[1]) * (t[4] - t[0])) / 2, 0) > LEAST,
  );
  if (!big.length) continue;
  big.sort((a, b) => b[1].length - a[1].length);
  const made = plan({
    key: `${i},${j}`,
    walls: W,
    roofs: R,
    links: floats(d.links ?? ""),
    seeds: Float64Array.from(d.own, (o) => (Math.abs(o * 0.61803) % 1) * 97),
    skip: Uint8Array.from(d.own, (o) => +marks.has(o)),
    styles,
  });
  for (const [key, l] of big) {
    const b = Number(key.split(" ")[0]),
      own = d.own[b],
      walls: number[][] = [],
      tag = `${own} ${key.split(" ")[1]}`;
    if (seen.has(tag)) continue;
    seen.add(tag);
    for (let k = 0; k < W.length; k += 8) if (W[k + 7] === b) walls.push([...W.subarray(k, k + 4)]);
    if (garden(own, l, walls, made.dream)) roofs += 1;
    else bare += 1;
  }
}
const list = Object.entries(roofsOf).filter(([, l]) => l.length);
writeFileSync(
  out,
  `{ "models": ${JSON.stringify(MODELS)}, "roofs": {\n${list.map(([k, l]) => `${JSON.stringify(k)}:${JSON.stringify(l)}`).join(",\n")}\n} }\n`,
);
console.log({ roofs, bare, things: list.reduce((n, [, l]) => n + l.length, 0), told });

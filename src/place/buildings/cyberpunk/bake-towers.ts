import { writeFileSync } from "node:fs";
import { chance } from "../../../base/core/hash-noise.ts";
import looks from "../landmarks/looks.json" with { type: "json" };
import look from "./look.json" with { type: "json" };
import { mayGlow, type Zone, zonesOf } from "./rules.ts";
import plan from "./skyline.json" with { type: "json" };

interface Mark extends Zone {
  name: string;
  mx: number;
  my: number;
  own?: string[];
}
interface Best {
  area: number;
  i: number;
  j: number;
  w: number;
  h: number;
}
const [server = "http://127.0.0.1:8318", page = "http://127.0.0.1:8317"] = process.argv.slice(2),
  CELL = 128,
  GRID = 2;
const get = async <T>(path: string): Promise<T> => {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return (await r.json()) as T;
};
const floats = (s: string): Float32Array => {
  const b = Buffer.from(s, "base64");
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const marks: Mark[] = [
    ...(await get<Mark[]>(`${page}/models/index.json`)),
    ...(await get<Mark[]>(`${page}/models/kit/parts-${looks.version}.json`)),
  ],
  models = new Set(marks.flatMap((m) => m.own ?? []));
const quiet = zonesOf(marks, look.quiet.names),
  plain = zonesOf(marks, plan.low.names);
const free = (x: number, y: number): boolean =>
  mayGlow(quiet, look.quiet.metres + 15, x, y) && mayGlow(plain, plan.low.metres, x, y);
const push = (x: number, y: number): number =>
  Math.max(
    ...plan.districts.map(({ x: a, y: b, along = 0, long = 0, r, high }) => {
      const u = (x - a) * Math.cos(along) + (y - b) * Math.sin(along),
        v = (y - b) * Math.cos(along) - (x - a) * Math.sin(along);
      return high * Math.max(0, 1 - (Math.hypot(Math.max(0, Math.abs(u) - long / 2), v) / r) ** 1.6);
    }),
  );
const wanted: [number, number][] = [];
for (let i = -16; i < 12; i += 1)
  for (let j = -9; j < 12; j += 1) if (push((i + 0.5) * CELL, (j + 0.5) * CELL) > 90) wanted.push([i, j]);
const houses = new Map<string, number[][]>();
const read = async ([i, j]: [number, number]): Promise<void> => {
  const d = await get<{ walls: string; own: string[] }>(`${server}/tile/${i}/${j}`),
    walls = floats(d.walls);
  for (let k = 0; k < walls.length; k += 8) {
    const id = d.own[walls[k + 7]];
    if (!houses.has(id)) houses.set(id, []);
    houses.get(id)!.push([...walls.subarray(k, k + 7)]);
  }
};
const queue = [...wanted];
await Promise.all(
  [0, 1, 2].map(async () => {
    while (queue.length) {
      const next = queue.shift()!;
      await read(next).catch((e) => {
        console.warn("no block", next, String(e));
      });
    }
  }),
);
const largest = (rows: boolean[][], wide: number): Best => {
  let best: Best = { area: 0, i: 0, j: 0, w: 0, h: 0 };
  const up: number[] = new Array(wide).fill(0);
  rows.forEach((row, j) => {
    row.forEach((on, i) => {
      up[i] = on ? up[i] + 1 : 0;
    });
    for (let i = 0; i < wide; i += 1)
      for (let high = up[i], e = i; e < wide && up[e] > 0; e += 1) {
        high = Math.min(high, up[e]);
        const w = e - i + 1,
          area = Math.min(w, high * 2.2) * Math.min(high, w * 2.2);
        if (area > best.area) best = { area, i, j: j - high + 1, w, h: high };
      }
  });
  return best;
};
const candidates = [...houses]
  .flatMap(([id, walls]) => {
    if (models.has(id)) return [];
    const low = walls.filter((w) => w[4] < 0.5),
      longest = low.reduce(
        (a, b) => (Math.hypot(b[2] - b[0], b[3] - b[1]) > Math.hypot(a[2] - a[0], a[3] - a[1]) ? b : a),
        low[0] ?? walls[0],
      ),
      turn = Math.atan2(longest[3] - longest[1], longest[2] - longest[0]),
      c = Math.cos(turn),
      s = Math.sin(turn);
    const flat = low.map(([ax, ay, bx, by]) => [ax * c + ay * s, ay * c - ax * s, bx * c + by * s, by * c - bx * s]),
      us = flat.flatMap((e) => [e[0], e[2]]),
      vs = flat.flatMap((e) => [e[1], e[3]]),
      u0 = Math.min(...us),
      v0 = Math.min(...vs),
      wide = Math.floor((Math.max(...us) - u0) / GRID),
      deep = Math.floor((Math.max(...vs) - v0) / GRID);
    if (wide < 8 || deep < 8 || wide > 150 || deep > 150) return [];
    const rows = Array.from({ length: deep }, (_, j) =>
        Array.from({ length: wide }, (_, i) => {
          const u = u0 + (i + 0.5) * GRID,
            v = v0 + (j + 0.5) * GRID;
          let odd = false;
          for (const [a, b, p, q] of flat) if (b > v !== q > v && u < a + ((v - b) / (q - b)) * (p - a)) odd = !odd;
          return odd;
        }),
      ),
      best = largest(rows, wide);
    if (!best.area || Math.min(best.w, best.h) * GRID < plan.least) return [];
    const w = best.w * GRID - 2,
      d = best.h * GRID - 2,
      u = u0 + (best.i + best.w / 2) * GRID,
      v = v0 + (best.j + best.h / 2) * GRID,
      x = u * c - v * s,
      y = u * s + v * c,
      tops = low.filter((q) => Math.hypot(q[2] - q[0], q[3] - q[1]) > 6).map((q) => q[5]),
      roof = Math.min(...tops),
      most = Math.max(...walls.map((q) => q[5])),
      base = walls[0][6],
      much = push(x, y);
    if (!Number.isFinite(roof) || roof < plan.roof || much < 60 || !free(x, y)) return [];
    return [
      {
        id,
        x,
        y,
        turn,
        w,
        d,
        foot: base + roof - 1.5,
        base,
        most,
        much,
        worth: much * (0.5 + 0.5 * Math.min(1, (w * d) / 2200)) * (0.75 + 0.5 * chance(x, y)),
      },
    ];
  })
  .sort((a, b) => b.worth - a.worth);
const chosen: (typeof candidates)[number][] = [];
for (const t of candidates)
  if (
    chosen.length < plan.many &&
    chosen.every((o) => Math.hypot(o.x - t.x, o.y - t.y) > plan.apart + (Math.max(t.w, t.d) + Math.max(o.w, o.d)) / 4)
  )
    chosen.push(t);
const round = (v: number, n = 1): number => Math.round(v * 10 ** n) / 10 ** n;
const rows = chosen.map((t) => {
  const slim = Math.min(t.w, t.d),
    high = Math.min(
      plan.most,
      Math.max(plan.least_high, t.much * (0.62 + 0.62 * chance(t.y, t.x)), t.most + 60),
      slim * plan.slim,
    );
  return [
    round(t.x),
    round(t.y),
    round(t.turn, 3),
    round(t.w),
    round(t.d),
    round(t.foot),
    round(t.base),
    Math.round(high),
  ];
});
writeFileSync(
  new URL("./bake-towers.json", import.meta.url),
  `[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`,
);
console.log(
  `${wanted.length} blocks, ${houses.size} buildings, ${candidates.length} could carry a tower, ${rows.length} do; ${rows.filter((r) => r[7] > 250).length} over 250 m, highest ${Math.max(...rows.map((r) => r[7]))}`,
);

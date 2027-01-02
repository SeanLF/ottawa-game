import { ShapeUtils, Vector2 } from "three";
import { insidePolygon } from "../../../base/design/polygon-math.ts";
import data from "./arts-centre.json" with { type: "json" };
import { body, level, upright } from "./building-shell.ts";
import { covers, type Part, type Wall, wallsOf } from "./footprint-shapes.ts";
import type { sheet } from "./mesh-sheet.ts";

type Sheet = ReturnType<typeof sheet>;
type Point = number[];
interface Block {
  ring: Point[];
  top: number;
  glazed?: string;
  floor?: number;
  decks?: number[];
  slots?: number[][];
  deck?: boolean;
}
type Built = Part & Block;
const { foot: FOOT, panel: PANEL, tones: TONE, entry: ENTRY } = data;

const built = (b: Block): Built => {
  const at = b.ring.map(([x, y]) => new Vector2(x, y)),
    xs = b.ring.map((p) => p[0]),
    ys = b.ring.map((p) => p[1]);
  return {
    ...b,
    holes: [],
    glass: Boolean(b.glazed),
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    roof: ShapeUtils.triangulateShape(at, []).map((t) => t.map((k) => [...b.ring[k], b.top])),
  };
};
export const BLOCKS: Built[] = (data.blocks as Block[]).map(built);

export const bays = (long: number, every: number) => Math.max(1, Math.round(long / every));
export const slotted = (k: number, n: number, every: number) => n > 2 && k % every === Math.floor(every / 2);
export const onEntry = (w: Wall) => {
  const [a, b] = ENTRY.edge,
    long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    x = (w.a[0] + w.b[0]) / 2,
    y = (w.a[1] + w.b[1]) / 2,
    off = Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / long;
  return off < 0.2 && Math.hypot(x - (a[0] + b[0]) / 2, y - (a[1] + b[1]) / 2) < long / 2;
};

const along = (w: Wall) => {
  const long = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
    way = [(w.b[0] - w.a[0]) / long, (w.b[1] - w.a[1]) / long];
  return {
    long,
    at: (u: number, out: number, z: number) => [
      w.a[0] + way[0] * u + w.n[0] * out,
      w.a[1] + way[1] * u + w.n[1] * out,
      z,
    ],
  };
};
type Run = ReturnType<typeof along>;
const flat = (s: Sheet, run: Run, w: Wall, [u0, u1, z0, z1, out]: number[], tone: number[]) =>
  s.put(
    "solid",
    [run.at(u0, out, z0), run.at(u1, out, z0), run.at(u1, out, z1), run.at(u0, out, z1)],
    [...w.n, 0],
    [u0, u1, u1, u0].map((u, k) => [u, k < 2 ? z0 : z1, run.long, z1]),
    "concrete",
    tone,
  );
const pane = (s: Sheet, run: Run, [u0, u1, z0, z1, out]: number[]) =>
  s.wall("glass", { a: run.at(u0, out, z1), b: run.at(u1, out, z1), down: [z0, z0], n: [0, 0] }, 1, undefined);
const rib = (s: Sheet, run: Run, w: Wall, u: number, [z0, z1]: number[]) => {
  const half = PANEL.wide / 2,
    lip = run.at(u, PANEL.out, z0),
    top = run.at(u, PANEL.out, z1);
  for (const [side, turn] of [
    [-half, -1],
    [half, 1],
  ]) {
    const way = run.at(u + turn, 0, 0).map((v, k) => v - run.at(u, 0, 0)[k]),
      n = [w.n[0] * half + way[0] * PANEL.out, w.n[1] * half + way[1] * PANEL.out, 0],
      edge = [run.at(u + side, 0, z0), lip, top, run.at(u + side, 0, z1)];
    s.put(
      "solid",
      edge,
      n.map((v) => v / Math.hypot(...n)),
      edge.map((p) => [0, p[2], half, z1]),
      "concrete",
      TONE.rib,
    );
  }
  s.put(
    "solid",
    [run.at(u - half, 0, z1), top, run.at(u + half, 0, z1)],
    [0, 0, 1],
    [0, 1, 2].map(() => [0, z1, half, z1]),
    "concrete",
    TONE.rib,
  );
};

const strip = (s: Sheet, run: Run, w: Wall, [z0, z1]: number[]) => {
  pane(s, run, [0.4, run.long - 0.4, z0, z1, 0.05]);
  flat(s, run, w, [0.2, run.long - 0.2, z1, z1 + 0.25, 0.07], TONE.joint);
};
const slits = (s: Sheet, run: Run, [from, top]: number[], n: number) => {
  for (let k = 0; k < n; k += 1)
    if (slotted(k, n, PANEL.slot)) {
      const u = ((k + 0.54) * run.long) / n;
      pane(s, run, [u - PANEL.slit / 2, u + PANEL.slit / 2, from + 1.4, top - 1.6, 0.03]);
    }
};
const dressed = (s: Sheet, w: Wall, b: Built, detail: boolean) => {
  const run = along(w),
    low = Math.max(...w.down),
    top = Math.min(w.a[2], w.b[2]),
    rows = (b.slots ?? []).filter(([z0, z1]) => z0 >= low - 0.3 && z1 <= top),
    n = bays(run.long, detail ? PANEL.every : PANEL.far),
    step = run.long / n;
  if (run.long < 0.8 || top - low < 0.5) return;
  const from = Math.max(low, -9);
  for (let k = 0; k < n; k += 1) rib(s, run, w, (k + (n > 1 ? 0.04 : 0.5)) * step, [from, top]);
  if (run.long > 2.5) for (const row of rows) strip(s, run, w, row);
  if (!detail) return;
  for (let z = from + PANEL.joint; z < top - 0.6; z += PANEL.joint)
    flat(s, run, w, [0, run.long, z, z + 0.09, 0.012], TONE.joint);
  if (!b.slots && top - from >= 6) slits(s, run, [from, top], n);
};

const parapet = (s: Sheet, w: Wall, b: Built, detail: boolean) => {
  const { high, thick } = data.parapet,
    top = b.top,
    run = along(w);
  if (Math.abs(w.a[2] - top) > 0.05 || run.long < 0.5) return;
  s.bar(
    run.at(0, -thick / 3, top + high / 2),
    run.at(run.long, -thick / 3, top + high / 2),
    thick,
    b.glazed ? "metal" : "concrete",
    [0, 0, 1],
    high,
    b.glazed ? TONE.fin : TONE.cap,
  );
  if (!detail || !b.deck) return;
  const rail = top + data.rail.high + high,
    n = bays(run.long, data.rail.every);
  for (let k = 0; k <= n; k += 1) {
    const u = (k / n) * run.long;
    s.bar(run.at(u, -0.1, top + high), run.at(u, -0.1, rail), 0.07, "steel");
  }
  s.bar(run.at(0, -0.1, rail), run.at(run.long, -0.1, rail), 0.09, "steel");
};

const square = (x: number, y: number, wide: number, deep: number) => [
  [x - wide / 2, y - deep / 2],
  [x + wide / 2, y - deep / 2],
  [x + wide / 2, y + deep / 2],
  [x - wide / 2, y + deep / 2],
];
const open = (b: Built, x: number, y: number) =>
  insidePolygon(b.ring, x, y) && !BLOCKS.some((o) => o !== b && o.top > b.top && covers(o, x, y));
const planters = (s: Sheet, w: Wall, b: Built) => {
  const { every, long, wide, high, inset } = data.planter,
    run = along(w);
  if (run.long < every) return;
  for (let u = every / 2; u < run.long; u += every) {
    const [x, y] = run.at(u, -inset, 0),
      turned = Math.abs(w.n[0]) > Math.abs(w.n[1]),
      ring = square(x, y, turned ? wide : long, turned ? long : wide);
    if (!ring.every(([p, q]) => open(b, p, q))) continue;
    body(s, ring, b.top, b.top + high, "concrete", TONE.cap, { top: null });
    body(
      s,
      square(x, y, turned ? wide - 0.3 : long - 0.3, turned ? long - 0.3 : wide - 0.3),
      b.top,
      b.top + 1.05,
      "grass",
      TONE.shrub,
    );
  }
};

const stone = (s: Sheet, b: Built, k: number, detail: boolean) => {
  for (const w of wallsOf(BLOCKS, k, FOOT)) {
    s.wall("solid", w, "concrete", TONE.stone);
    dressed(s, w, b, detail);
    parapet(s, w, b, detail);
    if (detail && b.deck && Math.abs(w.a[2] - b.top) < 0.05) planters(s, w, b);
  }
  level(s, b.ring, b.top, b.deck ? "floor" : "flat", b.deck ? TONE.deck : TONE.roof);
};

const lit = (s: Sheet, points: Point[], n: Point, tone: number[]) =>
  s.put(
    "lamp",
    points,
    n,
    points.map(([x, y]) => [x, y, 9, 1]),
    "flat",
    tone,
  );
const beams = (s: Sheet, b: Built, z: number) => {
  const [x0, y0, x1, y1] = b.box,
    reach = Math.hypot(x1 - x0, y1 - y0) / 2,
    mid = [(x0 + x1) / 2, (y0 + y1) / 2];
  for (const turn of [30, 90, 150]) {
    const t = (turn * Math.PI) / 180,
      [c, d] = [Math.cos(t), Math.sin(t)];
    for (let off = -reach; off <= reach; off += 2.6) {
      let from: Point | null = null;
      for (let u = -reach; u <= reach + 0.5; u += 0.5) {
        const p = [mid[0] + c * u - d * off, mid[1] + d * u + c * off];
        if (u <= reach && insidePolygon(b.ring, p[0], p[1])) from ??= p;
        else if (from) {
          s.bar(
            [from[0], from[1], z - 0.15],
            [p[0] - c * 0.5, p[1] - d * 0.5, z - 0.15],
            0.16,
            "boards",
            [0, 0, 1],
            0.3,
            TONE.wood,
          );
          from = null;
        }
      }
    }
  }
};
const ceiling = (s: Sheet, b: Built, z: number, detail: boolean) => {
  for (const t of ShapeUtils.triangulateShape(
    b.ring.map(([x, y]) => new Vector2(x, y)),
    [],
  ))
    lit(
      s,
      t.map((k) => [...b.ring[k], z]),
      [0, 0, -1],
      TONE.wood,
    );
  if (detail) beams(s, b, z);
};

const doors = (s: Sheet, w: Wall, floor: number, detail: boolean) => {
  const run = along(w),
    { deep, high } = ENTRY,
    z = floor + high,
    end = run.long - 0.2;
  const back = [run.at(0.2, -deep, floor), run.at(end, -deep, floor), run.at(end, -deep, z), run.at(0.2, -deep, z)];
  lit(s, back, [...w.n, 0], TONE.glow);
  s.wall(
    detail ? "clear" : "glass",
    { a: run.at(0.2, 0.06 - deep, z), b: run.at(end, 0.06 - deep, z), down: [floor, floor], n: w.n },
    detail ? "flat" : 1,
    undefined,
  );
  for (const u of [0.2, end]) {
    const side = [run.at(u, 0, floor), run.at(u, -deep, floor), run.at(u, -deep, z), run.at(u, 0, z)];
    s.put(
      "solid",
      side,
      [
        (run.at(run.long / 2, 0, 0)[0] - side[0][0]) / run.long,
        (run.at(run.long / 2, 0, 0)[1] - side[0][1]) / run.long,
        0,
      ],
      side.map((p) => [p[0], p[2], deep, z]),
      "metal",
      TONE.fin,
    );
  }
  lit(s, [run.at(0.2, 0, z), run.at(end, 0, z), run.at(end, -deep, z), run.at(0.2, -deep, z)], [0, 0, -1], TONE.wood);
  s.bar(run.at(0, 0.5, z + 0.15), run.at(run.long, 0.5, z + 0.15), 1.6, "metal", [0, 0, 1], 0.25, TONE.fin);
  const leaves = bays(end - 0.2, 1.1);
  for (let k = 0; k <= leaves; k += 1) {
    const u = 0.2 + (k / leaves) * (end - 0.2);
    s.bar(
      run.at(u, -deep + 0.1, floor),
      run.at(u, -deep + 0.1, z),
      k % 2 ? 0.07 : 0.14,
      "metal",
      [...w.n, 0],
      0.12,
      TONE.fin,
    );
  }
  if (detail)
    for (const u of [run.long * 0.38, run.long * 0.62])
      s.bar(run.at(u, -deep + 0.2, floor + 0.9), run.at(u, -deep + 0.2, floor + 1.6), 0.06, "steel");
};

const sill = (s: Sheet, w: Wall, floor: number) => {
  if (Math.min(...w.down) >= floor) return;
  const a = [w.a[0], w.a[1], floor],
    b = [w.b[0], w.b[1], floor];
  s.wall("solid", { ...w, a, b, down: w.down.map((v) => Math.min(v, floor)) }, "concrete", TONE.stone);
};
const front = (s: Sheet, w: Wall, b: Built, detail: boolean) => {
  const run = along(w),
    floor = b.floor ?? 0,
    low = Math.max(floor, Math.min(...w.down)),
    top = Math.min(w.a[2], w.b[2]),
    entry = b.glazed === "front" && onEntry(w),
    from = entry ? floor + ENTRY.high : low;
  sill(s, w, floor);
  if (top - low < 0.3) return;
  if (entry) doors(s, w, floor, detail);
  s.wall(detail ? "clear" : "glass", { ...w, down: [from, from] }, detail ? "flat" : 1, undefined);
  s.bar(run.at(0, 0.02, top - 0.55), run.at(run.long, 0.02, top - 0.55), 0.14, "metal", [0, 0, 1], 1.1, TONE.fin);
  const fins = bays(run.long, detail ? 1.5 : 6);
  for (let k = 0; k <= fins; k += 1) {
    const u = (k / fins) * run.long;
    s.bar(
      run.at(u, 0.12, from),
      run.at(u, 0.12, top),
      0.1,
      "metal",
      [...w.n, 0],
      b.glazed === "front" ? 0.34 : 0.14,
      TONE.fin,
    );
  }
  if (!detail) return;
  for (let z = low + 3.4; z < top - 2; z += 3.4)
    if (z > from) s.bar(run.at(0, 0.05, z), run.at(run.long, 0.05, z), 0.08, "metal", [0, 0, 1], 0.14, TONE.fin);
};

const facet = (s: Sheet, w: Wall, b: Built, detail: boolean) => {
  const run = along(w),
    low = Math.max(b.floor ?? 0, Math.min(...w.down)) + 4,
    top = b.top - 1.3,
    bar = (p: Point, q: Point) => {
      const way = q.map((v, k) => v - p[k]),
        side = [-w.n[1] * 0.05, w.n[0] * 0.05, 0],
        long = Math.hypot(...way),
        over = Math.abs(way[2]) > long * 0.9 ? side : [0, 0, 0.06],
        quad = [
          p.map((v, k) => v - over[k]),
          q.map((v, k) => v - over[k]),
          q.map((v, k) => v + over[k]),
          p.map((v, k) => v + over[k]),
        ];
      lit(s, quad, [...w.n, 0], TONE.line);
    };
  if (run.long < 3 || top <= low) return;
  for (const u of [run.long / 3, (run.long * 2) / 3]) bar(run.at(u, -0.25, low), run.at(u, -0.25, top));
  if (!detail) return;
  for (let z = low, k = 0; z + 3 <= top; z += 3, k += 1)
    bar(run.at(k % 2 ? run.long - 0.5 : 0.5, -0.3, z), run.at(k % 2 ? 0.5 : run.long - 0.5, -0.3, z + 3));
};

const core = (s: Sheet, b: Built) => {
  const mid = b.ring.reduce((m, p) => [m[0] + p[0] / b.ring.length, m[1] + p[1] / b.ring.length], [0, 0]),
    ring = b.ring.map(([x, y]) => [mid[0] + (x - mid[0]) * 0.62, mid[1] + (y - mid[1]) * 0.62]);
  ring.forEach((p, k) => {
    const q = ring[(k + 1) % ring.length],
      quad = [
        [p[0], p[1], 3],
        [q[0], q[1], 3],
        [q[0], q[1], b.top - 1.4],
        [p[0], p[1], b.top - 1.4],
      ];
    lit(s, quad, [(p[0] + q[0]) / 2 - mid[0], (p[1] + q[1]) / 2 - mid[1], 0], TONE.core);
  });
  level(s, ring, b.top - 1.4, "metal", TONE.fin);
};

const glazed = (s: Sheet, b: Built, k: number, detail: boolean) => {
  const floor = b.floor ?? 0,
    lantern = b.glazed === "lantern";
  for (const w of wallsOf(BLOCKS, k, FOOT)) {
    front(s, w, b, detail);
    parapet(s, w, b, detail);
    if (lantern) facet(s, w, b, detail);
  }
  level(s, b.ring, b.top, "flat", TONE.roof);
  level(s, b.ring, floor, "floor", TONE.deck);
  ceiling(s, b, b.top - 1.2, detail && !lantern);
  for (const z of b.decks ?? []) {
    level(s, b.ring, z, "floor", TONE.deck);
    ceiling(s, b, z - 0.35, detail && !lantern && z < 3);
  }
  if (lantern) core(s, b);
};

const units = (s: Sheet) => {
  for (const [x, y, wide, deep, high] of data.units) {
    const under = BLOCKS.filter((b) => !b.glazed && covers(b, x, y)).map((b) => b.top);
    if (!under.length) continue;
    const z = Math.max(...under);
    body(s, square(x, y, wide, deep), z, z + high, "metal", TONE.unit);
    upright(s, square(x, y, wide * 0.6, deep * 0.6), z + high, z + high + 0.4, "steel", undefined, { closed: true });
  }
};

export const arts = (s: Sheet, _x: number, _y: number, detail: boolean) => {
  BLOCKS.forEach((b, k) => {
    if (b.glazed) glazed(s, b, k, detail);
    else stone(s, b, k, detail);
  });
  if (detail) units(s);
};

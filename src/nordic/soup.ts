import { MathUtils } from "three";
import { ShapeUtils, Vector2 } from "three";
import type { Side } from "../houses/outline.ts";
import { inside } from "./interior.ts";
import { bare, type Stretch } from "./plots.ts";
import { weathered } from "./weather.ts";
import { openings } from "./gen/js/facade.js";
import type { Mesh } from "./gen/mesh.ts";
import { sideFrame } from "./gen/side.ts";
import { colour, type Slot, tintOf, wallSlot } from "./gen/slots.ts";
import table from "./gen/data/slots.json" with { type: "json" };
import { type Dressed, pieces } from "./street.ts";

export type Skin =
  "brick" | "ashlar" | "rubble" | "render" | "boards" | "slate" | "seam" | "paint" | "glass" | "lit" | "shop" | "glow";
export type Soup = Partial<Record<Skin, { at: number[]; tint: number[]; uv: number[]; normal: number[] }>>;
type Three = readonly [number, number, number];
const LAID: Partial<Record<string, readonly [skin: Skin, across: number, up: number]>> = {
  brick_red: ["brick", 0.92, 0.9],
  brick_buff: ["brick", 0.92, 0.9],
  brick_brown: ["brick", 0.92, 0.9],
  limestone_ashlar: ["ashlar", 2.5, 2.5],
  limestone_rubble: ["rubble", 1.9, 1.9],
  stucco: ["render", 2.6, 2.6],
  cut_stone: ["render", 1.1, 1.1],
  gravel_roof: ["render", 0.8, 0.8],
  clapboard: ["boards", 1.15, 1.15],
  timber: ["boards", 1.15, 1.15],
  larch: ["boards", 1.15, 1.15],
  slate: ["slate", 1.5, 1.6],
  metal_seam: ["seam", 1, 1],
  copper_green: ["seam", 1, 1],
  metal_corrugated: ["seam", 0.4, 0.4],
};
const WALLS = new Set(["brick", "ashlar", "rubble", "render", "boards"]),
  LIT = 0.12,
  FOOT = 1.1,
  EAVES = 0.9,
  SPLASH = 0.35;
const CLOTHS = ["#d8cfbd", "#c9c2b4", "#8d4f43", "#5f7268", "#b89a6a"].map(colour),
  PANE = colour("#7d8286"),
  LAMP = colour("#a39a88");
const chance = (a: number, b: number): number => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

interface Corner {
  p: Three;
  c: Three;
  n: Three;
}
const unit = ([x, y, z]: Three): Three => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const dot = (a: Three, b: Three): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const split = (tri: Corner[], y: number): Corner[][] => {
  const above = tri.filter((v) => v.p[1] > y + 1e-4).length,
    below = tri.filter((v) => v.p[1] < y - 1e-4).length;
  if (!above || !below) return [tri];
  const top: Corner[] = [],
    low: Corner[] = [];
  tri.forEach((v, k) => {
    const w = tri[(k + 1) % 3],
      up = v.p[1] >= y;
    (up ? top : low).push(v);
    if (up === w.p[1] >= y) return;
    const t = (y - v.p[1]) / (w.p[1] - v.p[1]),
      mid: Corner = {
        p: [v.p[0] + (w.p[0] - v.p[0]) * t, y, v.p[2] + (w.p[2] - v.p[2]) * t],
        c: v.c,
        n: [v.n[0] + (w.n[0] - v.n[0]) * t, v.n[1] + (w.n[1] - v.n[1]) * t, v.n[2] + (w.n[2] - v.n[2]) * t],
      };
    top.push(mid);
    low.push(mid);
  });
  return [top, low].flatMap((f) => (f.length < 3 ? [] : f.slice(2).map((_, k) => [f[0], f[k + 1], f[k + 2]])));
};
type Place = (x: number, y: number, z: number) => Three;
const add = (soup: Soup, slot: string, tris: Corner[][], place: Place, shade: (p: Three) => number): void => {
  const [skin, su, sv] = LAID[slot] ?? [slot as Skin, 1, 1],
    out = (soup[skin] ??= { at: [], tint: [], uv: [], normal: [] }),
    origin = place(0, 0, 0);
  for (const tri of tris) {
    const [a, b, c] = tri.map((v) => v.p),
      e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = e[1] * f[2] - e[2] * f[1],
      ny = e[2] * f[0] - e[0] * f[2],
      nz = e[0] * f[1] - e[1] * f[0];
    const n = Math.hypot(nx, ny, nz);
    if (n < 1e-8) continue;
    const [pa, pb, pc] = tri.map((v) => place(...v.p)),
      ex = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]],
      fx = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const finalN = unit([ex[1] * fx[2] - ex[2] * fx[1], ex[2] * fx[0] - ex[0] * fx[2], ex[0] * fx[1] - ex[1] * fx[0]]);
    const s = ny < 0 ? -1 / n : 1 / n;
    nx *= s;
    ny *= s;
    nz *= s;
    const flat = Math.hypot(nx, nz),
      tx = flat < 1e-3 ? 1 : nz / flat,
      tz = flat < 1e-3 ? 0 : -nx / flat,
      ux = ny * tz,
      uy = nz * tx - nx * tz,
      uz = -ny * tx;
    for (const { p, c: own, n: carried } of tri) {
      const dark = shade(p);
      out.at.push(...place(...p));
      out.uv.push((p[0] * tx + p[2] * tz) / su, (p[0] * ux + p[1] * uy + p[2] * uz) / sv);
      for (const v of own) out.tint.push(Math.min(1, v * dark));
      let made = finalN;
      if (carried[0] || carried[1] || carried[2]) {
        const q = place(...carried),
          spun = unit([q[0] - origin[0], q[1] - origin[1], q[2] - origin[2]]);
        made = dot(spun, finalN) < 0 ? [-spun[0], -spun[1], -spun[2]] : spun;
      }
      out.normal.push(...made);
    }
  }
};

const toneOf = (seed: number): number => 0.86 + 0.24 * chance(seed, 3);
export interface Like {
  x: number;
  y: number;
  slot: Slot;
  tint: Three;
  trim: Three;
  rise: number;
  ground: number;
  storey: number;
  sill: number;
  width: number;
  height: number;
}
export const likeOf = ({ lot, b, style }: Dressed): Like => {
  const slot = wallSlot(b.walls.body, b.colours.wall, style.variant),
    plain = colour(table[slot].plain),
    tone = toneOf(b.seed);
  return {
    x: lot.x,
    y: lot.y,
    slot,
    tint: weathered(tintOf(slot, b.colours.wall).map((v, j) => v * plain[j] * tone) as unknown as Three),
    trim: weathered(colour(b.colours.trim).map((v) => v * tone) as unknown as Three),
    rise: lot.base,
    ground: b.ground,
    storey: b.storey,
    sill: b.window.sill,
    width: b.window.width,
    height: b.window.height,
  };
};

const tilted = (tris: Corner[][], seed: number): Corner[][] => {
  const a = 0.05 * (chance(seed, 17) - 0.5),
    b = 0.05 * (chance(seed, 19) - 0.5),
    mid = tris[0]?.[0].p;
  return tris.map((t) =>
    t.map(
      ({ p, c }): Corner => ({ p: [p[0], p[1], p[2] + (p[0] - mid[0]) * a + (p[1] - mid[1]) * b], c, n: [0, 0, 0] }),
    ),
  );
};

export const pour = (soup: Soup, house: Dressed, near: boolean, origin: readonly [number, number]): void => {
  const { lot, b, style } = house,
    tone = toneOf(b.seed),
    front = lot.depth / 2;
  const cx = lot.x - lot.uy * front - origin[0],
    cy = lot.y + lot.ux * front - origin[1];
  const place: Place = (x, y, z) => [cx + lot.ux * x + lot.uy * z, lot.base + y, -(cy + lot.uy * x - lot.ux * z)];
  const shade =
    (wall: boolean) =>
    ([, y, z]: Three): number => {
      const deep = front - z,
        reveal = deep > 0.03 && deep < 0.6 ? 1 - 0.42 * MathUtils.smoothstep(deep, 0.03, 0.3) : 1;
      return (
        reveal *
        (wall
          ? (0.62 + 0.38 * MathUtils.smoothstep(y, -0.1, FOOT)) *
            (0.82 + 0.18 * MathUtils.smoothstep(y, 0, SPLASH)) *
            (y < b.eaves + 0.05 ? 1 - 0.3 * MathUtils.smoothstep(y, b.eaves - EAVES, b.eaves) : 1)
          : 0.8 + 0.2 * MathUtils.smoothstep(y, 0, 0.5))
      );
    };
  const put = (
    mesh: Mesh,
    turn: (p: Three) => Three,
    hex?: string,
    window?: number,
    scale: Three = [1, 1, 1],
    nturn: (p: Three) => Three = turn,
  ): void => {
    const roll = window === undefined ? 1 : chance(b.seed, window),
      lit = roll < LIT;
    for (const [slot, part] of mesh.parts) {
      if (slot.startsWith("mark_")) continue;
      const glass = slot.startsWith("glass"),
        row = table[slot as Slot],
        mul = !glass && "tinted" in row && row.tinted && hex ? colour(hex) : [1, 1, 1],
        own = glass
          ? (lit ? LAMP : PANE).map((v) => v * (lit ? 1 : 0.6 + 0.6 * chance(window ?? 1, 7)))
          : colour(row.plain).map((v) => v * tone);
      const worn = weathered([own[0] * mul[0], own[1] * mul[1], own[2] * mul[2]]);
      const skin = slot === "glass_shop" ? "shop" : glass ? (lit ? "lit" : "glass") : LAID[slot] ? slot : "paint",
        wall = !glass && WALLS.has(LAID[slot]?.[0] ?? "");
      const tris: Corner[][] = [];
      for (let k = 0; k < part.index.length; k += 3) {
        const tri = [0, 1, 2].map((j): Corner => {
          const i = part.index[k + j],
            p: Three = [part.at[3 * i], part.at[3 * i + 1], part.at[3 * i + 2]],
            raw: Three = [part.normal[3 * i], part.normal[3 * i + 1], part.normal[3 * i + 2]];
          return {
            p: turn(p),
            c: [0, 1, 2].map((q) => worn[q] * part.tint[4 * i + q]) as unknown as Three,
            n: unit(nturn([raw[0] / scale[0], raw[1] / scale[1], raw[2] / scale[2]])),
          };
        });
        if (wall && mesh === house.mesh)
          tris.push(
            ...split(tri, FOOT)
              .flatMap((t) => split(t, SPLASH))
              .flatMap((t) => split(t, b.eaves - EAVES)),
          );
        else tris.push(tri);
      }
      add(
        soup,
        skin,
        window !== undefined && skin === "glass" ? tilted(tris, b.seed + window) : tris,
        place,
        glass ? () => 1 : shade(wall),
      );
    }
    const pane = mesh.parts.get("glass_window");
    if (window === undefined || !pane || lit || roll > 0.65) return;
    const xs = pane.at.filter((_, k) => k % 3 === 0),
      ys = pane.at.filter((_, k) => k % 3 === 1),
      z = Math.min(...pane.at.filter((_, k) => k % 3 === 2)) - 0.004,
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys),
      wide = (x1 - x0) * (0.14 + 0.2 * chance(window, 11)),
      c = CLOTHS[Math.floor(chance(window, 13) * CLOTHS.length)];
    for (const [l, r, d, u] of roll < 0.25
      ? [[x0, x1, y0 + (y1 - y0) * 0.68, y1]]
      : [
          [x0, x0 + wide, y0, y1],
          [x1 - wide, x1, y0, y1],
        ]) {
      const q = [
        [l, d],
        [r, d],
        [r, u],
        [l, u],
      ].map(([x, y]): Corner => ({ p: turn([x, y, z]), c, n: [0, 0, 0] }));
      add(
        soup,
        "paint",
        [
          [q[0], q[1], q[2]],
          [q[0], q[2], q[3]],
        ],
        place,
        () => 0.75,
      );
    }
  };
  put(house.mesh, ([x, y, z]) => [-x, y, -z]);
  if (!near) {
    for (const [side, { face }] of b.sides.entries())
      if (face !== "party") {
        const f = sideFrame(b, side);
        openings(b, side).forEach((o, k) => {
          const u0 = o.u - o.width / 2,
            u1 = o.u + o.width / 2,
            q = [
              [u0, o.y],
              [u1, o.y],
              [u1, o.y + o.height],
              [u0, o.y + o.height],
            ].map(
              ([u, y]): Corner => ({
                p: [-(f.at[0] + f.u[0] * u - f.out[0] * 0.08), f.at[1] + y, -(f.at[2] + f.u[2] * u - f.out[2] * 0.08)],
                c: PANE.map((v) => v * (0.6 + 0.6 * chance(k, 7))) as unknown as Three,
                n: [0, 0, 0],
              }),
            );
          add(
            soup,
            "glass",
            [
              [q[0], q[1], q[2]],
              [q[0], q[2], q[3]],
            ],
            place,
            () => 1,
          );
        });
      }
    return;
  }
  for (const [side, { face }] of b.sides.entries())
    if (face === "front") {
      const f = sideFrame(b, side),
        open = openings(b, side);
      for (const o of open)
        if (o.kind === "shopfront") {
          const door = open.find((d) => d.kind === "door" && Math.abs(d.u - o.u) < o.width / 2),
            u0 = o.u - o.width / 2,
            u1 = o.u + o.width / 2;
          const spans = door
            ? [
                [u0, door.u - door.width / 2 - 0.45],
                [door.u + door.width / 2 + 0.45, u1],
              ]
            : [[u0, u1]];
          for (const [from, to] of spans)
            for (const card of inside(
              b.seed + (o.shop ?? 0),
              from,
              to,
              o.y,
              o.y + o.height,
              b.seed + Math.round(from * 7),
            )) {
              const at = (u: number, y: number, out: number): Corner => ({
                p: [-(f.at[0] + f.u[0] * u + f.out[0] * out), y, -(f.at[2] + f.u[2] * u + f.out[2] * out)],
                c: colour(card.hex),
                n: [0, 0, 0],
              });
              const quad = (q: Corner[], dim: number) =>
                add(
                  soup,
                  card.glow ? "glow" : "paint",
                  [
                    [q[0], q[1], q[2]],
                    [q[0], q[2], q[3]],
                  ],
                  place,
                  ([, y]) => dim * (0.6 + 0.4 * MathUtils.smoothstep(y, 0, o.y + o.height)),
                );
              if (card.y1 > card.y0)
                quad(
                  [
                    at(card.u0, card.y0, card.out),
                    at(card.u1, card.y0, card.out),
                    at(card.u1, card.y1, card.out),
                    at(card.u0, card.y1, card.out),
                  ],
                  0.9,
                );
              if (card.deep)
                quad(
                  [
                    at(card.u0, card.y1, card.out),
                    at(card.u1, card.y1, card.out),
                    at(card.u1, card.y1, card.out - card.deep),
                    at(card.u0, card.y1, card.out - card.deep),
                  ],
                  1,
                );
            }
        }
    }
  house.copies.forEach((c, k) => {
    const piece = pieces.get(c.mesh);
    if (!piece) return;
    const { frame: f } = c,
      [u, y, out] = c.at,
      spot = [f.at[0] + f.u[0] * u + f.out[0] * out, f.at[1] + y, f.at[2] + f.u[2] * u + f.out[2] * out],
      turn = Math.atan2(f.out[0], -f.out[2]) + ((c.turn ?? 0) * Math.PI) / 180,
      cos = Math.cos(turn),
      sin = Math.sin(turn),
      [sx, sy, sz] = c.scale ?? [1, 1, 1];
    put(
      piece,
      ([px, py, pz]) => [
        -(spot[0] + px * sx * cos - pz * sz * sin),
        spot[1] + py * sy,
        -(spot[2] + px * sx * sin + pz * sz * cos),
      ],
      c.tint,
      /^(window|shop_pane|shop_door)/.test(c.mesh) ? k + 1 : undefined,
      [sx, sy, sz],
      ([px, py, pz]) => [-px * cos + pz * sin, py, -px * sin - pz * cos],
    );
  });
  const { slot, tint: body } = likeOf(house);
  if (!style.jut)
    for (const [side, { face }] of b.sides.entries())
      if (face === "front") {
        const f = sideFrame(b, side);
        for (const o of openings(b, side))
          if (o.kind === "window" && o.y >= b.ground) {
            const u0 = o.u - o.width / 2 - 0.1,
              u1 = o.u + o.width / 2 + 0.1,
              dim = body.map((v) => v * 0.7) as unknown as Three;
            const q = (
              [
                [u0 + 0.08, o.y - 0.55, body],
                [u1 - 0.08, o.y - 0.55, body],
                [u1, o.y - 0.07, dim],
                [u0, o.y - 0.07, dim],
              ] as const
            ).map(
              ([u, y, c]): Corner => ({
                p: [-(f.at[0] + f.u[0] * u + f.out[0] * 0.006), y, -(f.at[2] + f.u[2] * u + f.out[2] * 0.006)],
                c,
                n: [0, 0, 0],
              }),
            );
            add(
              soup,
              slot,
              [
                [q[0], q[1], q[2]],
                [q[0], q[2], q[3]],
              ],
              place,
              () => 1,
            );
          }
      }
};

const INSET = 2.4,
  SKIN = 0.04,
  BAY = 3.1,
  PALE = colour("#b9ab8f"),
  GRAVEL = colour("#77736b");
export const core = (
  soup: Soup,
  sides: readonly Side[],
  covered: readonly Stretch[],
  likes: readonly Like[],
  shut: readonly boolean[],
  base: number,
  top: number,
  origin: readonly [number, number],
): void => {
  const place: Place = (x, y, z) => [x, base + y, z],
    spot = ([x, y]: Side["a"]): [number, number] => [x - origin[0], origin[1] - y];
  const rect = (
    slot: string,
    a: readonly number[],
    b: readonly number[],
    y0: number,
    y1: number,
    c: Three,
    shade: (p: Three) => number,
  ) => {
    const q = (
        [
          [a[0], y0, a[1]],
          [b[0], y0, b[1]],
          [b[0], y1, b[1]],
          [a[0], y1, a[1]],
        ] as Three[]
      ).map((p): Corner => ({ p, c, n: [0, 0, 0] })),
      whole = [
        [q[0], q[1], q[2]],
        [q[0], q[2], q[3]],
      ];
    add(soup, slot, WALLS.has(LAID[slot]?.[0] ?? "") ? whole.flatMap((t) => split(t, FOOT)) : whole, place, shade);
  };
  const near = (x: number, y: number): Like =>
    likes.reduce<Like | undefined>(
      (best, h) => (best && Math.hypot(best.x - x, best.y - y) <= Math.hypot(h.x - x, h.y - y) ? best : h),
      undefined,
    ) ?? {
      x,
      y,
      slot: "stucco",
      tint: PALE,
      trim: PALE,
      rise: base,
      ground: 4,
      storey: 2.9,
      sill: 0.9,
      width: 1,
      height: 1.5,
    };
  sides.forEach((s, k) => {
    const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]),
      a = spot(s.a),
      b = spot(s.b),
      ux = (b[0] - a[0]) / l,
      uz = (b[1] - a[1]) / l,
      at = (u: number, out: number) => [a[0] + ux * u - uz * out, a[1] + uz * u + ux * out],
      taken = covered.filter((c) => c.side === k),
      foot = ([, y]: Three) => 0.62 + 0.38 * MathUtils.smoothstep(y, -0.1, FOOT);
    const like = (u: number) => near(s.a[0] + ((s.b[0] - s.a[0]) * u) / l, s.a[1] + ((s.b[1] - s.a[1]) * u) / l);
    for (const { from, to, row } of taken) {
      const h = like((from + to) / 2);
      rect(
        h.slot,
        at(from, row ? -INSET : -SKIN),
        at(to, row ? -INSET : -SKIN),
        -1,
        row ? top : Math.min(top, 0),
        h.tint,
        foot,
      );
    }
    for (const [from, to] of bare(l, taken)) {
      const h = like((from + to) / 2),
        rise = h.rise - base,
        shade = (p: Three) => foot(p) * (1 - 0.3 * MathUtils.smoothstep(p[1], top - EAVES, top));
      rect(h.slot, at(from, SKIN), at(to, SKIN), -1, top, h.tint, shade);
      const n = shut[k] ? 0 : Math.floor((to - from) / BAY),
        wide = h.width / 2;
      for (let storey = 0; n && rise + h.ground + (storey - 1) * h.storey + h.sill + h.height < top - 0.2; storey += 1)
        for (let m = 0; m < n; m += 1) {
          const u = from + ((m + 0.5) * (to - from)) / n,
            y = rise + h.ground + (storey - 1) * h.storey + h.sill;
          rect(
            "paint",
            at(u - wide - 0.09, 0.07),
            at(u + wide + 0.09, 0.07),
            y - 0.08,
            y + h.height + 0.12,
            h.trim,
            () => 1,
          );
          rect("glass", at(u - wide, 0.085), at(u + wide, 0.085), y, y + h.height, PANE, () => 1);
          rect("paint", at(u - wide - 0.14, 0.11), at(u + wide + 0.14, 0.11), y - 0.14, y - 0.04, h.trim, () => 0.85);
          rect(
            h.slot,
            at(u - wide, 0.046),
            at(u + wide, 0.046),
            y - 0.55,
            y - 0.14,
            h.tint,
            ([, v]) => foot([0, v, 0]) * (1 - 0.3 * MathUtils.smoothstep(v, y - 0.55, y - 0.14)),
          );
        }
    }
  });
  const ring = sides.map((s) => new Vector2(...spot(s.a)));
  add(
    soup,
    "gravel_roof",
    ShapeUtils.triangulateShape(ring, []).map((t) =>
      t.map((k): Corner => ({ p: [ring[k].x, top, ring[k].y], c: GRAVEL, n: [0, 0, 0] })),
    ),
    place,
    () => 1,
  );
};

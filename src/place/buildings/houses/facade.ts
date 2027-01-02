import { chance } from "../../../base/core/hash-noise.ts";
import { MARGIN } from "../../../base/core/wall-corner-margin.ts";
import { pillar, shopfront } from "../old-town/shopfront.ts";
import { bay } from "./bay-window.ts";
import { bare } from "./blank-wall.ts";
import { escape, HANG } from "./fire-escape.ts";
import type { Room } from "./house-lots.ts";
import type { Face, Storey, Unit } from "./house-schema.ts";
import {
  box,
  dim,
  dyed,
  type Firm,
  type Frame,
  flat,
  held,
  named,
  pane,
  rect,
  type Sink,
  type Tone,
} from "./mesh-builder.ts";
import { type Hole, hood, outline, pierced, reveal, topAt, window } from "./wall-openings.ts";

export interface Stand {
  u0: number;
  u1: number;
  ground: number;
  top: number;
  seed: number;
  room: number;
  corners: readonly [boolean, boolean];
  fine: boolean;
  rooms: readonly Room[];
  aged?: boolean;
}
const HIGH = 32;
const DEEP = 0.22,
  SHOP = 3.05,
  SIGN = 0.6,
  LEAST_CORNICE = 0.22,
  DARK = 0.7;
export const storeys = (face: Face, from: number, to: number): { rule: Storey; v0: number; v1: number }[] => {
  const all = face.floors.flatMap((rule) => Array.from({ length: rule.n }, () => rule)),
    sum = all.reduce((n, r) => n + r.tall, 0),
    each = (to - from) / (sum || 1);
  let v = from;
  return all.map((rule) => {
    const v0 = v;
    v += rule.tall * each;
    return { rule, v0, v1: v };
  });
};
const REVEAL = 0.06,
  THINNEST = 0.15;
export const holes = (rule: Storey, c0: number, c1: number, v0: number, v1: number): Hole[] => {
  if (rule.shape === "none") return [];
  const { shape, lights } = rule,
    bay = c1 - c0,
    tall = v1 - v0,
    all = bay * rule.w,
    gap = lights > 1 ? Math.min(0.24, (all / lights) * 0.22) : 0,
    one = (all - gap * (lights - 1)) / lights,
    start = (c0 + c1 - all) / 2;
  return Array.from({ length: lights }, (_, k) => ({
    u0: start + k * (one + gap),
    u1: start + k * (one + gap) + one,
    v0: v0 + tall * rule.up,
    v1: v0 + tall * Math.min(0.98, rule.up + rule.h),
    shape,
  }));
};

const slope = (s: Sink, f: Frame, u0: number, u1: number, high: number, low: number, out: number, tone: Tone) => {
  flat(
    s,
    f,
    [
      [u0, low, out],
      [u1, low, out],
      [u1, high, 0.06],
      [u0, high, 0.06],
    ],
    tone,
    true,
  );
  rect(s, f, u0, u1, low - 0.2, low, out, tone);
  flat(
    s,
    f,
    [
      [u0, low, 0.06],
      [u0, low, out],
      [u0, high, 0.06],
    ],
    dim(tone, 0.8),
    true,
  );
  flat(
    s,
    f,
    [
      [u1, low, out],
      [u1, low, 0.06],
      [u1, high, 0.06],
    ],
    dim(tone, 0.8),
    true,
  );
};
const storeyOf = (
  s: Sink,
  f: Frame,
  face: Face,
  at: Stand,
  { rule, v0, v1 }: { rule: Storey; v0: number; v1: number },
  level: number,
  wall: Tone,
  trim: Tone,
  frame: Tone,
) => {
  const long = at.u1 - at.u0,
    n = Math.max(1, Math.round(long / (rule.each ?? face.each))),
    bay = long / n,
    tone = rule.wall ? dyed(rule.wall, face.wall.made) : wall,
    edge = rule.trim ? dyed(rule.trim, "plaster") : trim;
  for (let k = 0; k < n; k += 1) {
    const c0 = at.u0 + k * bay,
      c1 = c0 + bay,
      open = holes(rule, c0, c1, v0, v1),
      d = rule.out;
    if (!at.fine || v0 > HIGH) {
      rect(s, f, c0, c1, v0, v1, 0, tone);
      for (const h of open) {
        pane(s, f, outline(h), 0.03, -1, chance(at.seed + k * 7.1, level + h.u0), h.v0);
        if (rule.sill) rect(s, f, h.u0 - 0.1, h.u1 + 0.1, h.v0 - 0.14, h.v0, 0.05, edge);
      }
      continue;
    }
    if (d && open.length) {
      const a = open[0].u0 - 0.22,
        b = open[open.length - 1].u1 + 0.22;
      rect(s, f, c0, c1, v0, v1, 0, tone);
      pierced(s, f, [a, b, v0, v1], open, edge, d);
      flat(
        s,
        f,
        [
          [a, v0, 0],
          [a, v0, d],
          [a, v1, d],
          [a, v1, 0],
        ],
        edge,
      );
      flat(
        s,
        f,
        [
          [b, v0, d],
          [b, v0, 0],
          [b, v1, 0],
          [b, v1, d],
        ],
        edge,
      );
      box(s, f, a - 0.1, b + 0.1, v1 - 0.16, v1, 0, d + 0.1, edge);
      box(s, f, a - 0.06, b + 0.06, v0, v0 + 0.12, 0, d + 0.06, edge);
    } else pierced(s, f, [c0, c1, v0, v1], open, tone);
    if (rule.panel && open.length)
      rect(s, f, open[0].u0, open[open.length - 1].u1, v0, open[0].v0 - 0.1, d + 0.02, dyed(rule.panel, "plaster"));
    open.forEach((h, m) => {
      reveal(s, f, h, DEEP, d ? edge : tone, d);
      window(s, f, h, DEEP, rule.bars, frame, chance(at.seed + k * 7.1 + m * 3.3, level), d);
    });
    if (!open.length) continue;
    const u0 = open[0].u0,
      u1 = open[open.length - 1].u1,
      low = open[0].v0,
      high = open[0].v1;
    if (rule.sill) box(s, f, u0 - 0.1, u1 + 0.1, low - 0.13, low, d, d + 0.1, edge);
    if (rule.hood === "lintel")
      box(s, f, u0 - 0.12, u1 + 0.12, high, high + Math.min(0.3, (v1 - high) * 0.7), d, d + 0.03, edge);
    if (rule.hood === "cap") {
      box(s, f, u0 - 0.14, u1 + 0.14, high + 0.04, high + 0.2, d, d + 0.07, edge);
      box(s, f, u0 - 0.22, u1 + 0.22, high + 0.2, high + 0.3, d, d + 0.18, edge);
    }
    if (rule.hood === "arch") for (const h of open) hood(s, f, h, 0.02, 0.2, 0.06, 0, edge, d);
    if (rule.hood === "ogee") for (const h of open) hood(s, f, h, 0.2, 0.38, 0.09, 0.3, edge, d);
    if (rule.key)
      for (const h of open) {
        const mid = (h.u0 + h.u1) / 2,
          top = rule.hood === "ogee" ? h.v1 + 0.78 : h.v1 + 0.34;
        box(s, f, mid - 0.1, mid + 0.1, rule.hood === "ogee" ? h.v1 + 0.16 : h.v1 - 0.04, top, d, d + 0.13, edge);
      }
    if (rule.shutters) {
      const w = Math.min(0.5, (open[0].u1 - open[0].u0) / 2),
        t = dyed(rule.shutters, "boards");
      box(s, f, u0 - w - 0.03, u0 - 0.03, low, high, d, d + 0.05, t);
      box(s, f, u1 + 0.03, u1 + w + 0.03, low, high, d, d + 0.05, t);
    }
    if (rule.awning)
      slope(s, f, u0 - 0.12, u1 + 0.12, high + 0.12, high - (high - low) * 0.32, 0.7, dyed(rule.awning, "cloth"));
    if (rule.balcony) {
      const t = dyed(rule.balcony, "boards"),
        slab = dim(wall, 0.92);
      box(s, f, c0 + 0.12, c1 - 0.12, v0 - 0.18, v0, 0, 1.36, slab);
      box(s, f, c0 + 0.16, c1 - 0.16, v0 + 0.14, v0 + 0.92, 1.26, 1.29, t);
      box(s, f, c0 + 0.14, c1 - 0.14, v0 + 0.96, v0 + 1.02, 1.24, 1.31, dim(t, 0.8));
      for (const u of [c0 + 0.14, c1 - 0.18]) box(s, f, u, u + 0.04, v0, v0 + 1.02, 0, 1.24, t);
    }
  }
};

const DOOR = 1.05;
const shopGlass = (s: Sink, f: Frame, u0: number, u1: number, v0: number, v1: number, at: Stand) =>
  pane(
    s,
    f,
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ],
    -DEEP,
    at.room,
    at.seed,
    at.ground,
  );
const door = (s: Sink, f: Frame, u0: number, u1: number, g: number, high: number, at: Stand, tone: Tone) => {
  const z = -DEEP + 0.05,
    top = Math.min(high, g + 2.25);
  for (const [a, b, c, d] of [
    [u0, u0 + 0.12, g, top],
    [u1 - 0.12, u1, g, top],
    [u0, u1, top - 0.14, top],
    [u0, u1, g, g + 0.3],
  ])
    rect(s, f, a, b, c, d, z, tone);
  box(s, f, u1 - 0.24, u1 - 0.2, g + 0.85, g + 1.25, z, z + 0.06, dyed("#b8a888", "metal"));
  shopGlass(s, f, u0, u1, g, high, at);
};
const leaf = (s: Sink, f: Frame, u0: number, u1: number, g: number, high: number, at: Stand, tone: Tone) => {
  const z = -DEEP + 0.05,
    top = Math.min(high - 0.3, g + 2.2),
    low = g + 0.12,
    m = (u0 + u1) / 2;
  rect(s, f, u0, u1, low, top, z, tone);
  rect(s, f, u0, u1, g, low, z, dim(tone, 0.6));
  if (at.fine)
    for (const [a, b, c, d] of [
      [u0 + 0.12, m - 0.05, 0.12, 0.78],
      [m + 0.05, u1 - 0.12, 0.12, 0.78],
      [u0 + 0.12, m - 0.05, 0.92, 1.92],
      [m + 0.05, u1 - 0.12, 0.92, 1.92],
    ])
      box(s, f, a, b, low + c, Math.min(low + d, top - 0.1), z, z + 0.025, dim(tone, 0.88));
  box(s, f, u1 - 0.14, u1 - 0.08, g + 0.98, g + 1.08, z, z + 0.07, dyed("#b8a888", "metal"));
  rect(s, f, u0, u1, top, top + 0.07, z + 0.01, tone);
  shopGlass(s, f, u0, u1, top + 0.07, high, at);
};
const LOW = 13;
const shop = (
  s: Sink,
  f: Frame,
  unit: Unit,
  u0: number,
  u1: number,
  at: Stand,
  tall: number,
  wall: Tone,
  own: Tone,
  across: Tone | null,
  lo: number,
  hi: number,
) => {
  const g = at.ground,
    high = g + Math.min(SHOP, tall - 0.6),
    z = -DEEP + 0.05,
    wide = u1 - u0;
  if (at.aged)
    shopfront(s, f, own, {
      u0,
      u1,
      foot: g,
      high,
      room: at.room,
      seed: at.seed,
      fine: at.fine,
      door: unit.door === "wood" ? "middle" : unit.door,
    });
  else {
    const from = {
        none: null,
        left: u0 + 0.06,
        middle: (u0 + u1 - DOOR) / 2,
        wood: (u0 + u1 - DOOR) / 2,
        right: u1 - DOOR - 0.06,
      }[unit.door],
      hole: Hole = { u0, u1, v0: g - 0.02, v1: high, shape: "flat" };
    if (at.fine) reveal(s, f, hole, DEEP, own);
    const run = (a: number, b: number) => {
      if (b - a < 0.25) return;
      box(s, f, a, b, g, g + 0.48, -DEEP, -0.04, own);
      shopGlass(s, f, a, b, g + 0.48, high, at);
      const n = Math.max(1, Math.round((b - a) / 1.5));
      for (let k = 0; k <= n; k += 1) {
        const u = a + ((b - a) * k) / n;
        rect(s, f, Math.max(a, u - 0.035), Math.min(b, u + 0.035), g + 0.48, high, z, own);
      }
    };
    if (from === null) run(u0, u1);
    else {
      run(u0, from);
      door(s, f, from, from + DOOR, g, high, at, own);
      run(from + DOOR, u1);
    }
    rect(s, f, u0, u1, high - 0.62, high - 0.55, z + 0.01, own);
    rect(s, f, u0, u1, high - 0.08, high, z + 0.01, own);
  }
  rect(s, f, u0, u1, high, g + tall, 0, wall);
  const sign = unit.sign ? dyed(unit.sign, "boards") : null,
    over = Math.min(tall - 0.05, SHOP + 0.86),
    s0 = Math.max(lo, u0 - 0.1),
    s1 = Math.min(hi, u1 + 0.16);
  if (sign) {
    box(s, f, s0, s1, high + 0.02, g + over, 0, 0.08, sign);
    box(s, f, Math.max(lo, s0 - 0.06), Math.min(hi, s1 + 0.06), g + over - 0.1, g + over, 0, 0.2, sign);
  }
  named(s, f, Math.max(lo, u0), Math.min(hi, u1), high + 0.04, g + over - 0.12, across ? 0.1 : 0.08, across ?? sign);
  if (unit.awning) {
    const n = Math.max(1, Math.round(wide / 5));
    for (let k = 0; k < n; k += 1)
      slope(
        s,
        f,
        u0 + (wide * k) / n + 0.03,
        u0 + (wide * (k + 1)) / n - 0.03,
        high,
        high - 0.72,
        1.2,
        dyed(unit.awning, "cloth"),
      );
  }
};
const PANEL = 0.62;
const lifts = (s: Sink, f: Frame, { u0, u1, v0, v1 }: Hole, tone: Tone, seed: number) => {
  const n = Math.max(3, Math.round((v1 - v0) / PANEL)),
    one = (v1 - v0) / n,
    across = Math.max(2, Math.round((u1 - u0) / 0.95)),
    wide = (u1 - u0) / across;
  for (let k = 0; k < n; k += 1) {
    const low = v0 + k * one;
    rect(s, f, u0, u1, low + 0.03, low + one, -DEEP + 0.03, tone);
    rect(s, f, u0, u1, low, low + 0.03, -DEEP + 0.03, dim(tone, 0.5));
    if (k === 2)
      for (let m = 0; m < across; m += 1)
        pane(
          s,
          f,
          [
            [u0 + m * wide + 0.12, low + 0.12],
            [u0 + (m + 1) * wide - 0.12, low + 0.12],
            [u0 + (m + 1) * wide - 0.12, low + one - 0.09],
            [u0 + m * wide + 0.12, low + one - 0.09],
          ],
          -DEEP + 0.05,
          -1,
          seed + m,
          low,
        );
  }
};
export const along = (units: readonly Unit[], long: number, each: number): { unit: Unit; wide: number }[] => {
  const sum = units.reduce((n, u) => n + u.wide * u.n, 0);
  return units.flatMap((unit) => {
    const wide = (long * unit.wide) / sum,
      n = unit.kind === "window" && wide > each * 1.7 ? Math.round(wide / (each * 1.2)) : 1;
    return Array.from({ length: unit.n * n }, () => ({ unit, wide: wide / n }));
  });
};
const ground = (s: Sink, f: Frame, face: Face, at: Stand, wall: Tone, trim: Tone, frame: Tone) => {
  const { tall, units } = face.ground,
    g = at.ground,
    all = along(units, at.u1 - at.u0, face.each);
  if (tall <= 0) return;
  rect(s, f, at.u0, at.u1, g - 2.5, g, 0, dim(wall, DARK));
  const empty = (u0: number, u1: number, seed: number): void => {
    if (at.fine)
      bare(
        s,
        f,
        {
          u0,
          u1,
          low: g,
          high: face.floors.length ? g + tall : at.top - (face.cornice?.tall ?? 0),
          made: face.wall.made,
          seed,
          aged: face.aged,
        },
        wall,
      );
  };
  if (!all.length) {
    rect(s, f, at.u0, at.u1, g, g + tall, 0, wall);
    empty(at.u0, at.u1, at.seed);
    return;
  }
  const lo = at.u0 + (at.corners[0] ? MARGIN : 0),
    hi = at.u1 - (at.corners[1] ? MARGIN : 0);
  if (face.ground.sign) {
    const board = dyed(face.ground.sign, "boards"),
      top = g + Math.min(tall - 0.05, SHOP + 0.86);
    box(s, f, lo, hi, g + Math.min(SHOP, tall - 0.6) + 0.02, top, 0, 0.1, board);
    box(s, f, lo, hi, top - 0.1, top, 0, 0.24, board);
  }
  let u = at.u0;
  all.forEach(({ unit, wide: room }, k) => {
    const a = u,
      b = (u += room),
      own = unit.tone ? dyed(unit.tone, "boards") : frame,
      side = Math.min(0.32, (b - a) * 0.12),
      stand = {
        ...at,
        room: at.rooms.find((r) => (a + b) / 2 >= r.from && (a + b) / 2 <= r.to)?.code ?? at.room + ((k * 5) % 4),
        seed: at.seed + k * 3.7,
        aged: face.aged,
      };
    if (unit.kind === "wall") {
      rect(s, f, a, b, g, g + tall, 0, wall);
      empty(a, b, stand.seed);
      return;
    }
    if (unit.kind === "shop") {
      rect(s, f, a, a + side, g, g + tall, 0, wall);
      rect(s, f, b - side, b, g, g + tall, 0, wall);
      if (face.aged && at.fine)
        for (const [p, q] of [
          [a + 0.02, a + side],
          [b - side, b - 0.02],
        ])
          pillar(s, f, p, q, g, g + Math.min(SHOP, tall - 0.6), own);
      shop(
        s,
        f,
        unit,
        a + side,
        b - side,
        stand,
        tall,
        wall,
        own,
        face.ground.sign ? dyed(face.ground.sign, "boards") : null,
        lo,
        hi,
      );
      return;
    }
    if (unit.kind === "window") {
      const w = Math.min(1.3, (b - a) * 0.6),
        h: Hole = { u0: (a + b - w) / 2, u1: (a + b + w) / 2, v0: g + tall * 0.24, v1: g + tall * 0.78, shape: "flat" };
      pierced(s, f, [a, b, g, g + tall], [h], wall);
      reveal(s, f, h, DEEP, wall);
      window(s, f, h, DEEP, [1, 2], own, chance(stand.seed));
      box(s, f, h.u0 - 0.1, h.u1 + 0.1, h.v0 - 0.13, h.v0, 0, 0.1, trim);
      if (unit.awning) slope(s, f, h.u0 - 0.15, h.u1 + 0.15, h.v1 + 0.2, h.v1 - 0.5, 0.8, dyed(unit.awning, "cloth"));
      return;
    }
    const wide = unit.kind === "door" ? Math.min(1.5, (b - a) * 0.8) : (b - a) * (unit.kind === "gate" ? 0.86 : 0.74),
      h: Hole = {
        u0: (a + b - wide) / 2,
        u1: (a + b + wide) / 2,
        v0: g,
        v1:
          g +
          Math.min(tall - 0.35, unit.kind === "arch" ? tall * 0.86 : unit.kind === "door" ? 2.95 : (unit.tall ?? 3)),
        shape: unit.kind === "arch" ? "round" : "flat",
      };
    pierced(s, f, [a, b, g, g + tall], [h], wall);
    reveal(s, f, h, DEEP, wall);
    if (unit.kind === "gate") {
      if (unit.tall && at.fine) lifts(s, f, h, own, stand.seed);
      else rect(s, f, h.u0, h.u1, h.v0, h.v1, -DEEP, own);
      if (unit.tall) named(s, f, a + 0.1, b - 0.1, h.v1 + 0.1, g + tall - 0.04, 0.08, null);
      return;
    }
    if (unit.kind === "door") {
      (face.aged || (stand.top < LOW && !at.rooms.some((r) => r.signed && (a + b) / 2 >= r.from && (a + b) / 2 <= r.to))
        ? leaf
        : door)(s, f, h.u0, h.u1, g, h.v1, stand, own);
      rect(s, f, h.u0, h.u1, h.v1 - 0.08, h.v1, -DEEP + 0.06, own);
      box(s, f, h.u0 - 0.16, h.u1 + 0.16, h.v1, h.v1 + 0.22, 0, 0.12, trim);
    } else {
      const line = outline(h),
        inner = outline(h, 0.09),
        z = -DEEP + 0.05,
        spring = h.v1 - (h.u1 - h.u0) / 2;
      line.forEach((p, i) => {
        const q = (i + 1) % line.length;
        flat(
          s,
          f,
          [
            [p[0], p[1], z],
            [line[q][0], line[q][1], z],
            [inner[q][0], inner[q][1], z],
            [inner[i][0], inner[i][1], z],
          ],
          own,
        );
      });
      pane(s, f, line, -DEEP, stand.room, stand.seed, g);
      if (face.aged && at.fine && unit.door !== "wood") {
        const n = Math.max(2, Math.round(wide / 0.8));
        for (let k = 1; k < n; k += 1) {
          const u = h.u0 + (wide * k) / n;
          rect(s, f, u - 0.022, u + 0.022, g + 0.6, topAt(h, u), z, own);
        }
      }
      rect(s, f, h.u0, h.u1, spring - 0.05, spring + 0.05, z + 0.01, own);
      if (unit.door === "wood") {
        const n = Math.max(2, Math.round(wide / 1.05)),
          one = wide / n,
          deep = dim(own, 0.62);
        rect(s, f, h.u0, h.u1, g, spring, z + 0.02, own);
        for (let k = 0; k < n; k += 1) {
          const u = h.u0 + one * k;
          if (k) rect(s, f, u - 0.02, u + 0.02, g, spring, z + 0.03, deep);
          for (const [v0, v1] of [
            [0.25, 1],
            [1.15, spring - g - 0.25],
          ])
            rect(s, f, u + 0.16, u + one - 0.16, g + v0, g + v1, z + 0.03, deep);
        }
      } else if (unit.door === "none") {
        box(s, f, h.u0, h.u1, g, g + 0.6, -DEEP, -0.05, own);
        for (const t of [1 / 3, 2 / 3])
          rect(s, f, h.u0 + wide * t - 0.03, h.u0 + wide * t + 0.03, g + 0.6, spring, z, own);
      } else {
        const m = (h.u0 + h.u1) / 2;
        for (const [p, q] of [
          [m - 0.95, m],
          [m, m + 0.95],
        ])
          for (const [x0, x1, y0, y1] of [
            [p, p + 0.1, g, g + 2.3],
            [q - 0.1, q, g, g + 2.3],
            [p, q, g + 2.16, g + 2.3],
            [p, q, g, g + 0.7],
          ])
            rect(s, f, x0, x1, y0, y1, z + 0.02, own);
      }
      hood(s, f, h, 0.02, 0.26, 0.07, 0, trim);
      if (g + tall - h.v1 > 0.55 && wide > 2)
        named(s, f, h.u0 + 0.3, h.u1 - 0.3, h.v1 + 0.08, g + tall - 0.03, 0.1, null);
    }
    if (unit.awning) slope(s, f, h.u0 - 0.1, h.u1 + 0.1, h.v1 + 0.1, h.v1 - 0.75, 1.1, dyed(unit.awning, "cloth"));
  });
};
const cornice = (s: Sink, f: Frame, face: Face, at: Stand, trim: Tone) => {
  const c = face.cornice;
  if (!c) return;
  const tone = c.tone ? dyed(c.tone, "plaster") : trim,
    top = at.top - c.rise,
    low = top - c.tall,
    u0 = (d: number) => at.u0 - (at.corners[0] ? d : 0),
    u1 = (d: number) => at.u1 + (at.corners[1] ? d : 0),
    step = (a: number, b: number, d: number) => box(s, f, u0(d), u1(d), low + c.tall * a, low + c.tall * b, 0, d, tone);
  step(0, 0.14, c.deep * 0.2);
  step(0.14, 0.62, c.deep * 0.12);
  step(0.62, 0.8, c.deep * 0.78);
  step(0.8, 1, c.deep);
  if (!at.fine) return;
  const row = (each: number, wide: number, a: number, b: number, d: number) => {
    const n = Math.max(1, Math.round((at.u1 - at.u0) / each));
    for (let k = 0; k <= n; k += 1) {
      const u = Math.min(at.u1 - wide, Math.max(at.u0, at.u0 + ((at.u1 - at.u0) * k) / n - wide / 2));
      box(s, f, u, u + wide, low + c.tall * a, low + c.tall * b, 0, d, tone);
    }
  };
  if (c.on === "brackets" || c.on === "both") row(0.75, 0.17, 0.16, 0.62, c.deep * 0.66);
  if (c.on === "dentils" || c.on === "both") row(0.3, 0.14, 0.42, 0.62, c.deep * 0.4);
};

const swags = (s: Sink, f: Frame, { tall, each, tone: hex }: NonNullable<Face["swags"]>, at: Stand, v: number) => {
  const tone = dyed(hex, "plaster"),
    n = Math.max(1, Math.round((at.u1 - at.u0) / each)),
    w = (at.u1 - at.u0) / n,
    STEPS = 8;
  box(s, f, at.u0, at.u1, v, v + 0.08, 0, 0.06, tone);
  box(s, f, at.u0, at.u1, v + tall - 0.08, v + tall, 0, 0.06, tone);
  if (!at.fine) return;
  for (let k = 0; k < n; k += 1) {
    const a = at.u0 + k * w,
      line = (t: number, side: number) => {
        const sag = 1 - (2 * t - 1) ** 2;
        return [a + w * (0.1 + 0.8 * t), v + tall * (0.74 - 0.42 * sag) + side * (0.03 + 0.07 * sag), 0.06] as const;
      };
    for (let j = 0; j < STEPS; j += 1) {
      const p = j / STEPS,
        q = (j + 1) / STEPS;
      flat(s, f, [line(p, -1), line(q, -1), line(q, 1), line(p, 1)], tone);
      const [x0, y0] = line(p, -1),
        [x1, y1] = line(q, -1);
      flat(
        s,
        f,
        [
          [x0, y0, 0],
          [x1, y1, 0],
          [x1, y1, 0.06],
          [x0, y0, 0.06],
        ],
        dim(tone, 0.6),
      );
    }
    for (const u of [a + w * 0.1, a + w * 0.9])
      box(s, f, u - 0.1, u + 0.1, v + tall * 0.3, v + tall * 0.86, 0, 0.08, tone);
  }
};
const RAIL = {
  high: 0.9,
  thick: 0.08,
  in: 0.17,
  each: 0.17,
  bar: 0.05,
  gap: 0.75,
  post: 0.2,
  foot: [0.06, 0.13],
  step: 0.16,
  tread: 0.34,
};
const doorOf = ({ ground: { units }, each }: Face, u0: number, u1: number, a: number, b: number): number => {
  let u = u0;
  for (const { unit, wide } of along(units, u1 - u0, each)) {
    const mid = u + wide / 2;
    if (unit.kind === "door" && mid > a && mid < b) return mid;
    u += wide;
  }
  return (a + b) / 2;
};
const bars = (from: number, to: number, each: number): number[] => {
  const n = Math.max(2, Math.round((to - from) / each));
  return Array.from({ length: n - 1 }, (_, k) => from + ((to - from) * (k + 1)) / n);
};
const porch = (
  s: Sink,
  f: Frame,
  p: NonNullable<Face["porch"]>,
  at: Stand,
  first: number,
  each: number,
  entry: (a: number, b: number) => number,
) => {
  const tone = dyed(p.tone, "plaster"),
    floor = dim(dyed(p.tone, "boards"), 0.8),
    roof = dyed(p.roof, "slate"),
    long = at.u1 - at.u0,
    a = at.u0 + long * p.span[0] + 0.05,
    b = at.u0 + long * p.span[1] - 0.05,
    d = p.deep,
    n = Math.max(1, Math.round((b - a) / 2.6)),
    low = at.ground + 0.32,
    door = Math.min(b - RAIL.gap, Math.max(a + RAIL.gap, entry(a, b)));
  const firm = (kind: Firm["kind"], at: Parameters<typeof held>[3], colour = tone) => {
      box(s, f, ...at, colour);
      held(s, f, kind, at);
    },
    rail = (u0: number, u1: number, v: number) => {
      if (u1 - u0 < 0.3) return;
      const [d0, d1] = [d - RAIL.in, d - RAIL.in + RAIL.thick];
      box(s, f, u0, u1, v + RAIL.high - 0.07, v + RAIL.high, d0, d1, tone);
      held(s, f, "rail", [u0, u1, v, v + RAIL.high, d0, d1]);
      if (!at.fine) return;
      box(s, f, u0, u1, v + RAIL.foot[0], v + RAIL.foot[1], d0, d1, tone);
      for (const u of bars(u0, u1 - RAIL.bar, RAIL.each))
        rect(s, f, u, u + RAIL.bar, v, v + RAIL.high - 0.06, d - 0.12, tone);
    },
    ends = (v: number) => {
      for (const u of [a + 0.06, b - 0.06 - RAIL.thick]) {
        box(s, f, u, u + RAIL.thick, v + RAIL.high - 0.07, v + RAIL.high, 0, d - RAIL.in, tone);
        held(s, f, "rail", [u, u + RAIL.thick, v, v + RAIL.high, 0, d - RAIL.in]);
        if (!at.fine) continue;
        box(s, f, u, u + RAIL.thick, v + RAIL.foot[0], v + RAIL.foot[1], 0, d - RAIL.in, tone);
        for (const q of bars(0, d - RAIL.in, RAIL.each * 2))
          box(s, f, u, u + RAIL.bar, v, v + RAIL.high - 0.06, q, q + RAIL.bar, tone);
      }
    },
    clear = (u: number): number =>
      p.rail && u + RAIL.post > door - RAIL.gap && u < door + RAIL.gap
        ? u + RAIL.post / 2 < door
          ? Math.max(a, door - RAIL.gap - RAIL.post)
          : Math.min(b - RAIL.post, door + RAIL.gap)
        : u;
  if (p.posts) firm("floor", [a, b, at.ground - 0.4, low, 0, d], floor);
  if (p.posts && p.rail) {
    rail(a + 0.1, door - RAIL.gap, low);
    rail(door + RAIL.gap, b - 0.1, low);
    ends(low);
    firm(
      "step",
      [door - RAIL.gap, door + RAIL.gap, at.ground - 0.4, at.ground + RAIL.step, d, d + RAIL.tread],
      dim(floor, 0.9),
    );
  }
  for (let k = 0; k < p.up; k += 1) {
    const v0 = k ? first + (k - 1) * each + 0.1 : low,
      v1 = p.posts ? first + k * each - 0.12 : at.ground + 2.85;
    if (p.posts)
      for (const u of new Set(Array.from({ length: n + 1 }, (_, j) => clear(a + ((b - a - RAIL.post) * j) / n))))
        firm("post", [u, u + RAIL.post, v0, v1, d - 0.24, d - 0.04]);
    if (k) {
      rail(a + 0.1, b - 0.1, v0);
      ends(v0);
    }
    firm("floor", [a - 0.05, b + 0.05, v1, v1 + 0.22, 0, d + 0.05]);
  }
  const v = p.posts ? first + (p.up - 1) * each + 0.1 : at.ground + 3.05;
  flat(
    s,
    f,
    [
      [a - 0.15, v, d + 0.2],
      [b + 0.15, v, d + 0.2],
      [b + 0.15, v + d * 0.32, 0.02],
      [a - 0.15, v + d * 0.32, 0.02],
    ],
    roof,
    true,
  );
  flat(
    s,
    f,
    [
      [a - 0.15, v, 0.02],
      [a - 0.15, v, d + 0.2],
      [a - 0.15, v + d * 0.32, 0.02],
    ],
    tone,
    true,
  );
  flat(
    s,
    f,
    [
      [b + 0.15, v, d + 0.2],
      [b + 0.15, v, 0.02],
      [b + 0.15, v + d * 0.32, 0.02],
    ],
    tone,
    true,
  );
};

const trades = ({ ground: g }: Face): boolean => g.sign !== undefined || g.units.some((u) => u.kind === "shop");
export const crowned = (face: Face, height: number): Face => {
  const c = face.cornice;
  if (!c || !trades(face)) return face;
  const free = height - c.rise - Math.min(face.ground.tall, SHOP + SIGN);
  return free >= c.tall ? face : { ...face, cornice: { ...c, tall: Math.max(LEAST_CORNICE, free) } };
};
export const standing = (
  { each, piers }: Pick<Face, "each" | "piers">,
  u0: number,
  u1: number,
  plan: readonly { rule: Storey; v0: number; v1: number }[],
): [u: number, wide: number][] => {
  if (!piers) return [];
  const n = Math.max(1, Math.round((u1 - u0) / each)),
    bay = (u1 - u0) / n,
    open = plan.flatMap(({ rule, v0, v1 }) => {
      const own = Math.max(1, Math.round((u1 - u0) / (rule.each ?? each)));
      return Array.from({ length: own }, (_, k) =>
        holes(rule, u0 + ((u1 - u0) * k) / own, u0 + ((u1 - u0) * (k + 1)) / own, v0, v1),
      ).flat();
    });
  return Array.from({ length: n + 1 }, (_, k) => k).flatMap((k): [number, number][] => {
    if (k % piers.each && k < n) return [];
    const at = u0 + k * bay,
      left = Math.max(u0, ...open.filter((h) => (h.u0 + h.u1) / 2 < at).map((h) => h.u1)),
      right = Math.min(u1, ...open.filter((h) => (h.u0 + h.u1) / 2 >= at).map((h) => h.u0)),
      wide = Math.min(piers.wide, right - left - 2 * REVEAL);
    if (wide < THINNEST) return [];
    return [[Math.min(right - wide, Math.max(left, at - wide / 2)), wide]];
  });
};
export const front = (s: Sink, f: Frame, whole: Face, at: Stand) => {
  const face = crowned(whole, at.top - at.ground);
  const wall = dyed(face.wall.tone, face.wall.made),
    trim = dyed(face.trim, "plaster"),
    frame = dyed(face.frame, "boards"),
    under = at.top - (face.cornice ? face.cornice.rise : 0),
    tall = Math.min(face.ground.tall, under - (trades(face) ? (face.cornice?.tall ?? 0) : 0) - at.ground),
    first = at.ground + tall,
    high = Math.max(first, under - (face.cornice?.tall ?? 0) - face.top),
    plan = storeys(face, first, high);
  ground(
    s,
    f,
    { ...face, ground: { ...face.ground, tall } },
    at,
    face.ground.wall ? dyed(face.ground.wall, face.wall.made) : wall,
    trim,
    frame,
  );
  plan.forEach((floor, k) => storeyOf(s, f, face, at, floor, k, wall, trim, frame));
  rect(s, f, at.u0, at.u1, plan.length ? high : first, at.top, 0, wall);
  if (face.band) for (const { v0 } of plan) box(s, f, at.u0, at.u1, v0 - 0.1, v0 + 0.1, 0, 0.08, trim);
  if (face.piers) {
    const tone = face.piers.tone ? dyed(face.piers.tone, "plaster") : wall;
    for (const [u, w] of standing(face, at.u0, at.u1, plan)) {
      box(s, f, u, u + w, first, under - (face.cornice?.tall ?? 0) * 0.9, 0, 0.12, tone);
    }
  }
  if (face.quoins && at.fine) {
    const t = dyed(face.quoins, "plaster");
    for (let v = first, k = 0; v < under - 0.6; v += 0.36, k += 1) {
      const w = k % 2 ? 0.34 : 0.55;
      box(s, f, at.u0, at.u0 + w, v, v + 0.32, 0, 0.04, t);
      box(s, f, at.u1 - w, at.u1, v, v + 0.32, 0, 0.04, t);
    }
  }
  cornice(s, f, face, at, trim);
  if (face.swags) swags(s, f, face.swags, at, under - (face.cornice?.tall ?? 0) - face.swags.tall);
  for (const [k, b] of (face.bays ?? []).entries())
    bay(
      s,
      f,
      b,
      [at.u0, at.u1],
      [{ v0: at.ground, v1: first }, ...plan],
      at.ground,
      { wall, made: face.wall.made, trim, frame, roof: dyed("#4a4744", "metal") },
      at.seed + k * 5.3,
      at.fine,
    );
  if (face.escape && at.fine)
    escape(
      s,
      f,
      face.escape,
      [at.u0, at.u1],
      plan.slice(face.escape.from - 1, face.escape.to),
      face.escape.from > 1 && plan.length > 1
        ? plan[Math.min(plan.length, face.escape.from) - 2].v0 + 0.3
        : at.ground + HANG,
    );
  if (face.porch)
    porch(s, f, face.porch, at, first, plan.length ? plan[0].v1 - plan[0].v0 : 3, (a, b) =>
      doorOf(face, at.u0, at.u1, a, b),
    );
};

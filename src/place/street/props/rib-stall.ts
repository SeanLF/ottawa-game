import { readFileSync } from "node:fs";
import { FACE } from "../../../life/events/rib-fest/sign-sheet-layout.ts";
import { bulb, can, drum } from "./event-prop-shapes.ts";
import { cross, Form, GLOW, LARCH, less, MATTE, METAL, pick, tint, unit, WOOD } from "./handmade-props.ts";
import type { Level } from "./prop-rows.ts";

const { crews }: { crews: { id: string; main: string; more: string; pale: string }[] } = JSON.parse(
  readFileSync(new URL("../../../life/events/rib-fest/crews.json", import.meta.url), "utf8"),
);
const linear = (hex: string): number[] =>
  [1, 3, 5].map((k) => {
    const v = Number.parseInt(hex.slice(k, k + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
const STEEL = [0.36, 0.37, 0.38],
  IRON = [0.028, 0.028, 0.03],
  MEAT = [0.2, 0.055, 0.02],
  CORD = [0.05, 0.045, 0.04],
  KRAFT = [0.42, 0.26, 0.12],
  WHITE = [0.7, 0.7, 0.68],
  GOLD = [0.62, 0.4, 0.08],
  SAUCE = [0.16, 0.025, 0.012],
  CLOTH = 4,
  AMBER = [0.95, 0.7, 0.38];
const BEND = 0.6;
const FRONT = 1.89,
  REAR = 0.75,
  TOP = FACE.foot + FACE.tall,
  HALF = FACE.wide / 2,
  HINGE = HALF - FACE.wing,
  END = [HINGE + Math.cos(BEND) * FACE.wing, FRONT + Math.sin(BEND) * FACE.wing],
  INNER = 2.415;
const tube = (f: Form, a: number[], b: number[], level: Level, r = 0.027, colour = STEEL) => {
  if (level === "far") {
    f.beam(a, b, r * 3, r * 3, colour, METAL);
    return;
  }
  const n = pick(level, 7, 4),
    d = unit(less(b, a)),
    side = unit(cross(Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], d)),
    up = cross(d, side),
    out = (k: number): number[] => {
      const t = (k / n) * Math.PI * 2;
      return side.map((v, q) => v * Math.cos(t) + up[q] * Math.sin(t));
    };
  for (let k = 0; k < n; k += 1) {
    const [p, q] = [out(k), out(k + 1)],
      at = (o: number[], v: number[]): number[] => o.map((c, i) => c + v[i] * r);
    f.face([at(a, p), at(b, p), at(b, q), at(a, q)], colour, METAL, [p, p, q, q]);
  }
};
const scaffold = (f: Form, level: Level) => {
  const xs = [-HINGE, -INNER, INNER, HINGE],
    levels = level === "far" ? [FACE.foot - 0.05, TOP] : [FACE.foot - 0.05, 4.4, 6.1, TOP],
    pole = (x: number, z: number, from: number, to: number) => {
      tube(f, [x, from, z], [x, to, z], level);
      if (from === 0 && level !== "far") f.box([x - 0.08, 0, z - 0.08], [x + 0.08, 0.012, z + 0.08], STEEL, METAL, "b");
    };
  for (const x of xs) {
    pole(x, FRONT, 0, TOP + 0.12);
    pole(x, REAR, 0, TOP + 0.05);
  }
  for (const s of [-1, 1]) {
    pole(s * END[0], END[1], 0, TOP - 0.6);
    for (const y of levels)
      tube(f, [s * HINGE, Math.min(y, TOP - 0.7), FRONT], [s * END[0], Math.min(y, TOP - 0.7), END[1]], level);
  }
  pole(0, FRONT, FACE.foot - 0.05, TOP + 0.12);
  pole(0, REAR, FACE.foot - 0.05, TOP);
  for (const y of levels) {
    for (const z of [FRONT, REAR]) tube(f, [-HINGE, y, z], [HINGE, y, z], level);
    if (level !== "far") for (const x of [...xs, 0]) tube(f, [x, y, REAR], [x, y, FRONT], level);
  }
  if (level === "far") return;
  for (const [a, b] of [
    [-HINGE, -INNER],
    [-INNER, 0],
    [0, INNER],
    [INNER, HINGE],
  ])
    for (let k = 1; k < levels.length; k += 1) {
      const flip = (k + (a < 0 ? 0 : 1)) % 2;
      tube(f, [flip ? a : b, levels[k - 1], REAR], [flip ? b : a, levels[k], REAR], level, 0.019);
    }
  for (const s of [-1, 1])
    for (let k = 1; k < levels.length; k += 1)
      tube(
        f,
        [s * HINGE, levels[k - 1], k % 2 ? REAR : FRONT],
        [s * HINGE, levels[k], k % 2 ? FRONT : REAR],
        level,
        0.019,
      );
};
const grill = (f: Form, level: Level, x0: number, x1: number, z0: number, z1: number) => {
  const close = level === "close",
    y = 0.98,
    n = pick(level, 6, 4, 2),
    wide = (x1 - x0) / n;
  f.box([x0, y - 0.24, z0], [x1, y, z1], IRON, METAL, "t");
  f.face(
    [
      [x0 + 0.02, y - 0.07, z1 - 0.02],
      [x1 - 0.02, y - 0.07, z1 - 0.02],
      [x1 - 0.02, y - 0.07, z0 + 0.02],
      [x0 + 0.02, y - 0.07, z0 + 0.02],
    ],
    [0.72, 0.17, 0.03],
    GLOW,
  );
  if (level !== "far")
    for (const x of [x0 + 0.06, x1 - 0.06])
      for (const z of [z0 + 0.05, z1 - 0.05])
        f.box([x - 0.03, 0.2, z - 0.03], [x + 0.03, y - 0.24, z + 0.03], IRON, METAL, "bt");
  for (let k = 0; k < n; k += 1) {
    const a = x0 + 0.03 + wide * k,
      b = a + wide - 0.06,
      tone = tint(MEAT, 0.8 + 0.5 * ((k * 0.618) % 1));
    f.box([a, y, z0 + 0.05], [b, y + 0.035, z1 - 0.05], tone, MATTE, "b");
    if (close)
      for (let q = 0; q < 9; q += 1) {
        const z = z0 + 0.07 + ((z1 - z0 - 0.14) * q) / 9;
        f.box([a + 0.01, y + 0.035, z], [b - 0.01, y + 0.05, z + 0.035], tint(tone, 1.7), MATTE, "b");
      }
  }
};
const trophy = (f: Form, [x, y, z]: number[], high: number, n: number) => {
  f.box([x - 0.07, y, z - 0.07], [x + 0.07, y + 0.07, z + 0.07], IRON, MATTE, "b");
  can(f, [x, y + 0.07, z], 0.018, high * 0.35, n, GOLD, GOLD, METAL);
  can(f, [x, y + 0.07 + high * 0.35, z], high * 0.2, high * 0.45, n, GOLD, tint(GOLD, 0.4), METAL);
  for (const s of [-1, 1])
    f.beam(
      [x + s * high * 0.2, y + 0.1 + high * 0.38, z],
      [x + s * high * 0.31, y + 0.07 + high * 0.74, z],
      0.016,
      0.016,
      GOLD,
      METAL,
    );
};
const bucket = (f: Form, [x, y, z]: number[], n: number, more: number[]) => {
  can(f, [x, y, z], 0.155, 0.35, n, WHITE, WHITE);
  can(f, [x, y + 0.35, z], 0.165, 0.035, n, tint(WHITE, 0.9), WHITE);
  f.face(
    [
      [x - 0.09, y + 0.09, z + 0.158],
      [x + 0.09, y + 0.09, z + 0.158],
      [x + 0.09, y + 0.26, z + 0.158],
      [x - 0.09, y + 0.26, z + 0.158],
    ],
    more,
    MATTE,
  );
};
const carton = (f: Form, [x, y, z]: number[], more: number[], k: number) => {
  const w = 0.21,
    d = 0.15,
    h = 0.3;
  f.box([x - w, y, z - d], [x + w, y + h, z + d], tint(KRAFT, 0.88 + 0.24 * ((k * 0.618) % 1)), MATTE, "b");
  f.face(
    [
      [x - 0.13, y + 0.07, z + d + 0.004],
      [x + 0.13, y + 0.07, z + d + 0.004],
      [x + 0.13, y + 0.22, z + d + 0.004],
      [x - 0.13, y + 0.22, z + d + 0.004],
    ],
    more,
    MATTE,
  );
};
const jug = (f: Form, [x, y, z]: number[], n: number) => {
  can(f, [x, y, z], 0.055, 0.17, n, SAUCE, SAUCE);
  can(f, [x, y + 0.17, z], 0.02, 0.05, n, WHITE, WHITE);
};
const stand =
  ({ main, more, pale }: { main: string; more: string; pale: string }) =>
  (level: Level) => {
    const f = new Form(),
      [one, two, three] = [main, more, pale].map(linear),
      close = level === "close",
      far = level === "far",
      n = pick(level, 14, 8, 5),
      deck = 0.2;
    scaffold(f, level);
    f.box([-HINGE + 0.1, 0, -2.1], [HINGE - 0.1, deck, 1.35], tint(LARCH, 0.55), WOOD, "b");
    f.box([-HINGE + 0.1, deck, -2.2], [HINGE - 0.1, 2.5, -2.1], tint(two, 0.45), MATTE, "b");
    for (const s of [-1, 1])
      f.box([s * (HINGE - 0.1) - 0.03, deck, -2.1], [s * (HINGE - 0.1) + 0.03, 2.45, -0.5], tint(one, 0.7), CLOTH, "b");
    {
      const p = (x: number, z: number): number[] => [x, z < 0 ? 2.52 : 2.68, z],
        a = HINGE - 0.05,
        many = pick(level, 10, 10, 1);
      for (let k = 0; k < many; k += 1) {
        const x0 = -a + (2 * a * k) / many,
          x1 = -a + (2 * a * (k + 1)) / many;
        f.face([p(x0, 1.7), p(x1, 1.7), p(x1, -2.25), p(x0, -2.25)], k % 2 ? three : one, CLOTH);
      }
    }
    for (const s of [-1, 1]) grill(f, level, s < 0 ? -4.7 : 2.75, s < 0 ? -2.75 : 4.7, -0.1, 0.6);
    for (const s of [-1, 1]) {
      drum(f, [s * 1.35, 1.12, -1.45], 0.42, 1.7, pick(level, 16, 9, 5), IRON, METAL);
      f.box([s * 2.0 - 0.08, 1.3, -1.6], [s * 2.0 + 0.08, 3.5, -1.44], IRON, METAL, "b");
      if (!far)
        for (const x of [s * 0.75, s * 1.95]) f.box([x - 0.04, deck, -1.7], [x + 0.04, 0.75, -1.2], IRON, METAL, "bt");
      if (close)
        for (const x of [-0.5, 0.5])
          f.beam([s * 1.35 + x, 1.2, -1.0], [s * 1.35 + x, 1.32, -0.98], 0.03, 0.05, STEEL, METAL);
    }
    if (!far) {
      for (const y of [1.55, 2.0])
        for (const s of [-1, 1]) {
          f.box([s * 3.7 - 1.05, y, -2.08], [s * 3.7 + 1.05, y + 0.035, -1.8], LARCH, WOOD);
          for (let k = 0; k < pick(level, 13, 7); k += 1) {
            const x = s * 3.7 - 0.95 + (1.9 * k) / pick(level, 12, 6);
            if (k % 4 === 3) f.box([x - 0.07, y + 0.035, -2.04], [x + 0.07, y + 0.2, -1.86], KRAFT, MATTE, "b");
            else jug(f, [x, y + 0.035, -1.95], pick(level, 7, 4));
          }
        }
      for (const x of [-3.7, 0, 3.7]) f.box([x - 0.7, 2.42, -0.9], [x + 0.7, 2.47, -0.8], AMBER, GLOW);
    }
    const slats = pick(level, 23, 23, 1),
      c0 = -2.32,
      c1 = 2.32;
    if (far) f.box([c0, 0, 1.45], [c1, 1.0, 1.98], one, WOOD, "b");
    else {
      f.box([c0 + 0.03, 0, 1.5], [c1 - 0.03, 0.99, 1.93], tint(IRON, 1.5), MATTE, "bt");
      for (let k = 0; k < slats; k += 1) {
        const x0 = c0 + ((c1 - c0) * k) / slats,
          x1 = x0 + (c1 - c0) / slats - 0.035;
        f.box([x0, 0.03, 1.94], [x1, 0.97, 1.975], [one, two, one, three][k % 4], WOOD, "n");
      }
    }
    f.box([c0 - 0.04, 0.99, 1.42], [c1 + 0.04, 1.04, 2.08], LARCH, WOOD);
    if (!far) {
      for (const [x, high] of [
        [-2.1, 0.42],
        [-1.86, 0.3],
        [2.08, 0.36],
      ])
        trophy(f, [x, 1.04, 1.72], high, pick(level, 10, 6));
      for (const [k, x] of [-1.35, -0.72, 0.62, 1.28].entries()) {
        f.box([x - 0.24, 1.04, 1.56], [x + 0.24, 1.065, 1.9], WHITE, MATTE, "b");
        for (let q = 0; q < pick(level, 6, 2); q += 1) {
          const step = 0.42 / pick(level, 6, 2),
            a = x - 0.21 + step * q;
          f.box(
            [a, 1.065, 1.59],
            [a + step * 0.8, 1.1 + 0.012 * ((q + k) % 3), 1.87],
            tint(MEAT, 0.9 + 0.35 * ((q * 0.618 + k * 0.3) % 1)),
            MATTE,
            "b",
          );
        }
      }
      for (let k = 0; k < 5; k += 1) jug(f, [-0.26 + 0.13 * k, 1.04, 1.95], pick(level, 8, 5));
    }
    for (const s of [-1, 1]) {
      const a = s < 0 ? -5.76 : 2.44,
        b = a + FACE.cloth.wide;
      f.box([a, 1.07, 1.5], [b, 1.11, 1.94], tint(STEEL, 0.8), METAL);
      if (!far) for (const x of [a + 0.04, (a + b) / 2, b - 0.04]) tube(f, [x, 0, 1.9], [x, 1.07, 1.9], level, 0.022);
      if (!far)
        for (const [k, x] of [0.45, 0.95, 1.7, 2.3, 2.85].entries()) {
          if (k === 1 || k === 3) trophy(f, [a + x, 1.11, 1.72], 0.34 + 0.1 * (k % 3), pick(level, 10, 6));
          else
            for (let q = 0; q < 3; q += 1)
              jug(f, [a + x - 0.13 + 0.13 * q, 1.11, 1.76 - 0.05 * (q % 2)], pick(level, 8, 5));
        }
    }
    if (!far)
      for (const [s, x] of [
        [-1, -3.3],
        [0, 0],
        [1, 3.5],
      ].map(([s, x]) => [s, x])) {
        const z = 2.42 + (s ? 0.08 : 0);
        carton(f, [x - 0.48, 0, z], one, 1 + s);
        carton(f, [x - 0.46, 0.3, z - 0.02], one, 2 + s);
        if (s) carton(f, [x - 0.45, 0.6, z - 0.01], two, 4 + s);
        bucket(f, [x - 0.06, 0, z + 0.04], n, two);
        bucket(f, [x + 0.3, 0, z + 0.03], n, two);
        bucket(f, [x + 0.12, 0.385, z], n, one);
        carton(f, [x + 0.74, 0, z], two, 3 + s);
        jug(f, [x + 0.12, 0.77, z], pick(level, 8, 5));
      }
    const spans = [
        [-HINGE, -INNER],
        [-INNER, 0],
        [0, INNER],
        [INNER, HINGE],
      ],
      hang = (y: number, z: number, sag: number, many: number, r: number) => {
        for (const [a, b] of spans) {
          const at = (u: number): number[] => [a + (b - a) * u, y - sag * 4 * u * (1 - u), z];
          if (!far) for (let k = 0; k < 6; k += 1) f.beam(at(k / 6), at((k + 1) / 6), 0.012, 0.012, CORD, 0);
          for (let k = 0; k < many; k += 1) {
            const [x, h] = at((k + 0.5) / many);
            bulb(f, [x, h - 0.06, z], r, AMBER);
          }
        }
      };
    hang(FACE.foot - 0.1, FRONT + 0.16, 0.2, pick(level, 8, 5, 2), pick(level, 0.045, 0.055, 0.1));
    hang(TOP + 0.12, FRONT + 0.03, 0.1, pick(level, 8, 5, 2), pick(level, 0.045, 0.055, 0.1));
    return f;
  };
export const stands = Object.fromEntries(crews.map((c) => [`ribs_${c.id}`, stand(c)]));

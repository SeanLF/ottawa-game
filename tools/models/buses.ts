import { type BufferGeometry, CircleGeometry, CylinderGeometry, type Matrix4, Vector3 } from "three";
import { box, cast, heap, KIND, list, PART, put } from "./coachwork.ts";

type Heap = ReturnType<typeof heap>;
interface Side {
  x: number;
  y: number;
  n: number[];
}
interface ShellSpec {
  front: number;
  back: number;
  nose: string;
  tail: string;
  wheels: number[][];
  doors: number[][];
  panes: number[][];
}
interface Section {
  front: number;
  back: number;
  axles: number[];
  doors: number[][];
  room: number[];
  joint?: string;
  open?: boolean;
  build: (h: Heap, s: Section, fine: boolean) => void;
}
const BLACK = "#0d0e10",
  RUBBER = "#131416",
  MASK = "#101215",
  GREY = "#4a4f54",
  WHITE = "#ffffff",
  STEEL = "#9aa0a5",
  RED = "#c20f0b",
  AMBER = "#ff8a10",
  FOLD = "#24272b";
const HALF = [
    [1.235, 0.34],
    [1.272, 0.5],
    [1.275, 0.98],
    [1.275, 1.1],
    [1.275, 2.36],
    [1.268, 2.5],
    [1.235, 2.7],
    [1.13, 2.9],
    [0.93, 3.02],
    [0.5, 3.075],
    [0, 3.09],
  ],
  TALL = 3.09,
  WIDE = 1.275,
  WHEEL = 0.485;
const upTo = (x: number): number => {
  const a = Math.abs(x);
  for (let k = HALF.length - 1; k > 0; k -= 1)
    if (a <= HALF[k - 1][0] + 1e-9 && HALF[k - 1][1] > 2.4)
      return HALF[k][1] + ((HALF[k - 1][1] - HALF[k][1]) * (a - HALF[k][0])) / (HALF[k - 1][0] - HALF[k][0] || 1);
  return 2.36;
};
const lean: Record<string, (x: number, y: number) => number> = {
  nose: (x: number, y: number) =>
    -0.34 * Math.abs(x / WIDE) ** 3.4 -
    0.1 * Math.max(0, y - 1.1) -
    0.34 * Math.max(0, (y - 2.55) / 0.54) ** 2.4 +
    0.05 * Math.min(0, y - 0.7),
  tail: (x: number, y: number) => 0.13 * Math.abs(x / WIDE) ** 5 + 0.12 * Math.max(0, (y - 2.6) / 0.49) ** 2,
  flat: () => 0,
};
const slope = (f: (x: number, y: number) => number, x: number, y: number, s: number): number[] => {
  const h = 1e-3,
    dx = (f(x + h, y) - f(x - h, y)) / (2 * h),
    dy = (f(x, y + h) - f(x, y - h)) / (2 * h),
    v = new Vector3(-dx * s, -dy * s, 1).multiplyScalar(s).normalize();
  return v.toArray();
};
const ring = (fine: boolean): Side[] => {
  const keep = fine ? HALF : HALF.filter((_, k) => ![1, 3, 6, 9].includes(k)),
    left: number[][] = keep.map(([x, y]) => [x, y]),
    all: number[][] = [
      ...left,
      ...left
        .slice(0, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ];
  return all.map(([x, y], k) => {
    const a = all[Math.max(0, k - 1)],
      b = all[Math.min(all.length - 1, k + 1)],
      n = new Vector3(b[1] - a[1], a[0] - b[0], 0).normalize();
    return { x, y, n: y > 0.45 && y < 2.4 ? [Math.sign(x), 0, 0] : n.toArray() };
  });
};
const shell = (h: Heap, { front, back, nose, tail, wheels, doors, panes }: ShellSpec, fine: boolean) => {
  const sides = ring(fine),
    f = lean[nose],
    b = lean[tail],
    R = 0.6,
    gap: [number, number, string][] = [
      ...wheels.map(([z]): [number, number, string] => [z - R, z + R, "arch"]),
      ...doors.map(([z, w]): [number, number, string] => [z - w / 2, z + w / 2, "door"]),
    ],
    lines = [
      ...new Set<number>([
        front - 0.45,
        back + 0.2,
        ...gap.flatMap(([a, c]) => [a, c]),
        ...panes.flat(),
        ...(fine ? [front - 1.2] : []),
      ]),
    ]
      .filter((z) => z <= front - 0.4 && z >= back + 0.15)
      .sort((p, q) => q - p);
  const zs = [Infinity, ...lines, -Infinity],
    z = (v: number, s: Side) => (v === Infinity ? front + f(s.x, s.y) : v === -Infinity ? back + b(s.x, s.y) : v);
  for (let i = 1; i < zs.length; i += 1)
    for (let k = 1; k < sides.length; k += 1) {
      const p = sides[k - 1],
        q = sides[k],
        hi = zs[i - 1],
        lo = zs[i],
        mid = (Math.min(hi, front) + Math.max(lo, back)) / 2,
        low = Math.max(p.y, q.y),
        foot = Math.min(p.y, q.y),
        hole = gap.find(
          ([a, c, what]) => mid > a && mid < c && (what === "arch" ? low <= 1.1 : mid && p.x < 0 && low <= 2.37),
        );
      if (hole) continue;
      const band = foot >= (fine ? 1.09 : 0.97) && low <= 2.37,
        pane = band && panes.some(([a, c]) => mid < a && mid > c),
        dark = band && mid < panes[0][0] + 0.08 && mid > panes[panes.length - 1][1] - 0.08;
      h.quad(
        [
          [p.x, p.y, z(hi, p)],
          [p.x, p.y, z(lo, p)],
          [q.x, q.y, z(lo, q)],
          [q.x, q.y, z(hi, q)],
        ],
        [p.n, p.n, q.n, q.n],
        pane || dark ? MASK : WHITE,
        pane ? KIND.glass : dark ? KIND.plain : KIND.paint,
      );
    }
  for (const [c] of wheels)
    for (const s of [-1, 1]) {
      const n = fine ? 12 : 6,
        top = 1.1,
        foot = 0.34,
        r = 0.575,
        y = WHEEL,
        arc = (k: number): number[] => {
          const a = Math.PI * (k / n);
          return [c + Math.cos(a) * r, Math.max(foot, y + Math.sin(a) * r)];
        };
      for (let k = 0; k < n; k += 1) {
        const [z0, y0] = arc(k),
          [z1, y1] = arc(k + 1),
          e = [k ? z0 : c + R, k === n - 1 ? c - R : z1],
          line = [
            [s * WIDE, y0, z0],
            [s * WIDE, top, k ? z0 : c + R],
            [s * WIDE, top, e[1]],
            [s * WIDE, y1, z1],
          ];
        h.quad(s < 0 ? line : [...line].reverse(), [s, 0, 0], WHITE, KIND.paint);
        h.quad(
          s < 0
            ? [
                [s * WIDE, y1, z1],
                [s * 0.7, y1, z1],
                [s * 0.7, y0, z0],
                [s * WIDE, y0, z0],
              ]
            : [
                [s * WIDE, y0, z0],
                [s * 0.7, y0, z0],
                [s * 0.7, y1, z1],
                [s * WIDE, y1, z1],
              ],
          [0, -1, 0],
          BLACK,
          KIND.plain,
        );
      }
      for (const [z0, d] of [
        [c + r, 1],
        [c - r, -1],
      ]) {
        const l = [
          [s * WIDE, foot, z0],
          [s * WIDE, foot, c + d * R],
          [s * WIDE, y, c + d * R],
          [s * WIDE, y, z0],
        ];
        h.quad(s * d < 0 ? l : [...l].reverse(), [s, 0, 0], WHITE, KIND.paint);
      }
    }
  h.quad(
    [
      [-1.2, 0.36, back + 0.2],
      [1.2, 0.36, back + 0.2],
      [1.2, 0.36, front - 0.4],
      [-1.2, 0.36, front - 0.4],
    ],
    [0, -1, 0],
    BLACK,
    KIND.plain,
  );
};
const cap = (
  h: Heap,
  z0: number,
  f: (x: number, y: number) => number,
  s: number,
  xs: number[],
  ys: number[],
  look: (x: number, y: number) => [string, number],
) => {
  const at = (x: number, y: number): number[] => {
      const t = Math.min(y, upTo(x));
      return [x, t, z0 + f(x, t)];
    },
    foot = (x: number) => (Math.abs(x) > 1.27 ? 0.5 : Math.abs(x) > 1.23 ? 0.34 : 0.34);
  for (let i = 1; i < xs.length; i += 1)
    for (let k = 1; k < ys.length; k += 1) {
      const a = xs[i - 1],
        b = xs[i],
        p = ys[k - 1],
        q = ys[k];
      if (p >= Math.max(upTo(a), upTo(b))) continue;
      const c = [
          [a, p],
          [b, p],
          [b, q],
          [a, q],
        ].map(([x, y]) => at(x, Math.max(y, foot(x)))),
        n = c.map(([x, y]) => slope(f, x, Math.min(y, TALL), s)),
        [colour, kind] = look((a + b) / 2, (p + q) / 2);
      h.quad(s > 0 ? c : [...c].reverse(), s > 0 ? n : [...n].reverse(), colour, kind);
    }
};
const both = (list: number[]): number[] => [...list.map((x) => -x), ...[...list].reverse().filter((x) => x > 0)];
const letters = (h: Heap, corners: number[][], n: number[], right = 1, kind = 0) => {
  const [a, b, c, d] = corners;
  h.quad([a, b, c, d], n, BLACK, KIND.sign, [
    [PART.sign, 0, 0, kind],
    [PART.sign, right, 0, kind],
    [PART.sign, right, 1, kind],
    [PART.sign, 0, 1, kind],
  ]);
};
const nose = (h: Heap, front: number, fine: boolean) => {
  const f = lean.nose,
    xs = both(fine ? [WIDE, 1.255, 1.2, 1.06, 0.82, 0.45, 0.02] : [WIDE, 1.2, 0.8, 0.02]),
    ys = fine
      ? [0.34, 0.5, 0.72, 0.98, 1.08, 1.5, 1.95, 2.4, 2.47, 2.85, 2.93, 3.02, 3.075, 3.09]
      : [0.34, 0.98, 1.08, 2.4, 2.47, 2.85, 3.02, 3.09];
  cap(h, front, f, 1, xs, ys, (x, y) =>
    Math.abs(x) < 1.2 && y > 1.08 && y < 2.4
      ? [MASK, KIND.glass]
      : Math.abs(x) < 1.255 && y > 0.98 && y < 2.85
        ? [MASK, KIND.plain]
        : y < 0.5
          ? [BLACK, KIND.plain]
          : [WHITE, KIND.paint],
  );
  const on = (x: number, y: number, out = 0.014): number[] => [x, y, front + f(x, y) + out],
    patch = (x0: number, x1: number, y0: number, y1: number, colour: string, kind: number, out: number, n = 3) => {
      for (let k = 0; k < n; k += 1) {
        const a = x0 + ((x1 - x0) * k) / n,
          b = x0 + ((x1 - x0) * (k + 1)) / n;
        h.quad(
          [on(a, y0, out), on(b, y0, out), on(b, y1, out), on(a, y1, out)],
          [slope(f, a, y0, 1), slope(f, b, y0, 1), slope(f, b, y1, 1), slope(f, a, y1, 1)],
          colour,
          kind,
        );
      }
    };
  const n = fine ? 6 : 1,
    w = 0.98;
  for (let k = 0; k < n; k += 1) {
    const u = [1 - k / n, 1 - (k + 1) / n].map((v) => v * 2 * w - w);
    h.quad([on(u[1], 2.5), on(u[0], 2.5), on(u[0], 2.82), on(u[1], 2.82)], slope(f, 0, 2.6, 1), BLACK, KIND.sign, [
      [PART.sign, 1 - (k + 1) / n, 0, 0],
      [PART.sign, 1 - k / n, 0, 0],
      [PART.sign, 1 - k / n, 1, 0],
      [PART.sign, 1 - (k + 1) / n, 1, 0],
    ]);
  }
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [0.74, 1.14] : [-1.14, -0.74];
    patch(a, b, 0.6, 0.86, BLACK, KIND.plain, 0.012, 4);
    patch(s > 0 ? 0.78 : -0.93, s > 0 ? 0.93 : -0.78, 0.65, 0.81, "#e8edf2", KIND.lamp, 0.03, 1);
    patch(s > 0 ? 0.96 : -1.09, s > 0 ? 1.09 : -0.96, 0.65, 0.81, "#e8edf2", KIND.lamp, 0.03, 1);
    patch(s > 0 ? 1.15 : -1.2, s > 0 ? 1.2 : -1.15, 0.6, 0.86, AMBER, KIND.turn, 0.012, 1);
    if (!fine) continue;
    h.add(box(0.05, 0.05, 0.34), MASK, KIND.plain, put(s * 1.27, 2.52, front - 0.12, 0, s * 0.55));
    h.add(box(0.2, 0.42, 0.09), MASK, KIND.plain, put(s * 1.4, 2.26, front + 0.06, 0, s * -0.25));
    h.add(box(0.17, 0.36, 0.01), "#39434c", KIND.glass, put(s * 1.4, 2.26, front + 0.01, 0, s * -0.25));
    h.add(
      box(0.02, 0.86, 0.02),
      BLACK,
      KIND.plain,
      put(s * 0.36, 1.5, front - 0.05 + f(0.36, 1.5) + 0.08, -0.1, 0, s * 0.5),
    );
  }
};
const tail = (h: Heap, back: number, fine: boolean) => {
  const f = lean.tail,
    xs = both(fine ? [WIDE, 1.24, 1.0, 0.5, 0.02] : [WIDE, 1.0, 0.02]),
    ys = fine
      ? [0.34, 0.5, 0.62, 1.45, 1.62, 2.3, 2.5, 2.8, 2.93, 3.02, 3.075, 3.09]
      : [0.34, 0.62, 1.45, 1.62, 2.3, 2.8, 3.02, 3.09];
  cap(h, back, f, -1, xs, ys, (x, y) =>
    y < 0.62
      ? [BLACK, KIND.plain]
      : Math.abs(x) < 1.0 && y > 1.62 && y < 2.3
        ? [MASK, KIND.glass]
        : [WHITE, KIND.paint],
  );
  const on = (x0: number, x1: number, y0: number, y1: number, colour: string, kind: number, out = 0.014) =>
    h.quad(
      [
        [x1, y0, back + f(x1, y0) - out],
        [x0, y0, back + f(x0, y0) - out],
        [x0, y1, back + f(x0, y1) - out],
        [x1, y1, back + f(x1, y1) - out],
      ],
      [0, 0, -1],
      colour,
      kind,
    );
  on(-0.72, 0.72, 0.74, 1.4, "#1a1c1f", KIND.plain);
  if (fine)
    for (let k = 0; k < 7; k += 1)
      h.add(box(1.36, 0.022, 0.02), GREY, KIND.plain, put(0, 0.81 + k * 0.088, back - 0.02));
  const lamps: [number, number, string, number][] = [
    [0.72, 0.96, RED, KIND.brake],
    [0.99, 1.15, AMBER, KIND.turn],
    [1.18, 1.42, RED, KIND.brake],
  ];
  for (const s of [-1, 1])
    for (const [y0, y1, colour, kind] of lamps) {
      const [a, b] = s > 0 ? [0.98, 1.18] : [-1.18, -0.98];
      on(a, b, y0, y1, colour, kind);
    }
  on(-0.3, 0.3, 2.86, 2.92, RED, KIND.brake, 0.03);
  letters(
    h,
    [
      [0.92, 2.42, back - 0.03],
      [0.1, 2.42, back - 0.03],
      [0.1, 2.74, back - 0.03],
      [0.92, 2.74, back - 0.03],
    ],
    [0, 0, -1],
    1,
    1,
  );
};
const wheel = (h: Heap, z: number, steer: boolean, fine: boolean, dual: boolean) => {
  for (const s of [-1, 1]) {
    const own = [steer ? PART.steer : PART.wheel, WHEEL, z, s * 1.06],
      n = fine ? 22 : 10,
      turn = (g: BufferGeometry) => g.rotateZ((-s * Math.PI) / 2),
      wide = dual ? 0.56 : 0.29,
      face = 1.255,
      at = (x: number): Matrix4 => put(s * x, WHEEL, z);
    h.add(turn(new CylinderGeometry(WHEEL - 0.03, WHEEL, 0.05, n, 1, true)), RUBBER, KIND.plain, at(face - 0.025), own);
    h.add(
      turn(new CylinderGeometry(WHEEL, WHEEL, wide - 0.05, n, 1, true)),
      RUBBER,
      KIND.plain,
      at(face - 0.05 - (wide - 0.05) / 2),
      own,
    );
    h.add(turn(new CylinderGeometry(0.3, WHEEL - 0.03, 0.012, n, 1, true)), RUBBER, KIND.plain, at(face - 0.002), own);
    if (!fine) {
      h.add(turn(new CircleGeometry(0.31, n).rotateX(-Math.PI / 2)), STEEL, KIND.plain, at(face - 0.01), own);
      continue;
    }
    h.add(
      turn(new CylinderGeometry(0.27, 0.3, 0.07, n, 1, true))
        .clone()
        .scale(-1, 1, 1),
      GREY,
      KIND.plain,
      at(face - 0.035),
      own,
    );
    h.add(
      turn(new CylinderGeometry(dual ? 0.12 : 0.2, 0.29, dual ? -0.1 : 0.05, n, 1, true)),
      STEEL,
      KIND.chrome,
      at(face - (dual ? 0.1 : 0.05)),
      own,
    );
    h.add(turn(new CylinderGeometry(0.1, 0.12, 0.09, 12)), GREY, KIND.plain, at(face - (dual ? 0.12 : 0.01)), own);
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      h.add(
        new CircleGeometry(0.032, 8).rotateY((s * Math.PI) / 2),
        BLACK,
        KIND.plain,
        put(s * (face - (dual ? 0.115 : 0.03)), WHEEL + Math.sin(a) * 0.225, z + Math.cos(a) * 0.225),
        own,
      );
    }
  }
};
const door = (h: Heap, z: number, wide: number, fine: boolean) => {
  const y0 = 0.36,
    y1 = 2.36,
    x = -WIDE;
  h.quad(
    [
      [x + 0.03, y0, z - wide / 2],
      [x + 0.03, y0, z + wide / 2],
      [x + 0.03, y1, z + wide / 2],
      [x + 0.03, y1, z - wide / 2],
    ],
    [-1, 0, 0],
    GREY,
    KIND.inside,
  );
  for (const s of [-1, 1]) {
    const own = [PART.leaf, s, wide / 2 - 0.04, 0],
      a = z + (s > 0 ? 0.005 : -wide / 2 + 0.02),
      b = z + (s > 0 ? wide / 2 - 0.02 : -0.005),
      t = 0.055,
      q = (z0: number, z1: number, p0: number, p1: number, colour: string, kind: number, out: number) =>
        h.quad(
          [
            [x - out, p0, z0],
            [x - out, p0, z1],
            [x - out, p1, z1],
            [x - out, p1, z0],
          ],
          [-1, 0, 0],
          colour,
          kind,
          own,
        );
    q(a, b, y0, y1, MASK, KIND.plain, 0.004);
    q(a + t, b - t, y0 + 0.12, y1 - 0.08, MASK, KIND.glass, 0.012);
    if (fine)
      h.add(box(0.02, 0.7, 0.025), "#d8b21a", KIND.plain, put(x - 0.025, 1.25, s > 0 ? a + 0.09 : b - 0.09), own);
  }
};
const side = (h: Heap, z: number, long: number) => {
  const y0 = 2.4,
    y1 = 2.64,
    line = (x: number, n: number[], l: number[][]) =>
      letters(
        h,
        l.map(([p, y]) => [x + (y - y0) * Math.sign(-x) * 0.12, y, p]),
        n,
      );
  line(
    -WIDE - 0.012,
    [-1, 0, 0],
    [
      [z - long / 2, y0],
      [z + long / 2, y0],
      [z + long / 2, y1],
      [z - long / 2, y1],
    ],
  );
};
const roof = (h: Heap, z: number, long: number, wide = 1.7, tall = 0.24) => {
  h.add(box(wide, tall, long), "#e4e6e7", KIND.plain, put(0, TALL + tall / 2 - 0.05, z));
  h.add(box(wide - 0.3, 0.03, long - 0.4), "#c3c7ca", KIND.plain, put(0, TALL + tall - 0.04, z));
};
const fold = (h: Heap, from: number, to: number, fine: boolean) => {
  const n = fine ? 13 : 3,
    sides = ring(fine).map((p) => ({ ...p, x: p.x * 0.97, y: 0.42 + (p.y - 0.34) * 0.955 })),
    at = (k: number, p: Side) => {
      const u = k / n,
        shrink = fine && k % 2 ? 0.94 : 1;
      return {
        p: [p.x * shrink, 1.7 + (p.y - 1.7) * (fine && k % 2 ? 0.965 : 1), from + (to - from) * u],
        own: [PART.fold, 1 - u, 0, 0],
      };
    };
  for (let k = 0; k < n; k += 1)
    for (let i = 1; i < sides.length; i += 1) {
      const a = at(k, sides[i - 1]),
        b = at(k + 1, sides[i - 1]),
        c = at(k + 1, sides[i]),
        d = at(k, sides[i]),
        tip = fine ? (k % 2 ? 0.5 : -0.5) : 0,
        n2 = (p: Side) => new Vector3(p.n[0], p.n[1], tip).normalize().toArray();
      h.quad([a.p, b.p, c.p, d.p], [n2(sides[i - 1]), n2(sides[i - 1]), n2(sides[i]), n2(sides[i])], FOLD, KIND.plain, [
        a.own,
        b.own,
        c.own,
        d.own,
      ]);
    }
};
const spread = (from: number, to: number, aim: number, skip: number[][] = []): number[][] => {
  const n = Math.max(1, Math.round((from - to) / aim)),
    out: number[][] = [];
  for (let k = 0; k < n; k += 1) {
    const a = from - ((from - to) * k) / n - 0.04,
      b = from - ((from - to) * (k + 1)) / n + 0.04;
    if (!skip.some(([p, q]) => (a + b) / 2 < p && (a + b) / 2 > q)) out.push([a, b]);
  }
  return out;
};
const SECTIONS: Record<string, Section> = {
  citybus: {
    front: 2.6,
    back: -9.65,
    axles: [0, -6.55],
    doors: [
      [1.42, 1.26],
      [-4.2, 1.34],
    ],
    room: [2.1, -9.2],
    build: (h: Heap, s: Section, fine: boolean) => {
      nose(h, s.front, fine);
      tail(h, s.back, fine);
      wheel(h, 0, true, fine, false);
      wheel(h, -6.55, false, fine, true);
      roof(h, -7.9, 2.5);
      roof(h, -1.6, 2.2, 1.5, 0.16);
      side(h, -0.2, 1.7);
    },
  },
  "bendy-front": {
    front: 2.6,
    back: -7.05,
    axles: [0, -5.75],
    doors: [
      [1.42, 1.26],
      [-3.55, 1.34],
    ],
    room: [2.1, -7.05],
    joint: "tail",
    build: (h: Heap, s: Section, fine: boolean) => {
      nose(h, s.front, fine);
      wheel(h, 0, true, fine, false);
      wheel(h, -5.75, false, fine, true);
      roof(h, -2.3, 2.6);
      side(h, -0.2, 1.7);
    },
  },
  "bendy-rear": {
    front: -0.35,
    back: -8.5,
    axles: [-5.6],
    doors: [[-3.0, 1.34]],
    room: [0.2, -8.1],
    joint: "nose",
    open: true,
    build: (h: Heap, s: Section, fine: boolean) => {
      tail(h, s.back, fine);
      wheel(h, -5.6, false, fine, true);
      fold(h, 0.35, -0.38, fine);
      roof(h, -6.7, 2.4);
    },
  },
};
const rows = [];
for (const [id, s] of Object.entries(SECTIONS)) {
  const made: Record<string, number> = {};
  const levels: [string, boolean][] = [
    ["near", true],
    ["far", false],
  ];
  for (const [level, fine] of levels) {
    const h = heap(),
      first = s.open ? s.front - 0.15 : 0.7,
      panes = [
        ...(s.open ? [] : [[2.08, 0.72]]),
        ...spread(first, s.back + (id === "bendy-front" ? 0.15 : 1.1), fine ? 1.42 : 2.8),
      ],
      doors = s.doors;
    shell(
      h,
      {
        front: s.front,
        back: s.back,
        nose: s.open ? "flat" : "nose",
        tail: id === "bendy-front" ? "flat" : "tail",
        wheels: s.axles.map((z) => [z]),
        doors,
        panes,
      },
      fine,
    );
    for (const [z, w] of doors) door(h, z, w, fine);
    s.build(h, s, fine);
    made[level] = await cast(id, level, h, s.joint);
  }
  rows.push({ id, front: s.front, rear: s.back, axles: s.axles, doors: s.doors.map(([z]) => z), room: s.room });
  console.log(id, made);
}
list(rows);

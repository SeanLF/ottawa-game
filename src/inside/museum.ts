import * as THREE from "three";
import { BONES } from "./bones.ts";
import type { Tools } from "./joinery.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  FLAT: Point[] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  DARK: Tint = [0.028, 0.028, 0.03],
  WHITE: Tint = [0.78, 0.78, 0.75],
  ROCK: Tint = [0.3, 0.235, 0.16],
  WARM: Tint = [1.15, 0.92, 0.62],
  GLASS: Tint = [0.42, 0.52, 0.53];
const spin = (k: number): number => {
    const s = Math.sin(k * 127.1 + 11.3) * 43758.5453;
    return s - Math.floor(s);
  },
  shade = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k],
  mix = (a: Tint, b: Tint, u: number): Tint => [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ];
/** The body of a moose that looks to the right, from its hind foot round over its back; one across from chest to tail. */
const MOOSE: Point[] = [
  [-0.62, -0.92],
  [-0.5, -0.92],
  [-0.47, -0.4],
  [-0.34, -0.12],
  [0.16, -0.14],
  [0.24, -0.42],
  [0.22, -0.92],
  [0.34, -0.92],
  [0.37, -0.4],
  [0.5, -0.02],
  [0.58, 0.14],
  [0.68, 0.06],
  [0.72, -0.08],
  [0.76, 0.1],
  [0.92, 0.12],
  [1.12, 0.02],
  [1.2, 0.06],
  [1.2, 0.18],
  [1.04, 0.32],
  [0.88, 0.42],
  [0.8, 0.5],
  [0.7, 0.46],
  [0.56, 0.5],
  [0.38, 0.62],
  [0.2, 0.56],
  [-0.1, 0.44],
  [-0.5, 0.4],
  [-0.7, 0.26],
  [-0.74, 0.1],
  [-0.68, -0.06],
  [-0.6, -0.2],
  [-0.68, -0.46],
];
/** One antler: a broad shovel with points. */
const ANTLER: Point[] = [
  [0.78, 0.46],
  [0.84, 0.58],
  [1.02, 0.6],
  [1.14, 0.72],
  [1.2, 0.92],
  [1.1, 0.84],
  [1.08, 1.02],
  [0.98, 0.88],
  [0.9, 1.06],
  [0.84, 0.88],
  [0.7, 0.98],
  [0.7, 0.78],
  [0.72, 0.6],
];
/** One spiral shell that lies on its side, as wide as `r` twice. */
const ammonite = ({ kit, spot, z }: Tools, left: number, ahead: number, up: number, r: number, tint: Tint): void => {
  const STEPS = 26,
    TURNS = 2.4;
  kit.paint.sheet(
    Array.from({ length: STEPS + 1 }, (_, k) => {
      const u = k / STEPS,
        a = u * TURNS * 2 * Math.PI,
        far = r * 0.78 * (0.1 + 0.9 * u ** 1.25),
        thick = r * 0.3 * (0.18 + 0.82 * u);
      return Array.from({ length: 6 }, (__, j): Spot => {
        const w = (2 * Math.PI * j) / 6,
          d = far + Math.cos(w) * thick;
        return [...spot(left + Math.cos(a) * d, ahead + Math.sin(a) * d), z + up + thick * (0.8 + 0.8 * Math.sin(w))];
      });
    }),
    (k) => shade(tint, k % 2 ? 0.72 : 1.1),
    undefined,
    true,
  );
};
/** What the Museum of Nature is furnished with, besides its skeletons. */
export const MUSEUM: Record<string, (k: Tools) => void> = {
  ...BONES,
  /** A low stage of dark sand for a skeleton, with a rim of wood. */
  stage: ({ kit, put, half, t, spot, z }) => {
    const deep = (t.size[1] ?? 3) / 2,
      high = 0.24,
      NX = Math.max(3, Math.round((half * 2) / 0.7)),
      NY = Math.max(3, Math.round((deep * 2) / 0.7));
    for (const e of [-1, 1]) {
      put(
        "wood",
        [e * deep - (e > 0 ? 0.09 : 0), e * deep + (e > 0 ? 0 : 0.09)],
        [-half, half],
        [0, high + 0.03],
        GREY(0.5),
      );
      put(
        "wood",
        [-deep, deep],
        [e * half - (e > 0 ? 0.09 : 0), e * half + (e > 0 ? 0 : 0.09)],
        [0, high + 0.03],
        GREY(0.5),
      );
    }
    kit.paint.sheet(
      Array.from({ length: NY + 1 }, (_, j) =>
        Array.from({ length: NX + 1 }, (__, k): Spot => {
          const edge = j === 0 || k === 0 || j === NY || k === NX;
          return [
            ...spot(-half + 0.08 + ((half * 2 - 0.16) * k) / NX, -deep + 0.08 + ((deep * 2 - 0.16) * j) / NY),
            z + high - 0.02 + (edge ? 0 : 0.035 * spin(j * 13 + k * 7)),
          ];
        }),
      ),
      (j, k) => shade(ROCK, 0.72 + 0.4 * spin(j * 5 + k * 17)),
    );
  },
  /** A round column of white steel. */
  steel: ({ kit, t, z }) => {
    const r = t.wide / 2,
      high = t.size[1] ?? 5;
    kit.paint.turned(
      t.at,
      z,
      [
        [r * 1.5, 0],
        [r * 1.5, 0.05],
        [r, 0.07],
        [r, high],
      ],
      WHITE,
      14,
    );
  },
  /** A desk for reading a name: a dark board on two legs. The name itself is a label. */
  caption: ({ put, half }) => {
    for (const e of [-1, 1])
      put("metal", [-0.05, -0.02], [e * (half - 0.14) - 0.02, e * (half - 0.14) + 0.02], [0, 0.72], GREY(0.35));
    put("wood", [-0.05, -0.01], [-half - 0.03, half + 0.03], [0.7, 0.72 + ((half * 2) / 4) * 2 + 0.06], GREY(0.35));
  },
  /** A moose of dark and light stone in a round of the floor. */
  moose: ({ kit, spot, z, half: r }) => {
    const disc = (a: number, b: number, up: number, tint: (k: number) => Tint, n = 48): void => {
      for (let k = 0; k < n; k += 1) {
        const p = (s: number, w: number): Spot => [...spot(Math.cos(w) * s, Math.sin(w) * s), z + up],
          v = (2 * Math.PI * k) / n,
          w = (2 * Math.PI * (k + 1)) / n;
        kit.marble.quad(
          [p(a, v), p(b, v), p(b, w), p(a, w)],
          [
            spot(Math.cos(v) * a, Math.sin(v) * a),
            spot(Math.cos(v) * b, Math.sin(v) * b),
            spot(Math.cos(w) * b, Math.sin(w) * b),
            spot(Math.cos(w) * a, Math.sin(w) * a),
          ],
          tint(k),
        );
      }
    };
    disc(0, r * 0.8, 0.004, () => [1.12, 1.02, 0.84]);
    disc(r * 0.8, r * 0.84, 0.004, () => [0.26, 0.17, 0.12]);
    disc(r * 0.84, r * 0.95, 0.004, (k) => (k % 2 ? [0.34, 0.44, 0.36] : [0.98, 0.78, 0.48]));
    disc(r * 0.95, r, 0.004, () => [0.26, 0.17, 0.12]);
    const size = r * 0.52,
      lay = (shape: readonly Point[], up: number, tint: Tint, back = 0): void => {
        const line = [...spot(0, 0)] as Point,
          [ax, ay] = spot(1, 0),
          [bx, by] = spot(0, 1),
          ux = ax - line[0],
          uy = ay - line[1],
          vx = bx - line[0],
          vy = by - line[1],
          o = kit.paint.at.length / 3;
        for (const [a, b] of shape) {
          const s = -(a - 0.18 - back) * size,
            q = (b - 0.02) * size;
          kit.paint.at.push(line[0] + ux * s + vx * q, z + up, -(line[1] + uy * s + vy * q));
          kit.paint.uv.push(a, b);
          kit.paint.ink.push(...tint);
        }
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(
          shape.map(([a, b]) => new THREE.Vector2(a, b)),
          [],
        ))
          kit.paint.index.push(o + a, o + b, o + c);
      };
    lay(ANTLER, 0.007, [0.4, 0.25, 0.12], 0.14);
    lay(MOOSE, 0.008, [0.085, 0.042, 0.026]);
    lay(ANTLER, 0.009, [0.52, 0.34, 0.17]);
  },
  /** Lamps on a rail under the ceiling that shine on what stands below. */
  track: ({ put, half, t, kit, spot, z }) => {
    const up = t.size[1] ?? 4.4;
    put("paint", [-0.025, 0.025], [-half, half], [up, up + 0.04], DARK);
    for (let s = -half + 0.3, n = 0; s < half; s += 0.95, n += 1) {
      const e = n % 2 ? 0.1 : -0.1,
        [x, y] = spot(s, e);
      kit.paint.turned(
        [x, y],
        z + up - 0.2,
        [
          [0.055, 0],
          [0.06, 0.02],
          [0.05, 0.17],
          [0.015, 0.2],
        ],
        DARK,
        6,
      );
      kit.glow.quad(
        [
          [...spot(s - 0.045, e - 0.045), z + up - 0.198],
          [...spot(s + 0.045, e - 0.045), z + up - 0.198],
          [...spot(s + 0.045, e + 0.045), z + up - 0.198],
          [...spot(s - 0.045, e + 0.045), z + up - 0.198],
        ],
        FLAT,
        WARM,
      );
    }
  },
  /** A painted wall: a warm coast of long ago, with water, hills and trees with cones. It is ours, no picture of the museum. */
  mural: ({ kit, half, spot, z, t }) => {
    const wide = half * 2,
      high = t.size[1] ?? 3,
      N = Math.round(wide / 0.5),
      up = (v: number, ahead: number, s: number): Spot => [...spot(s, ahead), z + v * high],
      SKY: [number, Tint][] = [
        [0.36, [0.86, 0.6, 0.34]],
        [0.52, [0.8, 0.66, 0.46]],
        [0.74, [0.5, 0.58, 0.55]],
        [1, [0.27, 0.42, 0.46]],
      ];
    kit.paint.sheet(
      SKY.map(([v]) => Array.from({ length: N + 1 }, (_, k): Spot => up(v, 0.01, -half + (wide * k) / N))),
      (j) => SKY[j][1],
    );
    const band = (foot: number, rise: (s: number) => number, ahead: number, low: Tint, top: Tint): void => {
      kit.paint.sheet(
        [0, 1].map((e) =>
          Array.from({ length: N + 1 }, (_, k): Spot => {
            const s = -half + (wide * k) / N;
            return up(e ? rise(s) : foot, ahead, s);
          }),
        ),
        (j) => (j ? top : low),
      );
    };
    band(
      0.3,
      (s) => 0.46 + 0.07 * Math.sin(s * 0.7 + 1) + 0.04 * Math.sin(s * 1.9),
      0.014,
      [0.34, 0.4, 0.36],
      [0.42, 0.44, 0.4],
    );
    band(
      0.3,
      (s) => 0.4 + 0.05 * Math.sin(s * 0.9 + 4) + 0.03 * Math.sin(s * 2.7 + 1),
      0.018,
      [0.2, 0.3, 0.22],
      [0.24, 0.34, 0.25],
    );
    band(0.14, () => 0.345, 0.022, [0.16, 0.3, 0.32], [0.62, 0.56, 0.42]);
    band(
      0,
      (s) => 0.17 + 0.05 * Math.sin(s * 0.8 + 2) + 0.02 * Math.sin(s * 3.1),
      0.026,
      [0.1, 0.12, 0.06],
      [0.2, 0.22, 0.09],
    );
    for (let k = 0; k * 0.62 < wide - 0.5; k += 1) {
      const far = k % 3 === 0,
        s = -half + 0.4 + k * 0.62 + 0.3 * spin(k),
        foot = far ? 0.32 : 0.1 + 0.05 * spin(k + 9),
        tall = far ? 0.12 + 0.08 * spin(k * 3) : 0.42 + 0.34 * spin(k * 7),
        ink: Tint = far ? [0.15, 0.24, 0.18] : mix([0.045, 0.1, 0.05], [0.09, 0.15, 0.06], spin(k * 5)),
        w = tall * high * 0.17,
        a = far ? 0.02 : 0.03 + 0.002 * (k % 4);
      kit.paint.quad(
        [
          up(foot, a, s - 0.03),
          up(foot, a, s + 0.03),
          up(foot + tall * 0.6, a, s + 0.02),
          up(foot + tall * 0.6, a, s - 0.02),
        ],
        FLAT,
        shade(ink, 0.6),
      );
      for (let j = 0; j < (far ? 2 : 4); j += 1) {
        const u = 0.24 + 0.2 * j,
          l = w * (1 - u * 0.75) * 1.5;
        kit.paint.quad(
          [
            up(foot + tall * u, a + 0.001, s - l),
            up(foot + tall * (u + 0.03), a + 0.001, s),
            up(foot + tall * u, a + 0.001, s + l),
            up(foot + tall * Math.min(1, u + 0.34), a + 0.001, s),
          ],
          FLAT,
          shade(ink, 0.8 + 0.12 * j),
        );
      }
    }
    for (const e of [0, 1])
      kit.wood.box(
        [...spot(-half, 0.03), ...spot(half, 0.03)],
        z + e * high - (e ? 0 : 0.08),
        z + e * high + (e ? 0.08 : 0),
        0.08,
        GREY(0.45),
      );
  },
  /** A table under glass with shells, teeth and leaves in stone. */
  showcase: (k) => {
    const { put, half, kit, spot, z, t } = k,
      seed = Math.round(t.at[0] * 7 + t.at[1] * 13);
    put("wood", [-0.36, 0.36], [-half, half], [0, 0.82], GREY(0.45));
    put("paint", [-0.33, 0.33], [-half + 0.03, half - 0.03], [0.82, 0.83], [0.5, 0.46, 0.38]);
    const n = Math.floor((half * 2 - 0.2) / 0.36);
    for (let j = 0; j < n; j += 1) {
      const l = -half + 0.28 + j * 0.36,
        kind = (j + seed) % 3,
        tone = mix([0.42, 0.27, 0.13], [0.5, 0.45, 0.36], spin(j + seed));
      if (kind < 2) ammonite(k, l, kind ? -0.08 : 0.09, 0.83, kind ? 0.13 : 0.1, tone);
      else
        for (const e of [-1, 0, 1]) {
          const [x, y] = spot(l + e * 0.08, 0.05 * e);
          kit.paint.turned(
            [x, y],
            z + 0.83,
            [
              [0.026, 0],
              [0.02, 0.05],
              [0.002, 0.12 + 0.03 * e],
            ],
            [0.24, 0.13, 0.06],
            5,
          );
        }
    }
    for (const e of [-1, 1]) {
      put("metal", [e * 0.35 - 0.012, e * 0.35 + 0.012], [-half, half], [1.12, 1.145], GREY(0.35));
      put("metal", [-0.35, 0.35], [e * (half - 0.012) - 0.012, e * (half - 0.012) + 0.012], [1.12, 1.145], GREY(0.35));
      for (const q of [-1, 1])
        put(
          "metal",
          [q * 0.35 - 0.012, q * 0.35 + 0.012],
          [e * (half - 0.012) - 0.012, e * (half - 0.012) + 0.012],
          [0.82, 1.13],
          GREY(0.35),
        );
    }
  },
  /** One great shell on a foot of wood. */
  shell: (k) => {
    const { kit, spot, z, put } = k;
    put("wood", [-0.32, 0.32], [-0.32, 0.32], [0, 0.78], GREY(0.45));
    const r = 0.42,
      STEPS = 40;
    kit.paint.sheet(
      Array.from({ length: STEPS + 1 }, (_, n) => {
        const u = n / STEPS,
          a = u * 2.8 * 2 * Math.PI + 1,
          far = r * 0.76 * (0.08 + 0.92 * u ** 1.2),
          thick = r * 0.3 * (0.15 + 0.85 * u);
        return Array.from({ length: 8 }, (__, j): Spot => {
          const w = (2 * Math.PI * j) / 8,
            d = far + Math.cos(w) * thick;
          return [...spot(Math.cos(a) * d, Math.sin(w) * thick * 0.8), z + 1.24 + Math.sin(a) * d];
        });
      }),
      (n) => shade([0.44, 0.27, 0.12], n % 2 ? 0.75 : 1.15),
      undefined,
      true,
    );
  },
  /** A low pane before a stage, so that nobody climbs on it. */
  pane: ({ kit, half, spot, z, put }) => {
    kit.frost.quad(
      [
        [...spot(-half, 0), z + 0.05],
        [...spot(half, 0), z + 0.05],
        [...spot(half, 0), z + 0.52],
        [...spot(-half, 0), z + 0.52],
      ],
      FLAT,
      GLASS,
    );
    put("metal", [-0.02, 0.02], [-half, half], [0.52, 0.55], GREY(0.4));
  },
};

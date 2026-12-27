import type { Tools } from "./joinery.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  LACQUER: Tint = [0.045, 0.012, 0.01],
  CHINA: Tint = [0.8, 0.83, 0.86],
  BLUE: Tint = [0.05, 0.12, 0.36],
  LINEN: Tint = [0.82, 0.8, 0.75],
  STRINGS = 40,
  SPARK: Tint[] = [
    [1.3, 1.3, 1.28],
    [0.5, 0.56, 0.66],
    [0.95, 0.98, 1.05],
    [0.36, 0.38, 0.44],
    [1.12, 1.02, 0.84],
  ];
/** What stands and hangs in the state rooms of a house that receives guests. */
export const PARLOUR: Record<string, (k: Tools) => void> = {
  /** A chandelier of cut glass: strings of drops from a small crown out to a wide ring, a bowl of them under it, and candles round it. `size` is how wide it is and how far under the ceiling its middle hangs. */
  crystal: ({ kit, t, z }) => {
    const [x, y] = t.at,
      r = t.wide / 2,
      drop = t.size[1] ?? 2,
      crown = Math.min(drop - 0.3, r * 1.15),
      n = Math.max(8, Math.round(r * 9)),
      ring = (far: number, up: number): Spot[] =>
        Array.from({ length: STRINGS }, (_, k) => {
          const a = (2 * Math.PI * k) / STRINGS;
          return [x + far * Math.cos(a), y + far * Math.sin(a), z + up];
        });
    const dusk: Tint = [0.42, 0.44, 0.5],
      core = 0.86,
      long = Math.max(0.12, r * 0.11);
    /** A ring of drops of cut glass, bright ones between dark ones. */
    const drops = (far: number, up: number, j: number): void => {
      const n = Math.max(6, Math.round((2 * Math.PI * far) / (long * 0.72)));
      for (let k = 0; k < n; k += 1) {
        const a = (2 * Math.PI * (k + (j % 2) / 2)) / n;
        kit.glow.turned(
          [x + far * Math.cos(a), y + far * Math.sin(a)],
          z + up - long / 2,
          [
            [0.001, 0],
            [long * 0.3, long * 0.62],
            [0.001, long],
          ],
          SPARK[(k * 7 + j * 3 + ((k * k) % 3)) % SPARK.length],
          4,
        );
      }
    };
    kit.metal.turned(
      t.at,
      z + crown,
      [
        [0.02, 0],
        [0.02, drop - crown - 0.12],
        [0.16, drop - crown - 0.08],
        [0.16, drop - crown],
      ],
      GREY(1),
      10,
    );
    kit.glow.sheet(
      [0, 0.16, 0.34, 0.54, 0.76, 1].map((v) => ring(r * (0.14 + 0.62 * v ** 2.1) * core, crown * (1 - v) + 0.12)),
      dusk,
      undefined,
      true,
    );
    kit.glow.sheet(
      [0, 0.3, 0.58, 0.82, 1].map((v) =>
        ring((r * 0.76 * Math.sqrt(1 - v * v) + 0.01) * core, 0.1 - r * 0.62 * v * core),
      ),
      dusk,
      undefined,
      true,
    );
    for (let j = 0, up = 0.12 + long / 2; up < crown + 0.1; j += 1, up += long * 0.86)
      drops(r * (0.14 + 0.62 * Math.max(0, 1 - (up - 0.12) / crown) ** 2.1), up, j);
    for (let j = 0, a = 0.1; a < Math.PI / 2; j += 1, a += (long * 0.86) / (r * 0.7))
      drops(r * 0.76 * Math.cos(a) + 0.02, 0.06 - r * 0.62 * Math.sin(a), j);
    kit.metal.turned(
      t.at,
      z,
      [
        [r * 0.76, 0.05],
        [r * 0.8, 0.09],
        [r * 0.76, 0.14],
        [r * 0.72, 0.09],
        [r * 0.76, 0.05],
      ],
      GREY(1.15),
      STRINGS,
    );
    for (let k = 0; k < n; k += 1) {
      const a = (2 * Math.PI * (k + 0.5)) / n,
        at = (far: number): Point => [x + far * Math.cos(a), y + far * Math.sin(a)];
      kit.metal.box([...at(r * 0.76), ...at(r)], z + 0.06, z + 0.1, 0.035, GREY(1.1));
      kit.metal.turned(
        at(r),
        z + 0.08,
        [
          [0.03, 0],
          [0.07, 0.03],
          [0.03, 0.05],
        ],
        GREY(1.1),
        8,
      );
      kit.glow.turned(
        at(r),
        z + 0.12,
        [
          [0.022, 0],
          [0.022, 0.15],
          [0.034, 0.18],
          [0.001, 0.27],
        ],
        GREY(1.1),
        6,
      );
    }
  },
  /** A tall jar of white china with blue bands, on a low foot of dark wood. */
  jar: ({ kit, t, z }) => {
    kit.wood.turned(
      t.at,
      z,
      [
        [0.2, 0],
        [0.22, 0.03],
        [0.18, 0.12],
        [0.2, 0.16],
        [0.001, 0.16],
      ],
      GREY(0.4),
      14,
    );
    const side: [number, number][] = [
        [0.13, 0.16],
        [0.17, 0.3],
        [0.25, 0.62],
        [0.26, 0.78],
        [0.2, 0.95],
        [0.11, 1.05],
        [0.1, 1.15],
        [0.14, 1.22],
        [0.13, 1.23],
        [0.001, 1.12],
      ],
      section = side.map(([r, h]) =>
        Array.from({ length: 18 }, (_, k): Spot => {
          const a = (2 * Math.PI * k) / 18;
          return [t.at[0] + r * Math.cos(a), t.at[1] + r * Math.sin(a), z + h];
        }),
      );
    kit.paint.sheet(section, (j) => (j === 1 || j === 4 || j === 7 ? BLUE : CHINA), undefined, true);
  },
  /** A cabinet of dark lacquer on legs, two doors with a round plate of brass. */
  lacquer: ({ kit, put, half, line, z }) => {
    put("paint", [-0.22, 0.22], [-half, half], [0.55, 1.6], LACQUER);
    put("paint", [-0.26, 0.26], [-half - 0.05, half + 0.05], [1.6, 1.66], [0.09, 0.02, 0.015]);
    for (const e of [-1, 1]) {
      put("paint", [-0.2, 0.2], [e * (half - 0.05) - 0.03, e * (half - 0.05) + 0.03], [0, 0.55], LACQUER);
      put(
        "paint",
        [0.22, 0.235],
        [e * half * 0.5 - half * 0.42, e * half * 0.5 + half * 0.42],
        [0.62, 1.53],
        [0.075, 0.018, 0.014],
      );
      for (const up of [0.72, 1.42])
        put(
          "metal",
          [0.23, 0.245],
          [e * (half - 0.09) - 0.05, e * (half - 0.09) + 0.05],
          [up - 0.03, up + 0.03],
          GREY(1.1),
        );
    }
    kit.metal.face(
      line(0.245, 0.15),
      z,
      Array.from({ length: 20 }, (_, k): Point => {
        const a = (2 * Math.PI * k) / 20;
        return [0.15 + 0.15 * Math.cos(a), 1.08 + 0.15 * Math.sin(a)];
      }),
      [],
      GREY(1.2),
    );
  },
  /** A panel of wood with rows of small plates, each for one name; nothing is written on them. */
  names: ({ put, half, t }) => {
    const high = t.size[1] ?? 2.6,
      across = Math.max(2, Math.round(t.wide / 0.5)),
      rows = Math.max(3, Math.round((high - 0.4) / 0.32));
    put("wood", [0, 0.05], [-half, half], [0, high], GREY(0.75));
    for (const e of [-1, 1])
      put("wood", [0, 0.1], [e * half - 0.06, e * half + 0.06], [-0.06, high + 0.06], GREY(0.55));
    for (const up of [0, high]) put("wood", [0, 0.1], [-half, half], [up - 0.06, up + 0.06], GREY(0.55));
    for (let j = 0; j < rows; j += 1)
      for (let k = 0; k < across; k += 1) {
        const mid = -half + (t.wide * (k + 0.5)) / across,
          up = 0.2 + ((high - 0.4) * (j + 0.5)) / rows;
        put("metal", [0.05, 0.06], [mid - 0.17, mid + 0.17], [up - 0.06, up + 0.06], GREY(1.15));
      }
  },
  /** A plain canvas in a gilt frame: it keeps the place of a picture. */
  frame: ({ put, half, t }) => {
    const high = t.size[1] ?? 1.5,
      rim = 0.09,
      tone = 0.42 + 0.1 * Math.abs(Math.sin(t.at[0] * 1.3 + t.at[1] * 2.1));
    put("paint", [0, 0.04], [-half, half], [0, high], [tone, tone * 0.93, tone * 0.8]);
    for (const e of [-1, 1]) {
      put(
        "metal",
        [0, 0.08],
        [e * (half + rim / 2) - rim / 2, e * (half + rim / 2) + rim / 2],
        [-rim, high + rim],
        GREY(1.05),
      );
      put(
        "wood",
        [0, 0.06],
        [e * (half + rim) - 0.03, e * (half + rim) + 0.03],
        [-rim - 0.03, high + rim + 0.03],
        GREY(0.5),
      );
    }
    for (const [a, b] of [
      [-rim, 0],
      [high, high + rim],
    ])
      put("metal", [0, 0.08], [-half, half], [a, b], GREY(1.05));
  },
  /** A round table under a cloth that reaches the floor. */
  tea_table: ({ kit, t, z }) => {
    const r = t.wide / 2,
      n = 32,
      at = (far: number, up: number): Spot[] =>
        Array.from({ length: n }, (_, k) => {
          const a = (2 * Math.PI * k) / n,
            q = far * (1 + (up < 0.6 ? 0.07 * Math.cos((k * Math.PI) / 2) : 0));
          return [t.at[0] + q * Math.cos(a), t.at[1] + q * Math.sin(a), z + up];
        });
    kit.paint.sheet(
      [at(r * 1.06, 0.01), at(r, 0.68), at(r, 0.74), at(0.001, 0.745)],
      (j, k) => LINEN.map((v) => v * (j === 0 ? (k % 4 === 0 ? 0.95 : 0.72) : 1)) as Tint,
      undefined,
      true,
    );
    kit.paint.turned(
      t.at,
      z + 0.745,
      [
        [0.05, 0],
        [0.09, 0.1],
        [0.06, 0.2],
        [0.001, 0.2],
      ],
      CHINA,
      12,
    );
  },
  /** A carpet laid on the floor of a room: `size` is across and along where it looks. */
  rug: ({ kit, t, z }) => {
    const long = t.size[1] ?? 2,
      c = Math.cos(t.turn),
      s = Math.sin(t.turn),
      lay = (a: number, b: number, up: number, tint: Tint): void => {
        const p = (e: number, f: number): Spot => [
          t.at[0] + c * a * e - s * b * f,
          t.at[1] + s * a * e + c * b * f,
          z + up,
        ];
        kit.ruby.quad(
          [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)],
          [
            [0, 0],
            [a * 2, 0],
            [a * 2, b * 2],
            [0, b * 2],
          ],
          tint,
        );
      };
    lay(long / 2, t.wide / 2, 0.016, GREY(0.55));
    lay(long / 2 - 0.14, t.wide / 2 - 0.14, 0.02, GREY(1));
  },
};

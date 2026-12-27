import type { Tools } from "./joinery.ts";
import type { Spot, Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  SYENITE: Tint = [0.028, 0.042, 0.036],
  PALE: Tint = [0.4, 0.44, 0.43],
  PAPER: Tint = [0.8, 0.79, 0.75],
  GREEN: Tint = [0.018, 0.05, 0.038],
  MARBLE: Tint = [1.08, 1.08, 1.06];
const FLOORS = [0, 3.15, 6.3],
  SHELVES = 2.56,
  AROUND = [0, 1, 2, 3].map((k) => (Math.PI * k) / 2 + Math.PI / 4);
/** What stands in the halls of the Centre Block and in its Library. */
export const CHAPTER: Record<string, (k: Tools) => void> = {
  /** A bundle of slim columns of pale stone on a dark foot. */
  pier: ({ kit, t, z }) => {
    const high = t.size[1] ?? 5,
      r = t.wide / 2;
    kit.paint.turned(
      t.at,
      z,
      [
        [r * 1.12, 0],
        [r * 1.12, 0.42],
        [r * 0.98, 0.5],
      ],
      SYENITE,
      8,
    );
    kit.trim.turned(
      t.at,
      z + 0.48,
      [
        [r, 0],
        [r * 0.94, 0.12],
        [r * 0.6, 0.24],
        [r * 0.6, high - 0.95],
      ],
      GREY(0.96),
      10,
    );
    for (const a of AROUND)
      kit.trim.turned(
        [t.at[0] + r * 0.58 * Math.cos(a), t.at[1] + r * 0.58 * Math.sin(a)],
        z + 0.6,
        [
          [r * 0.36, 0],
          [r * 0.3, 0.12],
          [r * 0.3, high - 1.05],
        ],
        GREY(1.04),
        8,
      );
    kit.trim.turned(
      t.at,
      z + high - 0.5,
      [
        [r * 0.86, 0],
        [r * 0.98, 0.05],
        [r * 0.9, 0.12],
        [r * 1.06, 0.34],
        [r * 1.14, 0.4],
        [r * 1.14, 0.5],
      ],
      GREY(1.08),
      10,
    );
  },
  /** A slim round shaft of dark polished stone under an arch. */
  shaft: ({ kit, put, t, z }) => {
    const high = t.size[1] ?? 2.5,
      r = t.wide / 2;
    kit.paint.turned(
      t.at,
      z,
      [
        [r * 1.9, 0],
        [r * 1.9, 0.2],
        [r * 1.35, 0.3],
        [r, 0.42],
        [r, high - 0.34],
      ],
      SYENITE,
      12,
    );
    kit.trim.turned(
      t.at,
      z + high - 0.36,
      [
        [r * 1.1, 0],
        [r * 1.3, 0.04],
        [r * 1.1, 0.08],
        [r * 1.9, 0.26],
      ],
      GREY(1.06),
      12,
    );
    put("trim", [-r * 2, r * 2], [-0.36, 0.36], [high - 0.11, high + 0.01], GREY(1.05));
  },
  /** The one column that carries the vault in the middle of a round hall. */
  trunk: ({ kit, t, z }) => {
    const high = t.size[1] ?? 4.6,
      r = t.wide / 2;
    kit.paint.turned(
      t.at,
      z,
      [
        [r * 1.95, 0],
        [r * 1.95, 0.22],
        [r * 1.75, 0.3],
      ],
      SYENITE,
      16,
    );
    kit.trim.turned(
      t.at,
      z + 0.28,
      [
        [r * 1.7, 0],
        [r * 1.55, 0.25],
        [r * 1.6, 0.5],
        [r * 1.15, 0.85],
        [r, 1],
        [r * 0.94, high - 0.95],
        [r * 1.05, high - 0.88],
        [r * 0.98, high - 0.75],
        [r * 1.05, high - 0.28],
      ],
      GREY(1),
      24,
    );
  },
  /** A bookcase that stands out into the room, three floors high, with a carved front. */
  stack: ({ kit, put, line, spot, z }) => {
    const top = FLOORS.length * 3.15;
    put("wood", [-1.7, 1.6], [-0.35, 0.35], [0, top], GREY(0.6));
    for (const f of FLOORS) {
      for (const e of [-1, 1]) {
        const at = (ahead: number, up: number): Spot => {
          const [x, y] = spot(e * 0.36, ahead);
          return [x, y, z + f + up];
        };
        kit.vault.quad(
          [at(-1.7, 0.25), at(1.5, 0.25), at(1.5, 0.25 + SHELVES), at(-1.7, 0.25 + SHELVES)],
          [
            [f, 0],
            [f + 3.2, 0],
            [f + 3.2, SHELVES],
            [f, SHELVES],
          ],
          GREY(0.95),
        );
      }
      put("wood", [-0.16, -0.04], [-0.42, 0.42], [f, f + 3.1], GREY(0.95));
      put("wood", [-1.7, 1.66], [-0.45, 0.45], [f, f + 0.25], GREY(0.85));
      put("wood", [1.44, 1.68], [-0.475, 0.475], [f, f + 3.1], GREY(1.08));
      put("wood", [-1.7, 1.76], [-0.5, 0.5], [f + 2.81, f + 3.02], GREY(1));
      put("wood", [-1.7, 1.84], [-0.56, 0.56], [f + 3.02, f + 3.15], GREY(1.18));
      for (const s of [-0.21, 0.21]) {
        kit.wood.face(
          line(1.7, 0.475),
          z + f,
          [
            [0.475 + s - 0.15, 0.95],
            [0.475 + s + 0.15, 0.95],
            [0.475 + s + 0.15, 2.02],
            [0.475 + s, 2.2],
            [0.475 + s - 0.15, 2.02],
          ],
          [],
          GREY(0.7),
          0,
        );
        kit.paint.face(
          line(1.71, 0.475),
          z + f,
          [
            [0.475 + s - 0.095, 1.02],
            [0.475 + s + 0.095, 1.02],
            [0.475 + s + 0.095, 1.96],
            [0.475 + s, 2.08],
            [0.475 + s - 0.095, 1.96],
          ],
          [],
          PALE,
          0,
        );
        for (const [low, d] of [
          [0.42, 0.14],
          [2.36, 0.13],
        ])
          kit.wood.face(
            line(1.7, 0.475),
            z + f,
            [
              [0.475 + s, low],
              [0.475 + s + d, low + d * 1.35],
              [0.475 + s, low + d * 2.7],
              [0.475 + s - d, low + d * 1.35],
            ],
            [],
            GREY(0.66),
            0,
          );
      }
    }
    for (const a of [1.8, 1.4])
      kit.wood.face(
        line(a, 0.56),
        z + top,
        [
          [0, 0],
          [1.12, 0],
          [0.56, 0.62],
        ],
        [],
        GREY(1.1),
      );
    for (const e of [-1, 1]) {
      const at = (left: number, ahead: number, up: number): Spot => {
        const [x, y] = spot(left, ahead);
        return [x, y, z + top + up];
      };
      kit.wood.quad(
        [at(e * 0.56, 1.8, 0), at(0, 1.8, 0.62), at(0, -1.7, 0.62), at(e * 0.56, -1.7, 0)],
        [
          [0, 0],
          [1, 0],
          [1, 3],
          [0, 3],
        ],
        GREY(0.95),
      );
    }
  },
  /** A balcony high in an end wall, with a lit hall behind it. */
  balcony: ({ kit, put, line, half, t, z }) => {
    const up = t.size[1] ?? 5.4,
      tall = half * Math.sqrt(3) * 0.92,
      arch = Array.from({ length: 13 }, (_, k): [number, number] => {
        const u = 1 - k / 6;
        return [half + u * half * 0.94, up + 0.9 + tall * Math.sqrt(Math.max(0, 4 - (1 + Math.abs(u)) ** 2) / 3)];
      });
    kit.trim.face(line(0.05, half), z, [[half * 0.06, up], [half * 1.94, up], ...arch], [], [1.3, 0.98, 0.6]);
    for (const q of [0.78, 0.55])
      kit.trim.face(
        line(0.05, half),
        z,
        [
          [half - half * q, up],
          [half + half * q, up],
          ...arch.map(([s, h]): [number, number] => [half + (s - half) * q, up + (h - up) * q]),
        ],
        [],
        q > 0.6 ? [0.86, 0.6, 0.36] : [1.4, 1.02, 0.6],
        0.02 / q,
      );
    put("trim", [0, 0.62], [-half - 0.4, half + 0.4], [up - 0.62, up], GREY(1.04));
    put("trim", [0, 0.72], [-half - 0.5, half + 0.5], [up - 0.1, up + 0.03], GREY(1.12));
    put("paint", [0.5, 0.56], [-half - 0.3, half + 0.3], [up + 0.95, up + 1.01], SYENITE);
    for (let s = -half - 0.25; s < half + 0.3; s += 0.2)
      put("paint", [0.52, 0.54], [s - 0.012, s + 0.012], [up, up + 0.95], SYENITE);
  },
  /** A strip of dark green stone in the floor. */
  band: ({ put, half, t }) => {
    const wide = (t.size[1] ?? 0.4) / 2;
    put("paint", [-wide, wide], [-half, half], [-0.02, 0.008], GREEN);
  },
  /** A round counter with somebody inside it. */
  ring_desk: ({ kit, t, z }) => {
    const r = t.wide / 2;
    kit.wood.turned(
      t.at,
      z,
      [
        [r - 0.06, 0],
        [r - 0.06, 0.12],
        [r - 0.12, 0.16],
        [r - 0.12, 0.98],
        [r + 0.06, 1.02],
        [r + 0.06, 1.08],
        [r - 0.72, 1.08],
        [r - 0.72, 1.02],
        [r - 0.62, 0.98],
        [r - 0.62, 0],
      ],
      GREY(0.95),
      32,
    );
    for (let k = 0; k < 16; k += 1) {
      const a = (Math.PI * k) / 8;
      kit.wood.block(
        [t.at[0] + (r - 0.1) * Math.cos(a), t.at[1] + (r - 0.1) * Math.sin(a)],
        a,
        [-0.03, 0.04],
        [-0.07, 0.07],
        [z + 0.12, z + 1],
        GREY(1.15),
      );
    }
  },
  /** A round table with a red top and a low lamp in its middle. */
  reading: ({ kit, t, z }) => {
    const r = t.wide / 2;
    kit.wood.turned(
      t.at,
      z,
      [
        [r * 0.5, 0],
        [r * 0.5, 0.1],
        [r * 0.32, 0.16],
        [r * 0.32, 0.66],
        [r, 0.7],
        [r, 0.76],
        [r * 0.9, 0.765],
      ],
      GREY(1),
      16,
    );
    kit.cloth.turned(
      t.at,
      z + 0.768,
      [
        [r * 0.92, 0],
        [0.01, 0.002],
      ],
      GREY(1.15),
      16,
    );
    kit.wood.turned(
      t.at,
      z + 0.76,
      [
        [0.3, 0],
        [0.3, 0.2],
        [0.24, 0.24],
        [0.01, 0.25],
      ],
      GREY(1.15),
      12,
    );
    kit.glow.turned(
      t.at,
      z + 0.86,
      [
        [0.305, 0],
        [0.305, 0.06],
      ],
      [1, 0.82, 0.5],
      12,
    );
    for (const a of [0.5, 2.4, 4.4])
      kit.paint.block(
        [t.at[0] + r * 0.62 * Math.cos(a), t.at[1] + r * 0.62 * Math.sin(a)],
        a,
        [-0.14, 0.14],
        [-0.11, 0.11],
        [z + 0.768, z + 0.785],
        PAPER,
      );
  },
  /** A plain figure of white marble in a long robe, on a plinth. */
  figure: ({ kit, t, z }) => {
    const w = MARBLE;
    kit.trim.turned(
      t.at,
      z,
      [
        [0.72, 0],
        [0.72, 0.18],
        [0.58, 0.26],
        [0.55, 1.16],
        [0.66, 1.26],
        [0.66, 1.36],
        [0.01, 1.36],
      ],
      [0.95, 0.94, 0.9],
      8,
    );
    kit.trim.turned(
      t.at,
      z + 1.36,
      [
        [0.46, 0],
        [0.42, 0.4],
        [0.33, 0.95],
        [0.23, 1.32],
        [0.27, 1.55],
        [0.29, 1.72],
        [0.2, 1.86],
        [0.075, 1.93],
        [0.07, 2],
      ],
      w,
      24,
      0,
    );
    kit.trim.turned(
      t.at,
      z + 3.32,
      [
        [0.02, 0],
        [0.095, 0.05],
        [0.115, 0.14],
        [0.1, 0.23],
        [0.02, 0.29],
      ],
      w,
      14,
    );
  },
  /** A lamp like a crown of brass on a long cord. */
  pendant: ({ kit, t, z }) => {
    const cord = t.size[1] ?? 8;
    kit.metal.turned(
      t.at,
      z,
      [
        [0.012, 0.95],
        [0.012, cord],
      ],
      GREY(1.1),
      5,
    );
    kit.metal.turned(
      t.at,
      z,
      [
        [0.34, 0],
        [0.4, 0.05],
        [0.36, 0.16],
        [0.24, 0.42],
        [0.1, 0.8],
        [0.03, 1],
      ],
      GREY(1.15),
      14,
    );
    for (let k = 0; k < 10; k += 1) {
      const a = (Math.PI * k) / 5;
      kit.metal.block(
        [t.at[0] + 0.4 * Math.cos(a), t.at[1] + 0.4 * Math.sin(a)],
        a,
        [-0.02, 0.03],
        [-0.05, 0.05],
        [z - 0.07, z + 0.12],
        GREY(1.4),
      );
    }
    kit.glow.turned(
      t.at,
      z - 0.05,
      [
        [0.01, 0],
        [0.2, 0.05],
        [0.24, 0.16],
      ],
      GREY(1.1),
      12,
    );
  },
  /** A round lamp on a brass stalk. */
  globe: ({ kit, t, z }) => {
    const high = t.size[1] ?? 0.6;
    kit.metal.turned(
      t.at,
      z,
      [
        [0.05, 0],
        [0.018, 0.06],
        [0.018, high],
      ],
      GREY(1.2),
      6,
    );
    kit.glow.turned(
      t.at,
      z + high,
      [
        [0.02, 0],
        [0.12, 0.05],
        [0.15, 0.15],
        [0.11, 0.26],
        [0.01, 0.31],
      ],
      GREY(1.15),
      10,
    );
  },
};

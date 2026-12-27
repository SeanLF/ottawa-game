import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2 } from "three";
import { type Bead, block, disc, joined, limb, PAINT, painted, sheet } from "./forms.ts";

const SILVER = "#b4b9bd",
  PUCK = "#24272b",
  BLACK = "#3d3b38",
  ROCK = "#8f8b83",
  DARK = "#4a4c48",
  KEYS = "#cfcabb",
  GRANITE = "#a9abad";
/** The bowl of the first Stanley Cup: how far from the middle its bands are at each height. */
const BOWL: readonly (readonly [high: number, out: number])[] = [
    [0, 1.02],
    [0.12, 0.98],
    [0.4, 0.78],
    [0.7, 0.72],
    [1.0, 0.86],
    [1.35, 1.24],
    [1.75, 1.62],
    [2.3, 1.93],
    [2.9, 2.07],
    [3.45, 2.1],
  ],
  BANDS = 44,
  GAP = 0.42;
const outAt = (y: number): number => {
  const k = Math.max(
      1,
      BOWL.findIndex(([high]) => high >= y - 1e-6),
    ),
    [a, b] = [BOWL[k - 1], BOWL[k]];
  return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
};
/** A flat band that leaves the way through the middle free at the foot and closes it at the rim. */
const band = (k: number, steps: number): BufferGeometry => {
  const half = k < BANDS / 2 ? 0 : 1,
    part = ((k % (BANDS / 2)) + 0.5) / (BANDS / 2),
    at: number[] = [],
    index: number[] = [],
    wide = 0.075,
    thick = 0.03;
  for (let s = 0; s <= steps; s += 1) {
    const y = (3.45 * s) / steps,
      t = Math.min(1, Math.max(0, (y - 0.7) / 1.9)),
      open = GAP * (1 - t * t * (3 - 2 * t)),
      turn = half * Math.PI + open + part * (Math.PI - 2 * open),
      r = outAt(y);
    for (const [side, deep] of [
      [-wide, thick],
      [wide, thick],
      [wide, -thick],
      [-wide, -thick],
    ])
      at.push(
        Math.sin(turn) * (r + deep) + Math.cos(turn) * side,
        y,
        Math.cos(turn) * (r + deep) - Math.sin(turn) * side,
      );
    if (s)
      for (let q = 0; q < 4; q += 1) {
        const a = s * 4 - 4 + q,
          b = s * 4 - 4 + ((q + 1) % 4);
        index.push(a, b, b + 4, a, b + 4, a + 4);
      }
  }
  const g = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(at), 3)).setIndex(index),
    flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return painted(flat, SILVER);
};
const stanley_bowl = (fine: boolean): BufferGeometry =>
  joined([
    ...Array.from({ length: BANDS }, (_, k) => band(k, fine ? 14 : 6)),
    painted(
      new LatheGeometry(
        [
          [2.06, 3.38],
          [2.16, 3.38],
          [2.16, 3.5],
          [2.06, 3.5],
          [2.06, 3.38],
        ].map(([x, y]) => new Vector2(x, y)),
        fine ? 48 : 20,
      ),
      SILVER,
    ),
    disc(1.05, 0.52, PUCK, fine).translate(0, 0, 4.2),
  ]);
const LEDGE = 0.45,
  STONES = [
    [-0.85, 0.5, 0.34],
    [-0.5, 0.62, 0.4],
    [-0.1, 0.6, 0.36],
    [0.35, 0.62, 0.42],
    [0.75, 0.5, 0.36],
    [0.9, 0.05, 0.38],
    [0.8, -0.45, 0.36],
    [0.4, -0.62, 0.4],
    [-0.05, -0.6, 0.38],
    [-0.5, -0.62, 0.42],
    [-0.9, -0.4, 0.34],
    [-0.95, 0.05, 0.36],
    [-0.45, 0.15, 0.46],
    [0.05, 0.1, 0.5],
    [0.45, -0.1, 0.48],
    [-0.35, -0.25, 0.46],
  ] as const;
/** It stands on its hind legs and holds a salmon up in its right paw; its cub sits at its feet. */
const sparks_bear = (fine: boolean): BufferGeometry => {
  const part = (...beads: Bead[]) =>
      limb(
        beads.map(([ahead, y, z, r]): Bead => [0.35 - ahead, y + LEDGE, z, r]),
        BLACK,
        fine,
      ),
    small = (...beads: Bead[]) =>
      limb(
        beads.map(([ahead, y, z, r]): Bead => [0.35 - ahead, y + LEDGE, z, r]),
        BLACK,
        false,
      );
  return joined([
    block([2.3, 0.14, 1.7], [0, 0.07, 0], "#b9b6ae"),
    ...STONES.map(([x, z, wide], k) => {
      const high = 0.2 + ((k * 7) % 5) * 0.035;
      return block([wide, high, wide * 0.8], [x, 0.12 + high / 2, z], k % 3 ? ROCK : "#a59a88", PAINT, [
        0.12 * ((k % 3) - 1),
        k * 1.3,
        0.1 * ((k % 5) - 2),
      ]);
    }),
    block([1.3, 0.3, 0.8], [0.05, 0.27, 0], ROCK),
    part([0, 0.04, 0.3, 0.13], [0.02, 0.28, 0.3, 0.15], [-0.08, 0.62, 0.25, 0.25], [0, 0.9, 0.14, 0.28]),
    part([0.02, 0.05, 0.3, 0.12], [0.2, 0.05, 0.31, 0.1]),
    part([0.14, 0.04, -0.34, 0.13], [0.14, 0.28, -0.33, 0.15], [0.02, 0.62, -0.26, 0.25], [0.04, 0.9, -0.14, 0.28]),
    part([0.16, 0.05, -0.34, 0.12], [0.34, 0.05, -0.35, 0.1]),
    part(
      [-0.02, 0.78, 0, 0.31],
      [0.12, 1.08, 0, 0.35],
      [0.27, 1.4, 0, 0.35],
      [0.4, 1.74, 0, 0.35],
      [0.44, 2.02, 0, 0.3],
      [0.56, 2.32, 0, 0.23],
      [0.74, 2.53, 0, 0.19],
    ),
    part([-0.32, 0.84, 0, 0.07], [-0.42, 0.78, 0, 0.05]),
    part([0.76, 2.56, 0, 0.17], [0.92, 2.67, 0, 0.12], [1.1, 2.79, 0, 0.08]),
    part([0.86, 2.48, 0, 0.08], [1.06, 2.56, 0, 0.05]),
    ...[-0.14, 0.14].map((z) => part([0.64, 2.7, z, 0.05], [0.6, 2.75, z, 0.045])),
    part([0.4, 2.02, -0.27, 0.2], [0.82, 2.06, -0.36, 0.15], [1.14, 2.3, -0.33, 0.11], [1.36, 2.54, -0.28, 0.1]),
    part([1.36, 2.54, -0.28, 0.1], [1.46, 2.62, -0.27, 0.06]),
    part([0.42, 1.94, 0.27, 0.19], [0.74, 1.64, 0.36, 0.14], [1.06, 1.58, 0.33, 0.1], [1.26, 1.56, 0.3, 0.09]),
    part([1.28, 2.9, -0.28, 0.025], [1.38, 2.78, -0.28, 0.07], [1.52, 2.62, -0.28, 0.06], [1.62, 2.5, -0.28, 0.022]),
    part([1.62, 2.5, -0.33, 0.018], [1.7, 2.42, -0.28, 0.03], [1.62, 2.42, -0.23, 0.018]),
    small([0.46, 0.12, 0.05, 0.13], [0.68, 0.17, 0.08, 0.15], [0.86, 0.2, 0.1, 0.12]),
    small([0.92, 0.27, 0.11, 0.1], [1.04, 0.25, 0.13, 0.055]),
    ...[0.05, 0.18].map((z) => small([0.89, 0.36, z, 0.03], [0.89, 0.38, z, 0.03])),
    small([0.86, 0.12, 0.18, 0.06], [0.98, 0.04, 0.22, 0.05]),
    small([0.5, 0.08, 0.17, 0.07], [0.62, 0.0, 0.24, 0.05]),
  ]);
};
const CASE = [
    [0, 0],
    [1.5, 0],
    [1.5, 0.5],
    [1.34, 0.72],
    [1.08, 0.86],
    [0.92, 1.12],
    [0.78, 1.42],
    [0.52, 1.56],
    [0, 1.56],
  ] as const,
  OPEN = 0.72;
/** Flat on its back: what runs up in the outline runs away from who looks at it. */
const level = (high: number, thick: number): BufferGeometry => sheet(CASE, thick, high, DARK).rotateX(-Math.PI / 2);
/** He sits at the left end of the keys and has turned to whoever comes by. The face is left plain. */
const peterson = (fine: boolean): BufferGeometry => {
  const part = (...beads: Bead[]) => limb(beads, DARK, fine),
    leg = (x: number, z: number, high: number, wide = 0.09) => block([wide, high, wide], [x, high / 2, z], DARK);
  return joined([
    level(0.98, 0.3),
    level(0.04, 0.04).rotateZ(OPEN).translate(0.02, 0.98, 0),
    limb(
      [
        [1.02, 0.98, -0.36, 0.016],
        [0.96, 1.8, -0.36, 0.016],
      ],
      DARK,
      fine,
    ),
    leg(0.1, -0.1, 0.7, 0.12),
    leg(1.4, -0.12, 0.7, 0.12),
    leg(0.4, -1.4, 0.7, 0.12),
    block([1.5, 0.07, 0.26], [0.75, 0.7, 0.12], DARK),
    block([1.3, 0.03, 0.15], [0.78, 0.75, 0.15], KEYS),
    block([1.3, 0.12, 0.04], [0.78, 0.83, 0.03], DARK),
    block([0.95, 0.08, 0.4], [-0.42, 0.5, 0.5], DARK),
    ...[-0.83, -0.01].flatMap((x) => [0.35, 0.65].map((z) => leg(x, z, 0.47, 0.07))),
    part([-0.14, 0.66, 0.46, 0.17], [-0.13, 0.9, 0.43, 0.2], [-0.12, 1.12, 0.42, 0.19], [-0.12, 1.24, 0.42, 0.1]),
    part([-0.12, 1.36, 0.44, 0.1], [-0.12, 1.45, 0.45, 0.105]),
    part([-0.33, 1.13, 0.42, 0.075], [-0.36, 0.9, 0.52, 0.065], [-0.17, 0.82, 0.68, 0.05]),
    part([0.09, 1.13, 0.4, 0.075], [0.18, 0.92, 0.42, 0.065], [0.32, 0.83, 0.28, 0.05]),
    part([-0.2, 0.62, 0.55, 0.095], [-0.1, 0.6, 0.92, 0.085], [-0.02, 0.32, 1.02, 0.065], [0.03, 0.1, 1.08, 0.05]),
    part([0.04, 0.06, 1.1, 0.05], [0.12, 0.05, 1.26, 0.045]),
    part([-0.05, 0.62, 0.53, 0.095], [0.16, 0.6, 0.82, 0.085], [0.3, 0.32, 0.9, 0.065], [0.4, 0.1, 0.96, 0.05]),
    part([0.42, 0.06, 0.97, 0.05], [0.54, 0.05, 1.08, 0.045]),
  ]);
};
const ring = (r: number, many: number): [number, number][] =>
  Array.from({ length: many }, (_, k) => [
    Math.sin((k / many) * 2 * Math.PI) * r,
    Math.cos((k / many) * 2 * Math.PI) * r + 2.62,
  ]);
/** Plain granite: the knots and pictures cut into the real one are left out. */
const celtic_cross = (fine: boolean): BufferGeometry =>
  joined([
    block([1.5, 0.16, 0.95], [0, 0.08, 0], GRANITE),
    sheet(
      [
        [-0.6, 0.16],
        [0.6, 0.16],
        [0.45, 0.92],
        [-0.45, 0.92],
      ],
      0.62,
      0.31,
      GRANITE,
    ),
    block([0.62, 0.1, 0.36], [0, 0.96, 0], GRANITE),
    sheet(
      [
        [-0.24, 1],
        [0.24, 1],
        [0.17, 2.4],
        [0.17, 3.3],
        [-0.17, 3.3],
        [-0.17, 2.4],
      ],
      0.22,
      0.11,
      GRANITE,
    ),
    block([0.42, 0.12, 0.27], [0, 3.32, 0], GRANITE),
    block([1.24, 0.34, 0.22], [0, 2.62, 0], GRANITE),
    sheet(ring(0.5, fine ? 32 : 14), 0.13, 0.065, GRANITE, PAINT, ring(0.39, fine ? 32 : 14)),
  ]);
const PINK = "#8b6660",
  ROSE = "#815c56",
  CEMENT = "#b7b1a6",
  PALE = "#c3beb4",
  STEPS = 5,
  TREAD = 0.4,
  DECK = 0.85,
  FRONT = -STEPS * TREAD - 0.35;
/** The red gate towards Elgin Street, up five steps, and the passage of concrete frames behind it. */
const rights_arch = (): BufferGeometry =>
  joined([
    ...Array.from({ length: STEPS }, (_, k) => {
      const high = (DECK * (k + 1)) / STEPS;
      return block([4.7, high, TREAD], [0, high / 2, -TREAD * (k + 0.5)], k % 2 ? CEMENT : PALE);
    }),
    block([4.7, DECK + 0.4, 9.6], [0, DECK / 2 - 0.2, -STEPS * TREAD - 4.8], CEMENT),
    ...[-1.21, 1.21].map((x) => block([1.14, 2.95, 0.36], [x, DECK + 1.475, FRONT], PINK)),
    block([2.8, 2.95, 0.36], [0, DECK + 4.425, FRONT], ROSE),
    block([3.1, 2.4, 0.3], [0, DECK + 4.15, FRONT - 0.33], PALE),
    ...[0, 1, 2, 3].flatMap((k) => {
      const z = FRONT - 1.6 - k * 1.9,
        high = 3.3 - k * 0.28;
      return [
        ...[-1.05, 1.05].map((x) => block([0.46, high, 0.5], [x, DECK + high / 2, z], PALE)),
        block([2.9, 0.42, 0.5], [0, DECK + high + 0.21, z], CEMENT),
        ...(k % 2 ? [] : [block([0.9, 0.5, 0.5], [0, DECK + high + 0.67, z], PALE)]),
      ];
    }),
  ]);
const COPPER = "#5f5145",
  BLOCK = 0.6;
type Vec3 = readonly [x: number, y: number, z: number];
interface Dancer {
  at: readonly [x: number, z: number];
  tall: number;
  lean: number;
  hair: boolean;
  legs: readonly [knee: Vec3, foot: Vec3][];
  arms: readonly [elbow: Vec3, hand: Vec3][];
}
const DANCERS: readonly Dancer[] = [
  {
    at: [-0.62, 0.35],
    tall: 0.98,
    lean: 0.03,
    hair: true,
    legs: [
      [
        [-0.03, 0.54, 0.03],
        [-0.1, 0.05, 0],
      ],
      [
        [0.3, 0.8, 0.08],
        [0.56, 0.36, 0.1],
      ],
    ],
    arms: [
      [
        [0.24, 1.26, 0.06],
        [0.52, 1.56, 0.1],
      ],
      [
        [0.2, 1.2, -0.12],
        [0.44, 1.44, -0.18],
      ],
    ],
  },
  {
    at: [0.45, 0.45],
    tall: 1,
    lean: -0.02,
    hair: false,
    legs: [
      [
        [-0.09, 0.54, 0.05],
        [-0.13, 0.05, 0],
      ],
      [
        [0.15, 0.54, -0.02],
        [0.3, 0.05, 0.05],
      ],
    ],
    arms: [
      [
        [-0.3, 1.25, 0.05],
        [-0.56, 1.53, 0],
      ],
      [
        [0.2, 1.84, -0.05],
        [0.12, 2.3, -0.1],
      ],
    ],
  },
  {
    at: [0.42, -0.5],
    tall: 0.97,
    lean: -0.05,
    hair: true,
    legs: [
      [
        [-0.1, 0.54, 0.08],
        [-0.05, 0.05, 0],
      ],
      [
        [0.16, 0.54, 0],
        [0.32, 0.05, -0.05],
      ],
    ],
    arms: [
      [
        [-0.36, 1.24, 0],
        [-0.66, 1.03, -0.02],
      ],
      [
        [0.24, 1.72, 0.1],
        [0.2, 2.08, 0.28],
      ],
    ],
  },
  {
    at: [-0.6, -0.5],
    tall: 0.66,
    lean: 0.02,
    hair: false,
    legs: [
      [
        [-0.1, 0.54, 0.04],
        [-0.12, 0.05, 0],
      ],
      [
        [0.16, 0.56, 0.05],
        [0.26, 0.05, 0],
      ],
    ],
    arms: [
      [
        [0.3, 1.36, 0],
        [0.58, 1.52, 0],
      ],
      [
        [-0.1, 1.64, 0.25],
        [0.02, 1.94, 0.45],
      ],
    ],
  },
];
/** Somebody long and thin who dances. */
const dancer = ({ at: [x, z], tall, lean, hair, legs, arms }: Dancer, fine: boolean): BufferGeometry[] => {
  const made = (near: boolean, beads: readonly Bead[]) =>
      limb(
        beads.map(([a, b, c, r]): Bead => [x + (a + lean * b * b) * tall, BLOCK + b * tall, z + c * tall, r * tall]),
        COPPER,
        near,
        PAINT,
        8,
      ),
    part = (...beads: Bead[]) => made(fine, beads),
    small = (...beads: Bead[]) => made(false, beads);
  return [
    part([-0.01, 1.0, 0, 0.1], [0.01, 1.18, 0, 0.075], [0, 1.4, 0, 0.115], [0, 1.52, 0, 0.08]),
    small([0, 1.56, 0, 0.042], [0, 1.68, 0, 0.04]),
    part([0, 1.75, 0.01, 0.085], [0, 1.84, 0, 0.1]),
    ...(hair ? [small([-0.03, 1.86, -0.05, 0.085], [-0.07, 1.7, -0.1, 0.06], [-0.08, 1.58, -0.12, 0.03])] : []),
    ...legs.flatMap(([knee, foot], k) => [
      part([(k ? 1 : -1) * 0.06, 1.0, 0, 0.088], [...knee, 0.055], [...foot, 0.036]),
      small([...foot, 0.036], [foot[0] + 0.04, foot[1] - 0.012, foot[2] + 0.15, 0.028]),
    ]),
    ...arms.map(([elbow, hand]) =>
      part([Math.sign(elbow[0]) * 0.12, 1.45, 0, 0.05], [...elbow, 0.036], [...hand, 0.028]),
    ),
  ];
};
const joy = (fine: boolean): BufferGeometry =>
  joined([block([2.1, BLOCK, 1.95], [0, BLOCK / 2, 0], "#aba394"), ...DANCERS.flatMap((one) => dancer(one, fine))]);
export const downtown = { stanley_bowl, sparks_bear, peterson, celtic_cross, rights_arch, joy };

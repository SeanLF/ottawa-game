import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { loft, lots, Piece, pick, rod, slab, soft } from "./shape-helpers.ts";

type Roll = () => number;
type Ring = Parameters<typeof loft>[0][number];

const Q = Math.PI / 2,
  DARK = "#2e2925",
  WHITE = "#f1ede5",
  CREAM = "#e4dccd",
  INK = "#3a3733";
const CLOTH = [
  "#26344a",
  "#d9cfbc",
  "#6a7050",
  "#a5583a",
  "#efeae0",
  "#4a4a4c",
  "#5d7893",
  "#c79a4b",
  "#7d3b3d",
  "#a9b3a4",
  "#8a6e58",
  "#dba99a",
];
const PACKS = [
  "#c8553d",
  "#e8b04b",
  "#3d6b7d",
  "#6f8f5b",
  "#efe6d3",
  "#7b4b73",
  "#2f4858",
  "#d98e73",
  "#f2d9a0",
  "#a83f39",
];
const PALE = ["#f4efe7", "#e9cfc4", "#d8b9a8", "#c9d3c8", "#b7828a", "#3b3634", "#d9b26f", "#c5cbd6"];
const BOOKS = [
  "#7a2e2a",
  "#23415a",
  "#d8c49a",
  "#3f5a45",
  "#c9723c",
  "#efe8da",
  "#5a4361",
  "#93a5a8",
  "#1f2326",
  "#b8963f",
];

const cutlets: Record<string, [number, number]> = {
  shirt: [0.72, 0.6],
  knit: [0.66, 0.58],
  jacket: [0.8, 0.62],
  coat: [1.05, 0.64],
  dress: [1.12, 0],
};
const garment = (p: Piece, kind: string, colour: string, at: number[], dice: Roll, sides = 8): void => {
  const [long, arm] = cutlets[kind],
    thick = kind === "coat" || kind === "jacket" ? 0.03 : 0.022,
    wave = (i: number, s: number) => (i < 2 ? 1 : 1 + ((s % 2) * 2 - 1) * 0.07 * i),
    turn = [0, (dice() - 0.5) * 0.22, 0],
    flare = kind === "dress" ? 0.27 : 0.235;
  const g = new Piece();
  g.add(
    "paint",
    loft(
      [
        [-0.03, 0.02, 0.06],
        [-0.085, thick, 0.2],
        [-0.24, thick * 1.15, 0.215],
        [-long * 0.55, thick, kind === "dress" ? 0.17 : 0.215],
        [-long, thick * 1.3, flare],
      ],
      sides,
      { shut: "last", wave },
    ),
    colour,
  );
  if (arm)
    for (const s of [-1, 1])
      g.add(
        "paint",
        loft(
          [
            [-0.075, 0.022, 0.04, 0, s * 0.185],
            [-0.3, 0.03, 0.045, 0, s * 0.245],
            [-arm, 0.024, 0.036, 0.004, s * 0.262],
          ],
          5,
          { shut: "last" },
        ),
        colour,
      );
  g.add("paint", rod([0, -0.04, 0], [0, 0.05, 0], 0.004, 3), DARK);
  p.join(g, at, turn);
};
const hang = (
  p: Piece,
  from: number,
  to: number,
  y: number,
  kinds: string[],
  colours: string[],
  step: number,
  dice: Roll,
  sides: number,
): void => {
  let k = 0,
    colour = 0,
    left = 0;
  for (let x = from; x <= to; x += step * (0.85 + dice() * 0.3)) {
    if (!left--) {
      colour++;
      left = Math.floor(dice() * 3);
    }
    garment(p, kinds[k++ % kinds.length], colours[colour % colours.length], [x, y, (dice() - 0.5) * 0.03], dice, sides);
  }
};
const folded = (w: number, h: number, d: number) =>
  loft(
    [
      [-w / 2, h * 0.56, d / 2],
      [w / 2, h * 0.56, d / 2],
    ],
    6,
    { start: Math.PI / 6 },
  ).rotateZ(-Q);
export const stack = (
  p: Piece,
  x: number,
  y: number,
  z: number,
  colours: string[],
  many: number,
  dice: Roll,
  [w, h, d]: number[] = [0.26, 0.036, 0.31],
): void => {
  for (let i = 0; i < many; i++)
    p.add(
      "paint",
      folded(w - dice() * 0.012, h, d - dice() * 0.012),
      pick(dice, colours),
      [x + (dice() - 0.5) * 0.012, y + h * (i + 0.5), z],
      [0, (dice() - 0.5) * 0.05, 0],
    );
};
const carton = (
  p: Piece,
  x: number,
  y: number,
  z: number,
  [w, h, d]: number[],
  colour: string,
  label: string,
  open = "YZ",
): void => {
  p.add("paint", slab(w, h, d, open), colour, [x, y + h / 2, z]);
  if (label) p.add("paint", new THREE.PlaneGeometry(w * 0.72, h * 0.34), label, [x, y + h * 0.6, z + d / 2 + 0.0015]);
};
const bottle = (
  p: Piece,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  colour: string,
  cap: string,
  sides = 6,
): void => {
  p.add(
    "paint",
    loft(
      [
        [0, r],
        [h * 0.68, r],
        [h * 0.8, r * 0.42],
      ],
      sides,
      { shut: "none" },
    ),
    colour,
    [x, y, z],
  );
  p.add(
    "paint",
    loft(
      [
        [h * 0.8, r * 0.46],
        [h, r * 0.46],
      ],
      5,
      { shut: "last" },
    ),
    cap,
    [x, y, z],
  );
};
export const jar = (
  p: Piece,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  colour: string,
  cap: string,
): void => {
  p.add(
    "paint",
    loft(
      [
        [0, r],
        [h * 0.72, r],
      ],
      7,
      { shut: "none" },
    ),
    colour,
    [x, y, z],
  );
  p.add(
    "paint",
    loft(
      [
        [h * 0.72, r * 1.04],
        [h, r * 1.04],
      ],
      7,
      { shut: "last" },
    ),
    cap,
    [x, y, z],
  );
};
const shoe = (p: Piece, x: number, y: number, z: number, colour: string, sole: string, turn = 0, side = 1): void => {
  const g = new Piece(),
    flat = { start: Math.PI / 6 };
  g.add(
    "paint",
    loft(
      [
        [-0.132, 0.022, 0.03, 0, -0.046],
        [-0.11, 0.036, 0.05, 0, -0.06],
        [-0.05, 0.038, 0.05, 0, -0.06],
        [0.025, 0.043, 0.035, side * 0.003, -0.047],
        [0.09, 0.046, 0.024, side * 0.006, -0.037],
        [0.13, 0.026, 0.014, side * 0.005, -0.029],
      ],
      6,
      flat,
    ).rotateX(Q),
    colour,
  );
  g.add(
    "paint",
    loft(
      [
        [0, 0.049, 0.143],
        [0.021, 0.051, 0.146],
      ],
      7,
      { shut: "last" },
    ),
    sole,
    [side * 0.003, 0, 0],
  );
  g.add(
    "paint",
    loft(
      [
        [0, 0.024, 0.04],
        [0.0005, 0.024, 0.04],
      ],
      6,
      { shut: "last", ...flat },
    ),
    "#2a2522",
    [0, 0.105, -0.08],
  );
  p.join(g, [x, y, z], [0, turn, 0]);
};
export const goods = (
  p: Piece,
  from: number,
  to: number,
  y: number,
  z: number,
  high: number,
  dice: Roll,
  colours: string[],
  open?: string,
): void => {
  for (let x = from; x < to; ) {
    const kind = Math.floor(dice() * 3),
      w = 0.09 + dice() * 0.07,
      h = high * (0.6 + dice() * 0.38),
      c = pick(dice, colours),
      label = pick(dice, [WHITE, "#f6e3b4", INK]),
      many = 2 + Math.floor(dice() * 2);
    for (let i = 0; i < many && x + w <= to + 0.02; i++, x += w + 0.008) {
      if (kind === 2) jar(p, x + w / 2, y, z - w * 0.1, w * 0.44, h * 0.8, c, label);
      else carton(p, x + w / 2, y, z - 0.05, [w, h, 0.1], c, label, open);
    }
    x += 0.02;
  }
};

export const bay = (
  levels: number[],
  {
    w = 1.2,
    h = 2.2,
    d = 0.38,
    back = CREAM,
    frame = "wood",
    tint = "#ffffff",
    plinth = 0.1,
  }: { w?: number; h?: number; d?: number; back?: string; frame?: string; tint?: string; plinth?: number } = {},
): Piece => {
  const p = new Piece(),
    skin = frame,
    t = 0.03;
  for (const s of [-1, 1]) p.add(skin, slab(t, h, d, "Y"), tint, [s * (w / 2 - t / 2), h / 2, 0]);
  p.add(skin, slab(w - t * 2, t, d, "xX"), tint, [0, h - t / 2, 0]);
  p.add("paint", slab(w, h, 0.012, "xXYyZ"), back, [0, h / 2, -d / 2 + 0.006]);
  p.add("paint", slab(w - t * 2, plinth, 0.012, "xXYyZ"), DARK, [0, plinth / 2, d / 2 - 0.03]);
  for (const y of levels) p.add(skin, slab(w - t * 2, 0.026, d - 0.02, "xXZ"), tint, [0, y - 0.013, 0.01]);
  return p;
};
export const legs = (p: Piece, w: number, d: number, h: number, r = 0.022, colour = DARK, sides = 6): void => {
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      p.add(
        "paint",
        rod([((x * w) / 2) * 0.94, 0, ((z * d) / 2) * 0.94], [((x * w) / 2) * 0.9, h, ((z * d) / 2) * 0.86], r, sides),
        colour,
      );
};

const rail = (kinds: string[], colours: string[], seed: number, step = 0.098, tall = 1.5): Piece => {
  const p = new Piece(),
    dice = lots(seed),
    w = 1.3;
  for (const s of [-1, 1]) {
    p.add("paint", rod([(s * w) / 2, 0.02, 0], [(s * w) / 2, tall, 0], 0.014), DARK);
    p.add("wood", soft(0.06, 0.035, 0.52, 0.008), "#ffffff", [(s * w) / 2, 0.02, 0]);
  }
  p.add("paint", rod([-w / 2 - 0.02, tall, 0], [w / 2 + 0.02, tall, 0], 0.014, 6, "both"), DARK);
  p.add("wood", slab(w - 0.02, 0.022, 0.34), "#ffffff", [0, 0.16, 0]);
  hang(p, -w / 2 + 0.09, w / 2 - 0.08, tall - 0.035, kinds, colours, step, dice, 7);
  return p;
};

interface Person {
  coat: string;
  trousers: string;
  shoes: string;
  long: boolean;
  trim: string;
  skin?: string;
}
const person = (p: Piece, { coat, trousers, shoes, long, trim, skin = "#e9dfd0" }: Person): Piece => {
  p.add(
    "paint",
    loft(
      [
        [1.565, 0.028, 0.034, 0, 0.014],
        [1.6, 0.056, 0.068, 0, 0.018],
        [1.665, 0.073, 0.09, 0, 0.012],
        [1.735, 0.074, 0.093, 0, 0.002],
        [1.785, 0.056, 0.072, 0, -0.004],
        [1.812, 0.024, 0.032, 0, -0.006],
      ],
      10,
    ),
    skin,
  );
  p.add(
    "paint",
    loft(
      [
        [1.44, 0.06, 0.056, 0, -0.008],
        [1.6, 0.046, 0.05, 0, 0.002],
      ],
      8,
      { shut: "none" },
    ),
    skin,
  );
  const hem: Ring[] = long
    ? [
        [0.98, 0.178, 0.12],
        [0.8, 0.202, 0.144],
        [0.56, 0.235, 0.172],
      ]
    : [
        [1.0, 0.172, 0.118],
        [0.9, 0.184, 0.13],
        [0.84, 0.18, 0.13],
      ];
  p.add(
    "paint",
    loft(
      [
        [1.512, 0.06, 0.06, 0, -0.006],
        [1.485, 0.1, 0.07, 0, -0.008],
        [1.452, 0.158, 0.084, 0, -0.004],
        [1.39, 0.172, 0.104, 0, 0.004],
        [1.3, 0.174, 0.118, 0, 0.008],
        [1.2, 0.16, 0.112, 0, 0.004],
        [1.08, 0.15, 0.102],
        ...hem,
      ],
      12,
    ),
    coat,
  );
  p.add(
    "paint",
    loft(
      [
        [1.495, 0.078, 0.074, 0, 0],
        [1.548, 0.062, 0.064, 0, 0.004],
      ],
      10,
      { shut: "none" },
    ),
    trim,
  );
  p.add(
    "paint",
    loft(
      long
        ? [
            [1.15, 0.163, 0.114, 0, 0.002],
            [1.1, 0.158, 0.11, 0, 0.001],
          ]
        : [
            [0.875, 0.189, 0.136],
            [0.835, 0.184, 0.133],
          ],
      12,
      { shut: "none" },
    ),
    trim,
  );
  if (long)
    p.add("paint", slab(0.045, 0.055, 0.012), "#d9b26f", [0, 1.125, 0.117]).add(
      "paint",
      slab(0.008, 0.46, 0.006),
      trim,
      [0.02, 0.86, 0.137],
      [-0.13, 0, 0],
    );
  for (const s of [-1, 1]) {
    p.add(
      "paint",
      loft(
        [
          [1.468, 0.03, 0.05, s * 0.13, -0.004],
          [1.44, 0.05, 0.062, s * 0.165],
          [1.37, 0.053, 0.062, s * 0.193],
          [1.16, 0.044, 0.05, s * 0.236, -0.018],
          [0.9, 0.036, 0.04, s * 0.256, 0.042],
        ],
        8,
      ),
      coat,
    );
    p.add(
      "paint",
      loft(
        [
          [0.905, 0.02, 0.026, s * 0.256, 0.044],
          [0.84, 0.022, 0.038, s * 0.256, 0.056],
          [0.74, 0.011, 0.022, s * 0.25, 0.074],
        ],
        6,
      ),
      skin,
    );
    p.add(
      "paint",
      loft(
        [
          [long ? 0.62 : 0.9, 0.082, 0.092, s * 0.083],
          [0.5, 0.068, 0.076, s * 0.092, 0.006],
          [0.085, 0.055, 0.066, s * 0.1, -0.02],
        ],
        8,
      ),
      trousers,
    );
    shoe(p, s * 0.105, 0.018, 0.04, shoes, "#cbb79a", s * 0.12, s);
  }
  p.add(
    "wood",
    loft(
      [
        [0, 0.25],
        [0.018, 0.25],
      ],
      20,
      { shut: "last" },
    ),
  );
  return p;
};

export const chair = (colour: string): Piece => {
  const p = new Piece();
  p.add("wood", soft(0.42, 0.022, 0.41, 0.01), colour, [0, 0.45, 0]);
  p.add("wood", soft(0.4, 0.2, 0.02, 0.009), colour, [0, 0.71, -0.215], [-0.16, 0, 0]);
  for (const x of [-1, 1]) {
    p.add("paint", rod([x * 0.18, 0, 0.18], [x * 0.16, 0.44, 0.15], 0.012, 4), DARK);
    p.add("paint", rod([x * 0.19, 0, -0.22], [x * 0.17, 0.46, -0.17], 0.012, 4), DARK);
    p.add("paint", rod([x * 0.17, 0.46, -0.17], [x * 0.17, 0.76, -0.235], 0.011, 4), DARK);
  }
  return p;
};
export const screen = (
  p: Piece,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  turn = 0,
  tilt = -0.18,
  light = "#dfe9ee",
): void => {
  const g = new Piece();
  g.add("paint", slab(w, h, 0.018), "#23211f");
  g.add("paint", new THREE.PlaneGeometry(w * 0.93, h * 0.9), light, [0, 0, 0.0102]);
  p.join(g, [x, y, z], [tilt, turn, 0]);
};
export const cushion = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 1, r);
export const leaf = (long: number, wide: number): THREE.BufferGeometry => {
  const rows = [
      [0, 0.12, 0],
      [0.32, 1, 0.1],
      [0.7, 0.82, 0.05],
      [1, 0, -0.16],
    ],
    spots: number[] = [],
    index: number[] = [];
  for (const [t, w, y] of rows)
    spots.push(
      (-w * wide) / 2,
      y * long + w * wide * 0.12,
      t * long,
      0,
      y * long,
      t * long,
      (w * wide) / 2,
      y * long + w * wide * 0.12,
      t * long,
    );
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 2; k++) {
      const a = i * 3 + k;
      index.push(a, a + 3, a + 1);
      if (i < 2) index.push(a + 1, a + 3, a + 4);
      else index.push(a + 1, a + 3, a + 4);
    }
  const g = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
    .setIndex(index);
  g.computeVertexNormals();
  return g;
};

export const pieces = {
  rail: {
    against: "middle",
    for: ["clothes", "big"],
    make: () =>
      rail(["knit", "shirt", "shirt", "jacket"], ["#26344a", "#d9cfbc", "#efeae0", "#6a7050", "#5d7893", "#a5583a"], 3),
  },
  rail_coats: {
    against: "middle",
    for: ["clothes", "big"],
    make: () =>
      rail(
        ["coat", "dress", "coat", "dress"],
        ["#8a6e58", "#4a4a4c", "#7d3b3d", "#d9cfbc", "#26344a", "#c79a4b"],
        8,
        0.092,
        1.62,
      ),
  },
  folded: {
    against: "middle",
    for: ["clothes", "big"],
    make: () => {
      const p = new Piece(),
        dice = lots(5);
      p.add("wood", soft(1.5, 0.045, 0.86, 0.01), "#ffffff", [0, 0.78, 0]).add(
        "wood",
        soft(1.36, 0.035, 0.74, 0.01),
        "#ffffff",
        [0, 0.26, 0],
      );
      legs(p, 1.46, 0.82, 0.76, 0.026);
      for (const z of [-0.2, 0.2])
        for (let i = 0; i < 4; i++)
          stack(
            p,
            -0.51 + i * 0.34,
            0.803,
            z,
            [CLOTH[(i * 5 + (z > 0 ? 2 : 0)) % 12]],
            3 + Math.floor(dice() * 4),
            dice,
            [0.27, 0.034, 0.33],
          );
      for (let i = 0; i < 4; i++)
        stack(p, -0.48 + i * 0.32, 0.278, 0.1, [CLOTH[(i * 3 + 1) % 12]], 4, dice, [0.27, 0.05, 0.36]);
      return p;
    },
  },
  shelf_clothes: {
    against: "wall",
    for: ["clothes", "big", "sport"],
    make: () => {
      const p = bay([1.32, 1.6, 1.88], { d: 0.44 }),
        dice = lots(12);
      [1.32, 1.6, 1.88].forEach((y, i) => {
        for (let k = 0; k < 4; k++)
          stack(
            p,
            -0.42 + k * 0.28,
            y,
            0.03,
            [CLOTH[(i * 4 + k * 7) % 12]],
            2 + Math.floor(dice() * 2),
            dice,
            [0.24, 0.05, 0.34],
          );
      });
      p.add("paint", rod([-0.57, 1.22, 0.02], [0.57, 1.22, 0.02], 0.012), DARK);
      hang(p, -0.5, 0.52, 1.18, ["shirt", "knit"], ["#efeae0", "#5d7893", "#26344a", "#a9b3a4"], 0.15, dice, 6);
      return p;
    },
  },
  gondola: {
    against: "middle",
    for: ["market", "health", "beauty", "big"],
    make: () => {
      const p = new Piece(),
        dice = lots(21),
        w = 1.2;
      p.add("paint", slab(w, 1.42, 0.04, "Y"), CREAM, [0, 0.71, 0])
        .add("paint", slab(w, 0.1, 0.78, "Y"), DARK, [0, 0.05, 0])
        .add("wood", soft(w + 0.02, 0.04, 0.14, 0.01), "#ffffff", [0, 1.43, 0]);
      for (const side of [0, Math.PI]) {
        const half = new Piece();
        [
          [0.12, 0.4, 0.3],
          [0.5, 0.32, 0.27],
          [0.84, 0.28, 0.24],
          [1.15, 0.24, 0.2],
        ].forEach(([y, d, h]) => {
          half
            .add("wood", slab(w, 0.022, d, "Z"), "#ffffff", [0, y - 0.011, d / 2])
            .add("paint", slab(w, 0.035, 0.008, "ZYxX"), WHITE, [0, y - 0.014, d + 0.004]);
          goods(half, -w / 2 + 0.02, w / 2 - 0.02, y, d - 0.03, h, dice, PACKS);
        });
        p.join(half, [0, 0, 0], [0, side, 0]);
      }
      return p;
    },
  },
  shelf_goods: {
    against: "wall",
    for: ["market", "health", "food", "service"],
    make: () => {
      const ys = [0.13, 0.5, 0.85, 1.18, 1.5, 1.82],
        p = bay(ys),
        dice = lots(33);
      ys.forEach((y) => goods(p, -0.56, 0.56, y, 0.17, 0.27, dice, PACKS));
      return p;
    },
  },
  shelf_beauty: {
    against: "wall",
    for: ["beauty", "health"],
    make: () => {
      const ys = [0.5, 0.82, 1.1, 1.38, 1.66, 1.92],
        p = bay(ys, { d: 0.32, back: "#f6e9e0", frame: "paint", tint: "#f4efe8" }),
        dice = lots(44);
      p.add("wood", slab(1.14, 0.36, 0.02, "ZxXY"), "#ffffff", [0, 0.28, 0.14]);
      ys.forEach((y, i) => {
        for (let x = -0.52; x < 0.52; ) {
          const kind = Math.floor(dice() * 3),
            c = pick(dice, PALE),
            cap = pick(dice, ["#d9b26f", "#2e2925", "#f7f3ec"]),
            many = 3;
          for (let k = 0; k < many && x < 0.54; k++) {
            if (kind === 0) bottle(p, x, y, 0.07, 0.03, 0.2, c, cap, 5);
            else if (kind === 1) carton(p, x, y, 0.07, [0.064, 0.17, 0.055], c, cap);
            else
              p.add(
                "paint",
                loft(
                  [
                    [0, 0.035],
                    [0.07, 0.035],
                  ],
                  6,
                  { shut: "last" },
                ),
                c,
                [x, y, 0.07],
              );
            x += 0.08;
          }
          x += 0.075;
        }
      });
      return p;
    },
  },
  shelf_shoes: {
    against: "wall",
    for: ["clothes", "sport", "big"],
    make: () => {
      const ys = [0.56, 0.98, 1.4, 1.8],
        p = bay([0.3, ...ys], { d: 0.36, back: "#efe8dc" }),
        dice = lots(55),
        tones = ["#efeae0", "#26344a", "#a5583a", "#3a3733", "#8a6e58", "#6a7050", "#c9c1b4", "#7d3b3d"];
      ys.forEach((y, i) => {
        for (let k = 0; k < 3; k++)
          shoe(
            p,
            -0.37 + k * 0.37,
            y,
            0.04,
            tones[(i * 3 + k * 5) % 8],
            pick(dice, [WHITE, WHITE, "#c9a06a"]),
            1.15,
            1,
          );
      });
      for (let k = 0; k < 6; k++)
        carton(
          p,
          -0.46 + k * 0.184,
          0.1,
          0.03,
          [0.175, 0.16, 0.28],
          pick(dice, ["#e4dccd", "#c8a77c", "#3d4a55"]),
          WHITE,
        );
      return p;
    },
  },
  shelf_books: {
    against: "wall",
    for: ["home", "service", "big"],
    make: () => {
      const ys = [0.12, 0.47, 0.82, 1.17, 1.52, 1.87],
        p = bay(ys, { d: 0.3, back: "#b99a72" }),
        dice = lots(66);
      ys.forEach((y, i) => {
        for (let x = -0.555; x < 0.5; ) {
          if (dice() < 0.09 && x < 0.34) {
            const w = 0.15;
            p.add(
              "paint",
              slab(w, 0.23, 0.02, "YZ"),
              pick(dice, BOOKS),
              [x + w / 2 + 0.02, y + 0.113, 0.07],
              [-0.16, 0, 0],
            );
            x += w + 0.05;
            continue;
          }
          const c = pick(dice, BOOKS),
            t = 0.022 + dice() * 0.03,
            h = 0.19 + dice() * 0.09,
            d = 0.16 + dice() * 0.05;
          p.add("paint", slab(t, h, d, "YZ"), c, [x + t / 2, y + h / 2, 0.11 - d / 2 + dice() * 0.012]);
          x += t + 0.0015;
        }
      });
      return p;
    },
  },
  shelf_home: {
    against: "wall",
    for: ["home", "big"],
    make: () => {
      const ys = [0.12, 0.56, 0.98, 1.38, 1.78],
        p = bay(ys, { d: 0.4, back: "#e9dfcf" }),
        tones = ["#a5583a", "#efeae0", "#6a7050", "#c79a4b", "#3d5566", "#d8b9a8"],
        dice = lots(77);
      const vase = (x: number, y: number, r: number, h: number, c: string, s = 9) =>
        p.add(
          "paint",
          loft(
            [
              [0, r * 0.6],
              [h * 0.3, r],
              [h * 0.62, r * 0.8],
              [h * 0.82, r * 0.36],
              [h, r * 0.48],
            ],
            s,
            { shut: "last" },
          ),
          c,
          [x, y, 0.03],
        );
      vase(-0.4, ys[4], 0.075, 0.27, tones[0]);
      vase(-0.2, ys[4], 0.055, 0.19, tones[1]);
      vase(0.3, ys[4], 0.085, 0.3, tones[4]);
      const lamp = (x: number, y: number, c: string) => {
        p.add(
          "paint",
          loft(
            [
              [0, 0.055],
              [0.05, 0.07],
              [0.14, 0.03],
              [0.17, 0.012],
            ],
            9,
            { shut: "none" },
          ),
          c,
          [x, y, 0.03],
        ).add(
          "paint",
          loft(
            [
              [0.165, 0.1],
              [0.32, 0.07],
            ],
            12,
            { shut: "last" },
          ),
          "#f7ecd4",
          [x, y, 0.03],
        );
      };
      lamp(-0.36, ys[3], tones[5]);
      lamp(0.02, ys[3], tones[2]);
      vase(0.36, ys[3], 0.07, 0.2, tones[3]);
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 4; i++)
          p.add(
            "paint",
            loft(
              [
                [0, 0.045],
                [0.032, 0.085],
              ],
              9,
              { shut: i === 3 ? "last" : "none" },
            ),
            tones[(k * 2 + 1) % 6],
            [-0.42 + k * 0.28, ys[2] + i * 0.022, 0.05],
          );
      for (let k = 0; k < 3; k++)
        p.add(
          "paint",
          cushion(0.34, 0.34, 0.12, 0.055),
          [tones[2], tones[3], tones[0]][k],
          [-0.38 + k * 0.38, ys[1] + 0.175, 0.03],
          [-0.2, 0, 0],
        );
      for (let k = 0; k < 3; k++)
        stack(p, -0.38 + k * 0.38, ys[0], 0.02, [["#efeae0", "#a9b3a4", "#d8b9a8"][k]], 5, dice, [0.32, 0.055, 0.32]);
      return p;
    },
  },
  glass_counter: {
    against: "middle",
    for: ["beauty", "tech", "service", "big"],
    make: () => {
      const p = new Piece(),
        dice = lots(88),
        w = 1.3,
        d = 0.55;
      p.add("wood", soft(w, 0.5, d, 0.01), "#ffffff", [0, 0.31, 0]).add(
        "paint",
        slab(w - 0.08, 0.06, d - 0.08, "yY"),
        DARK,
        [0, 0.03, 0],
      );
      p.add("paint", slab(w - 0.03, 0.012, d - 0.03, "Y"), "#f3e9dc", [0, 0.568, 0]).add(
        "wood",
        soft(w, 0.035, d, 0.008),
        "#ffffff",
        [0, 1.005, 0],
      );
      p.add("glass", slab(w - 0.02, 0.42, d - 0.02, "yY"), "#ffffff", [0, 0.775, 0]).add(
        "glass",
        slab(w - 0.05, 0.008, d - 0.12),
        "#ffffff",
        [0, 0.78, 0],
      );
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          p.add("paint", slab(0.018, 0.43, 0.018, "yY"), DARK, [x * (w / 2 - 0.01), 0.775, z * (d / 2 - 0.01)]);
      for (const [y, many] of [
        [0.574, 6],
        [0.784, 6],
      ])
        for (let k = 0; k < many; k++) {
          const x = -0.52 + k * 0.208;
          p.add(
            "paint",
            soft(0.13, 0.03, 0.16, 0.01),
            ["#efe6da", "#5b4a44", "#b7828a"][k % 3],
            [x, y + 0.016, 0.06],
            [0.12, 0, 0],
          );
          p.add(
            "paint",
            loft(
              [
                [0, 0.026],
                [0.05 + dice() * 0.03, 0.018],
              ],
              7,
              { shut: "last" },
            ),
            pick(dice, ["#d9b26f", "#c9ced2", "#d9b26f", "#8c5a3c"]),
            [x, y + 0.03, 0.06],
          );
        }
      return p;
    },
  },
  till: {
    against: "middle",
    for: ["clothes", "food", "market", "beauty", "health", "tech", "home", "sport", "big", "service"],
    make: () => {
      const p = new Piece(),
        w = 1.7,
        d = 0.66;
      for (let k = 0; k < 17; k++)
        p.add("wood", slab(0.086, 0.84, 0.02, "YZy"), "#ffffff", [-w / 2 + 0.05 + k * 0.1, 0.5, d / 2 - 0.025]);
      p.add("paint", slab(w - 0.02, 0.86, d - 0.06, "Yy"), "#4a3c30", [0, 0.49, -0.01])
        .add("paint", slab(w - 0.1, 0.07, d - 0.12, "yY"), DARK, [0, 0.035, 0])
        .add("paint", soft(w + 0.04, 0.045, d + 0.03, 0.012), WHITE, [0, 0.945, 0]);
      screen(p, 0.4, 1.17, -0.06, 0.34, 0.24, Math.PI);
      p.add("paint", rod([0.4, 0.96, -0.06], [0.4, 1.12, -0.05], 0.018), DARK).add(
        "paint",
        soft(0.2, 0.014, 0.18, 0.006),
        DARK,
        [0.4, 0.974, -0.06],
      );
      p.add("paint", soft(0.085, 0.03, 0.16, 0.008), "#2c2a28", [0.1, 0.995, 0.17], [0.35, 0, 0]).add(
        "paint",
        new THREE.PlaneGeometry(0.066, 0.05),
        "#cfe2e6",
        [0.1, 1.024, 0.132],
        [-Q + 0.35, 0, 0],
      );
      const bag = (x: number, z: number, bw: number, bh: number, c: string, turn: number) => {
        const g = new Piece();
        g.add("paint", slab(bw, bh, bw * 0.42, "Y"), c, [0, bh / 2, 0]);
        for (const s of [-1, 1])
          g.add("paint", new THREE.TorusGeometry(bw * 0.17, 0.004, 3, 6, Math.PI), DARK, [0, bh, s * bw * 0.2]);
        p.join(g, [x, 0.968, z], [0, turn, 0]);
      };
      bag(-0.5, 0.02, 0.26, 0.32, "#c8a77c", 0.25);
      bag(-0.22, -0.08, 0.18, 0.22, "#efe6da", -0.3);
      return p;
    },
  },
  mannequin_coat: {
    against: "front",
    for: ["clothes", "big", "sport"],
    make: () =>
      person(new Piece(), { coat: "#a9815a", trousers: "#2c3442", shoes: "#efeae0", trim: "#6f5138", long: true }),
  },
  mannequin_knit: {
    against: "front",
    for: ["clothes", "big", "sport"],
    make: () =>
      person(new Piece(), { coat: "#5f6b52", trousers: "#d3c7b1", shoes: "#7a4a30", trim: "#4d5843", long: false }),
  },
  cosmetics: {
    against: "middle",
    for: ["beauty", "big"],
    make: () => {
      const p = new Piece(),
        dice = lots(101),
        w = 1.1;
      p.add("paint", soft(w, 0.78, 0.5, 0.015), "#f4efe8", [0, 0.43, 0])
        .add("paint", slab(w - 0.08, 0.06, 0.42, "yY"), DARK, [0, 0.03, 0])
        .add("wood", soft(w + 0.03, 0.03, 0.53, 0.01), "#ffffff", [0, 0.835, 0]);
      p.add("paint", slab(w, 0.62, 0.05, "Y"), "#f1d9cd", [0, 1.16, -0.21])
        .add("wood", soft(w + 0.03, 0.03, 0.08, 0.01), "#ffffff", [0, 1.48, -0.21])
        .add(
          "paint",
          loft(
            [
              [0, 0.17],
              [0.012, 0.17],
            ],
            20,
            { shut: "last" },
          ).rotateX(Q),
          "#dfe8ea",
          [0.27, 1.19, -0.186],
        )
        .add("paint", new THREE.TorusGeometry(0.172, 0.01, 4, 20), "#d9b26f", [0.27, 1.19, -0.178]);
      for (let t = 0; t < 3; t++) {
        p.add("paint", slab(w * 0.94, 0.05 * (3 - t), 0.11, "YZ"), "#fbf7f1", [
          0,
          0.85 + 0.025 * (3 - t),
          -0.13 + t * 0.12,
        ]);
        for (let k = 0; k < 13; k++) {
          const x = -0.47 + k * 0.078,
            y = 0.85 + 0.05 * (3 - t),
            z = -0.13 + t * 0.12,
            c = PALE[(Math.floor(k / 3) + t * 3) % 8];
          if (t === 0 && Math.abs(x - 0.27) > 0.2) bottle(p, x, y, z, 0.02, 0.13, c, "#d9b26f", 5);
          else if (t === 1)
            p.add(
              "paint",
              loft(
                [
                  [0, 0.012],
                  [0.07, 0.012],
                ],
                5,
                { shut: "last" },
              ),
              ["#8f2f3a", "#b7828a", "#c8553d", "#7b4b5b"][k % 4],
              [x, y, z],
            );
          else if (t === 2)
            p.add(
              "paint",
              loft(
                [
                  [0, 0.028],
                  [0.014, 0.028],
                ],
                7,
                { shut: "last" },
              ),
              pick(dice, ["#d8b9a8", "#e9cfc4", "#a87562", "#c99a86"]),
              [x, y, z],
            );
        }
      }
      return p;
    },
  },
  phones: {
    against: "middle",
    for: ["tech", "big"],
    make: () => {
      const p = new Piece(),
        w = 2.1,
        d = 0.95;
      p.add("wood", soft(w, 0.075, d, 0.014), "#ffffff", [0, 0.88, 0]);
      for (const s of [-1, 1])
        p.add("wood", soft(0.09, 0.845, d - 0.08, 0.012), "#ffffff", [s * (w / 2 - 0.14), 0.4225, 0]);
      const lights = ["#8fb6cf", "#e6b89c", "#a9c4a0", "#c7b5d6"];
      for (const s of [0, Math.PI]) {
        const half = new Piece();
        for (let k = 0; k < 4; k++) {
          const x = -0.75 + k * 0.5;
          if (k === 1) {
            half
              .add("paint", slab(0.31, 0.012, 0.21, "Y"), "#c9ccce", [x, 0.924, 0.26])
              .add("paint", new THREE.PlaneGeometry(0.27, 0.1), "#3b3b3d", [x, 0.931, 0.225], [-Q, 0, 0]);
            screen(half, x, 1.02, 0.125, 0.31, 0.2, 0, -0.28, lights[s ? 1 : 0]);
          } else {
            half.add(
              "paint",
              loft(
                [
                  [0, 0.034],
                  [0.05, 0.02],
                ],
                8,
                { shut: "last" },
              ),
              WHITE,
              [x, 0.918, 0.28],
            );
            screen(half, x, 0.99, 0.28, 0.076, 0.155, 0, -0.62, lights[k]);
            half.add("paint", slab(0.09, 0.05, 0.004, "ZY"), WHITE, [x + 0.1, 0.942, 0.3], [-0.4, 0, 0]);
          }
        }
        p.join(half, [0, 0, 0], [0, s, 0]);
      }
      return p;
    },
  },
  food_table: {
    against: "middle",
    for: ["food", "corridor"],
    make: () => {
      const p = new Piece();
      p.add(
        "wood",
        loft(
          [
            [0.715, 0.43],
            [0.75, 0.43],
          ],
          24,
        ),
        "#ffffff",
      )
        .add("paint", rod([0, 0.02, 0], [0, 0.72, 0], 0.035, 8), DARK)
        .add(
          "paint",
          loft(
            [
              [0, 0.25],
              [0.02, 0.24],
              [0.035, 0.04],
            ],
            16,
            { shut: "none" },
          ),
          DARK,
        );
      for (let k = 0; k < 4; k++) {
        const a = k * Q + 0.4 + [0, 0.12, -0.1, 0.06][k],
          r = 0.63;
        p.join(chair("#ffffff"), [Math.sin(a) * r, 0, Math.cos(a) * r], [0, a + Math.PI, 0]);
      }
      p.add("paint", soft(0.36, 0.018, 0.26, 0.008), "#8f4b36", [0.12, 0.76, 0.05], [0, 0.3, 0])
        .add(
          "paint",
          loft(
            [
              [0, 0.028],
              [0.11, 0.037],
            ],
            9,
            { shut: "last" },
          ),
          WHITE,
          [-0.17, 0.75, -0.08],
        )
        .add(
          "paint",
          loft(
            [
              [0, 0.05],
              [0.045, 0.085],
            ],
            10,
            { shut: "last" },
          ),
          "#e9dcc2",
          [0.13, 0.769, 0.06],
        );
      return p;
    },
  },
  food_counter: {
    against: "front",
    for: ["food"],
    make: () => {
      const p = new Piece(),
        w = 2.6,
        d = 0.8,
        dice = lots(122);
      p.add("paint", slab(w, 0.86, d - 0.06, "Yy"), "#4f5d4c", [0, 0.51, 0])
        .add("paint", slab(w - 0.1, 0.08, d - 0.14, "yY"), DARK, [0, 0.04, 0])
        .add("wood", soft(w + 0.04, 0.05, d, 0.012), "#ffffff", [0, 0.955, 0]);
      for (let k = 0; k < 9; k++)
        p.add("wood", slab(0.27, 0.7, 0.02, "YyZ"), "#ffffff", [-w / 2 + 0.17 + k * 0.2825, 0.52, d / 2 - 0.02]);
      p.add("glass", slab(1.5, 0.3, 0.012), "#ffffff", [-0.5, 1.15, 0.3], [-0.2, 0, 0]).add(
        "glass",
        slab(1.5, 0.012, 0.3),
        "#ffffff",
        [-0.5, 1.31, 0.13],
      );
      for (const x of [-1.25, 0.25]) p.add("paint", rod([x, 0.98, 0.02], [x, 1.31, 0.02], 0.012), DARK);
      for (let k = 0; k < 5; k++) {
        const x = -1.1 + k * 0.3;
        p.add("paint", soft(0.26, 0.05, 0.36, 0.012), "#d9d2c6", [x, 1.0, 0.06]);
        for (let i = 0; i < 6; i++)
          p.add(
            "paint",
            loft(
              [
                [0, 0.045],
                [0.035, 0.05],
                [0.06, 0.028],
              ],
              6,
              { shut: "last" },
            ),
            [
              ["#b8743a", "#d59a55"],
              ["#6f8f4b", "#a9b85a"],
              ["#c8553d", "#e08a4b"],
              ["#e8d3a2", "#d9b26f"],
              ["#7a4a30", "#94603c"],
            ][k][i % 2],
            [x + ((i % 2) - 0.5) * 0.12, 1.02, -0.05 + Math.floor(i / 2) * 0.11],
          );
      }
      screen(p, 0.72, 1.14, -0.05, 0.3, 0.22, Math.PI);
      p.add("paint", rod([0.72, 0.98, -0.05], [0.72, 1.06, -0.05], 0.02), DARK);
      for (let i = 0; i < 3; i++)
        p.add(
          "paint",
          loft(
            [
              [0, 0.032],
              [0.12, 0.042],
            ],
            8,
            { shut: "last" },
          ),
          WHITE,
          [1.08, 0.98 + i * 0.05, 0.05],
        );
      for (const x of [-1, 1])
        p.add("wood", slab(0.07, 2.55, 0.07, "Y"), "#ffffff", [x * (w / 2 - 0.035), 1.275, -d / 2 + 0.05]);
      p.add("wood", soft(w, 0.62, 0.06, 0.01), "#ffffff", [0, 2.24, -d / 2 + 0.07], [0.12, 0, 0]);
      const board = new Piece();
      for (let k = 0; k < 3; k++) {
        board.add("paint", new THREE.PlaneGeometry(0.78, 0.5), "#2b2f2b", [(k - 1) * 0.83, 0, 0]);
        board.add("paint", new THREE.PlaneGeometry(0.3, 0.035), "#e8b04b", [(k - 1) * 0.83 - 0.19, 0.19, 0.002]);
        for (let i = 0; i < 5; i++)
          board
            .add("paint", new THREE.PlaneGeometry(0.22 + dice() * 0.16, 0.018), "#e9e2d2", [
              (k - 1) * 0.83 - 0.16,
              0.11 - i * 0.065,
              0.002,
            ])
            .add("paint", new THREE.PlaneGeometry(0.05, 0.018), "#e9e2d2", [
              (k - 1) * 0.83 + 0.09,
              0.11 - i * 0.065,
              0.002,
            ]);
        board.add("paint", new THREE.CircleGeometry(0.085, 12), ["#d59a55", "#8fa35a", "#c8553d"][k], [
          (k - 1) * 0.83 + 0.27,
          -0.06,
          0.002,
        ]);
      }
      p.join(board, [0, 2.243, -d / 2 + 0.102], [0.12, 0, 0]);
      return p;
    },
  },
  bench: {
    against: "middle",
    for: ["corridor", "clothes", "sport"],
    make: () => {
      const p = new Piece();
      for (let k = 0; k < 7; k++) p.add("wood", soft(1.8, 0.04, 0.062, 0.01), "#ffffff", [0, 0.44, -0.219 + k * 0.073]);
      for (const s of [-1, 1]) p.add("wood", soft(0.09, 0.42, 0.42, 0.014), "#d8c7b4", [s * 0.66, 0.21, 0]);
      p.add("paint", slab(1.3, 0.05, 0.06), DARK, [0, 0.36, 0]);
      return p;
    },
  },
  planter: {
    against: "middle",
    for: ["corridor", "home", "service", "food"],
    both: true,
    make: () => {
      const p = new Piece(),
        dice = lots(140),
        greens = ["#3f6136", "#4d7340", "#5b8449", "#33522f"];
      p.add(
        "paint",
        loft(
          [
            [0, 0.33],
            [0.04, 0.35],
            [0.5, 0.44],
            [0.53, 0.44],
            [0.53, 0.4],
            [0.47, 0.39],
          ],
          24,
          { shut: "last" },
        ),
        "#e7dfd1",
      );
      p.add(
        "paint",
        loft(
          [
            [0.471, 0.385],
            [0.49, 0.2],
          ],
          12,
          { shut: "last" },
        ),
        "#4a3a2c",
      );
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + dice(),
          r = k ? 0.13 : 0,
          top = 1.95 - k * 0.13,
          foot = [Math.sin(a) * r, 0.47, Math.cos(a) * r],
          tip = [Math.sin(a) * (r + 0.24), top, Math.cos(a) * (r + 0.24)];
        p.add("paint", rod(foot, tip, 0.013, 4), "#6b5539");
        const many = 16 - k;
        for (let i = 0; i < many; i++) {
          const t = 0.3 + (0.72 * i) / (many - 1),
            b = i * 2.4 + k,
            at = foot.map((v, j) => v + (tip[j] - v) * t);
          p.add("paint", leaf(0.36 - t * 0.08 + dice() * 0.06, 0.19 + dice() * 0.04), pick(dice, greens), at, [
            -0.15 - t * 0.55 + dice() * 0.3,
            b,
            0,
          ]);
        }
      }
      return p;
    },
  },
  recycling: {
    against: "wall",
    for: ["corridor", "food", "service"],
    make: () => {
      const p = new Piece(),
        w = 1.35,
        d = 0.5,
        h = 1.1,
        tones = ["#4f7f52", "#3f6f92", "#5b534b"];
      p.add("paint", slab(w - 0.06, 0.07, d - 0.06, "yY"), DARK, [0, 0.035, 0])
        .add("wood", soft(w, h - 0.07, d, 0.012), "#ffffff", [0, 0.07 + (h - 0.07) / 2, 0])
        .add("paint", soft(w + 0.03, 0.035, d + 0.03, 0.012), WHITE, [0, h + 0.017, 0]);
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * 0.44;
        p.add("paint", soft(0.4, 0.94, 0.02, 0.008), "#efe8dc", [x, 0.58, d / 2 + 0.004]).add(
          "paint",
          slab(0.4, 0.17, 0.012, "YZ"),
          tones[k],
          [x, 0.95, d / 2 + 0.013],
        );
        if (k === 1) p.add("paint", new THREE.CircleGeometry(0.085, 18), "#171513", [x, 0.72, d / 2 + 0.0165]);
        else
          p.add("paint", new THREE.PlaneGeometry(k ? 0.3 : 0.28, k ? 0.15 : 0.055), "#171513", [
            x,
            0.72,
            d / 2 + 0.0165,
          ]);
        p.add("paint", new THREE.RingGeometry(0.026, 0.042, 14), WHITE, [x, 0.95, d / 2 + 0.02]);
      }
      return p;
    },
  },
  kiosk: {
    against: "middle",
    for: ["corridor"],
    make: () => {
      const p = new Piece(),
        w = 2.2,
        d = 1.4,
        dice = lots(160);
      for (const s of [0, Math.PI]) {
        const half = new Piece();
        half
          .add("wood", soft(w, 0.86, 0.42, 0.012), "#ffffff", [0, 0.5, d / 2 - 0.21])
          .add("paint", slab(w - 0.1, 0.07, 0.34, "yY"), DARK, [0, 0.035, d / 2 - 0.21])
          .add("paint", soft(w + 0.04, 0.035, 0.46, 0.01), WHITE, [0, 0.947, d / 2 - 0.21])
          .add("wood", slab(w - 0.3, 0.13, 0.16, "Y"), "#ffffff", [0, 1.03, d / 2 - 0.3]);
        goods(half, -0.92, 0.92, 0.965, d / 2 - 0.06, 0.12, dice, PACKS, "Y");
        goods(half, -0.92, 0.92, 1.095, d / 2 - 0.23, 0.2, dice, PACKS, "Y");
        p.join(half, [0, 0, 0], [0, s, 0]);
      }
      for (const s of [-1, 1]) p.add("wood", slab(0.4, 0.86, d - 0.82, "zZ"), "#ffffff", [s * (w / 2 - 0.2), 0.5, 0]);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          p.add("wood", slab(0.06, 1.42, 0.06, "Yy"), "#ffffff", [x * (w / 2 - 0.06), 1.67, z * (d / 2 - 0.06)]);
      for (let k = 0; k < 9; k++)
        p.add(
          "paint",
          slab((w + 0.2) / 9, 0.035, d + 0.3, k ? (k < 8 ? "xX" : "X") : "x"),
          k % 2 ? "#efe6d6" : "#c9a77d",
          [-(w + 0.2) / 2 + ((k + 0.5) * (w + 0.2)) / 9, 2.4, 0],
        )
          .add("paint", slab((w + 0.2) / 9, 0.16, 0.012, "xXy"), k % 2 ? "#efe6d6" : "#c9a77d", [
            -(w + 0.2) / 2 + ((k + 0.5) * (w + 0.2)) / 9,
            2.31,
            d / 2 + 0.144,
          ])
          .add("paint", slab((w + 0.2) / 9, 0.16, 0.012, "xXy"), k % 2 ? "#efe6d6" : "#c9a77d", [
            -(w + 0.2) / 2 + ((k + 0.5) * (w + 0.2)) / 9,
            2.31,
            -d / 2 - 0.144,
          ]);
      return p;
    },
  },
  sofa: {
    against: "middle",
    for: ["corridor", "home", "service"],
    make: () => {
      const p = new Piece(),
        c = "#8c9a86",
        b = "#94a28d";
      p.add("paint", cushion(1.86, 0.2, 0.82, 0.05), c, [0, 0.26, 0]).add(
        "paint",
        cushion(1.86, 0.52, 0.2, 0.07),
        c,
        [0, 0.56, -0.33],
      );
      for (const s of [-1, 1])
        p.add("paint", cushion(0.17, 0.46, 0.82, 0.06), c, [s * 0.86, 0.4, 0])
          .add("paint", cushion(0.765, 0.16, 0.62, 0.055), b, [s * 0.386, 0.42, 0.08])
          .add("paint", cushion(0.74, 0.38, 0.17, 0.07), b, [s * 0.386, 0.64, -0.17], [-0.17, 0, 0]);
      p.add("paint", cushion(0.4, 0.4, 0.13, 0.055), "#b5653f", [-0.55, 0.66, 0.0], [-0.3, 0.28, 0.08]);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          p.add("wood", rod([x * 0.82, 0, z * 0.33], [x * 0.79, 0.18, z * 0.3], 0.022, 6), "#b89a7a");
      return p;
    },
  },
};

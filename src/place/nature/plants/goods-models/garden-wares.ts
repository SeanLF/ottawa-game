import * as THREE from "three";
import { cushion, jar, leaf, legs, stack } from "./goods-pieces.ts";
import { loft, lots, Piece, pick, rod, slab, soft } from "./shape-helpers.ts";

const Q = Math.PI / 2,
  DARK = "#3b2c20",
  OAK = "#ffffff",
  SOIL = "#3a281b",
  CREAM = "#efe4cd";
const GREENS = ["#3f6b36", "#578544", "#6f9a4c", "#2f5a34"],
  CLOTH = ["#c65f3a", "#d9a441", "#3f7f7b", "#7c4a63", "#efe4cd"],
  STEEL = "#8b8f90";
const plate = (p: Piece, x: number, y: number, z: number, r: number, colour: string) =>
  p.add(
    "paint",
    loft(
      [
        [0, r * 0.6],
        [0.02, r],
      ],
      10,
      { shut: "first" },
    ),
    colour,
    [x, y, z],
  );
const tub = (p: Piece, r: number, h: number, colour: string) => {
  p.add(
    "wood",
    loft(
      [
        [0, r * 0.88],
        [h, r],
        [h, r * 0.9],
        [h - 0.06, r * 0.88],
      ],
      18,
      { shut: "first" },
    ),
    colour,
  );
  p.add(
    "paint",
    loft(
      [
        [h - 0.06, r * 0.89],
        [h - 0.03, r * 0.3],
      ],
      14,
      { shut: "last" },
    ),
    SOIL,
  );
};
const tool = (p: Piece, x: number, y: number, z: number, kind: number, dice: () => number) => {
  if (kind === 0)
    p.add("wood", slab(0.026, 0.3, 0.022), OAK, [x, y, z]).add("paint", slab(0.12, 0.045, 0.036), "#4a4d4f", [
      x,
      y + 0.16,
      z,
    ]);
  if (kind === 1)
    p.add("paint", slab(0.34, 0.09, 0.006), STEEL, [x, y, z], [0, 0, -0.18]).add(
      "wood",
      slab(0.1, 0.11, 0.024),
      "#d9b48a",
      [x - 0.2, y + 0.035, z],
      [0, 0, -0.18],
    );
  if (kind === 2)
    p.add("paint", rod([x, y - 0.16, z], [x, y + 0.1, z], 0.009, 5), STEEL).add(
      "paint",
      rod([x, y + 0.09, z], [x, y + 0.2, z], 0.018, 6, "both"),
      pick(dice, CLOTH),
    );
  if (kind === 3)
    p.add("paint", slab(0.034, 0.28, 0.01), STEEL, [x, y, z]).add(
      "paint",
      new THREE.TorusGeometry(0.032, 0.011, 4, 9, Math.PI * 1.5),
      STEEL,
      [x, y + 0.16, z],
    );
};

export const pieces = {
  long_table: {
    against: "middle",
    for: ["garden"],
    make: () => {
      const p = new Piece(),
        dice = lots(301),
        w = 3.2;
      p.add("wood", soft(w, 0.055, 0.86, 0.014), OAK, [0, 0.74, 0]);
      for (const x of [-1.25, 1.25]) p.add("wood", soft(0.09, 0.7, 0.62, 0.012), "#e2cbb0", [x, 0.36, 0]);
      p.add("wood", soft(2.5, 0.09, 0.05, 0.01), "#d8bd9e", [0, 0.3, 0]);
      for (const s of [-1, 1]) {
        p.add("wood", soft(w - 0.1, 0.045, 0.32, 0.012), OAK, [0, 0.44, s * 0.76]);
        for (const x of [-1.2, 1.2]) p.add("wood", soft(0.08, 0.42, 0.28, 0.01), "#e2cbb0", [x, 0.21, s * 0.76]);
      }
      p.add("paint", slab(2.9, 0.006, 0.3), "#c65f3a", [0, 0.772, 0]);
      for (let k = 0; k < 6; k++)
        for (const s of [-1, 1])
          if (dice() < 0.75) {
            plate(p, -1.3 + k * 0.52, 0.77, s * 0.28, 0.11, pick(dice, ["#efe4cd", "#9fb9b0", "#d9a441"]));
            if (dice() < 0.6) jar(p, -1.12 + k * 0.52, 0.77, s * 0.2, 0.034, 0.1, "#efe4cd", "#efe4cd");
          }
      for (const x of [-0.8, 0.85]) jar(p, x, 0.775, 0, 0.07, 0.22, "#ffe0a0", "#6b4a2c");
      plate(p, 0.05, 0.775, 0, 0.17, "#7c4a63");
      for (let k = 0; k < 7; k++)
        p.add("paint", new THREE.IcosahedronGeometry(0.042, 1), pick(dice, ["#b8402c", "#d9a441", "#7f9a3f"]), [
          0.05 + Math.sin(k * 2.4) * 0.08,
          0.82 + (k % 2) * 0.04,
          Math.cos(k * 2.4) * 0.08,
        ]);
      return p;
    },
  },
  workbench: {
    against: "middle",
    for: ["garden"],
    make: () => {
      const p = new Piece(),
        dice = lots(302);
      p.add("wood", soft(1.9, 0.08, 0.78, 0.014), OAK, [0, 0.86, 0]).add(
        "wood",
        soft(1.7, 0.035, 0.6, 0.01),
        "#d8bd9e",
        [0, 0.24, 0],
      );
      for (const x of [-0.84, 0.84])
        for (const z of [-0.3, 0.3]) p.add("wood", soft(0.1, 0.82, 0.1, 0.01), "#e2cbb0", [x, 0.41, z]);
      p.add("paint", soft(0.14, 0.13, 0.2, 0.012), "#3f7f7b", [-0.78, 0.96, 0.32]).add(
        "paint",
        rod([-0.78, 0.96, 0.42], [-0.78, 0.96, 0.56], 0.013, 6),
        STEEL,
      );
      p.add("paint", new THREE.TorusGeometry(0.31, 0.02, 5, 22), "#2e2a27", [0.42, 1.23, -0.12]).add(
        "paint",
        rod([0.42, 0.92, -0.12], [0.42, 1.23, -0.12], 0.012, 5),
        STEEL,
      );
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        p.add(
          "paint",
          rod([0.42, 1.23, -0.12], [0.42 + Math.sin(a) * 0.3, 1.23 + Math.cos(a) * 0.3, -0.12], 0.003, 3),
          STEEL,
        );
      }
      p.add("paint", soft(0.42, 0.2, 0.22, 0.02), "#c65f3a", [-0.24, 1, -0.14]).add(
        "paint",
        rod([-0.4, 1.13, -0.14], [-0.08, 1.13, -0.14], 0.012, 5),
        DARK,
      );
      for (let k = 0; k < 5; k++)
        p.add(
          k % 2 ? "paint" : "wood",
          slab(0.022, 0.018, 0.2 + dice() * 0.12),
          k % 2 ? STEEL : OAK,
          [-0.36 + k * 0.12, 0.91, 0.2],
          [0, dice() - 0.5, 0],
        );
      for (let k = 0; k < 4; k++)
        p.add("paint", soft(0.3, 0.2, 0.36, 0.01), pick(dice, CLOTH), [-0.62 + k * 0.41, 0.36, 0]);
      return p;
    },
  },
  shelf_tools: {
    against: "wall",
    for: ["garden"],
    make: () => {
      const p = new Piece(),
        dice = lots(303);
      p.add("wood", slab(1.2, 2.2, 0.03, "z"), "#e8d2b6", [0, 1.1, -0.15]);
      for (const s of [-1, 1]) p.add("wood", slab(0.035, 2.2, 0.32), OAK, [s * 0.58, 1.1, 0]);
      p.add("wood", slab(1.14, 0.03, 0.3), OAK, [0, 2.185, 0]).add("wood", slab(1.14, 0.03, 0.3), OAK, [0, 0.62, 0]);
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 4; k++)
          tool(p, -0.4 + k * 0.27, 0.93 + row * 0.45, -0.11, (row * 3 + k * 2 + (row > 1 ? 1 : 0)) % 4, dice);
      for (let k = 0; k < 3; k++)
        p.add("paint", soft(0.34, 0.24, 0.26, 0.012), pick(dice, CLOTH), [-0.37 + k * 0.37, 0.16, 0]).add(
          "wood",
          soft(0.33, 0.2, 0.24, 0.01),
          "#d8bd9e",
          [-0.37 + k * 0.37, 0.46, 0],
        );
      return p;
    },
  },
  kitchen: {
    against: "wall",
    for: ["garden"],
    make: () => {
      const p = new Piece(),
        dice = lots(304);
      p.add("wood", soft(1.2, 0.8, 0.6, 0.008), OAK, [0, 0.48, 0])
        .add("paint", soft(1.22, 0.05, 0.64, 0.01), CREAM, [0, 0.905, 0])
        .add("paint", slab(1.16, 0.08, 0.5), DARK, [0, 0.04, -0.02]);
      for (const x of [-0.3, 0.3]) p.add("paint", rod([x - 0.12, 0.76, 0.315], [x + 0.12, 0.76, 0.315], 0.01, 5), DARK);
      p.add("paint", slab(1.2, 0.62, 0.02), "#4c8a83", [0, 1.24, -0.29]);
      for (let k = 0; k < 11; k++) p.add("paint", slab(0.004, 0.62, 0.004), CREAM, [-0.55 + k * 0.11, 1.24, -0.277]);
      p.add("wood", soft(1.2, 0.035, 0.28, 0.008), OAK, [0, 1.6, -0.16]).add(
        "wood",
        soft(1.2, 0.035, 0.28, 0.008),
        OAK,
        [0, 1.95, -0.16],
      );
      for (const y of [1.62, 1.97])
        for (let k = 0; k < 7; k++)
          jar(
            p,
            -0.5 + k * 0.165,
            y,
            -0.14,
            0.055,
            0.17 + dice() * 0.07,
            pick(dice, ["#d9a441", "#b8543a", "#e9d8ae", "#7f9a3f", "#8a5a3c"]),
            "#6b4a2c",
          );
      p.add(
        "paint",
        loft(
          [
            [0, 0.14],
            [0.17, 0.145],
          ],
          14,
          { shut: "last" },
        ),
        "#b8543a",
        [-0.3, 0.93, 0],
      ).add(
        "paint",
        loft(
          [
            [0, 0.1],
            [0.12, 0.105],
          ],
          12,
          { shut: "last" },
        ),
        "#3f6b7b",
        [0.05, 0.93, -0.08],
      );
      p.add("wood", soft(0.36, 0.022, 0.24, 0.006), "#d9b48a", [0.38, 0.945, 0.06]);
      for (let k = 0; k < 4; k++)
        p.add("paint", new THREE.IcosahedronGeometry(0.04, 1), pick(dice, ["#b8402c", "#e08a3a", "#7f9a3f"]), [
          0.3 + k * 0.06,
          0.99,
          0.06 + (k % 2) * 0.05,
        ]);
      return p;
    },
  },
  bed: {
    against: "middle",
    for: ["garden"],
    both: true,
    make: () => {
      const p = new Piece(),
        dice = lots(305),
        w = 2.4,
        d = 1.1;
      for (const s of [-1, 1])
        for (let k = 0; k < 3; k++) {
          p.add("wood", soft(w, 0.17, 0.05, 0.008), OAK, [0, 0.1 + k * 0.18, (s * d) / 2]);
          p.add("wood", soft(0.05, 0.17, d, 0.008), OAK, [(s * w) / 2, 0.1 + k * 0.18, 0]);
        }
      p.add("wood", soft(w + 0.24, 0.045, 0.2, 0.01), OAK, [0, 0.58, d / 2 + 0.02])
        .add("wood", soft(w + 0.24, 0.045, 0.2, 0.01), OAK, [0, 0.58, -d / 2 - 0.02])
        .add("paint", slab(w - 0.04, 0.03, d - 0.04), SOIL, [0, 0.5, 0]);
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 8; k++) {
          const x = -1.05 + k * 0.3,
            z = -0.33 + row * 0.33,
            kind = Math.floor(k / 2 + row) % 3,
            many = kind === 1 ? 7 : 6,
            long = kind === 0 ? 0.2 : kind === 1 ? 0.34 : 0.16;
          for (let q = 0; q < many; q++)
            p.add(
              "paint",
              leaf(long * (0.8 + dice() * 0.4), long * 0.55),
              kind === 2 ? pick(dice, ["#7c4a63", "#8f5a6b", "#5f7a45"]) : pick(dice, GREENS),
              [x, 0.515 + (kind === 1 ? q * 0.055 : 0), z],
              [kind === 1 ? -0.5 : -0.75, q * 2.4 + k, 0],
            );
          if (kind === 1 && dice() < 0.8)
            for (let q = 0; q < 2; q++)
              p.add("paint", new THREE.IcosahedronGeometry(0.035, 1), pick(dice, ["#c8402c", "#e08a3a"]), [
                x + (dice() - 0.5) * 0.14,
                0.62 + dice() * 0.2,
                z + (dice() - 0.5) * 0.14,
              ]);
        }
      return p;
    },
  },
  fern: {
    against: "middle",
    for: ["garden", "corridor"],
    both: true,
    make: () => {
      const p = new Piece();
      tub(p, 0.52, 0.46, "#e2cbb0");
      return p;
    },
  },
  tree: {
    against: "middle",
    for: ["garden", "corridor"],
    both: true,
    make: () => {
      const p = new Piece();
      tub(p, 0.62, 0.55, "#d8bd9e");
      return p;
    },
  },
  tree_bed: {
    against: "middle",
    for: ["garden"],
    both: true,
    make: () =>
      new Piece().add(
        "paint",
        loft(
          [
            [0.3, 0.3],
            [0.38, 0.12],
          ],
          10,
          { shut: "last" },
        ),
        SOIL,
      ),
  },
  tree_big: {
    against: "middle",
    for: ["garden"],
    both: true,
    make: () => {
      const p = new Piece();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        p.add("wood", soft(0.64, 0.46, 0.42, 0.02), OAK, [Math.sin(a) * 1.55, 0.23, Math.cos(a) * 1.55], [0, a, 0]);
      }
      return p.add(
        "paint",
        loft(
          [
            [0.36, 1.4],
            [0.42, 0.3],
          ],
          20,
          { shut: "last" },
        ),
        SOIL,
      );
    },
  },
  piano: {
    against: "middle",
    for: ["garden"],
    make: () => {
      const p = new Piece(),
        dice = lots(310);
      p.add("wood", soft(1.5, 1.22, 0.36, 0.02), "#9c6b45", [0, 0.61, -0.12])
        .add("wood", soft(1.54, 0.04, 0.42, 0.012), "#8a5c3a", [0, 1.24, -0.12])
        .add("wood", soft(1.44, 0.09, 0.3, 0.014), "#9c6b45", [0, 0.68, 0.18]);
      for (const x of [-0.7, 0.7]) p.add("wood", soft(0.08, 0.64, 0.08, 0.012), "#8a5c3a", [x, 0.32, 0.27]);
      p.add("paint", slab(1.26, 0.016, 0.14), "#f2ead8", [0, 0.733, 0.22]);
      for (let k = 0; k < 24; k++)
        if (k % 7 !== 2 && k % 7 !== 6)
          p.add("paint", slab(0.022, 0.016, 0.09), "#26211e", [-0.59 + k * 0.0515, 0.748, 0.195]);
      p.add("wood", soft(0.62, 0.26, 0.02, 0.006), "#8a5c3a", [0, 1.02, 0.08], [-0.2, 0, 0]);
      for (const x of [-0.13, 0.13]) p.add("paint", slab(0.23, 0.29, 0.006), CREAM, [x, 1.05, 0.1], [-0.2, 0, 0]);
      jar(p, 0.55, 1.26, -0.12, 0.05, 0.12, pick(dice, CLOTH), CREAM);
      p.add("wood", soft(0.62, 0.05, 0.36, 0.012), OAK, [0, 0.45, 0.62]);
      for (const x of [-0.27, 0.27])
        for (const z of [0.5, 0.74]) p.add("paint", rod([x, 0, z], [x, 0.44, z], 0.018, 6), DARK);
      return p;
    },
  },
  sewing: {
    against: "middle",
    for: ["garden"],
    make: () => {
      const p = new Piece(),
        dice = lots(309);
      p.add("wood", soft(1.6, 0.045, 0.78, 0.012), OAK, [0, 0.74, 0]);
      legs(p, 1.5, 0.7, 0.72, 0.028, DARK);
      p.add("paint", soft(0.4, 0.05, 0.18, 0.01), "#3f7f7b", [-0.42, 0.79, 0])
        .add("paint", soft(0.09, 0.26, 0.13, 0.016), "#3f7f7b", [-0.27, 0.93, 0])
        .add("paint", soft(0.36, 0.09, 0.1, 0.02), "#3f7f7b", [-0.43, 1.04, 0])
        .add("paint", rod([-0.58, 0.82, 0], [-0.58, 1, 0], 0.012, 5), STEEL);
      for (let k = 0; k < 5; k++)
        p.add("paint", rod([0.22 + k * 0.11, 0.82, -0.3], [0.22 + k * 0.11, 0.82, 0.24], 0.052, 9, "both"), CLOTH[k]);
      p.add("paint", slab(0.5, 0.008, 0.5), "#d9a441", [-0.5, 0.768, 0.06], [0, 0.2, 0]);
      stack(p, 0.1, 0.77, 0.2, CLOTH, 4, dice, [0.2, 0.03, 0.24]);
      p.add("wood", soft(0.38, 0.04, 0.38, 0.01), OAK, [-0.42, 0.45, 0.62]);
      for (const x of [-0.14, 0.14])
        for (const z of [-0.14, 0.14])
          p.add("wood", rod([-0.42 + x * 1.15, 0, 0.62 + z * 1.15], [-0.42 + x, 0.44, 0.62 + z], 0.016, 5), "#e2cbb0");
      return p;
    },
  },
  playhouse: {
    against: "middle",
    for: ["garden"],
    make: () => {
      const p = new Piece(),
        w = 1.6;
      for (const x of [-1, 1])
        for (const z of [-1, 1]) p.add("wood", soft(0.1, 2.35, 0.1, 0.012), OAK, [(x * w) / 2, 1.175, z * 0.6]);
      p.add("wood", soft(w + 0.1, 0.06, 1.3, 0.01), OAK, [0, 1.05, 0]);
      for (const z of [-0.62, 0.62])
        for (let k = 0; k < 7; k++)
          p.add("wood", soft(0.15, 0.56, 0.03, 0.006), k % 2 ? "#e8b765" : "#cf7a52", [-0.66 + k * 0.22, 1.36, z]);
      for (const s of [-1, 1])
        p.add("paint", slab(w + 0.3, 0.035, 0.92), "#3f7f7b", [0, 2.42, s * 0.36], [s * 0.6, 0, 0]);
      p.add("paint", slab(0.56, 0.03, 2), "#d9a441", [w / 2 + 0.86, 0.55, 0], [0, Q, 0.0]).add(
        "wood",
        soft(0.05, 0.05, 0.05, 0.01),
        OAK,
        [w / 2 + 1.8, 0.03, 0],
      );
      const old = p.parts.at(-2);
      if (!old) throw new Error("no part");
      old.g.dispose?.();
      p.parts.splice(-2, 1);
      p.add("paint", slab(2.05, 0.03, 0.56), "#d9a441", [w / 2 + 0.9, 0.56, 0], [0, 0, -0.52]);
      for (const z of [-0.29, 0.29]) p.add("wood", slab(2.05, 0.16, 0.03), OAK, [w / 2 + 0.92, 0.62, z], [0, 0, -0.52]);
      for (let k = 0; k < 4; k++)
        p.add(
          "wood",
          rod(
            [-w / 2 - 0.42 + k * 0.1, 0.22 + k * 0.24, -0.25],
            [-w / 2 - 0.42 + k * 0.1, 0.22 + k * 0.24, 0.25],
            0.022,
            7,
            "both",
          ),
          OAK,
        );
      for (const z of [-0.27, 0.27]) p.add("wood", rod([-w / 2 - 0.5, 0, z], [-w / 2 - 0.02, 1.15, z], 0.028, 6), OAK);
      for (let k = 0; k < 3; k++)
        p.add("paint", cushion(0.42, 0.14, 0.42, 0.05), CLOTH[k], [-0.45 + k * 0.45, 0.07, (k % 2) * 0.3 - 0.15]);
      return p;
    },
  },
  steps: {
    against: "wall",
    for: ["garden"],
    make: () => {
      const p = new Piece();
      p.add("wood", soft(2.6, 0.42, 1.5, 0.012), OAK, [0, 0.21, 0]).add(
        "wood",
        soft(2.6, 0.42, 0.76, 0.012),
        OAK,
        [0, 0.63, -0.37],
      );
      for (let k = 0; k < 4; k++)
        p.add("paint", cushion(0.46, 0.08, 0.44, 0.03), CLOTH[k], [
          -0.92 + k * 0.6,
          k % 2 ? 0.46 : 0.88,
          k % 2 ? 0.4 : -0.38,
        ]);
      return p;
    },
  },
};

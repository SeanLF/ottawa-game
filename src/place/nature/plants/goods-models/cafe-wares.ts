import * as THREE from "three";
import { chair, jar, screen } from "./goods-pieces.ts";
import { loft, lots, Piece, pick, rod, slab, soft } from "./shape-helpers.ts";

const OAK = "#ffffff",
  PALE = "#e2cbb0",
  DARK = "#2e2823",
  CREAM = "#f1e9da",
  TILE = "#5d8a80",
  TRAY = "#9c4a33";
const DISHES = [
  ["#e9d8ae", "#f3ead0"],
  ["#b8743a", "#d59a55"],
  ["#6f8f4b", "#a9b85a"],
  ["#c8553d", "#e08a4b"],
  ["#8a4a2c", "#a9683c"],
  ["#e0b040", "#efcf6a"],
];
const heap = (
  p: Piece,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  colours: string[],
  dice: () => number,
): void => {
  for (let k = 0; k < 9; k++)
    p.add(
      "paint",
      new THREE.IcosahedronGeometry(0.04 + dice() * 0.018, 0),
      pick(dice, colours),
      [x + ((k % 3) - 1) * w * 0.27, y + dice() * 0.012, z + (Math.floor(k / 3) - 1) * d * 0.27],
      [dice() * 3, dice() * 3, 0],
    );
};
const bowl = (p: Piece, x: number, y: number, z: number, r: number, colour: string, food: string): void => {
  p.add(
    "paint",
    loft(
      [
        [0, r * 0.55],
        [r * 0.55, r],
      ],
      9,
      { shut: "first" },
    ),
    colour,
    [x, y, z],
  ).add(
    "paint",
    loft(
      [
        [r * 0.45, r * 0.9],
        [r * 0.62, r * 0.4],
      ],
      8,
      { shut: "last" },
    ),
    food,
    [x, y, z],
  );
};
const cup = (p: Piece, x: number, y: number, z: number, colour: string) =>
  p.add(
    "paint",
    loft(
      [
        [0, 0.03],
        [0.12, 0.04],
      ],
      8,
      { shut: "last" },
    ),
    colour,
    [x, y, z],
  );
const tray = (p: Piece, x: number, y: number, z: number, turn: number, dice: () => number): void => {
  const t = new Piece();
  t.add("paint", soft(0.4, 0.016, 0.29, 0.007), pick(dice, [TRAY, "#4c6f69", "#c08a3e"]));
  if (dice() < 0.5) bowl(t, -0.07, 0.01, 0, 0.085, "#efe4cd", pick(dice, DISHES)[0]);
  else {
    t.add(
      "paint",
      loft(
        [
          [0, 0.07],
          [0.014, 0.11],
        ],
        10,
        { shut: "first" },
      ),
      "#f4efe6",
      [-0.07, 0.008, 0],
    );
    for (let k = 0; k < 4; k++)
      t.add("paint", new THREE.IcosahedronGeometry(0.026, 0), pick(dice, DISHES)[k % 2], [
        -0.09 + (k % 2) * 0.05,
        0.035,
        -0.03 + Math.floor(k / 2) * 0.05,
      ]);
  }
  cup(t, 0.13, 0.01, -0.06, pick(dice, ["#f4efe6", "#c65f3a", "#3f7f7b"]));
  t.add("paint", slab(0.07, 0.006, 0.12), "#f7f3ea", [0.13, 0.011, 0.07]);
  p.join(t, [x, y, z], [0, turn, 0]);
};
const front = (p: Piece, w: number, d: number): void => {
  p.add("paint", slab(w, 0.84, d - 0.08, "Yy"), "#3f5a50", [0, 0.5, -0.02])
    .add("paint", slab(w - 0.06, 0.08, d - 0.14, "yY"), DARK, [0, 0.04, 0])
    .add("wood", soft(w, 0.045, d, 0.012), OAK, [0, 0.94, 0]);
  for (let k = 0, n = Math.round(w / 0.12); k < n; k++)
    p.add("wood", slab(0.085, 0.8, 0.022, "Yyz"), k % 5 ? OAK : PALE, [
      -w / 2 + (k + 0.5) * (w / n),
      0.5,
      d / 2 - 0.045,
    ]);
};

export const pieces = {
  counter_hot: {
    against: "front",
    for: ["court"],
    make: () => {
      const p = new Piece(),
        w = 2.2,
        d = 0.86,
        dice = lots(401);
      front(p, w, d);
      p.add("paint", slab(w - 0.1, 0.03, 0.5, "y"), CREAM, [0, 0.978, -0.1]);
      for (let k = 0; k < 6; k++) {
        const x = -w / 2 + 0.24 + k * 0.345;
        p.add("paint", soft(0.31, 0.05, 0.42, 0.01), "#d8cfc0", [x, 1.0, -0.1]);
        p.add("paint", slab(0.27, 0.012, 0.38), DISHES[k][0], [x, 1.028, -0.1]);
        heap(p, x, 1.04, -0.1, 0.26, 0.36, DISHES[k], dice);
      }
      p.add("glass", slab(w - 0.06, 0.36, 0.012), OAK, [0, 1.2, 0.2], [-0.32, 0, 0]).add(
        "glass",
        slab(w - 0.06, 0.012, 0.36),
        OAK,
        [0, 1.385, -0.04],
      );
      for (const x of [-w / 2 + 0.05, 0, w / 2 - 0.05]) p.add("wood", slab(0.03, 0.42, 0.03), PALE, [x, 1.17, -0.2]);
      p.add("wood", soft(w - 0.04, 0.04, 0.09, 0.008), OAK, [0, 1.41, -0.2]).add(
        "paint",
        slab(w - 0.2, 0.012, 0.03),
        "#fff3d6",
        [0, 1.386, -0.17],
      );
      p.add("wood", soft(w, 0.03, 0.2, 0.008), PALE, [0, 0.86, d / 2 + 0.06]);
      tray(p, -0.55, 0.885, d / 2 + 0.07, 0, dice);
      return p;
    },
  },
  counter_till: {
    against: "front",
    for: ["court"],
    make: () => {
      const p = new Piece(),
        w = 1.8,
        d = 0.86,
        dice = lots(402);
      front(p, w, d);
      screen(p, 0.35, 1.17, -0.1, 0.34, 0.24, Math.PI);
      p.add("paint", rod([0.35, 0.96, -0.1], [0.35, 1.12, -0.09], 0.018), DARK).add(
        "paint",
        soft(0.2, 0.014, 0.18, 0.006),
        DARK,
        [0.35, 0.97, -0.1],
      );
      p.add("paint", soft(0.085, 0.03, 0.16, 0.008), DARK, [0.08, 0.985, 0.18], [0.35, 0, 0]);
      for (let k = 0; k < 9; k++)
        p.add("paint", soft(0.42, 0.012, 0.31, 0.005), k % 3 ? TRAY : "#4c6f69", [
          -0.62 + (dice() - 0.5) * 0.012,
          0.972 + k * 0.014,
          0.12,
        ]);
      for (let q = 0; q < 3; q++)
        for (let k = 0; k < 4; k++)
          cup(p, -0.28 + q * 0.09, 0.963 + k * 0.045, -0.2, ["#f4efe6", "#c65f3a", "#f4efe6"][q]);
      for (let k = 0; k < 3; k++)
        jar(
          p,
          0.68 + (k % 2) * 0.1,
          0.963,
          -0.24 + k * 0.16,
          0.045,
          0.15,
          ["#b8402c", "#d9a441", "#7f9a3f"][k],
          "#6b4a2c",
        );
      return p;
    },
  },
  menu: {
    against: "front",
    for: ["court"],
    make: () => {
      const p = new Piece(),
        dice = lots(403),
        w = 2.7,
        h = 0.6;
      p.add("wood", soft(w, h, 0.05, 0.01), PALE, [0, h / 2, 0]);
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * 0.88;
        p.add("paint", new THREE.PlaneGeometry(0.84, 0.52), k === 1 ? "#f6efe0" : "#26332e", [x, h / 2, 0.027]);
        const ink = k === 1 ? "#4a3a2c" : "#f3ead6";
        p.add("paint", new THREE.PlaneGeometry(0.4, 0.045), "#e0a040", [x - 0.18, h / 2 + 0.2, 0.029]);
        for (let i = 0; i < 6; i++) {
          p.add("paint", new THREE.PlaneGeometry(0.2 + dice() * 0.12, 0.02), ink, [
            x - 0.24,
            h / 2 + 0.12 - i * 0.06,
            0.029,
          ]).add("paint", new THREE.PlaneGeometry(0.05, 0.02), "#e0a040", [x + 0.0, h / 2 + 0.12 - i * 0.06, 0.029]);
        }
        for (let i = 0; i < 2; i++) {
          p.add("paint", new THREE.CircleGeometry(0.105, 16), "#f4efe6", [x + 0.25, h / 2 + 0.12 - i * 0.24, 0.029])
            .add("paint", new THREE.CircleGeometry(0.08, 14), DISHES[(k * 2 + i) % 6][0], [
              x + 0.25,
              h / 2 + 0.12 - i * 0.24,
              0.031,
            ])
            .add("paint", new THREE.CircleGeometry(0.04, 10), DISHES[(k * 2 + i + 2) % 6][1], [
              x + 0.27,
              h / 2 + 0.13 - i * 0.24,
              0.033,
            ]);
        }
      }
      return p;
    },
  },
  cookline: {
    against: "wall",
    for: ["court"],
    make: () => {
      const p = new Piece(),
        dice = lots(404),
        w = 1.8;
      p.add("paint", slab(w, 2.3, 0.02, "z"), TILE, [0, 1.15, -0.36]);
      for (let k = 0; k < 8; k++) p.add("paint", slab(w, 0.006, 0.004), CREAM, [0, 1.02 + k * 0.13, -0.348]);
      p.add("paint", soft(0.9, 0.84, 0.66, 0.012), "#3a3f3d", [-0.45, 0.48, -0.02])
        .add("paint", slab(0.7, 0.42, 0.01), "#e08a3a", [-0.45, 0.46, 0.316])
        .add("paint", slab(0.62, 0.34, 0.012), "#5a3420", [-0.45, 0.46, 0.318])
        .add("paint", rod([-0.78, 0.76, 0.35], [-0.12, 0.76, 0.35], 0.014, 6), CREAM);
      p.add("wood", soft(0.9, 0.84, 0.64, 0.01), OAK, [0.45, 0.48, -0.02]).add(
        "paint",
        soft(w, 0.045, 0.7, 0.01),
        CREAM,
        [0, 0.92, 0],
      );
      for (const [x, z] of [
        [-0.67, -0.14],
        [-0.25, -0.14],
        [-0.67, 0.16],
        [-0.25, 0.16],
      ])
        p.add(
          "paint",
          loft(
            [
              [0, 0.11],
              [0.012, 0.11],
            ],
            14,
            { shut: "last" },
          ),
          DARK,
          [x, 0.943, z],
        );
      p.add(
        "paint",
        loft(
          [
            [0, 0.14],
            [0.2, 0.145],
          ],
          14,
          { shut: "last" },
        ),
        "#b8543a",
        [-0.67, 0.955, -0.14],
      )
        .add(
          "paint",
          loft(
            [
              [0, 0.12],
              [0.12, 0.13],
            ],
            14,
            { shut: "last" },
          ),
          "#3f6b7b",
          [-0.25, 0.955, -0.14],
        )
        .add(
          "paint",
          loft(
            [
              [0, 0.1],
              [0.045, 0.13],
            ],
            14,
            { shut: "first" },
          ),
          DARK,
          [-0.67, 0.955, 0.16],
        )
        .add("paint", rod([-0.56, 0.99, 0.2], [-0.36, 1.01, 0.34], 0.012, 5), PALE);
      p.add("wood", soft(0.44, 0.024, 0.3, 0.006), "#d9b48a", [0.4, 0.955, 0.1]);
      heap(p, 0.4, 0.99, 0.08, 0.3, 0.2, DISHES[2], dice);
      for (let k = 0; k < 6; k++)
        p.add(
          "paint",
          loft(
            [
              [0, 0.1],
              [0.012, 0.13],
            ],
            12,
            { shut: "first" },
          ),
          "#f4efe6",
          [0.74, 0.945 + k * 0.016, -0.12],
        );
      p.add(
        "wood",
        loft(
          [
            [1.78, 0.5, 0.36, -0.45, 0],
            [2.02, 0.34, 0.24, -0.45, -0.06],
            [2.3, 0.3, 0.2, -0.45, -0.1],
          ],
          4,
          { start: Math.PI / 4, shut: "first" },
        ),
        PALE,
      );
      p.add("wood", soft(0.86, 0.035, 0.28, 0.008), OAK, [0.45, 1.5, -0.2]).add(
        "wood",
        soft(0.86, 0.035, 0.28, 0.008),
        OAK,
        [0.45, 1.86, -0.2],
      );
      for (const y of [1.52, 1.88])
        for (let k = 0; k < 5; k++)
          jar(
            p,
            0.12 + k * 0.165,
            y,
            -0.18,
            0.055,
            0.16 + dice() * 0.07,
            pick(dice, ["#d9a441", "#b8543a", "#e9d8ae", "#7f9a3f", "#8a5a3c"]),
            "#6b4a2c",
          );
      return p;
    },
  },
  fridge: {
    against: "wall",
    for: ["court"],
    make: () => {
      const p = new Piece(),
        w = 1.3,
        h = 2.1;
      for (const x of [-w / 2 + 0.03, 0, w / 2 - 0.03]) p.add("wood", slab(0.06, h, 0.6), PALE, [x, h / 2, 0]);
      p.add("paint", slab(w, h, 0.02, "z"), "#eef2ec", [0, h / 2, -0.29])
        .add("wood", slab(w, 0.24, 0.62), PALE, [0, h - 0.12, 0])
        .add("wood", slab(w, 0.22, 0.6), PALE, [0, 0.11, 0])
        .add("paint", slab(w - 0.14, 0.02, 0.05), "#fff6e0", [0, h - 0.26, 0.2]);
      for (let row = 0; row < 5; row++) {
        const y = 0.24 + row * 0.32;
        p.add("paint", slab(w - 0.12, 0.016, 0.5), "#e4e0d4", [0, y, -0.02]);
        for (let k = 0; k < 12; k++)
          if (k !== 6 || row) {
            const x = -0.55 + k * 0.1,
              c = ["#c8553d", "#e0a040", "#5d8f4b", "#4c8a93", "#f1e3c4"][(Math.floor(k / 2) + row * 2) % 5];
            p.add(
              "paint",
              loft(
                [
                  [0, 0.036],
                  [0.15, 0.036],
                  [0.21, 0.014],
                ],
                6,
                { shut: "last" },
              ),
              c,
              [x, y + 0.008, 0.13],
            );
          }
      }
      for (const x of [-w / 4, w / 4]) p.add("glass", slab(w / 2 - 0.06, h - 0.5, 0.01), OAK, [x, h / 2 - 0.02, 0.29]);
      for (const x of [-0.07, 0.07]) p.add("wood", rod([x, 0.85, 0.32], [x, 1.35, 0.32], 0.013, 5), OAK);
      return p;
    },
  },
  ...Object.fromEntries(
    (
      [
        ["dine", 406, 4],
        ["dine_two", 407, 2],
        ["dine_free", 408, 0],
      ] as [string, number, number][]
    ).map(([id, seed, full]) => [
      id,
      {
        against: "middle",
        for: ["court"],
        make: () => {
          const p = new Piece(),
            dice = lots(seed);
          p.add("wood", soft(1.2, 0.04, 0.8, 0.012), OAK, [0, 0.74, 0]);
          for (const x of [-0.5, 0.5])
            for (const z of [-0.3, 0.3])
              p.add(
                "wood",
                loft(
                  [
                    [0, 0.02],
                    [0.72, 0.028],
                  ],
                  6,
                  { shut: "none" },
                ),
                PALE,
                [x, 0, z],
              );
          for (const s of [-1, 1])
            for (const x of [-0.3, 0.3])
              p.join(
                chair(OAK),
                [x + (dice() - 0.5) * 0.05, 0, s * 0.66],
                [0, (s > 0 ? Math.PI : 0) + (dice() - 0.5) * 0.24, 0],
              );
          [
            [-0.3, 0.2],
            [0.3, -0.2],
            [0.3, 0.2],
            [-0.3, -0.2],
          ]
            .slice(0, full)
            .forEach(([x, z]) => tray(p, x, 0.77, z, (z > 0 ? 0 : Math.PI) + (dice() - 0.5) * 0.3, dice));
          if (!full) {
            cup(p, 0.1, 0.762, 0.12, "#c65f3a");
            cup(p, -0.2, 0.762, -0.1, "#f4efe6");
          }
          p.add("paint", soft(0.09, 0.1, 0.09, 0.008), "#4c6f69", [0, 0.81, 0]);
          return p;
        },
      },
    ]),
  ),
  divider: {
    against: "middle",
    for: ["court"],
    make: () => {
      const p = new Piece(),
        w = 2.4,
        d = 0.46,
        h = 0.72;
      for (const s of [-1, 1])
        for (let k = 0; k < 4; k++) {
          p.add("wood", soft(w, h / 4 - 0.01, 0.04, 0.006), k % 2 ? OAK : PALE, [0, h / 8 + (k * h) / 4, (s * d) / 2]);
          p.add("wood", soft(0.04, h / 4 - 0.01, d, 0.006), OAK, [(s * w) / 2, h / 8 + (k * h) / 4, 0]);
        }
      p.add("wood", soft(w + 0.1, 0.035, 0.09, 0.008), OAK, [0, h + 0.01, d / 2])
        .add("wood", soft(w + 0.1, 0.035, 0.09, 0.008), OAK, [0, h + 0.01, -d / 2])
        .add("paint", slab(w - 0.06, 0.02, d - 0.06), "#3a281b", [0, h - 0.06, 0]);
      return p;
    },
  },
};

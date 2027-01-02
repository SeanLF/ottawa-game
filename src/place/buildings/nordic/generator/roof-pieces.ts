import { cap } from "./cap-lamp.ts";
import type { Colour, Slot } from "./material-slots.ts";
import { shaded, WHITE } from "./material-slots.ts";
import type { Frame, Point, Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";

const tin = "painted_metal";
const DARK: Colour = [0.05, 0.05, 0.055];
const POT: Colour = [1, 0.62, 0.42];
const HUT = { wide: 3.2, deep: 2.6, high: 2.4 };
export const MAST = { high: 2.15, off: 0.19 };
export const LINES = { high: 1.95, long: 6, out: [-0.33, 0.33] as const };
export const TERRACE = { wide: 3.7, deep: 2.9, floor: 0.14 };
const turned = (angle: number): Frame => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return { at: [0, 0, 0], u: [-c, 0, -s], out: [s, 0, -c] };
};
const quarters = [0, 1, 2, 3].map((k) => turned((k * Math.PI) / 2));
function skirt(mesh: Mesh, half: Spot, high: number) {
  mesh.block(
    tin,
    shaded(WHITE, 0.55),
    KIT,
    [-half[0] - 0.12, half[0] + 0.12],
    [0, 0.015],
    [-half[1] - 0.12, half[1] + 0.12],
  );
  mesh.block(tin, shaded(WHITE, 0.7), KIT, [-half[0], half[0]], [0, high], [-half[1], half[1]], 0.01);
}
export function hatch() {
  const mesh = new Mesh();
  skirt(mesh, [0.5, 0.4], 0.28);
  mesh.block(tin, WHITE, KIT, [-0.55, 0.55], [0.27, 0.34], [-0.45, 0.45], 0.012);
  mesh.block(tin, shaded(WHITE, 0.9), KIT, [-0.42, 0.42], [0.34, 0.36], [-0.32, 0.32], 0.01);
  mesh.tube(
    "iron",
    WHITE,
    KIT,
    [
      [-0.1, 0.3, 0.45],
      [-0.1, 0.3, 0.52],
      [0.1, 0.3, 0.52],
      [0.1, 0.3, 0.45],
    ],
    0.008,
    6,
  );
  return mesh;
}
export function roofWindow() {
  const mesh = new Mesh();
  const [half, long] = [0.39, 0.59];
  const frame = shaded(WHITE, 0.3);
  mesh.block(
    tin,
    shaded(WHITE, 0.45),
    KIT,
    [-half - 0.1, half + 0.1],
    [-0.02, 0.014],
    [-long - 0.12, long + 0.16],
    0.004,
  );
  for (const way of [-1, 1]) {
    const beside: Spot = way < 0 ? [-half, -half + 0.07] : [half - 0.07, half];
    const across: Spot = way < 0 ? [-long, -long + 0.08] : [long - 0.08, long];
    mesh.block(tin, frame, KIT, beside, [0, 0.095], [-long, long], 0.006);
    mesh.block(tin, frame, KIT, [-half + 0.07, half - 0.07], [0, 0.092], across, 0.006);
  }
  mesh.box("glass_window", WHITE, KIT, [-half + 0.06, half - 0.06], [0.07, 0.078], [-long + 0.07, long - 0.07], "t");
  return mesh;
}
export function louvre() {
  const mesh = new Mesh();
  mesh.block(tin, shaded(WHITE, 0.8), KIT, [-0.27, 0.27], [-0.01, 0.01], [-0.27, 0.27], 0.004);
  mesh.block(tin, DARK, KIT, [-0.15, 0.15], [0, 0.1], [-0.15, 0.15], 0.004);
  mesh.block(tin, WHITE, KIT, [-0.21, 0.21], [0.085, 0.14], [-0.21, 0.21], 0.018);
  return mesh;
}
export function ventPipe(high: number) {
  const mesh = new Mesh();
  const profile: Spot[] = [
    [0.16, 0],
    [0.16, 0.012],
    [0.07, 0.14],
    [0.055, 0.15],
    [0.055, high],
    [0.043, high],
    [0.043, high - 0.2],
  ];
  mesh.lathe(tin, WHITE, KIT, [0, 0, 0], profile, 24);
  return mesh.smoothed(35);
}
export function ventCap() {
  const mesh = new Mesh();
  const at: Point = [0, 0, 0];
  mesh.lathe(
    tin,
    WHITE,
    KIT,
    at,
    [
      [0.24, 0],
      [0.24, 0.015],
      [0.12, 0.1],
      [0.11, 0.62],
    ],
    24,
  );
  mesh.lathe(
    tin,
    DARK,
    KIT,
    at,
    [
      [0.11, 0.62],
      [0.001, 0.62],
    ],
    24,
  );
  mesh.lathe(
    tin,
    shaded(WHITE, 0.85),
    KIT,
    at,
    [
      [0.001, 0.72],
      [0.22, 0.7],
      [0.22, 0.73],
      [0.03, 0.85],
      [0.001, 0.85],
    ],
    24,
  );
  for (const frame of quarters) mesh.block(tin, WHITE, frame, [-0.012, 0.012], [0.55, 0.74], [0.108, 0.114], 0.001);
  return mesh.smoothed(35);
}
export function turbine() {
  const mesh = new Mesh();
  const at: Point = [0, 0, 0];
  mesh.lathe(
    tin,
    WHITE,
    KIT,
    at,
    [
      [0.3, 0],
      [0.3, 0.015],
      [0.17, 0.1],
      [0.16, 0.3],
      [0.19, 0.31],
      [0.19, 0.33],
      [0.001, 0.33],
    ],
    24,
  );
  const ribs: Spot[] = [
    [0.17, 0.33],
    [0.23, 0.42],
    [0.24, 0.5],
    [0.2, 0.6],
    [0.12, 0.67],
  ];
  const count = 18;
  for (let n = 0; n < count; n++) {
    const [a, b] = [n, n + 0.85].map((k) => (k / count) * 2 * Math.PI);
    const spot = ([r, y]: Spot, angle: number, by: number): Point => [
      Math.cos(angle) * (r + by),
      y,
      Math.sin(angle) * (r + by),
    ];
    for (const [k, low] of ribs.slice(0, -1).entries()) {
      const high = ribs[k + 1];
      const four = [spot(low, a, 0), spot(low, b, -0.05), spot(high, b, -0.05), spot(high, a, 0)];
      mesh.face(tin, WHITE, four);
      mesh.face(tin, shaded(WHITE, 0.6), four.toReversed());
    }
  }
  mesh.lathe(
    tin,
    WHITE,
    KIT,
    at,
    [
      [0.13, 0.66],
      [0.13, 0.68],
      [0.001, 0.71],
    ],
    24,
  );
  return mesh.smoothed(35);
}
export function fan() {
  const mesh = new Mesh();
  skirt(mesh, [0.42, 0.42], 0.32);
  const profile: Spot[] = [
    [0.3, 0.32],
    [0.3, 0.44],
    [0.54, 0.47],
    [0.55, 0.53],
    [0.5, 0.64],
    [0.34, 0.75],
    [0.17, 0.79],
    [0.17, 0.87],
    [0.14, 0.89],
    [0.001, 0.89],
  ];
  mesh.lathe(tin, WHITE, KIT, [0, 0, 0], profile, 24);
  return mesh.smoothed(50);
}
export function skylight() {
  const mesh = new Mesh();
  const [half, foot, top] = [0.66, 0.34, 0.74];
  skirt(mesh, [0.7, 0.7], 0.3);
  mesh.block(tin, WHITE, KIT, [-0.73, 0.73], [0.29, foot], [-0.73, 0.73], 0.01);
  for (const frame of quarters) {
    mesh.face("glass_window", WHITE, [
      inFrame(frame, -half, foot, half),
      inFrame(frame, half, foot, half),
      inFrame(frame, 0, top, 0),
    ]);
    mesh.tube(
      tin,
      WHITE,
      frame,
      [
        [-half, foot, half],
        [0, top, 0],
      ],
      0.022,
      6,
    );
    for (const u of [-half / 3, half / 3])
      mesh.tube(
        tin,
        WHITE,
        frame,
        [
          [u, foot, half],
          [0, top, 0],
        ],
        0.012,
        5,
      );
  }
  return mesh;
}
export function unit() {
  const mesh = new Mesh();
  skirt(mesh, [0.95, 0.55], 0.16);
  mesh.block(tin, WHITE, KIT, [-1, 1], [0.16, 1.2], [-0.6, 0.6], 0.012);
  for (const [frame, wide] of [
    [quarters[0], 1],
    [quarters[2], 1],
  ] as const) {
    for (const u of [-0.34, 0.33]) mesh.box(tin, DARK, frame, [u - 0.004, u + 0.004], [0.2, 1.16], [0.6, 0.602], "f");
    mesh.box(tin, DARK, frame, [-0.9 * wide, -0.42], [0.34, 1.06], [0.6, 0.603], "f");
    for (let k = 0; k < 9; k++) {
      const y = 0.36 + k * 0.077;
      mesh.extrude(
        tin,
        shaded(WHITE, 0.92),
        frame,
        [
          [0.603, y],
          [0.635, y - 0.006],
          [0.637, y],
          [0.603, y + 0.05],
        ],
        [-0.9, -0.42],
      );
    }
    mesh.block(tin, shaded(WHITE, 0.4), frame, [0.55, 0.6], [0.62, 0.74], [0.6, 0.63], 0.005);
  }
  const hood: Spot[] = [
    [0.6, 0.5],
    [0.95, 0.5],
    [0.95, 0.56],
    [0.6, 0.98],
  ];
  mesh.extrude(tin, shaded(WHITE, 0.96), { ...quarters[0], at: [0, 0, 0] }, hood, [0.4, 0.94]);
  for (const u of [-0.5, 0.45]) {
    mesh.lathe(
      tin,
      shaded(WHITE, 0.9),
      KIT,
      [u, 1.2, 0],
      [
        [0.42, 0],
        [0.42, 0.09],
        [0.38, 0.09],
        [0.38, 0.01],
      ],
      24,
    );
    mesh.lathe(
      tin,
      DARK,
      KIT,
      [u, 1.205, 0],
      [
        [0.38, 0],
        [0.001, 0],
      ],
      24,
    );
    for (const r of [0.12, 0.24, 0.35])
      mesh.lathe(
        "iron",
        WHITE,
        KIT,
        [u, 1.28, 0],
        [
          [r + 0.006, 0],
          [r, 0.006],
          [r - 0.006, 0],
        ],
        24,
      );
    for (const frame of quarters.slice(0, 2))
      mesh.box("iron", WHITE, { ...frame, at: inFrame(KIT, u, 1.284, 0) }, [-0.4, 0.4], [0, 0.006], [-0.008, 0.008]);
    mesh.lathe(
      tin,
      shaded(WHITE, 0.3),
      KIT,
      [u, 1.21, 0],
      [
        [0.08, 0],
        [0.08, 0.05],
        [0.001, 0.055],
      ],
      24,
    );
  }
  return mesh.smoothed(35);
}
export function gasPipe() {
  const mesh = new Mesh();
  const y = 0.17;
  mesh.tube(
    tin,
    WHITE,
    KIT,
    [
      [-1.55, 0, 0],
      [-1.55, y - 0.04, 0],
      [-1.51, y, 0],
      [1.51, y, 0],
      [1.55, y - 0.04, 0],
      [1.55, 0, 0],
    ],
    0.024,
    8,
  );
  for (const u of [-1.2, 0, 1.2])
    mesh.block("timber", shaded(WHITE, 0.6), KIT, [u - 0.05, u + 0.05], [0, y - 0.02], [-0.15, 0.15], 0.006);
  return mesh;
}
export function aerial() {
  const mesh = new Mesh();
  const iron = "iron";
  mesh.tube(
    iron,
    WHITE,
    KIT,
    [
      [0, 0, 0],
      [0, 2.6, 0],
    ],
    0.02,
    6,
  );
  for (const [k, half] of [0.62, 0.5, 0.42, 0.38, 0.35, 0.32, 0.3].entries()) {
    const at = -0.35 + k * 0.17;
    mesh.tube(
      iron,
      WHITE,
      KIT,
      [
        [-half, 2.5, at],
        [half, 2.5, at],
      ],
      0.007,
      5,
    );
  }
  mesh.tube(
    iron,
    WHITE,
    KIT,
    [
      [0, 2.48, -0.45],
      [0, 2.48, 0.8],
    ],
    0.012,
    6,
  );
  for (const frame of quarters.slice(1))
    mesh.tube(
      iron,
      WHITE,
      frame,
      [
        [0, 1.5, 0],
        [0, 0, 0.9],
      ],
      0.004,
      4,
    );
  return mesh;
}
export function mast() {
  const mesh = new Mesh();
  mesh.tube(
    "iron",
    WHITE,
    KIT,
    [
      [0, -1.05, 0],
      [0, MAST.high, 0],
    ],
    0.021,
    6,
  );
  for (const y of [-0.95, -0.3])
    mesh.block("iron", WHITE, KIT, [-0.09, 0.09], [y, y + 0.05], [-MAST.off, 0.028], 0.004);
  return mesh;
}
export function yagi() {
  const mesh = new Mesh();
  const rod = (half: number, y: number, at: number) =>
    mesh.tube(
      "iron",
      WHITE,
      KIT,
      [
        [-half, y, at],
        [half, y, at],
      ],
      0.009,
      4,
    );
  mesh.box("iron", WHITE, KIT, [-0.012, 0.012], [-0.012, 0.012], [-0.2, 1.05]);
  for (let k = 0; k < 8; k++) rod(0.17 - 0.008 * k, 0, 0.12 + k * 0.125);
  for (const way of [-1, 1]) for (const by of [0.09, 0.18, 0.27]) rod(0.24, way * by, 0.55 * by - 0.16);
  return mesh;
}
export function dish() {
  const mesh = new Mesh();
  const [high, lean, bowl] = [0.92, 0.32, 0.75];
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const spot = (r: number, turn: number, back: number): Point => {
    const [v, o] = [Math.sin(turn) * r, bowl * r * r - back];
    return inFrame(KIT, Math.cos(turn) * r * 0.92, high + v * c + o * s, 0.14 + o * c - v * s);
  };
  const [rings, sides] = [[0, 0.13, 0.24, 0.33, 0.37], 20];
  const angle = (n: number) => (n / sides) * 2 * Math.PI;
  for (let n = 0; n < sides; n++) {
    const [a, e] = [angle(n), angle(n + 1)];
    for (const [k, low] of rings.slice(0, -1).entries()) {
      const far = rings[k + 1];
      const four = (back: number) => [spot(low, a, back), spot(far, a, back), spot(far, e, back), spot(low, e, back)];
      mesh.face(tin, WHITE, four(0));
      mesh.face(tin, shaded(WHITE, 0.75), four(0.012).toReversed());
    }
    const rim = rings[rings.length - 1];
    mesh.face(tin, WHITE, [spot(rim, a, 0), spot(rim, a, 0.012), spot(rim, e, 0.012), spot(rim, e, 0)]);
  }
  mesh.tube(
    tin,
    shaded(WHITE, 0.6),
    KIT,
    [
      [0, high - 0.33, 0.25],
      [0, high - 0.27, 0.5],
      [0, high - 0.14, 0.62],
    ],
    0.013,
    6,
  );
  mesh.block(tin, shaded(WHITE, 0.3), KIT, [-0.035, 0.035], [high - 0.17, high - 0.08], [0.55, 0.68], 0.012);
  mesh.block(tin, shaded(WHITE, 0.4), KIT, [-0.06, 0.06], [high - 0.12, high + 0.08], [0.01, 0.13], 0.01);
  mesh.tube(
    tin,
    shaded(WHITE, 0.6),
    KIT,
    [
      [0, 0.02, 0],
      [0, high + 0.1, 0],
    ],
    0.025,
    8,
  );
  for (const at of [-0.24, 0.24]) {
    mesh.block("iron", WHITE, KIT, [at - 0.02, at + 0.02], [0.02, 0.05], [-0.34, 0.34], 0.004);
    mesh.block("iron", WHITE, KIT, [-0.34, 0.34], [0.02, 0.045], [at - 0.02, at + 0.02], 0.004);
    mesh.block("concrete", WHITE, KIT, [-0.2, 0.2], [0.05, 0.13], [at - 0.1, at + 0.1], 0.012);
  }
  return mesh.smoothed(40);
}
export function clothesPosts() {
  const mesh = new Mesh();
  const { high, long, out } = LINES;
  for (const way of [-1, 1]) {
    const u = way * (long / 2 + 0.03);
    mesh.block(tin, shaded(WHITE, 0.6), KIT, [u - 0.17, u + 0.17], [0, 0.014], [-0.17, 0.17], 0.004);
    mesh.tube(
      tin,
      WHITE,
      KIT,
      [
        [u, 0, 0],
        [u, high + 0.02, 0],
      ],
      0.03,
      8,
    );
    mesh.block(tin, WHITE, KIT, [u - 0.022, u + 0.022], [high - 0.02, high + 0.03], [-0.62, 0.62], 0.005);
    mesh.tube(
      tin,
      WHITE,
      KIT,
      [
        [u, high - 0.45, 0],
        [u, high - 0.02, 0.4],
      ],
      0.012,
      5,
    );
    mesh.tube(
      tin,
      WHITE,
      KIT,
      [
        [u, high - 0.45, 0],
        [u, high - 0.02, -0.4],
      ],
      0.012,
      5,
    );
  }
  for (const at of [-0.56, ...out, 0.56]) {
    const line = Array.from({ length: 9 }, (_, k): Point => {
      const share = k / 4 - 1;
      return [(share * long) / 2, high - 0.12 * (1 - share * share), at];
    });
    mesh.tube("sign_paint", shaded(WHITE, 0.7), KIT, line, 0.004, 3);
  }
  return mesh;
}
export function duct() {
  const mesh = new Mesh();
  const zinc = "tin";
  const [low, high, half] = [0.36, 0.84, 0.24];
  mesh.block(tin, shaded(WHITE, 0.5), KIT, [-1.6, -0.9], [0, 0.16], [-half - 0.1, half + 0.1], 0.012);
  mesh.box(zinc, WHITE, KIT, [-1.49, -1.01], [0.16, high], [-half, half], "fblrt");
  mesh.box(zinc, WHITE, KIT, [-1.01, 1.45], [low, high], [-half, half], "fbrtd");
  for (const u of [-0.95, -0.15, 0.65, 1.43])
    mesh.block(
      zinc,
      shaded(WHITE, 0.85),
      KIT,
      [u - 0.02, u + 0.02],
      [low - 0.03, high + 0.03],
      [-half - 0.03, half + 0.03],
      0.004,
    );
  for (const u of [-0.55, 1.05]) {
    for (const at of [-half - 0.02, half + 0.02])
      mesh.box("iron", WHITE, KIT, [u - 0.02, u + 0.02], [0, low], [at - 0.02, at + 0.02], "fblr");
    mesh.box("iron", WHITE, KIT, [u - 0.02, u + 0.02], [low - 0.04, low], [-half - 0.04, half + 0.04]);
  }
  const at: Point = [1.12, 0, 0];
  mesh.lathe(
    zinc,
    WHITE,
    KIT,
    at,
    [
      [0.2, high],
      [0.2, 1.5],
      [0.215, 1.5],
      [0.215, 1.54],
      [0.2, 1.54],
      [0.2, 2.2],
      [0.17, 2.2],
      [0.17, 1.9],
    ],
    24,
  );
  mesh.lathe(
    zinc,
    shaded(WHITE, 0.9),
    KIT,
    at,
    [
      [0.001, 2.34],
      [0.33, 2.3],
      [0.33, 2.33],
      [0.001, 2.52],
    ],
    24,
  );
  for (const frame of quarters)
    mesh.box("iron", WHITE, { ...frame, at: inFrame(KIT, ...at) }, [-0.012, 0.012], [2.1, 2.36], [0.2, 0.206]);
  return mesh.smoothed(40);
}
export function terrace() {
  const mesh = new Mesh();
  const { wide, deep, floor } = TERRACE;
  const [w, d, wood] = [wide / 2, deep / 2, "raw_wood" as const];
  const boards = 20;
  for (let k = 0; k < boards; k++) {
    const [from, to] = [k, k + 1].map((n) => -d + (n * deep) / boards);
    const tone = shaded([0.42, 0.33, 0.25], 0.86 + 0.28 * ((k * 0.618) % 1));
    mesh.box(wood, tone, KIT, [-w, w], [floor - 0.03, floor], [from + 0.004, to - 0.004], "tlr");
  }
  mesh.box(wood, [0.16, 0.13, 0.1], KIT, [-w + 0.02, w - 0.02], [0, floor - 0.012], [-d + 0.02, d - 0.02], "fblrt");
  const paint = "painted_wood";
  const [low, high] = [floor + 0.06, floor + 1.02];
  for (const [k, frame] of quarters.entries()) {
    const [half, away] = k % 2 ? [d, w] : [w, d];
    const side = { ...frame, at: inFrame(frame, 0, 0, away - 0.05) };
    const from = k === 2 ? -half + 0.95 : -half;
    mesh.box(paint, WHITE, side, [-half - 0.04, -half + 0.04], [0, high + 0.05], [-0.04, 0.04], "fblrt");
    if (k === 2) mesh.box(paint, WHITE, side, [from - 0.04, from + 0.04], [0, high + 0.05], [-0.04, 0.04], "fblrt");
    for (const y of [low + 0.16, high - 0.22])
      mesh.box(paint, shaded(WHITE, 0.8), side, [from, half], [y, y + 0.08], [-0.03, 0.005], "fbtd");
    const many = Math.round((half - from) / 0.145);
    for (let n = 1; n < many; n++) {
      const u = from + ((half - from) * n) / many;
      const tone = shaded(WHITE, 0.88 + 0.2 * ((n * 0.618 + k * 0.3) % 1));
      mesh.box(paint, tone, side, [u - 0.045, u + 0.045], [low, high], [0.006, 0.026], "fblrt");
    }
  }
  return mesh;
}
export function stack(slot: Slot) {
  const mesh = new Mesh();
  const [u, out]: Spot[] = [
    [-0.46, 0.46],
    [-0.29, 0.29],
  ];
  const grown = ([a, b]: Spot, by: number): Spot => [a - by, b + by];
  mesh.box(slot, WHITE, KIT, u, [-1.4, 1.42], out, "fblr");
  for (const [k, by] of [0.03, 0.06, 0.03].entries())
    mesh.box(slot, WHITE, KIT, grown(u, by), [1.42 + k * 0.076, 1.496 + k * 0.076], grown(out, by), "fblrtd");
  mesh.block("cut_stone", shaded(WHITE, 0.7), KIT, grown(u, 0.05), [1.648, 1.72], grown(out, 0.05), 0.02);
  for (const at of [-0.24, 0.2]) {
    const pot: Spot[] = [
      [0.13, 1.72],
      [0.1, 1.98],
      [0.125, 2],
      [0.125, 2.06],
      [0.085, 2.06],
      [0.085, 1.9],
    ];
    mesh.lathe("cut_stone", POT, KIT, [at, 0, 0], pot, 12);
  }
  return mesh;
}
export function hut(slot: Slot) {
  const mesh = new Mesh();
  const { wide, deep, high } = HUT;
  const [w, d] = [wide / 2, deep / 2];
  const door: Spot = [-0.95, 0];
  mesh.box(slot, WHITE, KIT, [-w, w], [0, high - 0.3], [-d, d], "blr");
  mesh.sheet(
    slot,
    WHITE,
    { ...KIT, at: inFrame(KIT, 0, 0, d) },
    [
      [-w, 0],
      [door[0], 0],
      [door[0], 2.08],
      [door[1], 2.08],
      [door[1], 0],
      [w, 0],
      [w, high - 0.3],
      [-w, high - 0.3],
    ],
    [],
  );
  mesh.box(tin, shaded(WHITE, 0.55), KIT, door, [0, 2.08], [d - 0.09, d - 0.05], "f");
  for (const u of door)
    mesh.block(tin, shaded(WHITE, 0.4), KIT, [u - 0.03, u + 0.03], [0, 2.1], [d - 0.09, d + 0.012], 0.004);
  mesh.block(
    tin,
    shaded(WHITE, 0.4),
    KIT,
    [door[0] - 0.03, door[1] + 0.03],
    [2.06, 2.12],
    [d - 0.09, d + 0.012],
    0.004,
  );
  mesh.block(
    "cut_stone",
    shaded(WHITE, 0.6),
    KIT,
    [door[0] - 0.05, door[1] + 0.05],
    [0, 0.12],
    [d - 0.08, d + 0.1],
    0.01,
  );
  mesh.block("iron", WHITE, KIT, [door[1] - 0.12, door[1] - 0.08], [0.98, 1.1], [d - 0.05, d - 0.01], 0.004);
  mesh.block(tin, WHITE, KIT, [0.5, 1.1], [1.35, 1.85], [d, d + 0.03], 0.006);
  for (let k = 0; k < 6; k++)
    mesh.box(tin, DARK, KIT, [0.55, 1.05], [1.41 + k * 0.07, 1.44 + k * 0.07], [d + 0.03, d + 0.031], "f");
  mesh.box("iron", WHITE, KIT, [-0.48, -0.46], [2.36, 2.38], [d, d + 0.17], "flrtd");
  cap(mesh, KIT, [-0.47, 2.2, d + 0.16]);
  const rim: Spot[] = [
    [0, high - 0.32],
    [0.08, high - 0.32],
    [0.08, high - 0.06],
    [0.1, high - 0.06],
    [0.1, high],
    [-0.2, high],
  ];
  for (const [k, frame] of quarters.entries()) {
    const [half, away] = k % 2 ? [d, w] : [w, d];
    mesh.extrude(
      tin,
      shaded(WHITE, 0.65),
      { ...frame, at: inFrame(frame, 0, 0, away) },
      rim,
      [-half, half],
      "",
      [1, 1],
    );
  }
  mesh.box(
    "gravel_roof",
    shaded(WHITE, 0.6),
    KIT,
    [-w + 0.1, w - 0.1],
    [high - 0.05, high - 0.04],
    [-d + 0.1, d - 0.1],
    "t",
  );
  return mesh;
}
export function tank() {
  const mesh = new Mesh();
  const [r, low, high] = [1.02, 1.1, 2.75];
  const wood = shaded(WHITE, 0.55);
  for (const x of [-0.7, 0.7]) {
    for (const z of [-0.7, 0.7])
      mesh.block("iron", WHITE, KIT, [x - 0.05, x + 0.05], [0, low - 0.12], [z - 0.05, z + 0.05], 0.004);
    mesh.block("iron", WHITE, KIT, [x - 0.06, x + 0.06], [low - 0.24, low - 0.1], [-1, 1], 0.004);
  }
  for (const frame of quarters)
    mesh.tube(
      "iron",
      WHITE,
      frame,
      [
        [-0.7, 0.05, 0.7],
        [0.7, low - 0.25, 0.7],
      ],
      0.016,
      5,
    );
  mesh.box("timber", wood, KIT, [-1, 1], [low - 0.1, low], [-1, 1], "fblrtd");
  const sides = 28;
  for (let n = 0; n < sides; n++) {
    const [a, b] = [n, n + 1].map((k) => (k / sides) * 2 * Math.PI);
    const at = (angle: number, y: number) => inFrame(KIT, Math.cos(angle) * r, y, -Math.sin(angle) * r);
    const arc = (2 * Math.PI * r) / sides;
    const uv: Spot[] = [
      [n * arc, 0],
      [(n + 1) * arc, 0],
      [(n + 1) * arc, low - high],
      [n * arc, low - high],
    ];
    mesh.face("timber", shaded(wood, n % 3 ? 1 : 0.82), [at(a, low), at(b, low), at(b, high), at(a, high)], uv);
  }
  for (const y of [1.2, 1.45, 1.75, 2.1, 2.5])
    mesh.lathe(
      "iron",
      WHITE,
      KIT,
      [0, y, 0],
      [
        [r, 0],
        [r + 0.014, 0],
        [r + 0.014, 0.035],
        [r, 0.035],
      ],
      sides,
    );
  mesh.lathe(
    "metal_seam",
    shaded(WHITE, 0.8),
    KIT,
    [0, high, 0],
    [
      [0.001, -0.02],
      [r + 0.1, -0.02],
      [r + 0.1, 0.03],
      [0.08, 0.52],
      [0.001, 0.54],
    ],
    24,
  );
  return mesh.smoothed(35);
}

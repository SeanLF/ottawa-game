import { BufferAttribute, BufferGeometry } from "three";
import { join as joined } from "../../../base/drawing/shape.ts";
import { GLASS } from "./aimed-surface.ts";
import {
  ASH,
  type Bead,
  BLUE,
  bead,
  box,
  DARK,
  GALV,
  GREEN,
  grounded,
  IRON,
  market,
  OAK,
  PALE,
  type Point,
  RED,
  SPLINT,
  sidesOf,
  turned,
} from "./nordic-street-parts.ts";
import { GLOW, painted, WOOD } from "./shape-primitives.ts";

const benchRibPlain = (): BufferGeometry =>
  grounded(
    joined([
      box([1.7, 0.03, 0.52], [0, 0.446, 0], SPLINT),
      box([1.74, 0.33, 0.03], [0, 0.84, -0.34], PALE, WOOD),
      ...[-0.85, 0.85].flatMap((x) => [
        box([0.04, 0.43, 0.04], [x, 0.215, 0.24], ASH, WOOD),
        box([0.04, 0.72, 0.04], [x, 0.36, -0.31], ASH, WOOD),
      ]),
      ...[-0.62, -0.3, 0, 0.3, 0.62].map((x) => box([0.025, 0.75, 0.025], [x, 0.5, -0.34], ASH, WOOD)),
      box([1.86, 0.04, 0.04], [0, 0.72, -0.3], RED, undefined, -0.2),
    ]),
  );
const ribAt = (x: number, k: number, fine: boolean): BufferGeometry => {
  const wide = 1.76,
    seat = 0.43,
    top = 0.71 + 0.33 * Math.min(1.1, Math.max(0, x / wide + 0.5)) ** 1.7,
    low = k === 0 || k === 6 ? 0 : 0.105 + 0.02 * Math.cos(x * 3),
    edge = k === 0 || k === 6 ? 0.0165 : 0.0115,
    lean = (y: number): number => -0.27 - 0.16 * Math.min(1, Math.max(0, (y - seat) / 0.6)) ** 1.35,
    back: Bead[] = [1, 2, 3].map((q) => {
      const y = seat + ((top - seat) * q) / 3;
      return [x, y, lean(y), edge];
    });
  if (k === 0 || k === 6)
    return joined([
      bead(
        [
          [x, seat, 0.262, edge],
          [x, 0.3, 0.25, edge],
          [x, 0.004, 0.285, edge],
        ],
        ASH,
        fine,
        4,
        WOOD,
      ),
      bead([[x, 0.004, -0.315, edge], [x, 0.28, -0.262, edge], [x, seat, -0.275, edge], ...back], ASH, fine, 4, WOOD),
    ]);
  return bead(
    [
      [x, seat, 0.262, edge],
      [x, 0.28, 0.2, edge],
      [x, low, 0.02, edge],
      [x, 0.3, -0.262, edge],
      [x, seat, -0.275, edge],
      ...back,
    ],
    k === 5 ? PALE : ASH,
    fine,
    4,
    WOOD,
  );
};
const benchRibFine = (): BufferGeometry => {
  const wide = 1.76,
    seat = 0.43,
    rise = (x: number): number => 0.71 + 0.33 * Math.min(1.1, Math.max(0, x / wide + 0.5)) ** 1.7,
    lean = (y: number): number => -0.27 - 0.16 * Math.min(1, Math.max(0, (y - seat) / 0.6)) ** 1.35;
  return grounded(
    joined([
      ...[-0.85, -0.57, -0.28, 0, 0.28, 0.57, 0.85].map((x, k) => ribAt(x, k, true)),
      box([1.7, 0.022, 0.52], [0, 0.444, 0], SPLINT),
      box([1.7, 0.04, 0.035], [0, seat, 0.262], ASH, WOOD),
      box([1.7, 0.04, 0.035], [0, seat, -0.262], ASH, WOOD),
      bead(
        [-0.86, -0.3, 0.3, 0.86].map((x) => [x, rise(x) + 0.012, lean(rise(x)) - 0.002, 0.021]),
        RED,
        true,
        4,
      ),
      ...[-0.85, 0.85].flatMap((x) =>
        [0.285, -0.315].map((z) =>
          turned(
            [
              [0.034, 0],
              [0.034, 0.006],
              [0.021, 0.012],
              [0.019, 0.05],
              [0.0165, 0.052],
            ],
            5,
            IRON,
          ).translate(x, 0, z),
        ),
      ),
    ]),
  );
};
const benchRib = (fine: boolean): BufferGeometry => (fine ? benchRibFine() : benchRibPlain());

const benchPlank = (fine: boolean): BufferGeometry => {
  const wide = 1.8,
    parts: BufferGeometry[] = [
      ...[-0.105, 0.105].map((z) => box([wide - 0.06, 0.052, 0.124], [0, 0.436, z], ASH, WOOD)),
    ];
  if (!fine) {
    parts.push(
      ...[-0.62, 0.62].flatMap((x) => [-1, 1].map((s) => box([0.03, 0.4, 0.4], [x + s * 0.08, 0.2, 0], BLUE))),
      ...[-0.62, 0.62].flatMap((x) => [0.2, -0.2].map((z) => box([0.06, 0.03, 0.06], [x, 0.015, z], BLUE))),
      box([1.5, 0.03, 0.04], [0, 0.39, 0], RED),
    );
    return grounded(joined(parts));
  }
  for (const x of [-0.62, 0.62]) {
    for (const s of [-1, 1]) {
      parts.push(
        bead(
          [
            [x + s * 0.115, 0.004, 0.2, 0.0125],
            [x + s * 0.03, 0.375, 0.165, 0.0125],
            [x + s * 0.022, 0.404, 0.12, 0.0125],
            [x + s * 0.022, 0.404, -0.12, 0.0125],
            [x + s * 0.03, 0.375, -0.165, 0.0125],
            [x + s * 0.115, 0.004, -0.2, 0.0125],
          ],
          BLUE,
          true,
          6,
        ),
      );
      for (const z of [-0.2, 0.2])
        parts.push(
          turned(
            [
              [0.029, 0],
              [0.029, 0.005],
              [0.014, 0.012],
              [0.0125, 0.03],
            ],
            5,
            BLUE,
          ).translate(x + s * 0.115, 0, z),
        );
    }
    parts.push(box([0.2, 0.014, 0.014], [x, 0.075, 0.194], BLUE), box([0.2, 0.014, 0.014], [x, 0.075, -0.194], BLUE));
  }
  parts.push(
    bead(
      [-0.6, -0.3, 0, 0.3, 0.6].map((x) => [x, 0.395 - 0.13 * (1 - (x / 0.6) ** 2), 0, 0.0085]),
      RED,
      true,
      6,
    ),
  );
  return grounded(joined(parts));
};

const band = (
  profile: readonly (readonly [number, number])[],
  angle: number,
  half: number,
  code: string,
): BufferGeometry => {
  const at: number[] = [],
    index: number[] = [],
    c = Math.cos(angle),
    s = Math.sin(angle);
  profile.forEach(([r, y]) => {
    for (const side of [-half, half]) at.push(c * r - s * side, y, s * r + c * side);
  });
  for (let k = 0; k < profile.length - 1; k += 1) {
    const a = k * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return painted(g, code);
};
const binFeet = (fine: boolean): BufferGeometry[] => {
  const foot: readonly (readonly [number, number])[] = fine
    ? [
        [0.022, 0],
        [0.024, 0.012],
        [0.014, 0.03],
        [0.014, 0.05],
      ]
    : [
        [0.022, 0],
        [0.014, 0.05],
      ];
  return Array.from({ length: 3 }, (_, k) => {
    const a = (k * Math.PI * 2) / 3 + 0.4;
    return turned(foot, fine ? 6 : 4, DARK).translate(Math.cos(a) * 0.23, 0, Math.sin(a) * 0.23);
  });
};
const bin = (fine: boolean): BufferGeometry => {
  const tall = [0.03, 0.12, 0.45, 0.78, 0.88, 0.93],
    wide = [0.262, 0.266, 0.272, 0.28, 0.296, 0.322],
    chosen = fine ? [0, 1, 2, 3, 4, 5] : [0, 2, 5],
    profile = chosen.map((k): readonly [number, number] => [wide[k], tall[k]]),
    count = fine ? 30 : 8,
    parts: BufferGeometry[] = Array.from({ length: count }, (_, k) =>
      band(profile, (k * Math.PI * 2) / count, 0.0205, DARK),
    );
  for (const [y, r] of [
    [0.045, 0.257],
    [0.5, 0.267],
    [0.9, 0.29],
  ])
    parts.push(
      turned(
        [
          [r, y - 0.02],
          [r + 0.004, y - 0.018],
          [r + 0.004, y + 0.018],
          [r, y + 0.02],
        ],
        fine ? 14 : 5,
        DARK,
      ),
    );
  parts.push(
    turned(
      [
        [0.3, 0.925],
        [0.33, 0.925],
        [0.33, 0.945],
        [0.3, 0.945],
        [0.3, 0.925],
      ],
      fine ? 14 : 5,
      DARK,
    ),
    turned(
      fine
        ? [
            [0.312, 0.945],
            [0.27, 0.985],
            [0.19, 1.01],
            [0.15, 1.012],
            [0.146, 1],
            [0.15, 0.985],
          ]
        : [
            [0.312, 0.945],
            [0.19, 1.01],
            [0.15, 1.012],
          ],
      fine ? 14 : 5,
      DARK,
    ),
  );
  if (fine)
    parts.push(
      turned(
        [
          [0.0005, 0.05],
          [0.235, 0.05],
          [0.25, 0.9],
          [0.15, 0.99],
        ],
        5,
        "#0c0d0d",
      ),
    );
  parts.push(...binFeet(fine));
  return grounded(joined(parts));
};

const STOP_WIDE = 2.76,
  STOP_SEAT = 0.44,
  STOP_BACK: readonly Point[] = [
    [-0.55, 0],
    [-0.65, 0.34],
    [-0.7, 0.9],
    [-0.69, 1.5],
    [-0.6, 2.05],
    [-0.36, 2.46],
    [0.05, 2.7],
    [0.55, 2.79],
  ];
const tip = (x: number): number =>
  0.98 + 0.2 * Math.sin(Math.min(Math.PI, Math.max(0, (x / STOP_WIDE + 0.5) * Math.PI * 0.8)));
const rib = (x: number, fine: boolean): Bead[] => {
  const points = (fine ? STOP_BACK : STOP_BACK.filter((_, k) => k % 2 === 0 || k === STOP_BACK.length - 1)) as Point[],
    line: Bead[] = points.map(([z, y], k, all) => [
      x,
      y,
      z,
      all.length > 1 ? 0.021 + ((0.0125 - 0.021) * k) / (all.length - 1) : 0.0165,
    ]);
  line.push([x, 2.75, tip(x), 0.0125]);
  return line;
};
const shelter = (fine: boolean): BufferGeometry => {
  const parts: BufferGeometry[] = [],
    xs = fine ? [-1.38, -0.92, -0.46, 0, 0.46, 0.92, 1.38] : [-1.38, 0, 1.38];
  if (!fine)
    return grounded(
      joined([
        box([0.04, 2.7, 0.04], [-1.38, 1.35, -0.66], OAK, WOOD),
        box([0.04, 2.7, 0.04], [1.38, 1.35, -0.66], OAK, WOOD),
        box([0.04, 2.1, 0.04], [0, 1.05, -0.68], ASH, WOOD),
        box([1.9, 0.04, 0.45], [-0.3, STOP_SEAT, -0.36], SPLINT),
        box([2.9, 0.06, 1.2], [0, 2.72, 0.1], GREEN, undefined, 0.15),
        box([2.76, 1.4, 0.03], [0, 1.25, -0.68], "#ffffff", GLASS),
        box([0.03, 1.6, 0.8], [-1.38, 1.15, -0.25], "#ffffff", GLASS),
        box([1.86, 0.01, 0.04], [0, 2.72, 0.3], "#ffd9a3", GLOW),
      ]),
    );
  xs.forEach((x) => parts.push(bead(rib(x, true), Math.abs(x) === 1.38 ? OAK : ASH, true, 3, WOOD)));
  for (const [y, r, colour] of [
    [0.58, 0.013, BLUE],
    [1.98, 0.015, BLUE],
  ] as const)
    parts.push(
      bead(
        [
          [-1.43, y, -0.67, r],
          [0, y, -0.7, r],
          [1.43, y, -0.67, r],
        ],
        colour,
        true,
        4,
      ),
    );
  for (const share of [0.66, 0.74, 0.82, 0.9])
    parts.push(
      box([STOP_WIDE + 0.12, 0.015, 0.015], [0, 2.72 + (share - 0.7) * 0.05, 0.55 * share + 0.15], PALE, WOOD),
    );
  parts.push(
    bead(
      [
        [-1.52, 2.75, tip(-STOP_WIDE / 2) + 0.01, 0.021],
        [0, 2.75, tip(0) + 0.01, 0.021],
        [1.52, 2.75, tip(STOP_WIDE / 2) + 0.01, 0.021],
      ],
      RED,
      true,
      4,
    ),
    box([1.91, 0.028, 0.44], [-0.3, STOP_SEAT + 0.012, -0.36], SPLINT),
    box([1.94, 0.016, 0.016], [-0.3, 0.6, -0.61], GREEN),
    box([1.94, 0.016, 0.016], [-0.3, 0.88, -0.668], GREEN),
    box([1.86, 0.03, 0.26], [-0.3, 0.74, -0.637], SPLINT, undefined, -0.2),
    ...[-1.28, -0.3, 0.68].map((x) => box([0.033, STOP_SEAT, 0.033], [x, STOP_SEAT / 2, -0.16], OAK, WOOD)),
    bead(
      [
        [-1.38, 0.004, 0.16, 0.0185],
        [-1.38, 1.3, 0.12, 0.0185],
        [-1.38, 2.55, 0.42, 0.0185],
        [-1.38, 2.775, 0.66, 0.0185],
      ],
      OAK,
      true,
      4,
      WOOD,
    ),
    box([0.04, 0.04, 0.78], [-1.38, 0.3, -0.27], BLUE),
    box([0.04, 0.04, 0.8], [-1.38, 1.98, -0.22], BLUE),
    box([2.76, 0.012, 1.0], [0, 2.72, 0.15], "#ffffff", GLASS),
    box([2.76, 1.32, 0.012], [0, 1.28, -0.68], "#ffffff", GLASS),
    box([0.012, 1.62, 0.8], [-1.38, 1.14, -0.25], "#ffffff", GLASS),
    box([1.86, 0.008, 0.03], [0, 2.723, 0.3], "#ffd9a3", GLOW),
  );
  return grounded(joined(parts));
};

const stopSign = (fine: boolean): BufferGeometry =>
  grounded(
    joined([
      bead(
        fine
          ? [
              [0, 0, 0, 0.031],
              [0.012, 0.9, 0, 0.029],
              [-0.008, 1.8, 0, 0.026],
              [0, 2.62, 0, 0.023],
            ]
          : [
              [0, 0, 0, 0.031],
              [-0.008, 1.8, 0, 0.026],
              [0, 2.62, 0, 0.023],
            ],
        OAK,
        fine,
        sidesOf(12, fine),
        WOOD,
      ),
      turned(
        fine
          ? [
              [0.075, 0],
              [0.075, 0.012],
              [0.04, 0.018],
              [0.031, 0.04],
            ]
          : [
              [0.075, 0],
              [0.031, 0.04],
            ],
        sidesOf(12, fine),
        GALV,
      ),
      box([1.06, 0.26, 0.014], [0.58, 2.37, 0], BLUE),
      box([0.1, 0.018, 0.018], [0.002, 2.45, 0], IRON),
      box([0.1, 0.018, 0.018], [0.002, 2.29, 0], IRON),
    ]),
  );

export const street = {
  nordic_lamp_market_one: (fine: boolean) => market(1, fine),
  nordic_lamp_market: (fine: boolean) => market(2, fine),
  nordic_bench_rib: benchRib,
  nordic_bench_plank: benchPlank,
  nordic_bin_slats: bin,
  nordic_stop_shelter: shelter,
  nordic_stop_sign: stopSign,
};

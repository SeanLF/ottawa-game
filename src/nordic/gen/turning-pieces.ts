import { Mesh, KIT, inFrame } from "./mesh.ts";
import type { Slot } from "./slots.ts";
import { shaded, WHITE } from "./slots.ts";
import type { Spot } from "./mesh.ts";

export const SNOW_DOOR = { wide: 1.9, deep: 1.5, low: 2.25, high: 2.85, way: 1.05, head: 2.1 };
export const FLY_PORCH = { bays: 3, bay: 0.95, deep: 1.9, sill: 0.55, head: 2.35 };
export const PATTERNS = ["net", "saw", "basket", "barley"] as const;
export type Pattern = (typeof PATTERNS)[number];
const FOOT = -0.95;
export const STEP = { riser: 0.17, tread: 0.28 };
const PAINT: Slot = "shop_wood";
const RAW: Slot = "larch";
const sides = [-1, 1] as const;
const about = (at: number, by: number): Spot => [at - by, at + by];
const upright = (from: number, to: number): Spot => [Math.min(from, to), Math.max(from, to)];
function roofs(mesh: Mesh, half: number, deep: number, [low, high]: Spot, lap: number) {
  const slope = (high - low) / half;
  for (const way of sides) {
    const edge = (u: number, out: number, lift: number) => inFrame(KIT, way * u, high - u * slope + lift, out);
    const [near, far, reach] = [-0.02, deep + lap, half + lap];
    const four = [edge(0, far, 0.07), edge(reach, far, 0.07), edge(reach, near, 0.07), edge(0, near, 0.07)];
    const [a, b, c, d] = way > 0 ? four : four.toReversed();
    mesh.face("metal_seam", WHITE, [a, b, c, d]);
    const under = [edge(0, near, 0), edge(reach, near, 0), edge(reach, far, 0), edge(0, far, 0)];
    mesh.face(RAW, shaded(WHITE, 0.8), way > 0 ? under : under.toReversed());
    const [top, foot] = [
      inFrame(KIT, 0, high - 0.02, far),
      inFrame(KIT, way * reach, high - reach * slope - 0.02, far),
    ];
    mesh.bar(PAINT, WHITE, [top, foot], [0, 0, -1], [0.16, 0.03]);
  }
}
export const LEAF = SNOW_DOOR.way / 2 + 0.045;
export function snowDoorLeaf() {
  const mesh = new Mesh();
  const { way, head } = SNOW_DOOR;
  mesh.block(PAINT, shaded(WHITE, 0.86), KIT, about(0, 0.022), [0.04, head - 0.02], [0.05, way - 0.02]);
  for (const side of sides) {
    const face = upright(side * 0.022, side * 0.042);
    for (const y of [0.35, 1.05, 1.75]) mesh.block(RAW, WHITE, KIT, face, about(y, 0.05), [0.1, way - 0.08]);
    mesh.block("brass", WHITE, KIT, upright(side * 0.022, side * 0.07), [0.98, 1.12], [way - 0.14, way - 0.1]);
  }
  return mesh;
}
export function snowDoor() {
  const mesh = new Mesh();
  const { wide, deep, low, high, way, head } = SNOW_DOOR;
  const half = wide / 2;
  const [door, front] = [way / 2, deep - 0.05];
  for (const side of sides) {
    const wall = upright(side * (half - 0.05), side * half);
    mesh.block(PAINT, WHITE, KIT, wall, [FOOT, 1.05], [0, deep]);
    mesh.block(PAINT, WHITE, KIT, wall, [1.95, low], [0, deep]);
    for (const out of [0.06, deep / 2, deep - 0.06])
      mesh.block(PAINT, WHITE, KIT, wall, [1.05, 1.95], about(out, 0.06));
    mesh.block(PAINT, WHITE, KIT, wall, [1.48, 1.52], [0.1, deep - 0.1]);
    const pane = side * (half - 0.025);
    mesh.box("glass_clear", WHITE, KIT, [pane, pane], [1.05, 1.95], [0.1, deep - 0.1], "lr");
    for (let k = 0; k < 5; k++) {
      const batten = upright(side * half, side * (half + 0.018));
      mesh.box(PAINT, shaded(WHITE, 0.9), KIT, batten, [FOOT, 1.05], about(0.15 + k * 0.3, 0.02), "fblrt");
    }
    mesh.block(PAINT, WHITE, KIT, upright(side * door, side * (half - 0.05)), [FOOT, low], [front, deep]);
    mesh.block(
      RAW,
      WHITE,
      KIT,
      upright(side * (door - 0.02), side * (door + 0.09)),
      [0, head + 0.1],
      [deep, deep + 0.03],
    );
  }
  mesh.block(PAINT, WHITE, KIT, [-door, door], [head, low], [front, deep]);
  mesh.block(RAW, WHITE, KIT, [-door - 0.12, door + 0.12], [head, head + 0.12], [deep, deep + 0.05]);
  mesh.sheet(
    PAINT,
    WHITE,
    { ...KIT, at: inFrame(KIT, 0, 0, deep) },
    [
      [-half, low],
      [half, low],
      [0, high],
    ],
    [],
  );
  roofs(mesh, half, deep, [low, high], 0.12);
  mesh.block(RAW, shaded(WHITE, 0.75), KIT, [-half + 0.05, half - 0.05], [-0.02, 0.012], [0, deep]);
  mesh.block(RAW, WHITE, KIT, [-half + 0.05, -half + 0.32], [0.42, 0.46], [0.12, deep - 0.15]);
  for (const out of [0.2, 0.45, 0.7, 0.95])
    mesh.box("iron", WHITE, KIT, [-half + 0.05, -half + 0.13], [2.02, 2.04], about(out, 0.01));
  return mesh;
}
export function flyPorch() {
  const mesh = new Mesh();
  const { bays, bay, deep, sill, head } = FLY_PORCH;
  const half = (bays * bay) / 2;
  const post = (u: number, out: number) =>
    mesh.block(RAW, WHITE, KIT, about(u, 0.045), [FOOT, head], about(out, 0.045));
  for (let k = 0; k <= bays; k++) post(k * bay - half, deep);
  for (const side of sides) {
    post(side * half, 0.05);
    post(side * half, deep / 2);
    const wall = about(side * half, 0.02);
    mesh.block(PAINT, WHITE, KIT, wall, [FOOT, sill], [0.09, deep - 0.05]);
    mesh.block(RAW, WHITE, KIT, about(side * half, 0.06), [sill, sill + 0.05], [0, deep]);
    mesh.block(RAW, WHITE, KIT, about(side * half, 0.05), [head, head + 0.14], [0, deep + 0.05]);
  }
  for (let k = 1; k < bays; k++) {
    const from = k * bay - half;
    mesh.block(PAINT, WHITE, KIT, [from + 0.045, from + bay - 0.045], [FOOT, sill], about(deep, 0.02));
    mesh.block(RAW, WHITE, KIT, [from, from + bay], [sill, sill + 0.05], about(deep, 0.06));
  }
  mesh.block(RAW, WHITE, KIT, [-half - 0.05, half + 0.05], [head, head + 0.14], about(deep, 0.05));
  mesh.block(RAW, shaded(WHITE, 0.8), KIT, [-half, half], [-0.04, 0.012], [0, deep]);
  const eave = (u: number, out: number, y: number) => inFrame(KIT, u, y, out);
  const [near, far, reach] = [head + 0.55, head + 0.12, half + 0.2];
  mesh.face("metal_seam", WHITE, [
    eave(-reach, deep + 0.3, far),
    eave(reach, deep + 0.3, far),
    eave(reach, 0, near),
    eave(-reach, 0, near),
  ]);
  mesh.face(RAW, WHITE, [
    eave(-reach, 0, near - 0.05),
    eave(reach, 0, near - 0.05),
    eave(reach, deep + 0.3, far - 0.05),
    eave(-reach, deep + 0.3, far - 0.05),
  ]);
  mesh.block(RAW, WHITE, KIT, [-reach, reach], [far - 0.09, far + 0.01], [deep + 0.28, deep + 0.32]);
  for (const side of sides)
    mesh.bar(
      RAW,
      WHITE,
      [eave(side * reach, 0, near - 0.03), eave(side * reach, deep + 0.3, far - 0.03)],
      [side < 0 ? 1 : -1, 0, 0],
      [0.1, 0.02],
    );
  return mesh;
}
export function woodenSteps(count: number) {
  const mesh = new Mesh();
  const { riser, tread } = STEP;
  for (let k = 1; k <= count; k++) {
    const top = -k * riser;
    mesh.block(
      RAW,
      shaded(WHITE, 0.86),
      KIT,
      [-0.55, 0.55],
      [top - 0.045, top],
      [(k - 1) * tread - 0.01, k * tread + 0.02],
    );
    for (const side of sides)
      mesh.block(
        RAW,
        shaded(WHITE, 0.7),
        KIT,
        about(side * 0.48, 0.03),
        [FOOT, top - 0.045],
        [(k - 1) * tread, k * tread],
      );
  }
  return mesh;
}
export const LANDING = 1.4;
export const RAMP = { wide: 1.1, run: 12, rail: 0.25, longest: 4.5, foot: 1.2 };
export function ramp(drop: number) {
  const mesh = new Mesh();
  const { wide, run, rail } = RAMP;
  const [long, half] = [drop * run, wide / 2];
  const at = (u: number, up: number, out: number) => inFrame(KIT, u, up - u / run, out);
  mesh.toward(
    RAW,
    shaded(WHITE, 0.86),
    [at(0, 0, -half), at(long, 0, -half), at(long, 0, half), at(0, 0, half)],
    [0, 1, 0],
  );
  for (const side of sides) {
    const out = side * half;
    const skirt = [inFrame(KIT, 0, 0, out), inFrame(KIT, long, -drop, out), inFrame(KIT, long, -drop - 0.2, out)];
    mesh.toward(RAW, shaded(WHITE, 0.7), [...skirt, inFrame(KIT, 0, -drop - 0.2, out)], [0, 0, -side]);
    mesh.bar(RAW, WHITE, [at(0, 0, out), at(long, 0, out)], [0, 1, 0], [0.05, 0.07]);
    if (drop <= rail) continue;
    const posts = Math.max(2, Math.round(long / 1.4) + 1);
    for (let k = 0; k < posts; k++) {
      const u = 0.04 + ((long - 0.08) * k) / (posts - 1);
      const foot = -u / run;
      mesh.box("iron", WHITE, KIT, about(u, 0.018), [foot, foot + 0.9], about(out, 0.018), "fblr");
    }
    mesh.bar(RAW, WHITE, [at(0, 0.88, out), at(long, 0.88, out)], [0, 1, 0], [0.06, 0.04]);
  }
  return mesh;
}
export function landing() {
  const mesh = new Mesh();
  const half = LANDING / 2;
  mesh.block(RAW, shaded(WHITE, 0.86), KIT, [-half, half], [-0.06, 0], [0, LANDING]);
  for (const u of [-half + 0.06, half - 0.06])
    for (const out of [0.06, LANDING - 0.06])
      mesh.block(RAW, shaded(WHITE, 0.7), KIT, about(u, 0.05), [FOOT, -0.06], about(out, 0.05));
  return mesh;
}
export const FLY_DOOR = 65;
export function flyDoor() {
  const mesh = new Mesh();
  const { sill, head, bay } = FLY_PORCH;
  const half = (bay - 0.09) / 2;
  mesh.block(PAINT, WHITE, KIT, [-half, half], [0.03, sill + 0.05], about(0, 0.016));
  for (const side of sides)
    mesh.block(RAW, WHITE, KIT, upright(side * half, side * (half - 0.05)), [0.03, head - 0.02], about(0, 0.024));
  mesh.block("brass", WHITE, KIT, upright(half - 0.12, half - 0.06), [1, 1.14], [0.02, 0.07]);
  return mesh;
}
export function linen() {
  const mesh = new Mesh();
  mesh.box("sheet", WHITE, KIT, [-WIDE / 2 + 0.03, WIDE / 2 - 0.03], [0.03, TALL - 0.03], [-0.03, -0.024]);
  return mesh;
}
export const STACK = { wide: 1.5, tall: 2.15, deep: 0.36 };
export function snowDoorStacked() {
  const mesh = new Mesh();
  const [half, tall] = [STACK.wide / 2, STACK.tall];
  mesh.block("metal_seam", WHITE, KIT, [-half, half], [0.02, tall], [0.02, 0.08]);
  const leaves: [from: number, to: number, high: number, glazed: boolean][] = [
    [-half + 0.05, half - 0.1, 2.05, true],
    [-half, half - 0.2, 1.95, true],
    [-half + 0.12, half - 0.35, 2.02, false],
  ];
  for (const [k, [from, to, high, glazed]] of leaves.entries()) {
    const out: Spot = [0.1 + k * 0.08, 0.15 + k * 0.08];
    const tint = shaded(WHITE, 1 - k * 0.07);
    if (!glazed) {
      mesh.block(PAINT, tint, KIT, [from, to], [0.02, high], out);
      mesh.block("brass", WHITE, KIT, [to - 0.12, to - 0.07], [0.98, 1.12], [out[1], out[1] + 0.04]);
      continue;
    }
    mesh.block(PAINT, tint, KIT, [from, to], [0.02, 1], out);
    mesh.block(PAINT, tint, KIT, [from, to], [high - 0.12, high], out);
    for (const u of [from, (from + to) / 2 - 0.04, to - 0.08])
      mesh.block(PAINT, tint, KIT, [u, u + 0.08], [1, high - 0.12], out);
  }
  for (const y of [0.5, 1.5])
    mesh.block("leather", WHITE, KIT, [-half - 0.02, half - 0.02], about(y, 0.02), [0.3, 0.33]);
  return mesh;
}
type Stroke = [Spot, Spot];
const [WIDE, TALL] = [FLY_PORCH.bay - 0.09, FLY_PORCH.head - FLY_PORCH.sill - 0.05];
export const SCREEN = { wide: WIDE, tall: TALL };
function cut([a, b]: Stroke): Stroke | null {
  let [from, to] = [0, 1];
  for (const [axis, low, high] of [
    [0, -WIDE / 2, WIDE / 2],
    [1, 0, TALL],
  ]) {
    const run = b[axis] - a[axis];
    if (Math.abs(run) < 1e-9) {
      if (a[axis] < low || a[axis] > high) return null;
      continue;
    }
    const [p, q] = [(low - a[axis]) / run, (high - a[axis]) / run].toSorted((x, y) => x - y);
    [from, to] = [Math.max(from, p), Math.min(to, q)];
  }
  if (to - from < 1e-3) return null;
  const at = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return [at(from), at(to)];
}
const row = (count: number) => Array.from({ length: count }, (_, k) => k);
const DRAWN: Record<Pattern, () => Stroke[]> = {
  net: () =>
    row(24).flatMap((k): Stroke[] => {
      const y = (k - 7) * 0.15;
      return [
        [
          [-WIDE / 2, y],
          [WIDE / 2, y + WIDE * 1.15],
        ],
        [
          [WIDE / 2, y],
          [-WIDE / 2, y + WIDE * 1.15],
        ],
      ];
    }),
  saw: () =>
    row(11).flatMap((k) =>
      row(5).flatMap((n): Stroke[] => {
        const [u, y, step] = [-WIDE / 2 + (n * WIDE) / 5, 0.06 + k * 0.155, WIDE / 5];
        const tip: Spot = [u + step * 0.25, y + 0.12];
        return [
          [[u, y], tip],
          [tip, [u + step, y]],
        ];
      }),
    ),
  basket: () => {
    const size = WIDE / 4;
    return row(9).flatMap((k) =>
      row(4).flatMap((n) =>
        [0.2, 0.5, 0.8].map((share): Stroke => {
          const [u, y] = [-WIDE / 2 + n * size, k * size];
          return (k + n) % 2
            ? [
                [u, y + share * size],
                [u + size, y + share * size],
              ]
            : [
                [u + share * size, y],
                [u + share * size, y + size],
              ];
        }),
      ),
    );
  },
  barley: () =>
    row(4).flatMap((n): Stroke[] => {
      const u = -WIDE / 2 + ((n + 0.5) * WIDE) / 4;
      const ears = row(12).flatMap((k) =>
        sides.map(
          (way): Stroke => [
            [u, 0.3 + k * 0.115],
            [u + way * 0.095, 0.42 + k * 0.115],
          ],
        ),
      );
      return [
        [
          [u, 0],
          [u, TALL],
        ],
        ...ears,
      ];
    }),
};
export function flyScreen(pattern: Pattern) {
  const mesh = new Mesh();
  const [half, thick] = [WIDE / 2, 0.024];
  for (const side of sides)
    mesh.block(PAINT, WHITE, KIT, upright(side * half, side * (half - 0.03)), [0, TALL], about(0, 0.016));
  for (const y of [0, TALL - 0.03]) mesh.block(PAINT, WHITE, KIT, [-half, half], [y, y + 0.03], about(0, 0.016));
  for (const stroke of DRAWN[pattern]()) {
    const kept = cut(stroke);
    if (!kept) continue;
    const [from, to] = kept.map(([u, y]) => inFrame(KIT, u, y, -thick / 2));
    mesh.bar(PAINT, WHITE, [from, to], [0, 0, -1], [thick, thick]);
  }
  return mesh;
}

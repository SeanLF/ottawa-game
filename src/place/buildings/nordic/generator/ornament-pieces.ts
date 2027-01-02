import { cap } from "./cap-lamp.ts";
import { bars, glass, panel, ring } from "./joinery.ts";
import type { Slot } from "./material-slots.ts";
import { WHITE } from "./material-slots.ts";
import type { Point, Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";

const wood = "painted_wood";
const stone = "cut_stone";
export const ORIEL = { half: 1, front: 0.55, out: 0.62 };
export const TURRET = 1.15;
export const FRAME = { bay: 2, storey: 2.7 };
export function shutters(w: number, h: number, state: "open" | "closed" | "single") {
  const mesh = new Mesh();
  const leaf = w / 2;
  const paint = state === "open" ? "shop_wood" : wood;
  for (const way of [-1, 1]) {
    const near = (way * w) / 2 + way * 0.01;
    if (state === "single" && way > 0) continue;
    const inward = way * (state === "closed" ? -1 : 1);
    const u: Spot = inward < 0 ? [near - leaf, near] : [near, near + leaf];
    mesh.box(paint, WHITE, KIT, u, [-0.02, h + 0.02], [0.02, 0.055], "flrtd");
    const middle = h * 0.52;
    for (const y of [
      [0.07, middle - 0.05],
      [middle + 0.05, h - 0.07],
    ] as Spot[])
      panel(mesh, paint, { u: [u[0] + 0.06, u[1] - 0.06], y }, 0.055);
    for (const y of [0.18, h - 0.18])
      mesh.box("iron", WHITE, KIT, [u[0] + 0.02, u[1]], [y, y + 0.035], [0.055, 0.063], "ftd");
  }
  return mesh;
}
export const DRESSED = { band: 0.09, keyed: 0.09, blocks: 0.18 };
const SET_BACK = -0.21;
const HEADSTONE = 0.14;
export function dressing(w: number, h: number, kind: keyof typeof DRESSED) {
  const mesh = new Mesh();
  const wide = DRESSED[kind];
  const half = w / 2;
  const [face, foot] = [0.045, -0.03];
  for (const way of [-1, 1]) {
    const u: Spot = way < 0 ? [-half - wide, -half] : [half, half + wide];
    const near: Spot = way < 0 ? [-half - 0.09, -half] : [half, half + 0.09];
    mesh.box(stone, WHITE, KIT, near, [foot, h], [SET_BACK, face], way < 0 ? "flr" : "flr");
    if (kind === "blocks") {
      const count = Math.max(2, Math.round(h / 0.52));
      for (let k = 0; k < count; k++) {
        const y: Spot = [(k * h) / count + 0.008, ((k + 0.5) * h) / count];
        mesh.box(stone, WHITE, KIT, u, y, [0, face + 0.012], "flrtd");
      }
    } else {
      const edge: Spot = way < 0 ? [u[0], u[0] + 0.045] : [u[1] - 0.045, u[1]];
      mesh.box(stone, WHITE, KIT, edge, [foot, h], [0, face + 0.025], "flr");
    }
  }
  const over = half + wide;
  mesh.box(stone, WHITE, KIT, [-over, over], [h, h + HEADSTONE], [0, face], "flrt");
  mesh.box(stone, WHITE, KIT, [-half, half], [h, h], [SET_BACK, face], "d");
  if (kind !== "blocks")
    mesh.extrude(
      stone,
      WHITE,
      KIT,
      [
        [0, h + HEADSTONE - 0.02],
        [face, h + HEADSTONE - 0.02],
        [0.09, h + HEADSTONE + 0.03],
        [0.17, h + HEADSTONE + 0.06],
        [0.17, h + HEADSTONE + 0.11],
        [0, h + HEADSTONE + 0.15],
      ],
      [-over - 0.05, over + 0.05],
    );
  if (kind !== "band")
    mesh.extrude(
      stone,
      WHITE,
      KIT,
      [
        [0, h - 0.02],
        [0.085, h - 0.01],
        [0.11, h + HEADSTONE + 0.03],
        [0, h + HEADSTONE + 0.05],
      ],
      [-0.09, 0.09],
    );
  return mesh;
}
export function pendant() {
  const mesh = new Mesh();
  mesh.box("brass", WHITE, KIT, [-0.006, 0.006], [0.07, 0.5], [-0.006, 0.006], "flr");
  cap(mesh, KIT, [0, -0.1, 0]);
  return mesh.smoothed(50);
}
export function anchor(kind: "x" | "s" | "bar") {
  const mesh = new Mesh();
  const iron = "iron";
  const line = (path: Spot[], thick = 0.022) =>
    mesh.tube(
      iron,
      WHITE,
      KIT,
      path.map(([u, y]): Point => [u, y, 0.04]),
      thick,
      5,
    );
  if (kind === "x")
    for (const way of [-1, 1])
      line([
        [-0.24 * way, -0.3],
        [0.24 * way, 0.3],
      ]);
  if (kind === "bar") {
    line([
      [0, -0.36],
      [0, 0.36],
    ]);
    line([
      [-0.13, 0.3],
      [0, 0.38],
      [0.13, 0.3],
    ]);
    line([
      [-0.13, -0.3],
      [0, -0.38],
      [0.13, -0.3],
    ]);
  }
  if (kind === "s")
    line(
      Array.from({ length: 11 }, (_, k): Spot => {
        const t = k / 10;
        return [0.15 * Math.sin(t * 2 * Math.PI), 0.36 - t * 0.72];
      }),
    );
  mesh.box(iron, WHITE, KIT, [-0.05, 0.05], [-0.05, 0.05], [0, 0.075]);
  return mesh;
}
const trapeze = (half: number, front: number, out: number): Spot[] => [
  [-half, 0],
  [-front, out],
  [front, out],
  [half, 0],
];
function slab(mesh: Mesh, slot: Slot, low: Spot[], high: Spot[], [y0, y1]: Spot, ends = "td") {
  const at = ([u, out]: Spot, y: number) => inFrame(KIT, u, y, out);
  for (let k = 0; k < low.length - 1; k++)
    mesh.face(slot, WHITE, [at(low[k], y0), at(low[k + 1], y0), at(high[k + 1], y1), at(high[k], y1)]);
  if (ends.includes("t"))
    mesh.face(
      slot,
      WHITE,
      high.map((p) => at(p, y1)),
    );
  if (ends.includes("d")) mesh.face(slot, WHITE, low.map((p) => at(p, y0)).toReversed());
}
export function oriel(h: number) {
  const mesh = new Mesh();
  const { half, front, out } = ORIEL;
  const light = (w: number, panes: number) => {
    const part = new Mesh();
    const [sill, head] = [0.72, h - 0.3];
    part.box(wood, WHITE, KIT, [-w / 2, w / 2], [0, sill], [0, 0], "f");
    panel(part, wood, { u: [-w / 2 + 0.12, w / 2 - 0.12], y: [0.14, sill - 0.12] }, 0);
    part.box(wood, WHITE, KIT, [-w / 2, w / 2], [sill - 0.05, sill + 0.02], [0, 0.05]);
    const inner = ring(
      part,
      wood,
      { u: [-w / 2, w / 2], y: [sill, head] },
      { side: 0.1, top: 0.08, bottom: 0.08 },
      [-0.08, 0],
    );
    glass(part, "glass_window", inner, -0.05);
    bars(part, wood, inner, panes, 2, 0.035, [-0.05, -0.02]);
    part.box("room", WHITE, KIT, inner.u, inner.y, [-0.3, -0.3], "f");
    part.box(wood, WHITE, KIT, [-w / 2, w / 2], [head, h], [0, 0], "f");
    return part;
  };
  mesh.add(light(front * 2, 2), inFrame(KIT, 0, 0, out));
  const long = Math.hypot(half - front, out);
  const a = Math.atan2(out, half - front);
  for (const way of [-1, 1]) {
    const middle = inFrame(KIT, (way * (half + front)) / 2, 0, out / 2);
    mesh.add(light(long, 1).turned({ sin: -way * Math.sin(a), cos: Math.cos(a) }), middle);
  }
  slab(mesh, wood, trapeze(half + 0.06, front + 0.05, out + 0.08), trapeze(half + 0.12, front + 0.09, out + 0.14), [
    h - 0.14,
    h,
  ]);
  return mesh;
}
export function orielFoot() {
  const mesh = new Mesh();
  const { half, front, out } = ORIEL;
  const at = (share: number) => trapeze(half * share, front * share, out * share);
  slab(mesh, wood, at(1.08), at(1.08), [-0.14, 0]);
  slab(mesh, wood, at(0.82), at(1), [-0.34, -0.14], "d");
  slab(mesh, wood, at(0.45), at(0.76), [-0.62, -0.34], "d");
  slab(mesh, wood, at(0.12), at(0.4), [-0.86, -0.62], "d");
  return mesh;
}
export function orielCap(slot: Slot) {
  const mesh = new Mesh();
  const { half, front, out } = ORIEL;
  slab(mesh, slot, trapeze(half + 0.16, front + 0.12, out + 0.18), trapeze(half * 0.55, front * 0.4, 0.04), [0, 0.62]);
  return mesh;
}
const ROUND = 40;
const CREASE = 35;
const BELL = 14;
const bell = ([r0, y0]: Spot, [r1, y1]: Spot): Spot[] =>
  Array.from({ length: BELL + 1 }, (_, k): Spot => {
    const t = k / BELL;
    return [r0 + (r1 - r0) * t ** 1.35 * (1.25 - 0.25 * t), y0 + (y1 - y0) * t];
  });
const bead = (r: number, y: number, high: number, out: number): Spot[] =>
  Array.from({ length: 7 }, (_, k): Spot => {
    const a = (k / 6) * Math.PI;
    return [r + out * Math.sin(a), y - (high / 2) * Math.cos(a)];
  });
export function turretFoot() {
  const mesh = new Mesh();
  const r = TURRET;
  mesh.lathe(
    "stucco",
    WHITE,
    KIT,
    [0, 0, 0],
    [
      [0.01, -1.62],
      ...bead(0.05, -1.55, 0.12, 0.05),
      ...bell([0.06, -1.49], [r - 0.02, -0.2]),
      ...bead(r - 0.02, -0.15, 0.1, 0.05),
      [r + 0.02, -0.08],
      [r + 0.02, 0],
      [r, 0.02],
    ],
    ROUND,
    TURRET,
  );
  return mesh.smoothed(CREASE);
}
export function turretDrum(slot: Slot, h: number) {
  const mesh = new Mesh();
  mesh.lathe(
    slot,
    WHITE,
    KIT,
    [0, 0, 0],
    [
      [TURRET, 0],
      [TURRET, h],
    ],
    ROUND,
    TURRET,
  );
  return mesh.smoothed(CREASE);
}
export function turretBand() {
  const mesh = new Mesh();
  const r = TURRET;
  mesh.lathe(
    stone,
    WHITE,
    KIT,
    [0, 0, 0],
    [
      [r, -0.1],
      [r + 0.06, -0.06],
      [r + 0.06, 0.06],
      [r, 0.1],
    ],
    ROUND,
    TURRET,
  );
  return mesh.smoothed(CREASE);
}
export function turretRoof(slot: Slot) {
  const mesh = new Mesh();
  const r = TURRET;
  mesh.lathe(
    stone,
    WHITE,
    KIT,
    [0, 0, 0],
    [
      [r, -0.3],
      [r + 0.1, -0.2],
      [r + 0.22, -0.06],
      [r + 0.22, 0.02],
    ],
    ROUND,
    TURRET,
  );
  mesh.lathe(
    slot,
    WHITE,
    KIT,
    [0, 0, 0],
    [
      [r + 0.26, -0.02],
      [r * 0.82, 0.62],
      [r * 0.4, 2],
      [0.03, 3.3],
    ],
    ROUND,
    TURRET,
  );
  mesh.lathe(
    "brass",
    WHITE,
    KIT,
    [0, 3.25, 0],
    [
      [0.04, 0],
      [0.11, 0.1],
      [0.04, 0.24],
      [0.02, 0.7],
      [0, 0.75],
    ],
    6,
  );
  return mesh.smoothed(CREASE);
}
export function turretWindow() {
  const mesh = new Mesh();
  const rect = { u: [-0.26, 0.26] as Spot, y: [0, 1.3] as Spot };
  ring(mesh, stone, rect, { side: 0.07, top: 0.09, bottom: 0.09 }, [-0.02, 0.05], "lrtd");
  const inner = ring(
    mesh,
    wood,
    { u: [-0.19, 0.19], y: [0.09, 1.21] },
    { side: 0.04, top: 0.04, bottom: 0.05 },
    [-0.02, 0.03],
  );
  glass(mesh, "glass_window", inner, 0.012);
  bars(mesh, wood, inner, 1, 3, 0.022, [0.012, 0.026]);
  return mesh;
}
export function clock() {
  const mesh = new Mesh();
  const r = 0.42;
  mesh.tube(
    "iron",
    WHITE,
    KIT,
    [
      [0, 0.62, 0],
      [0, 0.62, 1.05],
    ],
    0.03,
    6,
  );
  mesh.tube(
    "iron",
    WHITE,
    KIT,
    [
      [0, -0.15, 0],
      [0, 0.1, 0.25],
      [0, 0.5, 0.42],
      [0, 0.6, 0.5],
    ],
    0.022,
    6,
  );
  mesh.box("iron", WHITE, KIT, [-0.09, 0.09], [-0.25, 0.75], [0, 0.03]);
  const middle: Point = [0, 0, 0.95];
  const disc = (radius: number, u: number) =>
    Array.from({ length: 20 }, (_, n): Point => {
      const a = (n / 20) * 2 * Math.PI;
      return inFrame(KIT, u, middle[1] + 0.12 + radius * Math.sin(a), middle[2] + radius * Math.cos(a));
    });
  for (const way of [-1, 1]) {
    const face = (slot: Slot, radius: number, u: number) =>
      mesh.face(slot, WHITE, way < 0 ? disc(radius, u) : disc(radius, u).toReversed());
    face("brass", r + 0.05, way * 0.11);
    face("cut_stone", r, way * 0.114);
    const hand = (turn: number, long: number, wide: number) => {
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      const at = (p: number, q: number) => inFrame(KIT, way * 0.118, 0.12 + p * c - q * s, 0.95 + p * s + q * c);
      const four = [at(-0.05, -wide), at(long, -wide * 0.4), at(long, wide * 0.4), at(-0.05, wide)];
      mesh.face("iron", WHITE, four);
      mesh.face("iron", WHITE, four.toReversed());
    };
    hand(way * -1.05, 0.24, 0.024);
    hand(way * 0.95, 0.35, 0.016);
    for (let n = 0; n < 12; n++) {
      const a = (n / 12) * 2 * Math.PI;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const at = (p: number, q: number) => inFrame(KIT, way * 0.117, 0.12 + p * c - q * s, 0.95 + p * s + q * c);
      const four = [at(0.33, -0.012), at(0.39, -0.012), at(0.39, 0.012), at(0.33, 0.012)];
      mesh.face("iron", WHITE, four);
      mesh.face("iron", WHITE, four.toReversed());
    }
  }
  const rim = [-0.11, 0.11].map((u) => disc(r + 0.05, u));
  for (let n = 0; n < 20; n++) {
    const m = (n + 1) % 20;
    mesh.face("brass", WHITE, [rim[0][m], rim[0][n], rim[1][n], rim[1][m]]);
  }
  return mesh;
}
export function balcony(w: number) {
  const mesh = new Mesh();
  const deep = 0.78;
  mesh.box(stone, WHITE, KIT, [-w / 2, w / 2], [-0.12, 0], [0, deep], "flrtd");
  mesh.box(stone, WHITE, KIT, [-w / 2 - 0.03, w / 2 + 0.03], [-0.05, 0.01], [0, deep + 0.04], "flrtd");
  for (const way of [-1, 1]) {
    const u = way * (w / 2 - 0.22);
    mesh.extrude(
      stone,
      WHITE,
      KIT,
      [
        [0, -0.55],
        [0.12, -0.5],
        [0.22, -0.32],
        [0.55, -0.2],
        [0.6, -0.12],
        [0, -0.12],
      ],
      [u - 0.07, u + 0.07],
    );
  }
  const iron = "iron";
  const rail = (from: Point, to: Point) => mesh.tube(iron, WHITE, KIT, [from, to], 0.017, 5);
  const [u0, u1, edge] = [-w / 2 + 0.05, w / 2 - 0.05, deep - 0.05];
  for (const y of [0.1, 0.9]) {
    rail([u0, y, 0], [u0, y, edge]);
    rail([u0, y, edge], [u1, y, edge]);
    rail([u1, y, edge], [u1, y, 0]);
  }
  const post = (u: number, out: number) =>
    mesh.box(iron, WHITE, KIT, [u - 0.008, u + 0.008], [0, 0.9], [out - 0.008, out + 0.008], "fblr");
  const count = Math.round((u1 - u0) / 0.13);
  for (let k = 0; k <= count; k++) post(u0 + ((u1 - u0) * k) / count, edge);
  for (let k = 1; k < 5; k++) for (const u of [u0, u1]) post(u, (edge * k) / 5);
  return mesh;
}
export function portal(w: number, h: number) {
  const mesh = new Mesh();
  const [near, far] = [w / 2 + 0.03, w / 2 + 0.25];
  for (const way of [-1, 1]) {
    const u: Spot = way < 0 ? [-far, -near] : [near, far];
    const middle = (way * (near + far)) / 2;
    mesh.box(stone, WHITE, KIT, [u[0] - 0.02, u[1] + 0.02], [-0.3, 0.42], [0, 0.26]);
    mesh.lathe(
      stone,
      WHITE,
      KIT,
      [middle, 0.42, 0.13],
      [
        [0.12, 0],
        [0.12, 0.05],
        [0.1, 0.09],
        [0.085, h - 0.62],
        [0.12, h - 0.5],
        [0.13, h - 0.42],
      ],
      10,
    );
    mesh.box(stone, WHITE, KIT, u, [0.42, h], [0, 0.05], "flr");
  }
  mesh.extrude(
    stone,
    WHITE,
    KIT,
    [
      [0, h],
      [0.24, h],
      [0.24, h + 0.12],
      [0.2, h + 0.14],
      [0.2, h + 0.26],
      [0.32, h + 0.34],
      [0.32, h + 0.4],
      [0, h + 0.42],
    ],
    [-far - 0.03, far + 0.03],
  );
  const steps = 10;
  const arc = (r: number, k: number, out: number): Point => {
    const a = Math.PI * (1 - k / steps);
    return inFrame(KIT, Math.cos(a) * r, h + 0.42 + Math.sin(a) * r * 0.8, out);
  };
  for (let k = 0; k < steps; k++) {
    const mid = inFrame(KIT, 0, h + 0.42, 0.06);
    mesh.face(stone, WHITE, [mid, arc(0.42, k + 1, 0.16), arc(0.42, k, 0.16)]);
    mesh.face(stone, WHITE, [arc(0.42, k, 0.22), arc(0.42, k + 1, 0.22), arc(0.52, k + 1, 0.22), arc(0.52, k, 0.22)]);
    mesh.face(stone, WHITE, [arc(0.42, k, 0.16), arc(0.42, k + 1, 0.16), arc(0.42, k + 1, 0.22), arc(0.42, k, 0.22)]);
    mesh.face(stone, WHITE, [arc(0.52, k, 0.22), arc(0.52, k + 1, 0.22), arc(0.52, k + 1, 0), arc(0.52, k, 0)]);
  }
  return mesh;
}
export function flowerBox(w: number) {
  const mesh = new Mesh();
  const sound = "shop_wood";
  mesh.box(sound, WHITE, KIT, [-w / 2, w / 2], [-0.02, 0.2], [0.1, 0.34], "fblrd");
  mesh.box(sound, WHITE, KIT, [-w / 2 - 0.015, w / 2 + 0.015], [0.17, 0.21], [0.085, 0.355]);
  mesh.box("mud", WHITE, KIT, [-w / 2 + 0.02, w / 2 - 0.02], [0.212, 0.212], [0.12, 0.32], "t");
  for (const u of [-w / 2 + 0.12, w / 2 - 0.12])
    mesh.box("iron", WHITE, KIT, [u - 0.015, u + 0.015], [-0.12, 0.1], [0, 0.12], "flrd");
  return mesh;
}
export function relievingArch(slot: Slot) {
  const mesh = new Mesh();
  const [half, rise, tall] = [1.5, 0.42, 0.3];
  const radius = (half * half + rise * rise) / (2 * rise);
  const turn = Math.asin(half / radius);
  const count = 15;
  const at = (k: number, by: number, out: number) => {
    const a = -turn + (2 * turn * k) / count;
    return inFrame(KIT, (radius + by) * Math.sin(a), (radius + by) * Math.cos(a) - radius + rise, out);
  };
  for (let k = 0; k < count; k++) {
    const [p, q] = [k + 0.06, k + 0.94];
    const out = k === (count - 1) / 2 ? 0.07 : 0.035;
    mesh.face(slot, WHITE, [at(p, 0, out), at(q, 0, out), at(q, tall, out), at(p, tall, out)]);
    mesh.face(slot, WHITE, [at(p, tall, out), at(q, tall, out), at(q, tall, 0), at(p, tall, 0)]);
    mesh.face(slot, WHITE, [at(q, 0, out), at(q, 0, 0), at(q, tall, 0), at(q, tall, out)]);
    mesh.face(slot, WHITE, [at(p, 0, 0), at(p, 0, out), at(p, tall, out), at(p, tall, 0)]);
  }
  return mesh;
}
export const GARDEN = { wide: 4, deep: 3 };
export function winterGarden() {
  const mesh = new Mesh();
  const [half, deep, low, high] = [GARDEN.wide / 2, GARDEN.deep, 2.1, 3];
  const post = (u: number, y: number, out: number) =>
    mesh.box(wood, WHITE, KIT, [u - 0.05, u + 0.05], [0, y], [out - 0.05, out + 0.05], "fblr");
  const back = { ...KIT, at: inFrame(KIT, 0, 0, -deep), u: [1, 0, 0] as Point, out: [0, 0, 1] as Point };
  for (const frame of [KIT, back]) {
    mesh.box(wood, WHITE, frame, [-half, half], [0, 0.55], [-0.04, 0.04], "ft");
    mesh.box("glass_window", WHITE, frame, [-half, half], [0.55, low], [0, 0], "f");
    mesh.box(wood, WHITE, frame, [-half - 0.06, half + 0.06], [low - 0.05, low + 0.07], [-0.05, 0.07]);
  }
  for (const way of [-1, 1] as const) {
    const u = way * half;
    const face = (slot: Slot, y0: number, y1: number, peak: number) => {
      const five = [
        inFrame(KIT, u, y0, 0),
        inFrame(KIT, u, y0, -deep),
        inFrame(KIT, u, y1, -deep),
        inFrame(KIT, u, peak, -deep / 2),
        inFrame(KIT, u, y1, 0),
      ];
      mesh.face(slot, WHITE, way > 0 ? five : five.toReversed());
    };
    face(wood, 0, 0.55, 0.55);
    face("glass_window", 0.55, low, high);
    const pane = [
      inFrame(KIT, -half, low, way > 0 ? 0 : -deep),
      inFrame(KIT, half, low, way > 0 ? 0 : -deep),
      inFrame(KIT, half, high, -deep / 2),
      inFrame(KIT, -half, high, -deep / 2),
    ];
    mesh.face("glass_window", WHITE, way > 0 ? pane : pane.toReversed());
    for (let k = 0; k <= 4; k++) {
      const at = -half + (k * GARDEN.wide) / 4;
      mesh.bar(
        wood,
        WHITE,
        [inFrame(KIT, at, low, way > 0 ? 0 : -deep), inFrame(KIT, at, high, -deep / 2)],
        [0, 1, 0],
        [0.05, 0.05],
      );
    }
  }
  for (let k = 0; k <= 4; k++) for (const out of [0, -deep]) post(-half + (k * GARDEN.wide) / 4, low, out);
  mesh.box(
    wood,
    WHITE,
    KIT,
    [-half - 0.06, half + 0.06],
    [high - 0.03, high + 0.07],
    [-deep / 2 - 0.05, -deep / 2 + 0.05],
    "fbtlr",
  );
  return mesh;
}
export function hoist() {
  const mesh = new Mesh();
  mesh.box(wood, WHITE, KIT, [-0.09, 0.09], [0, 0.2], [-0.1, 1.05], "flrtd");
  mesh.extrude(
    wood,
    WHITE,
    KIT,
    [
      [0, -0.5],
      [0.08, -0.45],
      [0.5, -0.02],
      [0.5, 0],
      [0, 0],
    ],
    [-0.05, 0.05],
  );
  mesh.tube(
    "iron",
    WHITE,
    KIT,
    [
      [-0.06, -0.16, 0.9],
      [0.06, -0.16, 0.9],
    ],
    0.11,
    10,
  );
  mesh.box("iron", WHITE, KIT, [-0.015, 0.015], [-0.2, 0], [0.88, 0.92]);
  mesh.tube(
    "iron",
    WHITE,
    KIT,
    [
      [0, -0.2, 0.8],
      [0, -0.9, 0.8],
    ],
    0.012,
    5,
  );
  mesh.tube(
    "iron",
    WHITE,
    KIT,
    [
      [0, -0.9, 0.8],
      [0, -1, 0.85],
      [0, -1.05, 0.78],
      [0, -0.98, 0.73],
    ],
    0.016,
    5,
  );
  return mesh;
}
export function timbers(kind: "cross" | "diamond" | "brace", share: number, sill: number, head: number) {
  const mesh = new Mesh();
  const { bay, storey } = FRAME;
  const front = 0.05;
  const half = (bay * share) / 2 + 0.07;
  const box = (u: Spot, y: Spot, out = front) => mesh.box("shop_wood", WHITE, KIT, u, y, [0, out]);
  const bar = (a: Spot, b: Spot) =>
    mesh.bar("shop_wood", WHITE, [inFrame(KIT, ...a, 0), inFrame(KIT, ...b, 0)], [0, 0, -1], [0.14, front - 0.008]);
  box([-bay / 2, bay / 2], [0, 0.2], front + 0.03);
  box([-bay / 2, bay / 2], [storey - 0.17, storey], front + 0.01);
  box([-bay / 2, -bay / 2 + 0.09], [0.2, storey - 0.17]);
  box([bay / 2 - 0.09, bay / 2], [0.2, storey - 0.17]);
  for (const way of [-1, 1]) box([way * half - 0.07, way * half + 0.07], [0.2, storey - 0.17], front + 0.004);
  box([-bay / 2, bay / 2], [sill - 0.15, sill], front + 0.02);
  box([-half, half], [head, head + 0.14], front + 0.012);
  const [low, high] = [0.2, sill - 0.15];
  if (kind === "cross") {
    bar([-half, low], [half, high]);
    bar([-half, high], [half, low]);
  }
  if (kind === "diamond") {
    const middle = (low + high) / 2;
    bar([-half, middle], [0, high]);
    bar([0, high], [half, middle]);
    bar([half, middle], [0, low]);
    bar([0, low], [-half, middle]);
  }
  for (const way of [-1, 1]) {
    if (kind === "brace") bar([way * 0.08, low], [way * half, high]);
    bar([way * (bay / 2 - 0.05), sill], [way * half, storey - 0.2]);
  }
  return mesh;
}

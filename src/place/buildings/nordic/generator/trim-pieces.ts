import { ring } from "./joinery.ts";
import type { Slot } from "./material-slots.ts";
import { WHITE } from "./material-slots.ts";
import type { Point, Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";
import type { Trim } from "./window-pieces.ts";

export type LintelKind = "flat" | "hood" | "soldier" | "arch";
export type Hand = "low" | "high";
export type RailKind = "iron" | "wood";
export type SurroundKind = "pilasters" | "canopy";
const DEEP = -0.2;
const JAMB = -0.14;
const BRICK = 0.23;
const PROUD = 0.01;
export const DENTILS = { count: 8, pitch: 0.26 };
export const BRACKET = 0.4;
export const QUOINS = { rows: 8, row: 0.34, proud: 0.03, long: 0.56 };
export const DORMER = { half: 0.45, frame: 0.16, deep: 1.35, gable: 0.46 };
function voussoirs(mesh: Mesh, slot: Slot, w: number, rise: number) {
  const radius = (w ** 2 / 4 + rise ** 2) / (2 * rise);
  const swing = Math.asin(w / 2 / radius);
  const count = 6;
  const angle = (k: number) => swing * ((2 * k) / count - 1);
  const spot = (k: number, r: number): Spot => [Math.sin(angle(k)) * r, Math.cos(angle(k)) * r - radius];
  const arc = (k: number) => angle(k) * radius;
  for (let k = 0; k < count; k++) {
    const [a, b] = [spot(k, radius), spot(k + 1, radius)];
    const [c, d] = [spot(k + 1, radius + BRICK), spot(k, radius + BRICK)];
    const up = angle(k + 0.5);
    mesh.surface(
      slot,
      WHITE,
      [a, b, c, d].map(([u, y]) => inFrame(KIT, u, y, PROUD)),
      [0, 1, 2, 0, 2, 3],
      [
        [0, arc(k)],
        [0, arc(k + 1)],
        [BRICK, arc(k + 1)],
        [BRICK, arc(k)],
      ],
      [-Math.sin(up), Math.cos(up), 0],
    );
    mesh.quad(slot, WHITE, KIT, [...a, DEEP], [...b, DEEP], [...b, PROUD], [...a, PROUD]);
  }
}
export function lintel(kind: LintelKind, w: number, slot: Slot) {
  const mesh = new Mesh();
  if (kind === "arch") {
    voussoirs(mesh, slot, w, Math.min(w * 0.16, 0.22));
    return mesh;
  }
  if (kind === "soldier") {
    const u: Spot = [-w / 2 - 0.1, w / 2 + 0.1];
    const corners: Spot[] = [
      [u[0], 0],
      [u[1], 0],
      [u[1], BRICK],
      [u[0], BRICK],
    ];
    mesh.surface(
      slot,
      WHITE,
      corners.map(([a, y]) => inFrame(KIT, a, y, PROUD)),
      [0, 1, 2, 0, 2, 3],
      corners.map(([a, y]) => [y, a]),
      [0, 1, 0],
    );
    mesh.box(slot, WHITE, KIT, u, [0, BRICK], [DEEP, PROUD], "d");
    return mesh;
  }
  mesh.box(slot, WHITE, KIT, [-w / 2 - 0.16, w / 2 + 0.11], [0, 0.24], [DEEP, 0.03]);
  if (kind === "hood")
    mesh.extrude(
      slot,
      WHITE,
      KIT,
      [
        [0.03, 0.24],
        [0.1, 0.27],
        [0.12, 0.33],
        [0, 0.36],
      ],
      [-w / 2 - 0.24, w / 2 + 0.24],
    );
  return mesh;
}
export function casing(w: number, h: number) {
  const mesh = new Mesh();
  const wood = "shop_wood";
  const [a, b] = [w / 2, w / 2 + 0.11];
  const front = 0.028;
  mesh.box(wood, WHITE, KIT, [-b, -a], [0, h], [0, front], "fl");
  mesh.box(wood, WHITE, KIT, [a, b], [0, h], [0, front], "fr");
  mesh.box(wood, WHITE, KIT, [-b, -a], [0, h], [JAMB, front], "r");
  mesh.box(wood, WHITE, KIT, [a, b], [0, h], [JAMB, front], "l");
  mesh.box(wood, WHITE, KIT, [-b - 0.02, b + 0.02], [-0.07, 0], [JAMB, 0.07]);
  mesh.box(wood, WHITE, KIT, [-b, b], [h, h + 0.13], [0, front], "flr");
  mesh.box(wood, WHITE, KIT, [-b, b], [h, h + 0.13], [JAMB, front], "d");
  mesh.extrude(
    wood,
    WHITE,
    KIT,
    [
      [front, h + 0.13],
      [0.07, h + 0.15],
      [0.07, h + 0.17],
      [0, h + 0.19],
    ],
    [-b - 0.03, b + 0.03],
  );
  return mesh;
}
export function dentils(slot: Trim) {
  const mesh = new Mesh();
  const { count, pitch } = DENTILS;
  for (let k = 0; k < count; k++) {
    const u = (k + 0.5 - count / 2) * pitch;
    mesh.box(slot, WHITE, KIT, [u - 0.075, u + 0.075], [-0.24, -0.08], [0.02, 0.14], "flrd");
  }
  return mesh;
}
export function bracket(slot: Trim, long: boolean) {
  const mesh = new Mesh();
  const profile: Spot[] = long
    ? [
        [0, -0.62],
        [0.07, -0.62],
        [0.09, -0.5],
        [0.07, -0.4],
        [0.13, -0.26],
        [0.24, -0.15],
        [0.36, -0.11],
        [BRACKET, -0.06],
        [BRACKET, 0],
        [0, 0],
      ]
    : [
        [0, -0.27],
        [0.06, -0.26],
        [0.11, -0.17],
        [0.3, -0.11],
        [BRACKET, -0.07],
        [BRACKET, 0],
        [0, 0],
      ];
  const half = long ? 0.08 : 0.055;
  mesh.extrude(slot, WHITE, KIT, profile, [-half, half]);
  return mesh;
}
export function quoins(hand: Hand) {
  const mesh = new Mesh();
  const { rows, row, proud, long: most } = QUOINS;
  for (let k = 0; k < rows; k++) {
    const long = k % 2 === (hand === "low" ? 0 : 1) ? most : 0.34;
    const y: Spot = [k * row + 0.012, (k + 1) * row - 0.012];
    mesh.box("cut_stone", WHITE, KIT, hand === "low" ? [-proud, long] : [-long, proud], y, [0, proud + 0.001]);
  }
  return mesh;
}
export function railing(w: number, kind: RailKind) {
  const mesh = new Mesh();
  const slot: Slot = kind === "iron" ? "iron" : "painted_wood";
  const half = kind === "iron" ? 0.009 : 0.024;
  const u: Spot = [-w / 2, w / 2];
  mesh.box(slot, WHITE, KIT, u, [0.98, 1.04], [-0.035, 0.035], "fbtd");
  mesh.box(slot, WHITE, KIT, u, [0.1, 0.14], [-0.02, 0.02], "fbtd");
  const count = Math.max(2, Math.round(w / 0.13));
  for (let k = 0; k < count; k++) {
    const at = u[0] + ((k + 0.5) * w) / count;
    mesh.box(slot, WHITE, KIT, [at - half, at + half], [0.14, 0.98], [-0.009, 0.009], "flr");
  }
  return mesh;
}
export function surround(w: number, h: number, kind: SurroundKind) {
  const mesh = new Mesh();
  const wood = "painted_wood";
  const [a, b] = [w / 2, w / 2 + 0.16];
  const front = kind === "pilasters" ? 0.06 : 0.03;
  for (const [u, inner, outer] of [
    [[-b, -a], "r", "l"],
    [[a, b], "l", "r"],
  ] as [Spot, string, string][]) {
    mesh.box(wood, WHITE, KIT, u, [-0.6, h], [0, front], `f${outer}`);
    mesh.box(wood, WHITE, KIT, u, [-0.6, h], [0, front], inner);
    if (kind === "canopy") {
      const at = (u[0] + u[1]) / 2;
      mesh.extrude(
        wood,
        WHITE,
        KIT,
        [
          [front, h - 0.3],
          [front + 0.05, h - 0.28],
          [front + 0.12, h - 0.1],
          [0.42, h + 0.06],
          [0.42, h + 0.14],
          [0, h + 0.14],
        ],
        [at - 0.045, at + 0.045],
      );
    } else {
      mesh.box(wood, WHITE, KIT, [u[0] - 0.015, u[1] + 0.015], [-0.6, 0.24], [0, front + 0.02], "flrt");
      mesh.box(wood, WHITE, KIT, [u[0] - 0.015, u[1] + 0.015], [h - 0.08, h], [0, front + 0.02], "flrd");
    }
  }
  mesh.box(wood, WHITE, KIT, [-b, b], [h, h + 0.14], [0, front], "fdlr");
  mesh.extrude(
    wood,
    WHITE,
    KIT,
    kind === "canopy"
      ? [
          [0, h + 0.14],
          [0.5, h + 0.14],
          [0.5, h + 0.2],
          [0.54, h + 0.25],
          [0, h + 0.34],
        ]
      : [
          [front, h + 0.14],
          [0.13, h + 0.2],
          [0.13, h + 0.24],
          [0.17, h + 0.28],
          [0, h + 0.33],
        ],
    kind === "canopy" ? [-b - 0.08, b + 0.08] : [-b - 0.06, b + 0.06],
  );
  return mesh;
}
function tube(mesh: Mesh, slot: Slot, [u, out]: Spot, [r0, r1]: Spot, [y0, y1]: Spot, sides: number) {
  const at = (k: number, r: number, y: number): Point => {
    const a = (k / sides) * 2 * Math.PI;
    return [u + Math.cos(a) * r, y, out - Math.sin(a) * r];
  };
  for (let k = 0; k < sides; k++)
    mesh.quad(slot, WHITE, KIT, at(k, r0, y0), at(k + 1, r0, y0), at(k + 1, r1, y1), at(k, r1, y1));
}
const PIPE_RADIUS = 0.05;
const PIPE_SIDES = 10;
const PIPE_OUT = 0.085;
const COLLAR_EVERY = 1.8;
export const DOWNPIPE_LIMIT = 500;
export function downpipe(h: number) {
  const mesh = new Mesh();
  const metal = "painted_metal";
  const head = Math.min(0.36, h * 0.3);
  const shoe = Math.min(0.3, h * 0.2);
  const top = h - head;
  mesh.tube(
    metal,
    WHITE,
    KIT,
    [
      [0, shoe, PIPE_OUT],
      [0, top + 0.04, PIPE_OUT],
    ],
    PIPE_RADIUS,
    PIPE_SIDES,
    true,
  );
  for (let y = COLLAR_EVERY; y < top - 0.2; y += COLLAR_EVERY)
    mesh.lathe(
      metal,
      WHITE,
      KIT,
      [0, y, PIPE_OUT],
      [
        [PIPE_RADIUS, -0.025],
        [0.064, 0],
        [PIPE_RADIUS, 0.025],
      ],
      PIPE_SIDES,
    );
  mesh.lathe(
    metal,
    WHITE,
    KIT,
    [0, top, PIPE_OUT],
    [
      [PIPE_RADIUS, 0],
      [0.085, head * 0.55],
      [0.095, head * 0.78],
      [0.1, head],
    ],
    PIPE_SIDES,
  );
  mesh.tube(
    metal,
    WHITE,
    KIT,
    [
      [0, shoe, PIPE_OUT],
      [0, shoe * 0.58, PIPE_OUT + 0.055],
      [0, shoe * 0.14, PIPE_OUT + 0.17],
    ],
    PIPE_RADIUS,
    PIPE_SIDES,
  );
  return mesh.smoothed(50);
}
export function chimneyHead(w: number, d: number) {
  const mesh = new Mesh();
  const sides: [Point, Point, Point, number][] = [
    [[w / 2, 0, -d / 2], [-1, 0, 0], [0, 0, -1], w],
    [[w / 2, 0, d / 2], [0, 0, -1], [1, 0, 0], d],
    [[-w / 2, 0, d / 2], [1, 0, 0], [0, 0, 1], w],
    [[-w / 2, 0, -d / 2], [0, 0, 1], [-1, 0, 0], d],
  ];
  for (const [at, u, out, wide] of sides) {
    const frame = { at, u, out };
    mesh.extrude(
      "brick_red",
      WHITE,
      frame,
      [
        [0, -0.42],
        [0.05, -0.42],
        [0.05, -0.28],
        [0.1, -0.28],
        [0.1, -0.06],
      ],
      [0, wide],
      "",
      [1, 1],
    );
    mesh.extrude(
      "cut_stone",
      WHITE,
      frame,
      [
        [0.1, -0.06],
        [0.14, -0.06],
        [0.14, 0],
        [-d / 2, 0.05],
      ],
      [0, wide],
      "",
      [1, 1],
    );
  }
  return mesh;
}
export function chimneyPots(count: number) {
  const mesh = new Mesh();
  for (let k = 0; k < count; k++) {
    const u = (k + 0.5 - count / 2) * 0.34;
    tube(mesh, "cut_stone", [u, 0], [0.12, 0.09], [0, 0.36], 8);
    tube(mesh, "cut_stone", [u, 0], [0.115, 0.115], [0.36, 0.44], 8);
    mesh.box("cut_stone", WHITE, KIT, [u - 0.09, u + 0.09], [0.4, 0.42], [-0.09, 0.09], "t");
  }
  return mesh;
}
export function dormer(h: number) {
  const mesh = new Mesh();
  const wood = "painted_wood";
  const { half, frame, deep, gable } = DORMER;
  const wide = half + frame;
  const eaves = h + 0.12;
  ring(mesh, wood, { u: [-wide, wide], y: [-0.1, eaves] }, { side: frame, top: 0.12, bottom: 0.1 }, [-0.12, 0]);
  const put = mesh.quad.bind(mesh, wood, WHITE, KIT);
  for (const side of [-1, 1] as const) {
    const u = side * wide;
    const [o0, o1] = side > 0 ? [0, -deep] : [-deep, 0];
    put([u, -0.45, o0], [u, -0.45, o1], [u, eaves, o1], [u, eaves, o0]);
  }
  put([-wide, -0.45, 0], [wide, -0.45, 0], [wide, -0.1, 0], [-wide, -0.1, 0]);
  mesh.face(wood, WHITE, [
    inFrame(KIT, -wide, eaves, 0),
    inFrame(KIT, wide, eaves, 0),
    inFrame(KIT, 0, eaves + gable * (wide / (wide + 0.12)), 0),
  ]);
  mesh.box(wood, WHITE, KIT, [-wide - 0.02, wide + 0.02], [eaves - 0.03, eaves + 0.04], [0, 0.05]);
  return mesh;
}
export function dormerRoof(slot: Slot) {
  const mesh = new Mesh();
  const wood = "painted_wood";
  const { half, frame, deep, gable } = DORMER;
  const wide = half + frame + 0.12;
  const [front, back] = [0.14, -deep];
  const [low, high] = [-0.045, gable];
  const thick = 0.05;
  const plane = (side: 1 | -1, lift: number, turn: boolean, from: Slot) => {
    const corners: Point[] = [
      [side * wide, low + lift, front],
      [side * wide, low + lift, back],
      [0, high + lift, back],
      [0, high + lift, front],
    ];
    const list = side > 0 !== turn ? corners : corners.toReversed();
    mesh.face(
      from,
      WHITE,
      list.map(([u, y, out]) => inFrame(KIT, u, y, out)),
    );
  };
  for (const side of [1, -1] as const) {
    plane(side, thick, false, slot);
    plane(side, 0, true, wood);
    const edge: Point[] = [
      [side * wide, low, front],
      [0, high, front],
      [0, high + thick, front],
      [side * wide, low + thick, front],
    ];
    mesh.face(
      wood,
      WHITE,
      (side > 0 ? edge.toReversed() : edge).map(([u, y, out]) => inFrame(KIT, u, y, out)),
    );
    const eave: Point[] = [
      [side * wide, low, front],
      [side * wide, low, back],
      [side * wide, low + thick, back],
      [side * wide, low + thick, front],
    ];
    mesh.face(
      wood,
      WHITE,
      (side > 0 ? eave : eave.toReversed()).map(([u, y, out]) => inFrame(KIT, u, y, out)),
    );
  }
  return mesh;
}
export function post(h: number) {
  const mesh = new Mesh();
  const wood = "painted_wood";
  mesh.box(wood, WHITE, KIT, [-0.06, 0.06], [0, h], [-0.06, 0.06], "fblr");
  mesh.box(wood, WHITE, KIT, [-0.085, 0.085], [h - 0.16, h], [-0.085, 0.085], "fblrd");
  mesh.box(wood, WHITE, KIT, [-0.085, 0.085], [0, 0.2], [-0.085, 0.085], "fblrt");
  return mesh;
}

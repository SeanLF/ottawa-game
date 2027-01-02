import { cap } from "./cap-lamp.ts";
import { chance } from "./js/lots.js";
import type { Slot } from "./material-slots.ts";
import { colour, shaded, tintOf, WHITE } from "./material-slots.ts";
import type { Frame, Point, Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";

const OAK = colour("#7d5a38");
const DARK = colour("#4a3626");
const wood = "raw_wood";
const ALL = "frltdb";
const LEG = "frlb";
const stone = tintOf("granite", "#b8ab92");
const turnedTo = (degrees: number, at: Point = [0, 0, 0]): Frame => {
  const a = (degrees * Math.PI) / 180;
  return { at, u: [-Math.cos(a), 0, -Math.sin(a)], out: [Math.sin(a), 0, -Math.cos(a)] };
};
const both = (seat: (frame: Frame) => void, out: number) => {
  for (const frame of [KIT, turnedTo(180)]) seat({ ...frame, at: inFrame(frame, 0, 0, out) });
};
function seatWithBack(mesh: Mesh, frame: Frame, long: number) {
  const half = long / 2;
  for (const [k, out] of [-0.17, -0.02, 0.13].entries())
    mesh.box(wood, shaded(OAK, 1 - k * 0.07), frame, [-half, half], [0.41, 0.455], [out - 0.065, out + 0.065], ALL);
  for (const y of [0.62, 0.78, 0.92])
    mesh.box(
      wood,
      OAK,
      frame,
      [-half, half],
      [y - 0.055, y + 0.055],
      [-0.31 - (y - 0.6) * 0.2, -0.275 - (y - 0.6) * 0.2],
      ALL,
    );
  const legs = Math.max(2, Math.round(long / 1.5) + 1);
  for (let k = 0; k < legs; k++) {
    const u = -half + 0.18 + (k * (long - 0.36)) / (legs - 1);
    mesh.box("iron", WHITE, frame, [u - 0.03, u + 0.03], [0, 0.41], [-0.24, -0.18], LEG);
    mesh.box("iron", WHITE, frame, [u - 0.03, u + 0.03], [0, 0.41], [0.1, 0.16], LEG);
    mesh.box("iron", WHITE, frame, [u - 0.03, u + 0.03], [0.36, 0.41], [-0.24, 0.16], "lrd");
    mesh.bar("iron", WHITE, [inFrame(frame, u, 0.4, -0.23), inFrame(frame, u, 0.98, -0.36)], frame.out, [0.05, 0.02]);
  }
}
export function backBench() {
  const mesh = new Mesh();
  seatWithBack(mesh, KIT, 3);
  for (const u of [-1.46, 0, 1.46]) {
    mesh.block(wood, DARK, KIT, [u - 0.035, u + 0.035], [0.64, 0.69], [-0.3, 0.17], 0.01);
    mesh.block("iron", WHITE, KIT, [u - 0.02, u + 0.02], [0.45, 0.64], [0.1, 0.14], 0.004);
  }
  return mesh;
}
export function longTable() {
  const mesh = new Mesh();
  const half = 3;
  for (let k = 0; k < 5; k++) {
    const out = -0.4 + k * 0.2;
    const tint = k === 3 ? colour("#a98458") : shaded(OAK, 0.92 + chance(k, 5) * 0.2);
    mesh.box(wood, tint, KIT, [-half, half], [0.7, 0.755], [out - 0.095, out + 0.095], ALL);
  }
  for (const u of [-2.4, 0, 2.4]) {
    mesh.box(wood, DARK, KIT, [u - 0.05, u + 0.05], [0.6, 0.7], [-0.45, 0.45], ALL);
    for (const out of [-0.3, 0.3])
      mesh.box(wood, DARK, KIT, [u - 0.05, u + 0.05], [0, 0.6], [out - 0.05, out + 0.05], LEG);
    mesh.box(wood, DARK, KIT, [u - 0.035, u + 0.035], [0.18, 0.26], [-0.3, 0.3], ALL);
  }
  both((frame) => seatWithBack(mesh, frame, 5.6), -0.86);
  return mesh;
}
export function clockPost() {
  const mesh = new Mesh();
  const iron = "painted_metal";
  const green = colour("#24443a");
  mesh.block("granite", stone, KIT, [-0.42, 0.42], [-0.3, 0.3], [-0.42, 0.42], 0.03);
  mesh.lathe(
    iron,
    green,
    KIT,
    [0, 0.3, 0],
    [
      [0.3, 0],
      [0.3, 0.12],
      [0.2, 0.2],
      [0.17, 0.9],
      [0.22, 0.96],
      [0.12, 1.06],
      [0.09, 3],
      [0.15, 3.1],
      [0.15, 3.2],
      [0.08, 3.26],
    ],
    24,
  );
  mesh.block(iron, green, KIT, [-0.46, 0.46], [3.5, 4.42], [-0.46, 0.46], 0.04);
  mesh.lathe(
    iron,
    green,
    KIT,
    [0, 4.4, 0],
    [
      [0.62, 0],
      [0.62, 0.06],
      [0.3, 0.3],
      [0.08, 0.44],
      [0.03, 0.8],
      [0, 0.82],
    ],
    24,
  );
  mesh.lathe(
    "brass",
    WHITE,
    KIT,
    [0, 4.98, 0],
    [
      [0, -0.06],
      [0.07, 0],
      [0, 0.07],
    ],
    8,
  );
  for (const degrees of [0, 90, 180, 270]) {
    const side = turnedTo(degrees);
    const disc = (r: number, out: number, n = 24) =>
      Array.from({ length: n }, (_, k) => {
        const a = (k / n) * 2 * Math.PI;
        return inFrame(side, Math.cos(a) * r, 3.96 + Math.sin(a) * r, out);
      });
    mesh.face("brass", WHITE, disc(0.42, 0.468));
    mesh.face("cut_stone", WHITE, disc(0.38, 0.474));
    const hand = (turn: number, from: number, to: number, wide: number) => {
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      const at = (p: number, q: number) => inFrame(side, p * s + q * c, 3.96 + p * c - q * s, 0.48);
      mesh.face("iron", WHITE, [at(from, -wide), at(from, wide), at(to, wide * 0.5), at(to, -wide * 0.5)]);
    };
    hand(-1.05, -0.06, 0.2, 0.022);
    hand(0.95, -0.08, 0.31, 0.015);
    for (let k = 0; k < 12; k++) hand((k / 12) * 2 * Math.PI, 0.31, 0.36, k % 3 ? 0.007 : 0.013);
  }
  return mesh.smoothed(35);
}
export function climbingStones() {
  const mesh = new Mesh();
  const list: [u: number, out: number, wide: number, deep: number, high: number, turn: number][] = [
    [0, 0, 1.5, 1.2, 1.5, 6],
    [-1.35, 0.15, 1.1, 1.1, 0.95, -9],
    [-2.35, -0.1, 0.9, 1, 0.45, 12],
    [1.3, -0.2, 1, 1.2, 1.05, -5],
    [2.25, 0.05, 0.95, 1, 0.6, 14],
    [0.2, 1.15, 1.2, 0.9, 0.75, 4],
    [-0.75, 1.25, 0.7, 0.7, 0.35, -16],
    [0.3, -1.15, 1.1, 0.8, 0.5, -8],
  ];
  for (const [k, [u, out, wide, deep, high, turn]] of list.entries()) {
    const frame = turnedTo(turn, inFrame(KIT, u, 0, out));
    const tint = shaded(stone, 0.85 + chance(k, 71) * 0.25);
    mesh.block("granite", tint, frame, [-wide / 2, wide / 2], [-0.4, high], [-deep / 2, deep / 2], 0.05);
  }
  mesh.tube(
    "brass",
    WHITE,
    KIT,
    [
      [-0.45, 1.5, -0.45],
      [-0.45, 2.15, -0.45],
      [0.45, 2.15, -0.45],
      [0.45, 1.5, -0.45],
    ],
    0.022,
    8,
  );
  return mesh;
}
const PASSAGE = { half: 2.05, deep: 6.4, foot: 2.75, crown: 4.1 };
export function passage() {
  const mesh = new Mesh();
  const { half, deep, foot, crown } = PASSAGE;
  const steps = 10;
  const arc = (k: number, by: number): Spot => {
    const a = Math.PI * (1 - k / steps);
    return [Math.cos(a) * (half + by), foot + Math.sin(a) * (crown - foot + by)];
  };
  const ribs = 5;
  for (let n = 0; n < ribs; n++) {
    const out = -deep / 2 + 0.12 + (n * (deep - 0.24)) / (ribs - 1);
    for (const way of [-1, 1]) {
      const u = way * (half - 0.02);
      mesh.box(wood, DARK, KIT, [u - 0.08, u + 0.08], [0.42, foot + 0.05], [out - 0.08, out + 0.08], LEG);
      mesh.box("granite", stone, KIT, [u - 0.13, u + 0.13], [-0.3, 0.42], [out - 0.13, out + 0.13], "frltb");
    }
    for (let k = 0; k < steps; k++) {
      const [a, b, c, d] = [arc(k, -0.09), arc(k + 1, -0.09), arc(k + 1, 0.06), arc(k, 0.06)];
      const quad = (o: number, list: Spot[]) =>
        mesh.face(
          wood,
          OAK,
          list.map((p) => inFrame(KIT, ...p, o)),
        );
      quad(out + 0.07, [d, c, b, a].toReversed());
      quad(out - 0.07, [d, c, b, a]);
      mesh.quad(wood, OAK, KIT, [...a, out - 0.07], [...b, out - 0.07], [...b, out + 0.07], [...a, out + 0.07]);
    }
  }
  const glazed = (slot: Slot, by: number, from: number, to: number) => {
    for (let k = from; k < to; k++) {
      const [a, b] = [arc(k, by), arc(k + 1, by)];
      mesh.quad(
        slot,
        WHITE,
        KIT,
        [...a, deep / 2 + 0.15],
        [...b, deep / 2 + 0.15],
        [...b, -deep / 2 - 0.15],
        [...a, -deep / 2 - 0.15],
      );
      mesh.quad(
        slot,
        WHITE,
        KIT,
        [...b, deep / 2 + 0.15],
        [...a, deep / 2 + 0.15],
        [...a, -deep / 2 - 0.15],
        [...b, -deep / 2 - 0.15],
      );
    }
  };
  glazed("glass_clear", 0.075, 2, steps - 2);
  glazed("copper_green", 0.08, 0, 2);
  glazed("copper_green", 0.08, steps - 2, steps);
  for (const k of [2, 5, steps - 2]) {
    const [u, y] = arc(k, 0.05);
    mesh.box("brass", WHITE, KIT, [u - 0.025, u + 0.025], [y, y + 0.07], [-deep / 2 - 0.15, deep / 2 + 0.15], ALL);
  }
  for (const out of [-deep / 4, deep / 4]) {
    mesh.box("iron", WHITE, KIT, [-0.012, 0.012], [3.2, crown - 0.05], [out - 0.012, out + 0.012], "fblr");
    cap(mesh, KIT, [0, 3.03, out], 10);
  }
  for (const way of [-1, 1]) {
    const side: Frame = { at: inFrame(KIT, way * (half - 0.45), 0, 0), u: [0, 0, way], out: [way, 0, 0] };
    seatWithBack(mesh, side, 4.4);
  }
  return mesh;
}

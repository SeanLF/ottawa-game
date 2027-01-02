import { chance } from "../../../../base/core/hash-noise.ts";
import { gate, gateHead, gateLeaf, treeRing, yardSign } from "./court-pieces.ts";
import { ring } from "./joinery.ts";
import type { Colour } from "./material-slots.ts";
import { colour, shaded, WHITE } from "./material-slots.ts";
import type { Point, Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";

const wood = "larch";
const metal = "metal_corrugated";
export const CELL = { wide: 3.4, high: 3.2 };
export const OPENING = { half: 0.75, sill: 0.7, head: 2.75 };
export const CAVE = { deep: 1.5, door: { at: -0.35, wide: 2, high: 2.3 } };
const EAVE = 1.05;
const [HALF, HIGH] = [CELL.wide / 2, CELL.high];
const POST = { half: 0.16, out: 0.09 };
const BEAM = 0.32;
export const STUD = 0.08;
const BOARD = 0.17;
const luck = (seed: number) => chance(seed, 0, 0, 4.137);
const worn = (seed: number): Colour => shaded(WHITE, 0.8 + 0.2 * luck(seed));
function boarding(mesh: Mesh, [from, to]: Spot, [low, high]: Spot, back: number, seed: number) {
  const count = Math.max(1, Math.round((to - from) / BOARD));
  const each = (to - from) / count;
  for (let k = 0; k < count; k++) {
    const u: Spot = [from + k * each + 0.004, from + (k + 1) * each - 0.004];
    mesh.box(wood, worn(seed + k), KIT, u, [low, high], [back, back + (k % 2 ? 0.022 : 0.045)], "flrt");
  }
}
const drawn = (draw: (mesh: Mesh) => void) => () => {
  const mesh = new Mesh();
  draw(mesh);
  return mesh;
};
function band(mesh: Mesh) {
  boarding(mesh, [-HALF, HALF], [0, 0.92], 0.012, 1);
}
function around(mesh: Mesh) {
  const { half, sill, head } = OPENING;
  boarding(mesh, [-HALF, -half], [0, HIGH], 0.012, 20);
  boarding(mesh, [half, HALF], [0, HIGH], 0.012, 30);
  boarding(mesh, [-half, half], [0, sill], 0.012, 40);
  boarding(mesh, [-half, half], [head, HIGH], 0.012, 50);
}
function mend(at: number, low: number, high: number, count: number) {
  return drawn((mesh) => {
    for (let k = 0; k < count; k++) {
      const u: Spot = [at + k * BOARD + 0.006, at + (k + 1) * BOARD - 0.006];
      mesh.box(wood, worn(70 + k), KIT, u, [low + 0.11 * (k % 2), high - 0.2 * luck(k + 3)], [0.012, 0.062], "flrtd");
      for (const y of [low + 0.2, high - 0.32])
        mesh.box("iron", WHITE, KIT, [u[0] + 0.07, u[0] + 0.09], [y, y + 0.02], [0.062, 0.066], "flrt");
    }
  });
}
function reveal(mesh: Mesh) {
  const { half, sill, head } = OPENING;
  const rim = 0.075;
  const rect = { u: [-half - rim, half + rim] as Spot, y: [sill - rim, head + rim] as Spot };
  ring(mesh, wood, rect, { side: rim, top: rim, bottom: rim }, [-0.3, 0.17], "lrtd");
}
function post(mesh: Mesh) {
  const { half, out } = POST;
  mesh.block(wood, WHITE, KIT, [-half, half], [0, HIGH], [-0.22, out + 0.05], 0.012);
  mesh.block(wood, shaded(WHITE, 0.82), KIT, [-0.09, 0.09], [HIGH - BEAM + 0.03, HIGH - 0.03], [0, 0.42], 0.01);
  mesh.box(metal, WHITE, KIT, [-0.1, 0.1], [HIGH - 0.03, HIGH - 0.018], [out + 0.05, 0.44], "flrt");
  mesh.box(
    "iron",
    WHITE,
    KIT,
    [-0.12, 0.12],
    [HIGH - BEAM - 0.16, HIGH - BEAM + 0.02],
    [out + 0.05, out + 0.062],
    "flrtd",
  );
  for (const u of [-0.07, 0.07])
    for (const y of [HIGH - BEAM - 0.12, HIGH - BEAM - 0.04])
      mesh.box(
        "brass",
        WHITE,
        KIT,
        [u - 0.014, u + 0.014],
        [y - 0.014, y + 0.014],
        [out + 0.062, out + 0.074],
        "flrtd",
      );
}
function stud(mesh: Mesh) {
  mesh.block(wood, WHITE, KIT, [-STUD, STUD], [0, HIGH - BEAM], [-0.22, POST.out - 0.02], 0.012);
}
function pillar(mesh: Mesh) {
  const span: Spot = [-0.36, POST.out + 0.05];
  mesh.block(wood, WHITE, KIT, span, [0, HIGH], span, 0.014);
}
function beam(mesh: Mesh) {
  mesh.block(wood, WHITE, KIT, [-HALF, HALF], [HIGH - BEAM, HIGH], [-0.22, POST.out], 0.012);
}
function lining(mesh: Mesh, floors: boolean) {
  const { deep, door } = CAVE;
  const half = HALF - 0.12;
  const [d0, d1] = [door.at - door.wide / 2, door.at + door.wide / 2];
  boarding(mesh, [-half, d0], [0, HIGH], -deep, 80);
  boarding(mesh, [d1, half], [0, HIGH], -deep, 90);
  boarding(mesh, [d0, d1], [door.high, HIGH], -deep, 100);
  mesh.quad(wood, shaded(WHITE, 0.9), KIT, [-half, 0, 0], [-half, 0, -deep], [-half, HIGH, -deep], [-half, HIGH, 0]);
  mesh.quad(wood, shaded(WHITE, 0.9), KIT, [half, 0, -deep], [half, 0, 0], [half, HIGH, 0], [half, HIGH, -deep]);
  if (!floors) return;
  for (let k = 0; k < 10; k++) {
    const out: Spot = [-deep + (k * deep) / 10 + 0.004, -deep + ((k + 1) * deep) / 10 - 0.004];
    mesh.box(wood, shaded(worn(110 + k), 0.8), KIT, [-half, half], [0, 0.03], out, "tf");
  }
  mesh.quad(
    wood,
    shaded(WHITE, 0.55),
    KIT,
    [-half, HIGH - 0.1, -deep],
    [half, HIGH - 0.1, -deep],
    [half, HIGH - 0.1, 0],
    [-half, HIGH - 0.1, 0],
  );
  for (let k = 0; k < 6; k++) {
    const u = -half + ((k + 0.5) * 2 * half) / 6;
    mesh.box(wood, worn(130 + k), KIT, [u - 0.045, u + 0.045], [HIGH - 0.24, HIGH - 0.1], [-deep, -0.2], "lrd");
  }
}
function railing(mesh: Mesh, [from, to]: Spot, out: number) {
  mesh.block(wood, WHITE, KIT, [from, to], [0.98, 1.04], [out - 0.06, out + 0.06], 0.006);
  mesh.box(wood, WHITE, KIT, [from, to], [0.08, 0.14], [out - 0.025, out + 0.025]);
  const count = Math.round((to - from) / 0.13);
  for (let k = 0; k < count; k++) {
    const u = from + ((k + 0.5) * (to - from)) / count;
    mesh.box(wood, worn(150 + k), KIT, [u - 0.02, u + 0.02], [0.14, 0.98], [out - 0.016, out + 0.016], "fblr");
  }
}
function glazing(mesh: Mesh) {
  const half = HALF - 0.16;
  const top = HIGH - BEAM;
  const out: Spot = [-0.1, 0];
  const upright = (u: number, wide: number) => mesh.box(wood, WHITE, KIT, [u - wide, u + wide], [0, top], out, "fblr");
  for (const u of [-half + 0.03, half - 0.03]) upright(u, 0.04);
  for (let k = 1; k < 5; k++) upright(-half + (k * 2 * half) / 5, 0.025);
  for (const y of [0, 0.62, 2.1, top - 0.07])
    mesh.box(wood, WHITE, KIT, [-half, half], [y, y + 0.07], [-0.09, 0.012], "fbtd");
  mesh.box(wood, shaded(WHITE, 0.85), KIT, [-half, half], [0.07, 0.62], [-0.06, -0.04], "fb");
}
function balcony(mesh: Mesh) {
  const [half, deep] = [1.35, 1.2];
  for (const u of [-half + 0.15, half - 0.15]) {
    mesh.block(wood, WHITE, KIT, [u - 0.07, u + 0.07], [-0.24, -0.04], [0, deep], 0.008);
    mesh.tube(
      "iron",
      WHITE,
      KIT,
      [
        [u, 1.6, 0.05],
        [u, 0, deep - 0.08],
      ],
      0.012,
      5,
    );
  }
  for (let k = 0; k < 8; k++)
    mesh.box(
      wood,
      shaded(worn(170 + k), 0.85),
      KIT,
      [-half, half],
      [-0.04, 0],
      [(k * deep) / 8 + 0.004, ((k + 1) * deep) / 8 - 0.004],
    );
  railing(mesh, [-half, half], deep - 0.06);
  for (const u of [-half + 0.03, half - 0.03]) {
    mesh.box(wood, WHITE, KIT, [u - 0.03, u + 0.03], [0.98, 1.04], [0, deep - 0.06]);
    for (let k = 1; k < 9; k++) {
      const out = (k * (deep - 0.06)) / 9;
      mesh.box(wood, worn(190 + k), KIT, [u - 0.016, u + 0.016], [0, 0.98], [out - 0.02, out + 0.02], "fblr");
    }
  }
}
function stair(mesh: Mesh) {
  const [run, rise, steps] = [1.05, HIGH / 18, 9];
  const landing = HALF - 0.14;
  const lane = { back: [-1.44, -0.8] as Spot, front: [-0.74, -0.1] as Spot };
  const flight = ([o0, o1]: Spot, from: number, way: 1 | -1) => {
    const tread = (2 * run) / (steps - 1);
    for (let k = 1; k < steps; k++) {
      const u = -way * run + way * (k - 1) * tread;
      const span: Spot = way > 0 ? [u, u + tread + 0.03] : [u - tread - 0.03, u];
      mesh.box(wood, worn(210 + k), KIT, span, [from + k * rise - 0.05, from + k * rise], [o0, o1]);
    }
    for (const out of [o0 + 0.03, o1 - 0.03]) {
      const at = (u: number, y: number): Point => inFrame(KIT, u, y, out);
      const [a, b] = [-way * run, way * run];
      mesh.bar(wood, WHITE, [at(a, from), at(b, from + (steps - 1) * rise)], [0, 1, 0], [0.05, 0.24]);
      mesh.bar(wood, WHITE, [at(a, from + 1), at(b, from + (steps - 1) * rise + 1)], [0, 1, 0], [0.05, 0.06]);
    }
  };
  flight(lane.back, 0, -1);
  flight(lane.front, HIGH / 2, 1);
  mesh.box(wood, shaded(WHITE, 0.85), KIT, [-landing, -run], [HIGH / 2 - 0.12, HIGH / 2], [-1.46, -0.08]);
  mesh.box(wood, shaded(WHITE, 0.85), KIT, [run, landing], [-0.12, 0], [-1.46, -0.08]);
  for (const [span, y] of [
    [[-landing, -run], HIGH / 2],
    [[run, landing], 0],
  ] as [Spot, number][]) {
    mesh.box(wood, WHITE, KIT, span, [y + 0.98, y + 1.04], [-0.15, -0.09]);
    for (let k = 0; k < 4; k++) {
      const u = span[0] + ((k + 0.5) * (span[1] - span[0])) / 4;
      mesh.box(wood, WHITE, KIT, [u - 0.018, u + 0.018], [y, y + 0.98], [-0.135, -0.105], "fblr");
    }
  }
}
function eave(mesh: Mesh) {
  for (let k = 0; k < 4; k++) {
    const u = -HALF + ((k + 0.5) * CELL.wide) / 4;
    mesh.extrude(
      wood,
      worn(230 + k),
      KIT,
      [
        [0, -0.26],
        [0.35, -0.24],
        [EAVE - 0.06, -0.12],
        [EAVE - 0.06, 0],
        [0, 0],
      ],
      [u - 0.05, u + 0.05],
    );
  }
  mesh.box(wood, shaded(WHITE, 0.9), KIT, [-HALF, HALF], [0, 0.05], [-0.25, EAVE], "fdb");
  mesh.box(metal, WHITE, KIT, [-HALF, HALF], [0.05, 0.075], [-0.25, EAVE + 0.02], "fbtd");
}
function corner(mesh: Mesh) {
  mesh.box(wood, shaded(WHITE, 0.9), KIT, [0, EAVE], [0, 0.05], [0, EAVE], "frd");
  mesh.box(metal, WHITE, KIT, [0, EAVE + 0.02], [0.05, 0.075], [0, EAVE + 0.02], "frtd");
}
function planter(mesh: Mesh) {
  mesh.box(wood, WHITE, KIT, [-0.62, 0.62], [-0.24, 0.03], [-0.15, 0.15], "fblrd");
  mesh.box("mud", WHITE, KIT, [-0.6, 0.6], [0.0, 0.0], [-0.13, 0.13], "t");
}
function bed(mesh: Mesh) {
  for (const y of [0, 0.15, 0.3])
    mesh.block(wood, worn(250 + y * 20), KIT, [-0.95, 0.95], [y, y + 0.145], [-0.45, 0.45], 0.006);
  mesh.box("mud", WHITE, KIT, [-0.9, 0.9], [0.45, 0.45], [-0.4, 0.4], "t");
}
function pergola(mesh: Mesh) {
  const [half, high] = [1.5, 2.35];
  for (const u of [-half, half])
    for (const out of [-half, half])
      mesh.block(wood, WHITE, KIT, [u - 0.07, u + 0.07], [0, high], [out - 0.07, out + 0.07], 0.008);
  for (const out of [-half, half])
    mesh.block(wood, WHITE, KIT, [-half - 0.3, half + 0.3], [high, high + 0.18], [out - 0.05, out + 0.05], 0.008);
  for (let k = 0; k < 7; k++) {
    const u = -half + (k * 2 * half) / 6;
    mesh.box(wood, worn(270 + k), KIT, [u - 0.03, u + 0.03], [high + 0.18, high + 0.3], [-half - 0.3, half + 0.3]);
  }
}
function tub(mesh: Mesh) {
  mesh.block(wood, shaded(colour("#8a6a4a"), 1), KIT, [-0.45, 0.45], [0, 0.5], [-0.45, 0.45], 0.01);
  mesh.box("mud", WHITE, KIT, [-0.41, 0.41], [0.51, 0.51], [-0.41, 0.41], "t");
}
export const TIMBER_PIECES = {
  band: drawn(band),
  around: drawn(around),
  patch_0: mend(-1.5, 0.35, 2.2, 3),
  patch_1: mend(0.95, 0.9, 2.95, 4),
  patch_2: mend(-1.55, 1.3, 2.9, 2),
  reveal: drawn(reveal),
  post: drawn(post),
  stud: drawn(stud),
  pillar: drawn(pillar),
  beam: drawn(beam),
  cave: drawn((mesh) => lining(mesh, true)),
  shaft: drawn((mesh) => lining(mesh, false)),
  rail: drawn((mesh) => railing(mesh, [-HALF + 0.12, HALF - 0.12], -0.1)),
  glazing: drawn(glazing),
  balcony: drawn(balcony),
  stair: drawn(stair),
  eave: drawn(eave),
  corner: drawn(corner),
  planter: drawn(planter),
  bed: drawn(bed),
  pergola: drawn(pergola),
  gate,
  gate_head: gateHead,
  leaf_heron: () => gateLeaf("heron"),
  leaf_squirrel: () => gateLeaf("squirrel"),
  tree_ring: treeRing,
  yard_sign: yardSign,
  tub: drawn(tub),
};
export type TimberPiece = keyof typeof TIMBER_PIECES;

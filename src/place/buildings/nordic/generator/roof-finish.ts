import { crownOf } from "./cornice.ts";
import { type Slot, shaded, WHITE } from "./material-slots.ts";
import { type Frame, KIT, Mesh, type Point, type Spot } from "./mesh-writer.ts";
import { COPING } from "./roof.ts";
import { chimneyHead, DORMER, dormer, dormerRoof } from "./trim-pieces.ts";

type Line = [Point, Point];
type Cap = { line: Line; falls: [Point, Point]; wide: number };
type Crest = { line: Line; high: number; pitch: number };
type Eave = { line: Line; out: Point; wide: number; high: number };
type Finial = { at: Point; high: number; wide: number };
type Chimney = { at: Point; turn: number; size: Point };
type Dormer = { at: Point; turn: number; high: number };

export type RoofFinish = {
  copper: Slot;
  stone: Slot;
  caps?: Cap[];
  cresting?: Crest[];
  eaves?: Eave[];
  finials?: Finial[];
  chimneys?: Chimney[];
  dormers?: Dormer[];
};

const UP: Point = [0, 1, 0];
const WORLD: Frame = { at: [0, 0, 0], u: [1, 0, 0], out: [0, 0, 1] };
const iron = shaded(WHITE, 0.72);
const metal = shaded(WHITE, 0.88);
const turnOf = (turn: number) => ({ sin: Math.sin(turn), cos: Math.cos(turn) });

function crest(mesh: Mesh, { line: [a, b], high, pitch }: Crest, detail: boolean) {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const count = Math.max(1, Math.round(length / pitch));
  const at = (step: number, up: number): Point => {
    const t = step / count;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up, a[2] + (b[2] - a[2]) * t];
  };
  mesh.bar("iron", iron, [at(0, -0.025), at(count, -0.025)], UP, [0.12, 0.125]);
  if (!detail) return;
  mesh.bar("iron", iron, [at(0, high * 0.58), at(count, high * 0.58)], UP, [0.065, 0.055]);
  for (let k = 0; k < count; k++) {
    const low = at(k + 0.5, 0.04);
    const top = at(k + 0.5, high);
    mesh.tube("iron", iron, WORLD, [low, top], [0.036, 0.012], 4);
    mesh.tube("iron", iron, WORLD, [at(k, 0.11), at(k + 0.5, high * 0.81), at(k + 1, 0.11)], 0.02, 4);
  }
}

function cornice(mesh: Mesh, stone: Slot, { line: [a, b], out, wide, high }: Eave) {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const u: Point = [-out[2], 0, out[0]];
  const at = (b[0] - a[0]) * u[0] + (b[2] - a[2]) * u[2] >= 0 ? a : b;
  const frame: Frame = { at, u, out };
  const edge = crownOf(wide).map(([reach, rise]): Spot => [reach, high * (rise / COPING - 1)]);
  mesh.extrude(stone, shaded(WHITE, 0.92), frame, [...edge, [-0.06, 0], [-0.06, -high]], [0, length]);
}

function finial(mesh: Mesh, { at, high, wide }: Finial, detail: boolean) {
  const half = wide / 2;
  const profile: Spot[] = [
    [half * 0.7, -0.1],
    [half, high * 0.12],
    [half * 0.44, high * 0.28],
    [half * 0.75, high * 0.49],
    [half * 0.43, high * 0.62],
    [half * 0.05, high],
  ];
  mesh.lathe("iron", iron, WORLD, at, profile, detail ? 8 : 4);
}

function chimney(mesh: Mesh, stone: Slot, { at, turn, size: [wide, high, deep] }: Chimney) {
  const part = new Mesh();
  part.box(stone, shaded(WHITE, 0.86), KIT, [-wide / 2, wide / 2], [-0.45, high], [-deep / 2, deep / 2], "flrbt");
  const head = chimneyHead(wide, deep);
  for (const slot of ["brick_red", "cut_stone"] as const)
    part.add(head.only((name) => name === slot).swapped(slot, stone), [0, high, 0]);
  mesh.add(part.turned(turnOf(turn)), at);
}

function lucarne(mesh: Mesh, copper: Slot, stone: Slot, { at, turn, high }: Dormer) {
  const part = new Mesh();
  part.add(dormer(high).swapped("painted_wood", stone), [0, 0, 0]);
  part.add(dormerRoof(copper), [0, high + 0.12, 0]);
  part.box("iron", shaded(WHITE, 0.32), KIT, [-DORMER.half, DORMER.half], [-0.08, high], [-0.13, -0.11], "f");
  mesh.add(part.turned(turnOf(turn)), at);
}

export function roofFinish(finish: RoofFinish, detail: boolean): Mesh {
  const mesh = new Mesh();
  const { copper, stone, caps = [], cresting = [], eaves = [], finials = [], chimneys = [], dormers = [] } = finish;
  for (const { line, falls, wide } of caps) mesh.saddle(copper, metal, line, falls, wide, 0.045);
  for (const row of cresting) crest(mesh, row, detail);
  for (const row of eaves) cornice(mesh, stone, row);
  for (const row of finials) finial(mesh, row, detail);
  for (const row of chimneys) chimney(mesh, stone, row);
  if (detail) for (const row of dormers) lucarne(mesh, copper, stone, row);
  return mesh;
}

import type { House } from "./house-styles.ts";
import { chance } from "./js/lots.js";
import type { Colour, Slot } from "./material-slots.ts";
import { colour, shaded, tintOf } from "./material-slots.ts";
import type { Mesh, Spot } from "./mesh-writer.ts";
import { floorOf } from "./roof.ts";

type Area = { x: Spot; z: Spot };
export type Sheet = Area & { slot: Slot; tint: Colour; lift: number };
export const FELTED = 44;
const LIFT = { field: 0.003, tar: 0.0045, rim: 0.006, sheet: 0.0075 };
const [LINE, RIM, ROLL, APART] = [0.1, 0.07, 1, 0.3];
const TAR = colour("#262523");
const BITUMEN = ["#33322f", "#413f3b", "#524f4a", "#66625b", "#847f76"];
export function feltOf(b: House): Sheet[] {
  const { planted, inset } = floorOf(b);
  const [w, d] = [b.width / 2 - inset, b.depth / 2 - inset];
  const all: Sheet[] = [];
  if (planted || b.roof.roofing !== "gravel" || Math.min(w, d) < 1.5) return all;
  let salt = 2000;
  const roll = () => chance(b.seed, salt++);
  const lay = (slot: Slot, tint: Colour, area: Area, lift: number) => all.push({ slot, tint, ...area, lift });
  const across = roll() < 0.5;
  const strip = (from: number, to: number): Area =>
    across ? { x: [-w, w], z: [from, to] } : { x: [from, to], z: [-d, d] };
  const half = across ? d : w;

  const seams = Array.from({ length: Math.floor(2.4 * roll()) }, () => half * (1.7 * roll() - 0.85));
  if (roll() < 0.65) {
    const edge = half * (0.9 * roll() - 0.45);
    const tone = roll() < 0.6 ? 0.68 + 0.16 * roll() : 1.16 + 0.18 * roll();
    lay("gravel_roof", shaded(tintOf("gravel_roof", b.colours.roof), tone), strip(-half, edge), LIFT.field);
    seams.push(edge);
  }
  const lines = seams.toSorted((p, q) => p - q).filter((at, k, all) => !k || at - all[k - 1] > 2 * LINE);
  for (const at of lines) lay("canvas", TAR, strip(at - LINE / 2, at + LINE / 2), LIFT.tar);

  const laid: Area[] = [];
  const many = Math.min(7, Math.floor(0.7 + (b.width * b.depth) / 55 + 1.4 * roll()));
  for (let k = 0; k < many; k++) {
    const size = [ROLL * (1 + Math.floor(2.6 * roll())), 1.3 + 3.4 * roll()];
    const [wide, deep] = roll() < 0.5 ? size : size.toReversed();
    const [rx, rz] = [w - RIM - wide / 2, d - RIM - deep / 2];
    const [x, z, tarred] = [rx * (2 * roll() - 1), rz * (2 * roll() - 1), roll() < 0.6];
    const tint = shaded(colour(BITUMEN[Math.floor(roll() * BITUMEN.length)]), 0.9 + 0.2 * roll());
    const sheet: Area = { x: [x - wide / 2, x + wide / 2], z: [z - deep / 2, z + deep / 2] };
    const near = (a: Spot, o: Spot) => a[0] < o[1] + APART && o[0] < a[1] + APART;
    if (rx < 0 || rz < 0 || laid.some((o) => near(sheet.x, o.x) && near(sheet.z, o.z))) continue;
    laid.push(sheet);
    const grown = ([from, to]: Spot): Spot => [from - RIM, to + RIM];
    if (tarred) lay("canvas", TAR, { x: grown(sheet.x), z: grown(sheet.z) }, LIFT.rim);
    lay("canvas", tint, sheet, LIFT.sheet);
  }
  return all;
}
export function addFelt(b: House, mesh: Mesh, sheets: Sheet[]) {
  const { y } = floorOf(b);
  for (const { slot, tint, x, z, lift } of sheets)
    mesh.face(slot, tint, [
      [x[0], y + lift, z[0]],
      [x[0], y + lift, z[1]],
      [x[1], y + lift, z[1]],
      [x[1], y + lift, z[0]],
    ]);
}

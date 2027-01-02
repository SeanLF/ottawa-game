import { outline } from "../../../../base/design/gable-outlines.ts";
import type { Skin } from "./build-site.ts";
import type { House } from "./house-styles.ts";
import { tintOf } from "./material-slots.ts";
import type { Mesh, Spot } from "./mesh-writer.ts";
import { inFrame } from "./mesh-writer.ts";
import { sideFrame } from "./side-frame.ts";

const THICK = 0.34;
const PROUD = 0.07;
const LIP = 0.13;
const SHAPED = new Set(["crow", "curved", "parapet"]);
export const isShaped = (b: House, side: number, slopes: number[]) =>
  SHAPED.has(b.style?.gable ?? "") && !slopes.includes(side) && b.sides[side].face === "front" && slopes.length > 0;
export function gableLine(b: House, side: number): Spot[] {
  const wide = b.sides[side].width,
    reach = wide / 2,
    name = b.style?.gable ?? "parapet",
    points = outline(name, reach, b.roof.rise),
    ups = outline(name, reach, 0),
    left = points.map(([u, y], k): Spot => [u, b.eaves + (y - ups[k][1]) + ups[k][1]]),
    right = left.map(([u, y]): Spot => [wide - u, y]).toReversed();
  return [...left, ...right].filter(([u, y], k, all) => !k || Math.hypot(u - all[k - 1][0], y - all[k - 1][1]) > 1e-4);
}
export function addGable(b: House, mesh: Mesh, side: number, skin: Skin, trim: string) {
  const frame = sideFrame(b, side);
  const line = gableLine(b, side);
  const wide = b.sides[side].width;
  const stone = tintOf("cut_stone", trim);
  const inner: Spot[] = [[0, b.eaves - 0.3], ...line, [wide, b.eaves - 0.3]];
  mesh.plate(skin.slot, skin.tint, inner, [], ([u, y]) => inFrame(frame, u, y, -THICK));
  const cap = mesh.quad.bind(mesh, "cut_stone", stone, frame);
  for (const [k, [u0, y0]] of line.slice(0, -1).entries()) {
    const [u1, y1] = line[k + 1];
    const steep = Math.abs(y1 - y0) > 6 * Math.abs(u1 - u0);
    if (steep) {
      mesh.quad(skin.slot, skin.tint, frame, [u0, y0, 0], [u1, y1, 0], [u1, y1, -THICK], [u0, y0, -THICK]);
      continue;
    }
    cap([u0, y0, PROUD], [u1, y1, PROUD], [u1, y1, -THICK - 0.03], [u0, y0, -THICK - 0.03]);
    cap([u0, y0 - LIP, PROUD], [u1, y1 - LIP, PROUD], [u1, y1, PROUD], [u0, y0, PROUD]);
    cap([u0, y0 - LIP, 0], [u1, y1 - LIP, 0], [u1, y1 - LIP, PROUD], [u0, y0 - LIP, PROUD]);
  }
  for (const [u, way] of [
    [0, 1],
    [wide, -1],
  ] as const) {
    const y = line[way > 0 ? 0 : line.length - 1][1];
    const low = b.eaves - 0.3;
    const four = [
      [u, low, -THICK],
      [u, low, 0],
      [u, y, 0],
      [u, y, -THICK],
    ] as const;
    const [p, q, r, s] = way > 0 ? four : [four[1], four[0], four[3], four[2]];
    mesh.quad(skin.slot, skin.tint, frame, p, q, r, s);
  }
}

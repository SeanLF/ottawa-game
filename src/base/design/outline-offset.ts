import { offsetPolygon } from "@matthewjacobson/str8";

export { buildFromPolygon } from "@matthewjacobson/str8";

import { area, type Point, type Rings, snapped, straight } from "./polygon-math.ts";

const moved = (ring: Point[], by: number): Point[] | null => {
  const made = offsetPolygon(snapped([ring]), [Math.abs(by)], { exterior: by > 0 })?.contours[0] ?? [],
    rings = made.map(({ outer }) =>
      Array.from({ length: outer.length / 2 }, (_, k): Point => [outer[k * 2], outer[k * 2 + 1]]),
    );
  return rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0] ?? null;
};
const NOTCH = 1.3,
  BUMP = 1,
  YARD = 40;
export const tidy = ([outer, ...holes]: Rings): Rings => {
  let ring = straight(outer, 0.12);
  for (const by of ring.length > 4 ? [NOTCH, -NOTCH - BUMP, BUMP] : []) ring = moved(ring, by) ?? ring;
  if (Math.abs(area(ring)) < Math.abs(area(outer)) * 0.7) ring = straight(outer, 0.12);
  if (area(ring) < 0) ring.reverse();
  return [straight(ring, 0.3), ...holes.filter((h) => Math.abs(area(h)) > YARD).map((h) => straight(h, 0.3))];
};
export const shut = ([outer, ...holes]: Rings, by: number): Rings | null => {
  if (outer.length < 7) return null;
  const wide = moved(straight(outer, 0.12), by),
    back = wide && moved(wide, -by);
  if (!back) return null;
  if (area(back) < 0) back.reverse();
  const more = area(back) - Math.abs(area(outer));
  return more < 0.8 || more > Math.abs(area(outer)) * 0.35
    ? null
    : [straight(back, 0.05), ...holes.filter((h) => Math.abs(area(h)) > YARD)];
};

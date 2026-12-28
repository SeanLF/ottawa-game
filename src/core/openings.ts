import rules from "./openings.json" with { type: "json" };

export interface Opening {
  from: number;
  to: number;
  top: number;
}
export interface WallOpening extends Opening {
  line: [number, number, number, number];
}
export interface OpeningWall {
  line: [number, number, number, number];
  at: [number, number];
  half: number;
  street: number;
  head: number;
}
export const MARGIN = rules.corner;
export const doorOf = (o: Opening): { at: number; half: number } => ({
  at: (o.from + o.to) / 2,
  half: Math.min(rules.door, Math.max(0, (o.to - o.from) / 2 - rules.edge)),
});
export const openingOf = (p: OpeningWall): Opening => {
  const [ax, ay, bx, by] = p.line,
    l = Math.hypot(bx - ax, by - ay) || 1,
    ux = (bx - ax) / l,
    uy = (by - ay) / l,
    mid = (p.at[0] - ax) * ux + (p.at[1] - ay) * uy,
    half = p.half + rules.edge;
  return { from: mid - half, to: mid + half, top: p.street + p.head };
};
export const openingsOn = (
  line: readonly [number, number, number, number],
  list: readonly WallOpening[],
): Opening[] => {
  const [ax, ay, bx, by] = line,
    l = Math.hypot(bx - ax, by - ay) || 1,
    ux = (bx - ax) / l,
    uy = (by - ay) / l,
    out: Opening[] = [];
  for (const o of list) {
    const [oax, oay, obx, oby] = o.line,
      cross = (x: number, y: number): number => Math.abs((x - ax) * uy - (y - ay) * ux),
      ol = Math.hypot(obx - oax, oby - oay) || 1,
      oux = (obx - oax) / ol,
      ouy = (oby - oay) / ol;
    if (cross(oax, oay) > rules.near || cross(obx, oby) > rules.near || Math.abs(oux * ux + ouy * uy) < 0.98) continue;
    const u0 = (oax + oux * o.from - ax) * ux + (oay + ouy * o.from - ay) * uy,
      u1 = (oax + oux * o.to - ax) * ux + (oay + ouy * o.to - ay) * uy,
      from = Math.max(0, Math.min(u0, u1)),
      to = Math.min(l, Math.max(u0, u1));
    if (to > from + 0.01) out.push({ from, to, top: o.top });
  }
  return out;
};

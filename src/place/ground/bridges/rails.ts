import type { Slope } from "../../../base/core/stair-rails.ts";
import { across, type Edge, type Open, parapets } from "./parapet.ts";
import rows from "./rails.json" with { type: "json" };

export type RailKind = keyof typeof rows.kinds;
export const RAILS: Record<RailKind, { top: number; thick: number }> = rows.kinds;
export const SUNK = rows.sunk;
export const SEAT_TOP = rows.seat.top;
const ROW = 8,
  HIGH = 5;
export interface Railed {
  rings: readonly (readonly Edge[])[];
  roads: Parameters<typeof across>[0];
  open?: Open;
  rail?: RailKind;
}
export const railOn = ({ roads, rail }: Pick<Railed, "roads" | "rail">): RailKind =>
  rail ?? (roads.some((r) => r.lanes > 0) ? "road" : "path");
export const railsAlong = ({ rings, roads, open }: Railed): [Edge, Edge][] =>
  rings.flatMap((ring, n) => parapets(ring, n ? [] : open).filter(([a, b]) => !across(roads, a, b)));
type Spot = readonly [x: number, y: number, z: number, ...rest: number[]];
const LEVEL = 1.8;
const crosses = (a: Spot, b: Spot, c: Spot, d: Spot): boolean => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    ex = d[0] - c[0],
    ey = d[1] - c[1],
    k = dx * ey - dy * ex;
  if (Math.abs(k) < 1e-9) return false;
  const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / k,
    u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / k;
  return (
    t >= -0.02 && t <= 1.02 && u >= 0 && u <= 1 && Math.abs(a[2] + (b[2] - a[2]) * t - c[2] - (d[2] - c[2]) * u) < LEVEL
  );
};
type Run = [Edge, Edge];
export const runsOf = (decks: readonly Railed[]): { kind: RailKind; runs: Run[] }[] => {
  const roads = decks.flatMap((d) =>
      d.roads.flatMap(({ line }) => line.slice(1).map((b, k): [Spot, Spot] => [line[k], b])),
    ),
    wide = 40,
    near = new Map<string, [Spot, Spot][]>(),
    key = (x: number, y: number) => `${Math.floor(x / wide)},${Math.floor(y / wide)}`;
  for (const r of roads)
    for (const cell of new Set([
      key(r[0][0], r[0][1]),
      key(r[1][0], r[1][1]),
      key((r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2),
    ]))
      near.set(cell, [...(near.get(cell) ?? []), r]);
  const open = ([a, b]: Run) =>
    [...new Set([key(a[0], a[1]), key(b[0], b[1])])].some((cell) =>
      near.get(cell)?.some(([c, d]) => crosses(a, b, c, d)),
    );
  return decks.map((d) => ({ kind: railOn(d), runs: railsAlong(d).filter((run) => !open(run)) }));
};
const among = new WeakMap<readonly Railed[], Map<Railed, readonly Run[]>>();
export const railsAmong = (d: Railed, decks: readonly Railed[]): readonly Run[] => {
  const known = among.get(decks) ?? new Map(runsOf(decks).map(({ runs }, k) => [decks[k], runs]));
  among.set(decks, known);
  return known.get(d) ?? railsAlong(d);
};
export const slopeOf = ([a, b]: readonly [Edge, Edge]): Slope => ({
  line: [a[0], a[1], b[0], b[1]],
  foot: a[2],
  rise: b[2] - a[2],
});
const isKind = (name: string): name is RailKind => name in RAILS;
export const railOfFile = (file: string): RailKind | undefined => {
  const name = file.replace(/^kit\/parts\d+-/, "");
  return isKind(name) ? name : undefined;
};
export const seated = (file: string, edges: readonly number[]): readonly number[] =>
  railOfFile(file) === rows.seat.on
    ? edges.map((v, k) => (k % ROW === HIGH && v === rows.seat.baked ? SEAT_TOP : v))
    : edges;

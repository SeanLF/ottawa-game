import type { Slope } from "../core/rail.ts";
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

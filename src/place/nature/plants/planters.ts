import { BED_RINGS, PARK } from "../../buildings/landmarks/cliff-wall.ts";
import type { Group } from "../../street/furniture/instanced-items.ts";
import table from "./planters.json" with { type: "json" };
import { guests, type Plot, plotOf, type Spot } from "./shrubs.ts";

type Kind = Spot["kind"];
type Row = readonly [kind: string, along: number, high: number, wide: number];
const BOXES = table.boxes as unknown as Record<string, { soil: number; plants: Row[] }>,
  AWAY = -9000,
  PLOT = 128,
  ROOF = { city: 0, months: 0xfff, old: false } as Group;

const plots = (spots: Spot[]): Plot[] =>
  Object.values(Object.groupBy(spots, (s) => `${Math.floor(s.x / PLOT)},${Math.floor(s.y / PLOT)}`)).map((list) => {
    const [first] = list!;
    return plotOf((Math.floor(first.x / PLOT) + 0.5) * PLOT, (Math.floor(first.y / PLOT) + 0.5) * PLOT, list!);
  });

const cliffBeds = (): Spot[] =>
  BED_RINGS.flatMap(([a, b, c, d], n) => {
    const { each, high, wide, kinds } = table.bed,
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      many = Math.max(3, Math.round(long / each)),
      mix = (p: number[], o: number[], f: number) => p.map((v, i) => v + (o[i] - v) * f);
    return Array.from({ length: many }, (_, k): Spot => {
      const t = (k + 0.5) / many,
        q = 0.5 + 0.24 * Math.sin(k * 2.4 + n),
        [x, y] = mix(mix(a, b, t), mix(d, c, t), q),
        size = 0.75 + 0.5 * Math.abs(Math.sin(k * 5 + n));
      return {
        kind: kinds[(k + n * 3) % kinds.length] as Kind,
        x,
        y,
        z: PARK + 0.5,
        high: high * size,
        wide: wide * size,
        turn: k * 2.4,
      };
    });
  });

type Stands = (of: Group, x: number, y: number) => boolean;
let boxed: Plot[] = [];
export const potted = (groups: Iterable<Group>, stands: Stands): void => {
  const spots: Spot[] = cliffBeds().filter((s) => stands(ROOF, s.x, s.y));
  for (const g of groups) {
    const box = BOXES[g.shape];
    for (let k = 0; box && k < g.count; k += 1) {
      const m = g.places.subarray(k * 16, k * 16 + 16),
        x = m[12],
        y = -m[14];
      if (x < AWAY || !stands(g, x, y)) continue;
      for (const [kind, at, high, wide] of box.plants)
        spots.push({
          kind: kind as Kind,
          x: x + m[0] * at,
          y: y - m[2] * at,
          z: m[13] + box.soil * m[5],
          high: high * m[5],
          wide: wide * m[5],
        });
    }
  }
  for (const plot of boxed) guests.delete(plot);
  boxed = plots(spots);
  for (const plot of boxed) guests.add(plot);
};

import type { Block } from "../../place/ground/city-blocks/block.ts";
import { inside, offWall, partsOf, type Row } from "./building-footprint.ts";
import { type Building, styles } from "./city-change-records.ts";
import { live } from "./live-city-updates.ts";

interface Site {
  record: Building;
  rows: Row[];
  box: [west: number, south: number, east: number, north: number];
}
const EDGE = 0.9,
  BESIDE = 12;
const of = (own: number): Building | undefined => {
  const all = live.get().building,
    key = String(own);
  return Object.hasOwn(all, key) ? all[key] : undefined;
};
const redone = (b: Building | undefined): b is Building => !!b && (b.hidden || b.style !== null || b.colour !== null);
const siteOf = (blocks: Iterable<Block>, own: number, record: Building): Site[] => {
  for (const t of blocks) {
    const rows = partsOf(t.whole, t.own, own);
    if (!rows.length) continue;
    const xs = rows.flatMap((r) => [r[0], r[2]]),
      ys = rows.flatMap((r) => [r[1], r[3]]);
    return [{ record, rows, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }];
  }
  return [];
};
const around = ({ box: [west, south, east, north] }: Site, x: number, y: number, room: number): boolean =>
  x > west - room && y > south - room && x < east + room && y < north + room;

export type Buildings = ReturnType<typeof buildings>;
export const buildings = (blocks: Map<string, Block>) => {
  let sites: Site[] = [],
    known: unknown = null,
    count = -1;
  const look = (own: readonly number[]): string =>
    own
      .flatMap((n) => {
        const b = of(n);
        return redone(b) ? [`${n} ${b.hidden} ${b.style} ${b.colour}`] : [];
      })
      .join();
  return {
    look,
    hidden: (own: number): boolean => of(own)?.hidden ?? false,
    redone: (own: number): boolean => redone(of(own)),
    style: (own: number): number | null => {
      const style = of(own)?.style;
      return style ? styles.indexOf(style) : null;
    },
    paint: (own: number): number => {
      const colour = of(own)?.colour;
      return colour ? -1 - Number.parseInt(colour.slice(1), 16) : 0;
    },
    gone: (x: number, y: number): boolean =>
      sites.some(
        (s) =>
          s.record.hidden &&
          around(s, x, y, EDGE) &&
          (inside(s.rows, x, y) || s.rows.some((r) => offWall(r, x, y) < EDGE)),
      ),
    called: (own: number): string => of(own)?.name ?? "",
    named: (x: number, y: number): string | null =>
      sites.find(
        (s) =>
          s.record.name &&
          around(s, x, y, BESIDE) &&
          (inside(s.rows, x, y) || s.rows.some((r) => offWall(r, x, y) < BESIDE)),
      )?.record.name ?? null,
    settle: (again: (t: Block) => void): void => {
      const all = live.get().building;
      if (all === known && blocks.size === count) return;
      let late = false;
      for (const t of blocks.values())
        if (t.look !== look(t.own)) {
          late = true;
          if (t.roof !== undefined) again(t);
        }
      sites = Object.entries(all)
        .filter(([, b]) => b.hidden || b.name)
        .flatMap(([own, b]) => siteOf(blocks.values(), Number(own), b));
      if (!late) {
        known = all;
        count = blocks.size;
      }
    },
  };
};

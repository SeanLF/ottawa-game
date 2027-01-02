import { type Getup, getup, type Takes } from "../getting-up/getup-animation.ts";
import type { Physics, Pose } from "./index.ts";
import { hipsOf, type Root, type Sort } from "./ragdoll-pieces.ts";
import type { Start } from "./ragdolls.ts";
import { rising } from "./standing-up.ts";

export interface Lent<P> {
  sort: (p: P) => Sort | null;
  take: (p: P) => number | null;
  give: (p: P, row: number) => void;
  now: (p: P) => Float32Array | null;
  write: (p: P, row: number, cells: Float32Array) => void;
}
interface Body {
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
}
export interface Rises<P> {
  takes: (sort: Sort) => Takes | null;
  old: (p: P) => boolean;
  level: (x: number, y: number, z: number) => number;
  free: (x: number, y: number) => boolean;
  treads?: (p: P) => number | null;
}
interface Told {
  act: string;
  since?: number;
  lies?: boolean;
  high?: number;
  pace?: number;
  row?: number;
  keep?: boolean | number;
  rate?: number;
}
interface Down {
  row: number;
  slot: number | null;
  cells: Float32Array;
  rested: number | null;
  up: {
    since: number;
    how: Pick<Getup, "lasts" | "at">;
    high: number;
  } | null;
}
export type Thrown = Pick<Start, "burst" | "blow"> & { speed: Start["speed"] };
const LIES: ReadonlySet<string> = new Set(["struck", "holds", "lie"]),
  WAKES = "wake",
  LANDS = "struck",
  TURNS = 0.9;
export const scene = (x: number, y: number, up = 0): [number, number, number] => [x, up, -y];
export const fallen = <P extends Body>(world: Physics, lent: Lent<P>, rises: Rises<P>, clock: () => number) => {
  const down = new Map<P, Down>(),
    took = new WeakMap<P, number>();
  const leave = (p: P, d: Down): void => {
    if (d.slot !== null) world.drop(d.slot);
    lent.give(p, d.row);
    down.delete(p);
  };
  const rootOf = (p: P): Root => ({ x: p.x, y: p.z, z: -p.y, turn: p.face + Math.PI / 2, size: p.size });
  const starts = (p: P, d: Down, rate = 1): boolean => {
    const sort = lent.sort(p),
      takes = sort && rises.takes(sort),
      how =
        takes &&
        getup(sort, takes, d.cells, rootOf(p), {
          manner: rises.old(p) ? "old" : undefined,
          rate,
          free: (x, z) => rises.free(x, -z),
        });
    if (!how) return false;
    const { x, z, turn } = how.root;
    Object.assign(p, { x, y: -z, z: rises.level(x, -z, p.z), face: turn - Math.PI / 2 });
    d.up = { since: clock(), how, high: 0 };
    took.set(p, how.lasts);
    return true;
  };
  const treads = (p: P, d: Down, deep: number): boolean => {
    const sort = lent.sort(p),
      takes = sort && rises.takes(sort);
    if (!takes) return false;
    const root = rootOf(p),
      { x, z } = hipsOf(d.cells, root),
      wide = d.cells.length,
      blend = rising(sort, d.cells.slice(), root, takes.cells.slice(takes.cells.length - wide), {
        ...root,
        x,
        y: root.y + deep,
        z,
      });
    Object.assign(p, { x, y: -z });
    d.up = {
      since: clock(),
      how: {
        lasts: TURNS,
        at: (age, out) => {
          blend(age / TURNS, out);
        },
      },
      high: deep,
    };
    return true;
  };
  const lays = (p: P): Down | null => {
    const cells = lent.now(p),
      row = cells && lent.sort(p) ? lent.take(p) : null;
    if (!cells || row === null) return null;
    const d: Down = { row, slot: null, cells: cells.slice(), rested: clock(), up: null };
    down.set(p, d);
    return d;
  };
  return {
    begin: (p: P, thrown: Thrown): boolean => {
      const had = down.get(p),
        sort = lent.sort(p),
        cells = had ? had.cells : lent.now(p);
      if (!sort || !cells || (had && had.slot !== null)) return false;
      const row = had?.row ?? lent.take(p);
      if (row === null) return false;
      took.delete(p);
      const d: Down = { row, slot: null, cells: cells.slice(), rested: null, up: null };
      d.slot = world.begin(p, { sort, root: { size: p.size }, cells: d.cells, ...thrown }, (pose: Pose) => {
        if (down.get(p) !== d) return;
        Object.assign(p, { x: pose.x, y: pose.y, z: pose.z, face: pose.face });
        d.cells.set(pose.cells);
        lent.write(p, row, d.cells);
        if (!pose.falls) {
          d.slot = null;
          d.rested = clock();
        }
      });
      if (d.slot === null) {
        if (!had) lent.give(p, row);
        return false;
      }
      lent.write(p, row, d.cells);
      down.set(p, d);
      return true;
    },
    has: (p: P): boolean => down.has(p),
    rested: (p: P): number | null => down.get(p)?.rested ?? null,
    wakes: (p: P): number | null => took.get(p) ?? null,
    order: <O extends Told>(p: P, order: O | null): O | null => {
      const d = down.get(p) ?? (order?.act === WAKES ? lays(p) : null);
      if (!d) return order;
      const deep =
        d.slot === null && !d.up && (!order?.lies || order.act === LANDS) ? (rises.treads?.(p) ?? null) : null;
      if (deep !== null && !treads(p, d, deep)) {
        leave(p, d);
        return order;
      }
      if (order?.lies && LIES.has(order.act) && !d.up) return { ...order, high: 0, row: d.row };
      const drawn = (act: string, since: number): O =>
        ({ act, since, lies: true, pace: 0, high: d.up?.high ?? 0, keep: true, row: d.row }) as O;
      if (d.slot !== null) return drawn(LANDS, 0);
      if (!d.up && !starts(p, d, order?.rate)) {
        leave(p, d);
        return order;
      }
      const { since, how } = d.up!,
        age = clock() - since;
      if (age >= how.lasts) {
        leave(p, d);
        return order;
      }
      how.at(age, d.cells);
      lent.write(p, d.row, d.cells);
      return drawn("stand", since);
    },
    step: (people: readonly P[]): void => {
      for (const [p, d] of down) if (!people.includes(p)) leave(p, d);
    },
    clear: (): void => {
      for (const [p, d] of down) leave(p, d);
    },
  };
};
export type Fallen<P> = ReturnType<typeof fallen<P & Body>>;

import type { Root, Sort } from "./body.ts";
import type { Start } from "./dolls.ts";
import type { Physics, Pose } from "./index.ts";
import { rising } from "./rising.ts";

/** Pose rows on loan from the crowd, which draws them like any other. `now` gives the bones somebody has at this instant, `after` those of a movement so many seconds after its start: twelve numbers for each bone. */
export interface Lent<P> { sort: (p: P) => Sort | null; take: (p: P) => number | null; give: (p: P, row: number) => void; now: (p: P) => Float32Array | null; after: (p: P, act: string, age: number) => Float32Array | null; write: (p: P, row: number, cells: Float32Array) => void }
interface Body { x: number; y: number; z: number; face: number; size: number }
interface Told { act: string; since?: number; lies?: boolean; high?: number; pace?: number; row?: number }
/** `slot` while the physics moves him, `rested` since when he lies still, `up` while he goes over into the movement that gets him up. */
interface Down { row: number; slot: number | null; cells: Float32Array; rested: number | null; up: { since: number; blend: ReturnType<typeof rising> } | null }
/** What throws him, as `scene` turns it round. */
export type Thrown = Pick<Start, "burst" | "blow"> & { speed: Start["speed"] };
const LIES: ReadonlySet<string> = new Set(["struck", "holds", "lie"]), /** Seconds in which he goes over from how he lies into the first moment of getting up. */ OVER = 0.45;
/** From map metres to those of the picture. */
export const scene = (x: number, y: number, up = 0): [number, number, number] => [x, up, -y];
/** People of the crowd who were thrown. How long they lie, who comes and when they stand up is not decided here: this only draws what the rules of the city order, in the pose that he really has. */
export const fallen = <P extends Body>(world: Physics, lent: Lent<P>, clock: () => number) => {
  const down = new Map<P, Down>();
  const leave = (p: P, d: Down): void => { if (d.slot !== null) world.drop(d.slot); lent.give(p, d.row); down.delete(p); };
  const rootOf = (p: P): Root => ({ x: p.x, y: p.z, z: -p.y, turn: p.face + Math.PI / 2, size: p.size });
  return {
    /** He is thrown. False when the physics has no room or is not there yet; then the recorded fall plays. */
    begin: (p: P, thrown: Thrown): boolean => {
      const had = down.get(p), sort = lent.sort(p), cells = had ? had.cells : lent.now(p);
      if (!sort || !cells || (had && had.slot !== null)) return false;
      const row = had?.row ?? lent.take(p);
      if (row === null) return false;
      const d: Down = { row, slot: null, cells: cells.slice(), rested: null, up: null };
      d.slot = world.begin(p, { sort, root: { size: p.size }, cells: d.cells, ...thrown }, (pose: Pose) => {
        if (down.get(p) !== d) return;
        Object.assign(p, { x: pose.x, y: pose.y, z: pose.z, face: pose.face });
        d.cells.set(pose.cells);
        lent.write(p, row, d.cells);
        if (!pose.falls) { d.slot = null; d.rested = clock(); }
      });
      if (d.slot === null) { if (!had) lent.give(p, row); return false; }
      lent.write(p, row, d.cells);
      down.set(p, d);
      return true;
    },
    has: (p: P): boolean => down.has(p),
    /** Since when he lies still: null while he falls, or when it was not the physics that threw him. */
    rested: (p: P): number | null => down.get(p)?.rested ?? null,
    /** The order as the city gave it, with the row to draw him from as long as he lies as he fell. */
    order: <O extends Told>(p: P, order: O | null): O | null => {
      const d = down.get(p), t = clock();
      if (!d) return order;
      if (!order) { leave(p, d); return null; }
      if (order.lies && LIES.has(order.act) && !d.up) return { ...order, high: 0, row: d.row };
      if (d.slot !== null) { world.drop(d.slot); d.slot = null; }
      if (!d.up) {
        const sort = lent.sort(p), to = lent.after(p, order.act, order.since === undefined ? 0 : t - order.since + OVER), root = rootOf(p);
        if (!sort || !to) { leave(p, d); return order; }
        d.up = { since: t, blend: rising(sort, d.cells.slice(), root, to, { ...root, y: root.y + (order.high ?? 0) }) };
      }
      const share = (t - d.up.since) / OVER;
      if (share >= 1) { leave(p, d); return order; }
      d.up.blend(share, d.cells);
      lent.write(p, d.row, d.cells);
      return { ...order, high: 0, pace: 0, row: d.row };
    },
    /** Forgets who is not in the street any more. */
    step: (people: readonly P[]): void => { for (const [p, d] of down) if (!people.includes(p)) leave(p, d); },
    clear: (): void => { for (const [p, d] of down) leave(p, d); },
  };
};
export type Fallen<P> = ReturnType<typeof fallen<P & Body>>;

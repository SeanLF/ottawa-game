import type { Start } from "./dolls.ts";
import { STATES } from "./dolls.ts";
import { reached, SIDE, tileKey, tileOf } from "./floor.ts";
import { PEOPLE } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { formOf, RIDE_ROW } from "./rides.ts";
import { FLOATS, HEAD, ROW, type Tells, type Told } from "./wire.ts";

interface Spot { x: number; y: number; z: number }
/** Something with wheels as the city knows it: map metres, its nose and tail from its middle, and its speed. */
export interface Rolling extends Spot { of: object; model: string; front: number; rear: number; wide: number; face: number; vx: number; vy: number; heavy: number }
export interface Site { /** The ground or the floor under a spot, in map metres. */ height: (x: number, y: number) => number; /** The walls near a spot, as x, y, x, y. */ walls: (x: number, y: number) => ArrayLike<number>; rides: () => Iterable<Rolling>; worker?: () => Pick<Worker, "postMessage" | "terminate"> & { onmessage: ((e: MessageEvent<Tells>) => void) | null } }
/** Somebody as the last step left him. The spot is in map metres and `cells` are his bones, to be copied at once. */
export interface Pose extends Spot { falls: boolean; face: number; size: number; chest: number; age: number; cells: Float32Array }
type Then = (pose: Pose) => void;
const NEAR = 14, LONGEST = 0.1, AHEAD = 0.3, QUARTER = Math.PI / 2;
/** The page's end of the physics: it says who is hit and what drives near by, and hears where everybody is now. The world itself lives in a worker, so a hard step never holds up a frame. */
export const physics = (site: Site) => {
  const slots: ({ x: number; y: number; then: Then } | null)[] = Array.from({ length: PEOPLE }, () => null), told = new Set<string>(), ids = new WeakMap<object, number>(), known = new Set<number>(), queue: [number, number][] = [];
  let worker: ReturnType<NonNullable<Site["worker"]>> | null = null, ready = false, home: Float32Array | null = null, fresh = false, owed = 0, count = 0, ms = 0;
  const tell = (m: Told, move: Transferable[] = []): void => { worker?.postMessage(m, move); };
  const hears = ({ data }: MessageEvent<Tells>): void => {
    if (data.did === "ready") { ready = true; home = new Float32Array(FLOATS); return; }
    ({ ms } = data);
    home = data.out;
    fresh = true;
    for (const w of data.wants) if (!queue.some(([i, j]) => i === w[0] && j === w[1])) queue.push(w);
  };
  const tile = (i: number, j: number): void => {
    const walls = site.walls((i + 0.5) * SIDE, -(j + 0.5) * SIDE), t = tileOf(i, j, (x, z) => site.height(x, -z), Array.from(walls, (n, k) => (k % 2 ? -n : n)));
    tell({ do: "tile", tile: t }, [t.heights.buffer as ArrayBuffer, t.walls.buffer as ArrayBuffer]);
  };
  const near = (r: Spot): boolean => slots.some((s) => s !== null && Math.abs(s.x - r.x) < NEAR && Math.abs(s.y - r.y) < NEAR);
  const traffic = (dt: number): Float32Array => {
    const list: number[] = [], now = new Set<number>();
    for (const r of site.rides()) {
      if (r.heavy < numbers.rides.light || !near(r)) continue;
      let id = ids.get(r.of);
      if (id === undefined) ids.set(r.of, (id = count += 1));
      if (!known.has(id)) tell({ do: "hull", hull: { id, form: formOf(r.model), front: r.front, rear: r.rear, wide: r.wide } });
      now.add(id);
      list.push(id, r.x + r.vx * dt, r.z, -(r.y + r.vy * dt), r.face, r.vx, -r.vy);
    }
    known.clear();
    for (const id of now) known.add(id);
    return Float32Array.from(list);
  };
  const reads = (out: Float32Array): void => {
    slots.forEach((slot, k) => {
      const o = k * ROW, state = STATES[out[o] - 1];
      if (!slot || !state) return;
      const falls = state === "falls";
      slot.x = out[o + 1];
      slot.y = -out[o + 3];
      if (!falls) slots[k] = null;
      slot.then({ falls, x: slot.x, y: slot.y, z: out[o + 2], face: out[o + 4] - QUARTER, size: out[o + 5], chest: out[o + 6], age: out[o + 7], cells: out.subarray(o + HEAD, o + ROW) });
    });
  };
  return {
    /** Fetches the engine. Not on the way to the first picture. */
    warm: (): void => {
      if (worker) return;
      worker = site.worker?.() ?? new Worker(new URL("./physics.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = hears;
    },
    ready: (): boolean => ready,
    /** Somebody is hit. `then` hears how he lies after every step, for the last time when he has come to rest. Null when too many fall already, or the engine is not there yet: then he falls as before. */
    begin: (at: Spot & { face: number }, { root, ...start }: Omit<Start, "root"> & { root: { size: number } }, then: Then): number | null => {
      const slot = ready ? slots.indexOf(null) : -1;
      if (slot < 0) return null;
      const { speed } = start, z = -at.y;
      told.clear();
      for (const [i, j] of reached(at.x, z, speed[0] * AHEAD, speed[2] * AHEAD)) { told.add(tileKey(i, j)); tile(i, j); }
      slots[slot] = { x: at.x, y: at.y, then };
      tell({ do: "begin", slot, start: { ...start, root: { x: at.x, y: at.z, z, turn: at.face + QUARTER, size: root.size } } });
      return slot;
    },
    drop: (slot: number): void => { if (slots[slot]) { slots[slot] = null; tell({ do: "drop", slot }); } },
    /** Once a frame. What was reckoned meanwhile is handed out first, then the worker gets the next step, reckoned for the frame after this one. */
    step: (dt: number): void => {
      if (fresh && home) { fresh = false; reads(home); }
      const wants = queue.shift();
      if (wants && slots.some(Boolean)) tile(...wants);
      if (!slots.some(Boolean)) { owed = 0; queue.length = 0; return; }
      owed = Math.min(LONGEST, owed + dt);
      const out = home;
      if (!out || owed <= 0) return;
      home = null;
      const list = traffic(owed);
      tell({ do: "tick", dt: owed, rides: list, out }, [out.buffer as ArrayBuffer, list.buffer as ArrayBuffer]);
      owed = 0;
    },
    /** How many fall just now, and how long the worker took for its last step. */
    now: (): { falls: number; ms: number } => ({ falls: slots.filter(Boolean).length, ms }),
    end: (): void => { worker?.terminate(); worker = null; ready = false; slots.fill(null); },
  };
};
export type Physics = ReturnType<typeof physics>;

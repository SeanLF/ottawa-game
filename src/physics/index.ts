import type { Start } from "./dolls.ts";
import { STATES } from "./dolls.ts";
import { filling, reached, SIDE, type Tile, tileKey } from "./floor.ts";
import { PEOPLE, THINGS } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { formOf } from "./rides.ts";
import type { Kick, Skid } from "./skids.ts";
import { longOf, type Thrown, under } from "./things.ts";
import type { Splash } from "../water/splash.ts";
import { FLOATS, HEAD, ROW, type Tells, THING_ROW, THINGS_AT, type Told } from "./wire.ts";

interface Spot {
  x: number;
  y: number;
  z: number;
}
/** Something with wheels as the city knows it: map metres, its nose and tail from its middle, and its speed. */
export interface Rolling extends Spot {
  of: object;
  model: string;
  front: number;
  rear: number;
  wide: number;
  face: number;
  vx: number;
  vy: number;
  heavy: number;
}
export interface Site {
  /** The ground or the floor under a spot, in map metres. */ height: (
    x: number,
    y: number,
  ) => number /** The height of the water at a spot, or null where nobody can fall in. */;
  wet?: (
    x: number,
    y: number,
  ) =>
    | number
    | null /** Something went into the water: where, how high that is, how fast it came down and how large it is in metres. */;
  splashes?: (splash: Splash) => void /** The walls near a spot, as x, y, x, y. */;
  walls: (x: number, y: number) => ArrayLike<number> /** What stands near a spot and holds: trees, poles, planters. */;
  posts?: (
    x: number,
    y: number,
    room: number,
  ) => Iterable<{ x: number; y: number; r: number }> /** What drives or stands where `near` says yes. */;
  rides: (near: (at: { x: number; y: number }) => boolean) => Iterable<Rolling>;
  worker?: () => Pick<Worker, "postMessage" | "terminate"> & { onmessage: ((e: MessageEvent<Tells>) => void) | null };
}
/** Somebody as the last step left him. The spot is in map metres and `cells` are his bones, to be copied at once. */
export interface Pose extends Spot {
  falls: boolean;
  face: number;
  size: number;
  chest: number;
  age: number;
  cells: Float32Array;
}
type Then = (pose: Pose) => void;
/** Where a thing is now, in scene metres, to be read at once: x, y, z, four numbers for its turn, and its speed east and south, from `at` on. */
export type Lands = (lies: boolean, out: Float32Array, at: number) => void;
const NEAR = 14,
  /** Half as long as a car, and a little more. */ LONG = 3,
  LONGEST = 0.1,
  /** So near each other two things have the same posts round them. */ BESIDE = 2.5,
  /** For so many steps they are taken for the same, unless something new flies. */ POSTS = 5,
  /** So many milliseconds of a frame go into telling the ground. */ SHARE = 0.3,
  AGAIN = 60,
  /** What is drawn next is one frame later than now. */ LEAD = 1 / 60,
  AHEAD = 0.3,
  QUARTER = Math.PI / 2,
  /** So far out of the water it has to be before it can fall in again. */ OUT = 0.6,
  MAN = 0.45,
  sea = numbers.water;
/** Whoever flies, with how high he was a step ago, and how large he is as the edge of a cube. */
interface Aloft<T> {
  x: number;
  y: number;
  then: T;
  high: number;
  in: boolean;
  size: number;
}
const cube = (kilos: number, dense: number): number => Math.cbrt(kilos / dense / 1000);
/** The page's end of the physics: it says who is hit and what drives near by, and hears where everybody is now. The world itself lives in a worker, so a hard step never holds up a frame. */
export const physics = (site: Site) => {
  const slots: (Aloft<Then> | null)[] = Array.from({ length: PEOPLE }, () => null),
    flying: (Aloft<Lands> | null)[] = Array.from({ length: THINGS }, () => null),
    /** The ground that the worker is or was told of, and at which step. What it still misses long after that it has forgotten. */ told =
      new Map<string, number>(),
    ids = new WeakMap<object, number>(),
    known = new Set<number>(),
    queue: [number, number][] = [];
  /** Squares that are asked for and not told yet, and the ground under the posts so far. */
  const waits = new Set<string>(),
    levels = new Map<string, number>();
  let worker: ReturnType<NonNullable<Site["worker"]>> | null = null,
    ready = false,
    home: Float32Array | null = null,
    fresh = false,
    fills: (() => Tile | null) | null = null,
    owed = 0,
    count = 0,
    steps = 0,
    stood: { at: number; list: Float32Array } | null = null,
    ms = 0,
    lasted = LEAD;
  const tell = (m: Told, move: Transferable[] = []): void => {
    worker?.postMessage(m, move);
  };
  const hears = ({ data }: MessageEvent<Tells>): void => {
    if (data.did === "ready") {
      ready = true;
      home = new Float32Array(FLOATS);
      return;
    }
    ({ ms } = data);
    home = data.out;
    fresh = true;
    for (const w of data.wants) asks(...w);
  };
  /** The ground is told in small shares, however much of it is asked for. Until it is known nobody sinks below the height that he fell from. */
  const tiles = (): void => {
    const until = performance.now() + SHARE;
    while (performance.now() < until) {
      const next = fills ? null : queue.shift();
      if (next) {
        const [i, j] = next,
          walls = site.walls((i + 0.5) * SIDE, -(j + 0.5) * SIDE);
        fills = filling(
          i,
          j,
          (x, z) => site.height(x, -z),
          Array.from(walls, (n, k) => (k % 2 ? -n : n)),
          (x, z) => site.wet?.(x, -z) ?? null,
        );
      }
      if (!fills) return;
      const t = fills();
      if (!t) continue;
      fills = null;
      told.set(tileKey(t.i, t.j), steps);
      waits.delete(tileKey(t.i, t.j));
      tell({ do: "tile", tile: t }, [t.heights.buffer as ArrayBuffer, t.walls.buffer as ArrayBuffer]);
    }
  };
  const asks = (i: number, j: number): void => {
    const key = tileKey(i, j);
    if (waits.has(key) || steps - (told.get(key) ?? -AGAIN) < AGAIN) return;
    waits.add(key);
    queue.push([i, j]);
  };
  const near = (r: { x: number; y: number }): boolean => {
    const by = (s: { x: number; y: number } | null): boolean =>
      s !== null && Math.abs(s.x - r.x) < NEAR && Math.abs(s.y - r.y) < NEAR;
    return slots.some(by) || flying.some(by);
  };
  /** Always the same way ahead, however long this frame was: else they would seem to drive faster after every slow one. */
  const traffic = (): Float32Array => {
    const list: number[] = [],
      now = new Set<number>();
    for (const r of site.rides(near)) {
      if (r.heavy < numbers.rides.light || !near(r)) continue;
      let id = ids.get(r.of);
      if (id === undefined) ids.set(r.of, (id = count += 1));
      if (!known.has(id))
        tell({ do: "hull", hull: { id, form: formOf(r.model), front: r.front, rear: r.rear, wide: r.wide } });
      now.add(id);
      list.push(id, r.x + r.vx * LEAD, r.z, -(r.y + r.vy * LEAD), r.face, r.vx, -r.vy);
    }
    known.clear();
    for (const id of now) known.add(id);
    return Float32Array.from(list);
  };
  /** What stands in the way of the things that fly. */
  const standing = (): Float32Array => {
    if (stood && steps - stood.at < POSTS) return stood.list.slice();
    const list: number[] = [],
      had = new Set<string>(),
      asked: { x: number; y: number }[] = [];
    /** Things that fly side by side share one question. */
    for (const one of flying)
      if (
        one &&
        !asked.some((a) => Math.abs(a.x - one.x) < BESIDE && Math.abs(a.y - one.y) < BESIDE) &&
        asked.push(one)
      )
        for (const { x, y, r } of site.posts?.(one.x, one.y, numbers.posts.near + BESIDE) ?? []) {
          const key = `${x},${y}`;
          if (had.has(key)) continue;
          had.add(key);
          let z = levels.get(key);
          if (z === undefined) levels.set(key, (z = site.height(x, y)));
          list.push(x, z, -y, r);
        }
    stood = { at: steps, list: Float32Array.from(list) };
    return stood.list.slice();
  };
  const dips = (one: Aloft<unknown>, high: number): void => {
    const level = site.wet?.(one.x, one.y) ?? null,
      speed = (one.high - high) / lasted;
    one.high = high;
    if (level === null || high > level + OUT) {
      one.in = false;
      return;
    }
    if (one.in || high > level + one.size * 0.3) return;
    one.in = true;
    site.splashes?.({ x: one.x, y: one.y, z: level, speed: Math.max(0, speed), size: one.size });
  };
  const reads = (out: Float32Array): void => {
    slots.forEach((slot, k) => {
      const o = k * ROW,
        state = STATES[out[o] - 1];
      if (!slot || !state) return;
      const falls = state === "falls";
      slot.x = out[o + 1];
      slot.y = -out[o + 3];
      dips(slot, out[o + 6]);
      if (!falls) slots[k] = null;
      slot.then({
        falls,
        x: slot.x,
        y: slot.y,
        z: out[o + 2],
        face: out[o + 4] - QUARTER,
        size: out[o + 5],
        chest: out[o + 6],
        age: out[o + 7],
        cells: out.subarray(o + HEAD, o + ROW),
      });
    });
    flying.forEach((one, k) => {
      const o = THINGS_AT + k * THING_ROW,
        state = out[o];
      if (!one || !state) return;
      one.x = out[o + 1];
      one.y = -out[o + 3];
      dips(one, out[o + 2]);
      if (state === 2) flying[k] = null;
      one.then(state === 2, out, o + 1);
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
    begin: (
      at: Spot & { face: number },
      { root, ...start }: Omit<Start, "root"> & { root: { size: number } },
      then: Then,
    ): number | null => {
      const slot = ready ? slots.indexOf(null) : -1;
      if (slot < 0) return null;
      const { speed } = start,
        z = -at.y;
      for (const [i, j] of reached(at.x, z, speed[0] * AHEAD, speed[2] * AHEAD)) asks(i, j);
      slots[slot] = { x: at.x, y: at.y, then, high: at.z + 1, in: false, size: MAN };
      tell({
        do: "begin",
        slot,
        start: { ...start, root: { x: at.x, y: at.z, z, turn: at.face + QUARTER, size: root.size } },
      });
      return slot;
    },
    /** Something is knocked over. `then` hears where it is after every step, for the last time when it lies. Null when there is no room or no engine. */
    throws: (thing: Thrown, then: Lands): number | null => {
      const slot = ready ? flying.indexOf(null) : -1,
        [x, , z] = thing.at;
      if (slot < 0) return null;
      for (const [i, j] of reached(...under(x, z, thing.speed[0] * AHEAD, thing.speed[2] * AHEAD, longOf(thing))))
        asks(i, j);
      stood = null;
      flying[slot] = {
        x,
        y: -z,
        then,
        high: thing.at[1],
        in: false,
        size: cube(thing.kilos, thing.dense ?? sea.things),
      };
      tell({ do: "throw", slot, thing });
      return slot;
    },
    /** A car is torn off its way. It shares the rows of the things, and `then` hears of it as of them. */
    skids: (car: Skid, then: Lands): number | null => {
      const slot = ready ? flying.indexOf(null) : -1,
        [x, , z] = car.at;
      if (slot < 0) return null;
      for (const [i, j] of reached(...under(x, z, car.speed[0] * AHEAD, car.speed[1] * AHEAD, LONG))) asks(i, j);
      flying[slot] = { x, y: -z, then, high: car.at[1], in: false, size: cube(car.kilos, sea.car.dense) };
      tell({ do: "skid", slot, car });
      return slot;
    },
    kicks: (slot: number, by: Kick): void => {
      if (flying[slot]) tell({ do: "kick", slot, by });
    },
    leaves: (slot: number): void => {
      if (flying[slot]) {
        flying[slot] = null;
        tell({ do: "leave", slot });
      }
    },
    drop: (slot: number): void => {
      if (slots[slot]) {
        slots[slot] = null;
        tell({ do: "drop", slot });
      }
    },
    /** Once a frame. What was reckoned meanwhile is handed out first, then the worker gets the next step, reckoned for the frame after this one. */
    step: (dt: number): void => {
      if (fresh && home) {
        fresh = false;
        reads(home);
      }
      if (!slots.some(Boolean) && !flying.some(Boolean)) {
        owed = 0;
        queue.length = 0;
        fills = null;
        told.clear();
        waits.clear();
        levels.clear();
        stood = null;
        return;
      }
      steps += 1;
      tiles();
      owed = Math.min(LONGEST, owed + dt);
      const out = home;
      if (!out || owed <= 0) return;
      home = null;
      const list = traffic(),
        posts = standing();
      tell({ do: "tick", dt: owed, rides: list, posts, out }, [
        out.buffer as ArrayBuffer,
        list.buffer as ArrayBuffer,
        posts.buffer as ArrayBuffer,
      ]);
      lasted = owed;
      owed = 0;
    },
    /** How many fall just now, and how long the worker took for its last step. */
    now: (): { falls: number; things: number; ms: number } => ({
      falls: slots.filter(Boolean).length,
      things: flying.filter(Boolean).length,
      ms,
    }),
    end: (): void => {
      worker?.terminate();
      worker = null;
      ready = false;
      slots.fill(null);
      flying.fill(null);
    },
  };
};
export type Physics = ReturnType<typeof physics>;

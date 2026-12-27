import assert from "node:assert/strict";
import { test } from "node:test";
import { floorsOf, plates } from "../bridge/deckfloor.ts";
import { barrier, type Line, run } from "../furniture/fences.ts";
import { standing } from "../furniture/pieces.ts";
import type { Kind, Row } from "../furniture/stock.ts";
import { stands } from "../people/level.ts";
import { endsOf, railsOf } from "../player/rails.ts";
import { beside } from "../road/roads.ts";
import type { Post } from "../core/room.ts";
import { type Piece, shutBy } from "../road/shut.ts";
import { type City, driven, heights, paced, type Stop } from "./lanes.ts";

const flat: City = {
    ground: () => 0,
    deck: () => null,
    walls: () => [],
    posts: () => [],
    foots: () => 0,
    roof: () => 0,
  },
  line = [0, 0, 40, 0];
const bridge: City = { ...flat, deck: (x) => (x > 10 && x < 30 ? 6 : null), ground: (x) => (x > 12 && x < 28 ? 0 : 6) };
test("a piece of road that begins in the middle of a bridge begins on the bridge", () => {
  const at = heights(bridge, [
    { ends: [2, 3], line: [20, 0, 40, 0] },
    { ends: [1, 2], line: [0, 0, 20, 0] },
  ]);
  assert.deepEqual([...at].sort(), [
    [1, 6],
    [2, 6],
    [3, 6],
  ]);
});
test("a free road stops nobody, and what stands on it is named", () => {
  assert.deepEqual(driven(flat, line, 0), []);
  const wall = { edges: new Float32Array([20, -5, 20, 5, 0, 3, 0, 0]) },
    causes = (city: City) => [...new Set(driven(city, line, 0).map((s) => s.cause))];
  assert.deepEqual(causes({ ...flat, walls: () => [wall] }), ["wall"]);
  assert.deepEqual(causes({ ...flat, posts: () => [{ x: 20, y: 0.5, r: 0.1 }] }), ["post"]);
  assert.deepEqual(causes({ ...flat, roof: (x) => (x > 19 && x < 23 ? 5 : 0) }), ["house"]);
  assert.deepEqual(causes({ ...flat, ground: (x) => (x > 20 ? 1 : 0) }), ["step"]);
});
test("what stands on the street under a bridge stops nobody on it", () => {
  assert.deepEqual(
    driven(
      { ...bridge, posts: () => [{ x: 20, y: 0, r: 0.2 }], foots: () => 0, roof: (x) => (x > 18 && x < 22 ? 4 : 0) },
      line,
      6,
    ),
    [],
  );
  assert.deepEqual(
    driven({ ...bridge, posts: () => [{ x: 20, y: 0, r: 0.2, z: 6 }] }, line, 6).map((s) => s.cause),
    ["post"],
  );
});

const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  CELL = 128,
  HIGHWAY = 5;
/** A block that is not there is a gap in the city. A line that broke is not: it is asked for again, or the test would see walls and steps that nobody has. */
const ask = async <T>(path: string, left = 4): Promise<T | null> => {
  try {
    const r = await fetch(HOME + path);
    if (r.status >= 500) throw new Error(`${path} ${r.status}`);
    return r.ok ? ((await r.json()) as T) : null;
  } catch (e) {
    if (!left) throw e;
    await new Promise((go) => {
      setTimeout(go, 250);
    });
    return ask(path, left - 1);
  }
};
const bytes = (code: string) => new Uint8Array(Buffer.from(code, "base64")),
  floats = (code: string) => new Float32Array(bytes(code).buffer);
interface Tile {
  n: number;
  ground: string;
  trees: string;
  tops: string;
  walls: string;
}
interface Decks {
  decks: (Parameters<typeof railsOf>[0][number] &
    Parameters<typeof floorsOf>[0][number] &
    Parameters<typeof plates>[0])[];
}
const net = await ask<{ ways: number[][]; shut?: Piece[] }>("/drives"),
  laid = await ask<Decks>("/bridges"),
  stock = await ask<{ kinds: Kind[]; rows: Record<string, Row[]>; signals: { poles: [number, number, number][] } }>(
    "/models/kit/furniture-5.json",
  ),
  fences = await ask<{ rows: Record<string, Line[]> }>("/models/kit/fences-1.json");
const highway = (net?.ways ?? []).filter((w) => w[6] === HIGHWAY),
  lanes = highway.flatMap((w, k) =>
    Array.from({ length: w[2] }, (_, n) => ({
      k,
      n,
      ends: [w[0], w[1]] as const,
      line: beside(w.slice(9), (n + 0.5 - w[2] / 2) * w[4]),
    })),
  );
const name = (x: number, y: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
const cityOf = async (): Promise<City> => {
  const wanted = new Set(
      lanes.flatMap(({ line }) =>
        paced(line, 8).flatMap(([x, y]) => [-1, 1].flatMap((a) => [-1, 1].map((b) => name(x + a * 4, y + b * 4)))),
      ),
    ),
    decks = laid?.decks ?? [],
    deck = floorsOf([...decks, ...decks.filter((d) => !d.closed).flatMap(plates)]),
    shut = shutBy(net?.shut ?? []);
  const blocks = new Map(
      (
        await Promise.all(
          [...wanted].map(async (key) => {
            const [i, j] = key.split(",").map(Number),
              t = await ask<Tile>(`/tile/${i}/${j}`);
            if (!t) return null;
            const T = floats(t.trees),
              { stands: things } = standing(
                stock?.kinds ?? [],
                (stock?.rows[key] ?? []).filter((r) => stock?.kinds[r[0]].city !== 2),
              ),
              fence = barrier();
            for (const l of fences?.rows[key] ?? []) fence.add(run(l, i, j));
            const trees: Post[] = Array.from({ length: T.length / 6 }, (_, k) => k * 6)
              .filter((k) => T[k + 5] <= 0.5 && deck(T[k], T[k + 1]) === null)
              .map((k) => ({ x: T[k], y: T[k + 1], z: T[k + 2], r: Math.min(0.45, 0.1 + T[k + 3] * 0.02), skirt: 0 }));
            return [
              key,
              {
                i,
                j,
                n: t.n,
                ground: floats(t.ground),
                tops: bytes(t.tops),
                walls: { edges: floats(t.walls) },
                posts: [
                  ...trees,
                  ...things,
                  ...(stock?.signals.poles ?? [])
                    .filter(([x, y]) => name(x, y) === key)
                    .map(([x, y]) => ({ x, y, r: 0.2 })),
                ],
                fence,
              },
            ] as const;
          }),
        )
      ).filter((b) => b !== null),
    ),
    sides = { edges: Float32Array.from([...railsOf(decks), ...endsOf(decks)]) },
    at = (x: number, y: number) => blocks.get(name(x, y));
  const ground = (x: number, y: number): number | null => {
    const t = at(x, y);
    if (!t) return null;
    const u = (x - t.i * CELL) / 2,
      v = (y - t.j * CELL) / 2,
      a = Math.min(t.n - 2, Math.floor(u)),
      b = Math.min(t.n - 2, Math.floor(v)),
      p = u - a,
      q = v - b,
      G = t.ground,
      o = b * t.n + a;
    return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + t.n] * (1 - p) + G[o + t.n + 1] * p) * q;
  };
  const about = (x: number, y: number, room: number) =>
    [...new Set([-room, room].flatMap((a) => [-room, room].map((b) => at(x + a, y + b))))].filter(
      (t) => t !== undefined,
    );
  return {
    ground,
    deck,
    walls: (x, y) => [...about(x, y, 3).map((t) => t.walls), sides],
    posts: (x, y, room) => about(x, y, room).flatMap((t) => [...t.posts, ...t.fence.posts(x, y, room)]),
    foots: (x, y) => stands({ height: ground, deck, shut }, x, y),
    roof: (x, y) => {
      const t = at(x, y);
      return t ? t.tops[Math.floor(y - t.j * CELL) * CELL + Math.floor(x - t.i * CELL)] : 0;
    },
  };
};
/** Stops of one cause close together are one place. */
const places = (all: readonly (Stop & { way: string })[]): (Stop & { way: string; many: number })[] => {
  const out: (Stop & { way: string; many: number })[] = [];
  for (const s of all) {
    const had = out.find((o) => o.cause === s.cause && Math.hypot(o.x - s.x, o.y - s.y) < 15);
    if (had) had.many += 1;
    else out.push({ ...s, many: 1 });
  }
  return out;
};
test("nothing unseen stops a car on any lane or ramp of the 417, both ways, every 2 m", {
  skip: net && laid && stock && fences ? false : "the data server is away",
}, async () => {
  assert.ok(lanes.length > 300, `${lanes.length} lanes`);
  const city = await cityOf(),
    at = heights(
      city,
      highway.map((w) => ({ ends: [w[0], w[1]], line: w.slice(9) })),
    ),
    back = (line: number[]) =>
      Array.from({ length: line.length / 2 }, (_, q) =>
        line.slice(line.length - 2 - q * 2, line.length - q * 2),
      ).flat();
  const all = lanes.flatMap(({ k, n, ends: [a, b], line }) =>
    [...driven(city, line, at.get(a) ?? null), ...driven(city, back(line), at.get(b) ?? null)].map((s) => ({
      ...s,
      way: `${k}/${n}`,
    })),
  );
  const astray = new Set(
    highway
      .flatMap((w) => driven(city, beside(w.slice(9), (w[2] * w[4]) / 2 + 7), at.get(w[0]) ?? null))
      .map((s) => s.cause),
  );
  assert.deepEqual(
    [...astray].sort(),
    ["house", "post", "step", "wall"],
    "the same drive beside the road meets everything a car can meet",
  );
  const found = places(all).map(
    (s) => `${s.cause} ${s.x.toFixed(1)} ${s.y.toFixed(1)} z ${s.z.toFixed(1)} way ${s.way} x${s.many}: ${s.says}`,
  );
  if (process.env.LIST) console.log(found.join("\n"));
  assert.deepEqual(found, []);
});

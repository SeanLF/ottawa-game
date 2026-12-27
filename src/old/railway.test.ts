import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { type When, shown } from "../transit/shown.ts";
import { farmsIn, farStands, wild } from "./country.ts";
import type { Spot } from "../houses/outline.ts";
import { inTown, townly } from "./limits.ts";
import look from "./look.json" with { type: "json" };
import { clear, type Ground, knownIn, laidOut, settled, taken } from "./lots.ts";
import { netOf } from "./net.ts";
import ohm from "./ohm.json" with { type: "json" };
import { BED, lines as tracks, onRailway, railed, railwayIn } from "./railway.ts";
import { on, type Plot, wallsOf } from "./stock.ts";
import { lit } from "./lamps.ts";
import { lines, pairsOf } from "./street.ts";
import { alongside, aside, GAP, ordered, REACH, SLANT } from "./yard.ts";
import { yardsOf } from "./yards.ts";

const CELL = 128,
  HALF = 25,
  bare: Ground = { kept: () => false, wet: () => false, trunks: [] },
  kit = new URL("../../../../grow/page/models/kit/furniture-5.json", import.meta.url);
const ties = tracks.flatMap((line) =>
    line.slice(1).flatMap((b, k): Spot[] => {
      const a = line[k],
        n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5);
      return Array.from({ length: n + 1 }, (_, q) => [a.x + ((b.x - a.x) * q) / n, a.y + ((b.y - a.y) * q) / n]);
    }),
  ),
  near = new Map<string, Spot[]>();
for (const p of ties) {
  const at = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`,
    had = near.get(at);
  if (had) had.push(p);
  else near.set(at, [p]);
}
/** Metres from a line to the nearest track, measured from a place every half a metre of the track. */
const off = ([ax, ay]: Spot, [bx, by]: Spot): number => {
  const ex = bx - ax,
    ey = by - ay,
    i = Math.floor((ax + bx) / 2 / CELL),
    j = Math.floor((ay + by) / 2 / CELL);
  let best = Infinity;
  for (let u = i - 1; u <= i + 1; u += 1)
    for (let v = j - 1; v <= j + 1; v += 1)
      for (const [x, y] of near.get(`${u},${v}`) ?? []) {
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
        best = Math.min(best, Math.hypot(ax + ex * t - x, ay + ey * t - y));
      }
  return best;
};
const free = (what: string, a: Spot, b: Spot = a): void => {
  const far = off(a, b);
  assert.ok(far >= BED, `${what} ${far.toFixed(1)} m from a track at ${a.map(Math.round)}`);
};
const house = (p: Plot): void => {
  for (const [a, b] of wallsOf(p)) free(p.use, a, b);
};

test("in the whole town no house, shed, fence, haycock or tree of the 1890s stands on the bed of a railway", () => {
  const net = netOf([]),
    lots = laidOut(net),
    seen = { houses: 0, things: 0, trees: 0 };
  for (let i = -HALF; i < HALF; i += 1)
    for (let j = -HALF; j < HALF; j += 1) {
      if (!railed(i, j)) continue;
      const country = townly(i, j) < 1,
        farms = country ? farmsIn(i, j).filter((p) => clear(p, bare)) : [],
        held = lots(i, j).map((lot) => {
          const stands = settled(lot, bare);
          return { lot, stands: stands.some(taken) ? [] : stands };
        }),
        homes = [...knownIn(i, j, bare.kept), ...held.flatMap((h) => h.stands), ...farms];
      homes.forEach(house);
      const things = yardsOf(
          held,
          farms,
          country,
          i,
          j,
          (x, y) => !onRailway(x, y) && !homes.some((h) => on(h, x, y, 0.1)),
        ),
        trees = country ? wild(i, j) : [];
      for (const { shape, a, b } of things) free(shape, a, b);
      for (const { x, y } of trees) free("tree", [x, y]);
      seen.houses += homes.length;
      seen.things += things.length;
      seen.trees += trees.length;
    }
  assert.ok(seen.houses > 500 && seen.things > 10000 && seen.trees > 10000, JSON.stringify(seen));
});
test("no gas lamp and no pole of a tram wire stands on a railway", { skip: !existsSync(kit) }, () => {
  const { kinds, rows } = JSON.parse(readFileSync(kit, "utf8")) as {
    kinds: { name: string }[];
    rows: Record<string, [kind: number, x: number, y: number][]>;
  };
  const net = netOf([]),
    lots = laidOut(net),
    lamps = Object.entries(rows).flatMap(([at, list]) => {
      const [i, j] = at.split(",").map(Number);
      return lit(
        list.flatMap(([kind, x, y]): [number, number][] =>
          look.lamps.from.includes(kinds[kind].name) ? [[x, y]] : [],
        ),
        net.near,
        lots(i, j),
      );
    });
  assert.ok(lamps.length > 200);
  for (const p of lamps) {
    free("lamp", p);
    assert.ok(inTown(...p) && (net.near(...p)?.off ?? Infinity) < look.lamps.beside, `a lamp in the fields at ${p}`);
  }
  for (const [kind, x, y] of Object.values(rows).flat())
    if (look.keeps.includes(kinds[kind].name)) free("pole of today", [x, y]);
  for (const { by, line } of lines)
    if (by === "electric")
      for (const p of pairsOf(line, netOf([]).near))
        if (p) for (const s of [p.right, -p.left]) free("pole", [p.x + p.dy * s, p.y - p.dx * s]);
});
test("a track that runs between the corners of a house is found, and one past it is not", () => {
  const { x, y, nx, ny } = tracks[0][3],
    at = (u: number, v: number): Spot => [x + nx * v + ny * u, y + ny * v - nx * u],
    box = (from: number, to: number): Spot[] => [at(-30, from), at(30, from), at(30, to), at(-30, to)];
  assert.equal(railwayIn(box(-14, 14)), true);
  assert.equal(railwayIn([at(-1, 5.2), at(1, 5.2), at(1, 9), at(-1, 9)]), false);
  assert.equal(farStands(x, y, 80, 6, 6), false);
});
/** Every two metres of a line, with the way it runs. */
const steps = (line: readonly Spot[]): { x: number; y: number; dx: number; dy: number }[] =>
  line.slice(1).flatMap((b, k) => {
    const a = line[k],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      n = Math.max(1, Math.round(l / 2));
    return Array.from({ length: n }, (_, q) => ({
      x: a[0] + ((b[0] - a[0]) * q) / n,
      y: a[1] + ((b[1] - a[1]) * q) / n,
      dx: (b[0] - a[0]) / l,
      dy: (b[1] - a[1]) / l,
    }));
  });
/** The longest stretch, in metres, on which `bad` holds. */
const stretch = <T>(all: readonly T[], bad: (one: T) => boolean): number => {
  let most = 0,
    now = 0;
  for (const p of all) {
    now = bad(p) ? now + 2 : 0;
    most = Math.max(most, now);
  }
  return most;
};
test("two tracks lie side by side with room between them, or meet in a switch", () => {
  const all = tracks.map((t) => t.map(({ x, y }): Spot => [x, y]));
  all.forEach((line, n) => {
    const near = alongside(
        all.filter((_, k) => k !== n),
        GAP,
      ),
      tight = (p: ReturnType<typeof steps>[number]): boolean => near(p.x, p.y, p.dx, p.dy) < GAP * 0.9;
    for (const p of steps(line))
      if (tight(p))
        assert.ok(
          ohm.switches.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < REACH),
          `no switch at ${[p.x, p.y].map(Math.round)}`,
        );
  });
});
test("no street of the map lies along a track: it runs beside it or crosses it", () => {
  const near = alongside(
    tracks.map((t) => t.map(({ x, y }): Spot => [x, y])),
    12,
  );
  for (const { name, half, line } of netOf([]).streets) {
    const long = stretch(
      steps(line.flatMap((v, k): Spot[] => (k % 2 ? [[line[k - 1], v]] : []))),
      (p) => near(p.x, p.y, p.dx, p.dy) < half + BED,
    );
    assert.ok(long <= SLANT + 15, `${name} for ${long} m`);
  }
});
test("a track moves off its neighbour, and a branch leaves its track in a curve", () => {
  const off = (map: Spot[][]): number[] => {
      const {
        lines: [main, own],
      } = ordered(map);
      return own.map(([x, y]) => y - main.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a))[1]);
    },
    pair = off([
      [
        [0, 0],
        [400, 0],
      ],
      [
        [0, 2],
        [200, 2],
      ],
    ]),
    branch = off([
      [
        [0, 0],
        [600, 0],
      ],
      [
        [50, 0],
        [70, 2],
        [250, 2],
      ],
    ]);
  assert.ok(
    pair.slice(2).every((y) => y > GAP * 0.85),
    String(pair),
  );
  assert.ok(
    Math.abs(branch[0]) < 0.3 && branch[1] < 0.6 && branch.slice(9).every((y) => y > GAP * 0.85),
    String(branch),
  );
});
test("a street moves aside for a track, ends in a yard, and stays where it only crosses", () => {
  const street = { line: [0, 0, 200, 0] },
    half = (): number => 4.6,
    moved = aside(
      [street],
      [
        [
          [0, -1],
          [200, -1],
        ],
      ],
      half,
    )[0].line.filter((_, k) => k % 2);
  assert.ok(
    moved.every((y) => Math.abs(y + 1) >= 4.6 + BED),
    String(moved),
  );
  assert.deepEqual(
    aside(
      [street],
      [-20, -12, -4, 4, 12, 20].map((y): Spot[] => [
        [0, y],
        [200, y],
      ]),
      half,
    ),
    [],
  );
  assert.equal(
    aside(
      [street],
      [
        [
          [100, -80],
          [100, 80],
        ],
      ],
      half,
    )[0],
    street,
  );
});
test("the railway of today is in no picture of the 1890s", () => {
  for (const when of ["both", "today", "dream"] satisfies When[])
    for (const dream of [false, true]) assert.equal(shown(when, dream, true), false);
  assert.deepEqual(
    [shown("both", false, false), shown("both", true, false), shown("today", true, false), shown("dream", true, false)],
    [true, true, false, true],
  );
});

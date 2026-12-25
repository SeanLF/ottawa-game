import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { type When, shown } from "../transit/shown.ts";
import { farmsIn, farStands, wild } from "./country.ts";
import type { Spot } from "../houses/outline.ts";
import { townly } from "./limits.ts";
import look from "./look.json" with { type: "json" };
import { clear, type Ground, knownIn, laidOut, settled, taken } from "./lots.ts";
import { netOf } from "./net.ts";
import { BED, lines as tracks, onRailway, railed, railwayIn } from "./railway.ts";
import { on, type Plot, wallsOf } from "./stock.ts";
import { lampsAmong, lines, pairsOf } from "./street.ts";
import { yardsOf } from "./yards.ts";

const CELL = 128, HALF = 25, bare: Ground = { kept: () => false, wet: () => false, trunks: [] }, kit = new URL("../../../../grow/page/models/kit/furniture-5.json", import.meta.url);
const ties = tracks.flatMap((line) => line.slice(1).flatMap((b, k): Spot[] => { const a = line[k], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5); return Array.from({ length: n + 1 }, (_, q) => [a.x + ((b.x - a.x) * q) / n, a.y + ((b.y - a.y) * q) / n]); })), near = new Map<string, Spot[]>();
for (const p of ties) { const at = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`, had = near.get(at); if (had) had.push(p); else near.set(at, [p]); }
/** Metres from a line to the nearest track, measured from a place every half a metre of the track. */
const off = ([ax, ay]: Spot, [bx, by]: Spot): number => {
  const ex = bx - ax, ey = by - ay, i = Math.floor((ax + bx) / 2 / CELL), j = Math.floor((ay + by) / 2 / CELL); let best = Infinity;
  for (let u = i - 1; u <= i + 1; u += 1) for (let v = j - 1; v <= j + 1; v += 1) for (const [x, y] of near.get(`${u},${v}`) ?? []) { const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); best = Math.min(best, Math.hypot(ax + ex * t - x, ay + ey * t - y)); }
  return best;
};
const free = (what: string, a: Spot, b: Spot = a): void => { const far = off(a, b); assert.ok(far >= BED, `${what} ${far.toFixed(1)} m from a track at ${a.map(Math.round)}`); };
const house = (p: Plot): void => { for (const [a, b] of wallsOf(p)) free(p.use, a, b); };

test("in the whole town no house, shed, fence, haycock or tree of the 1890s stands on the bed of a railway", () => {
  const net = netOf([]), lots = laidOut(net), seen = { houses: 0, things: 0, trees: 0 };
  for (let i = -HALF; i < HALF; i += 1) for (let j = -HALF; j < HALF; j += 1) {
    if (!railed(i, j)) continue;
    const country = townly(i, j) < 1, farms = country ? farmsIn(i, j).filter((p) => clear(p, bare)) : [], held = lots(i, j).map((lot) => { const stands = settled(lot, bare); return { lot, stands: stands.some(taken) ? [] : stands }; }), homes = [...knownIn(i, j, bare.kept), ...held.flatMap((h) => h.stands), ...farms];
    homes.forEach(house);
    const things = yardsOf(held, farms, country, i, j, (x, y) => !onRailway(x, y) && !homes.some((h) => on(h, x, y, 0.1))), trees = country ? wild(i, j) : [];
    for (const { shape, a, b } of things) free(shape, a, b);
    for (const { x, y } of trees) free("tree", [x, y]);
    seen.houses += homes.length; seen.things += things.length; seen.trees += trees.length;
  }
  assert.ok(seen.houses > 500 && seen.things > 10000 && seen.trees > 10000, JSON.stringify(seen));
});
test("no gas lamp and no pole of a tram wire stands on a railway", { skip: !existsSync(kit) }, () => {
  const { kinds, rows } = JSON.parse(readFileSync(kit, "utf8")) as { kinds: { name: string }[]; rows: Record<string, [kind: number, x: number, y: number][]> };
  const lamps = Object.values(rows).flatMap((list) => lampsAmong(list.flatMap(([kind, x, y]): [number, number][] => (look.lamps.from.includes(kinds[kind].name) ? [[x, y]] : [])), look.lamps.apart));
  assert.ok(lamps.length > 1000);
  for (const p of lamps) free("lamp", p);
  for (const [kind, x, y] of Object.values(rows).flat()) if (look.keeps.includes(kinds[kind].name)) free("pole of today", [x, y]);
  for (const { by, line } of lines) if (by === "electric") for (const p of pairsOf(line, netOf([]).near)) if (p) for (const s of [p.right, -p.left]) free("pole", [p.x + p.dy * s, p.y - p.dx * s]);
});
test("a track that runs between the corners of a house is found, and one past it is not", () => {
  const { x, y, nx, ny } = tracks[0][3], at = (u: number, v: number): Spot => [x + nx * v + ny * u, y + ny * v - nx * u], box = (from: number, to: number): Spot[] => [at(-30, from), at(30, from), at(30, to), at(-30, to)];
  assert.equal(railwayIn(box(-14, 14)), true);
  assert.equal(railwayIn([at(-1, 5.2), at(1, 5.2), at(1, 9), at(-1, 9)]), false);
  assert.equal(farStands(x, y, 80, 6, 6), false);
});
test("the railway of today is in no picture of the 1890s", () => {
  for (const when of ["both", "today", "dream"] satisfies When[]) for (const dream of [false, true]) assert.equal(shown(when, dream, true), false);
  assert.deepEqual([shown("both", false, false), shown("both", true, false), shown("today", true, false), shown("dream", true, false)], [true, true, false, true]);
});

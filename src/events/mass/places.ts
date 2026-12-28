import { mkdirSync, writeFileSync } from "node:fs";
import { type Floor, floorsOf } from "../../bridge/deckfloor.ts";
import { type Point, within } from "../../design/polygon.ts";
import band from "../../parade/band.json" with { type: "json" };
import { GRAVE } from "../../taking/grave.ts";
import { CELL, cityAt } from "../city.ts";
import events from "../events.json" with { type: "json" };
import laid from "../laid.json" with { type: "json" };
import plan from "./areas.json" with { type: "json" };
import { type Area, offCrowd, rim } from "./areas.ts";
import { LOW, packed, STEP, wornBy } from "./look.ts";

const [kit, address, out] = process.argv.slice(2),
  NAME = "places-2",
  SIDE = 16,
  NEAR = 0.8,
  TRIES = 9,
  BODIES = [0.14, 0.14, 0.14, 0.15, 0.15, 0.15, 0.065, 0.065],
  ROOM: Record<string, number> = { stage: 7.4, stand: 3.1, stall: 2.5, table: 1.6 },
  STEEP = 0.45;
interface Bridge {
  decks: (Floor & { dry?: number })[];
}
interface Laid {
  pieces: unknown[][];
  flags?: unknown[][];
}
const laidOf = (id: string): Laid => (laid as Record<string, Laid>)[id],
  lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647,
  chance = lots(701),
  city = cityAt(kit, address),
  bridges: Bridge = await (await fetch(`${address}/bridges`)).json(),
  decks = floorsOf(bridges.decks.filter((d) => d.dry !== 1));
const beside = (line: number[][], x: number, y: number): number =>
  Math.min(
    ...line.slice(1).map(([bx, by], k) => {
      const [ax, ay] = line[k],
        dx = bx - ax,
        dy = by - ay,
        u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - dx * u, y - ay - dy * u);
    }),
  );
const around = <T>(size: number) => {
  const all = new Map<string, T[]>(),
    key = (x: number, y: number): string => `${Math.floor(x / size)},${Math.floor(y / size)}`;
  return {
    add: (x: number, y: number, own: T) => {
      const k = key(x, y),
        had = all.get(k);
      if (had) had.push(own);
      else all.set(k, [own]);
    },
    near: (x: number, y: number): T[] =>
      [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => all.get(key(x + a * size, y + b * size)) ?? [])),
  };
};
const soft = (x: number, y: number): number => {
  const v = (a: number, b: number): number => {
      const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return q - Math.floor(q);
    },
    a = Math.floor(x),
    b = Math.floor(y),
    s = x - a,
    t = y - b,
    u = s * s * (3 - 2 * s),
    w = t * t * (3 - 2 * t);
  return (v(a, b) * (1 - u) + v(a + 1, b) * u) * (1 - w) + (v(a, b + 1) * (1 - u) + v(a + 1, b + 1) * u) * w;
};
const stand = around<number[]>(9),
  cells = new Map<string, Awaited<ReturnType<typeof city.cell>>>(),
  people: {
    x: number;
    y: number;
    z: number;
    body: number;
    which: number;
    bits: number;
  }[] = [],
  taken = around<number[]>(2);
const own = async (x: number, y: number) => {
  const key = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  if (!cells.has(key)) {
    const cell = await city.cell(Math.floor(x / CELL), Math.floor(y / CELL));
    cells.set(key, cell);
    cell.posts.forEach((p) => {
      stand.add(p[0], p[1], p);
    });
    for (const [ax, ay, bx, by] of cell.walls) {
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.8));
      for (let k = 0; k <= n; k += 1)
        stand.add(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, [
          ax + ((bx - ax) * k) / n,
          ay + ((by - ay) * k) / n,
          0.7,
        ]);
    }
  }
  return cells.get(key)!;
};
city.placed.forEach((p) => {
  stand.add(p[0], p[1], p);
});
for (const e of events)
  if (e.days?.some(([m, d]) => plan.days.some(([a, b]) => a === m && b === d))) {
    for (const [model, x, y] of laidOf(e.id).pieces) {
      const r = ROOM[String(model).split("_")[0]];
      if (r && typeof x === "number" && typeof y === "number") stand.add(x, y, [x, y, r]);
    }
    for (const [x, y] of laidOf(e.id).flags ?? [])
      if (typeof x === "number" && typeof y === "number") stand.add(x, y, [x, y, 0.3]);
  }
const lane = (band.ways as Record<string, number[][]>)[plan.lane.way];
const areas: Area[] = plan.areas;
for (const [which, area] of areas.entries()) {
  const line = area.outline ?? area.line ?? [],
    grow = area.outline ? 0 : (area.half ?? 0),
    x0 = Math.min(...line.map((p) => p[0])) - grow,
    x1 = Math.max(...line.map((p) => p[0])) + grow,
    y0 = Math.min(...line.map((p) => p[1])) - grow,
    y1 = Math.max(...line.map((p) => p[1])) + grow,
    tries = Math.round((x1 - x0) * (y1 - y0) * area.many * TRIES),
    before = people.length;
  for (let k = 0; k < tries; k += 1) {
    const x = x0 + chance() * (x1 - x0),
      y = y0 + chance() * (y1 - y0);
    if (area.outline ? !within([area.outline as Point[]], x, y) : beside(area.line ?? [], x, y) > (area.half ?? 0))
      continue;
    if (beside(lane, x, y) < plan.lane.half || Math.hypot(x - GRAVE.x, y - GRAVE.y) < plan.memorial) continue;
    const far = (NEAR / Math.sqrt(area.many)) * (0.82 + 0.5 * soft(x / 7, y / 7));
    if (taken.near(x, y).some((p) => Math.hypot(p[0] - x, p[1] - y) < far)) continue;
    const ground = await own(x, y);
    if (ground.house(x, y) || stand.near(x, y).some(([a, b, r]) => Math.hypot(a - x, b - y) < r + 0.25)) continue;
    const deck = decks(x, y),
      z = deck ?? ground.height(x, y);
    if (
      deck === null &&
      [
        [1, 0],
        [0, 1],
      ].some(([a, b]) => Math.abs(ground.height(x + a, y + b) - ground.height(x - a, y - b)) > STEEP * 2)
    )
      continue;
    const kind = chance(),
      body = BODIES.findIndex(
        (
          (left) => (share) =>
            (left -= share) <= 0
        )(kind),
      ),
      to = Math.atan2(area.faces[1] - y, area.faces[0] - x),
      lost = chance() < area.mingles,
      face = lost ? chance() * Math.PI * 2 : to + (chance() + chance() - 1) * 0.6;
    taken.add(x, y, [x, y]);
    people.push({
      x,
      y,
      z,
      body: body < 0 ? 3 : body,
      which,
      bits: packed({
        face,
        dye: Math.floor(chance() * 16),
        leafed: chance() < 0.6,
        flag: chance() < 0.5,
        painted: chance() < 0.35,
        worn: wornBy(chance()),
      }),
    });
  }
  console.log(area.id, people.length - before);
}
const least = (q: "x" | "y") => Math.floor(people.reduce((a, p) => Math.min(a, p[q]), Infinity) / SIDE) * SIDE,
  from = [least("x"), least("y")],
  squares = new Map<string, typeof people>();
for (const p of people) {
  const key = `${p.which},${Math.floor(p.x / SIDE)},${Math.floor(p.y / SIDE)}`;
  if (!squares.has(key)) squares.set(key, []);
  squares.get(key)!.push(p);
}
const rows = new Uint16Array(people.length * 4),
  list = [];
let at = 0;
for (const all of squares.values()) {
  const many = BODIES.map((_, body) => {
      const mine = all.filter((p) => p.body === body);
      for (const p of mine) {
        rows.set(
          [
            Math.round((p.x - from[0]) / STEP),
            Math.round((p.y - from[1]) / STEP),
            Math.round((p.z - LOW) * 100),
            p.bits,
          ],
          at * 4,
        );
        at += 1;
      }
      return mine.length;
    }),
    total = many.reduce((a, b) => a + b, 0),
    mean = (q: "x" | "y" | "z") => Number((all.reduce((a, p) => a + p[q], 0) / total).toFixed(1));
  list.push([mean("x"), mean("y"), mean("z"), all[0].which, at - total, ...many]);
}
const EVERY = 4.4,
  bars: number[][] = [];
for (const [ax, ay, bx, by] of rim()) {
  const x = (ax + bx) / 2,
    y = (ay + by) / 2,
    ground = await own(x, y),
    far = 7 / Math.hypot(bx - ax, by - ay),
    road = (
      await Promise.all(
        [0, far, -far].map(async (q) => {
          const [u, v] = [x - (by - ay) * q, y + (bx - ax) * q];
          return (await own(u, v)).drive(u, v)[0] > 128 || decks(u, v) !== null;
        }),
      )
    ).every(Boolean);
  if (
    !road ||
    beside(lane, x, y) < plan.lane.half + 1.5 ||
    !areas.some((a) => a.shut && offCrowd(a, x, y) < 1) ||
    ground.house(x, y) ||
    bars.some(([a, b]) => Math.hypot(a - x, b - y) < EVERY) ||
    stand.near(x, y).some(([a, b, r]) => Math.hypot(a - x, b - y) < r + 0.5)
  )
    continue;
  bars.push([
    Number(x.toFixed(2)),
    Number(y.toFixed(2)),
    Number((decks(x, y) ?? ground.height(x, y)).toFixed(2)),
    Number(Math.atan2(by - ay, bx - ax).toFixed(3)),
  ]);
}
console.log(bars.length, "trestles");
const head = Buffer.from(JSON.stringify({ from, cells: list, bars })),
  pad = (4 - (head.length % 4)) % 4,
  size = Buffer.alloc(4);
size.writeUInt32LE(head.length + pad);
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/${NAME}.bin`, Buffer.concat([size, head, Buffer.alloc(pad, " "), Buffer.from(rows.buffer)]));
console.log(people.length, "people in", list.length, "squares");

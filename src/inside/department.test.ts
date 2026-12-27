import assert from "node:assert/strict";
import { test } from "node:test";
import { courted } from "./court.ts";
import { blocks } from "./department.ts";
import table from "./departments.json" with { type: "json" };
import { dreamed } from "./dreamed.ts";
import { fill, type Piece, type Put } from "./furnish.ts";
import { names, shapeOf } from "./made.ts";
import places from "./places.json" with { type: "json" };
import { on, opened, type Plan, type Point, type Room, type Segment } from "./plan.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  up = await fetch(`${CITY}/frame`).then(
    (r) => r.ok,
    () => false,
  ),
  skip = up ? false : "the data server is away";
const ask = async <T>(path: string): Promise<T> => (await fetch(CITY + path)).json() as Promise<T>;
const far = ([ax, ay, bx, by]: Segment, x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const MOST = 9,
  BARE = 3.2,
  BIG = 60,
  DOORWAY = 4.5,
  STEP = 0.15,
  ME = 0.25,
  kit = places.kit as unknown as Piece[];
const box = (x0: number, y0: number, x1: number, y1: number): Room => {
  const ring: Point[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  return {
    name: "Store",
    kind: "department_store",
    group: "big",
    area: (x1 - x0) * (y1 - y0),
    at: [(x0 + x1) / 2, (y0 + y1) / 2],
    floor: [{ outer: ring, holes: [] }],
    solid: [
      [x0, y0, x0, y1],
      [x1, y0, x1, y1],
      [x0, y1, x1, y1],
    ],
    glass: [
      [x0, y0, x0 + 8, y0],
      [x0 + 12, y0, x1, y0],
    ],
    front: [[x0, y0, x1, y0]],
    door: [x0 + 8, y0, x0 + 12, y0],
    shut: false,
  };
};
/** How much floor there is for each thing. What covers more than a square metre counts for each metre that it covers. */
const share = (r: Room, puts: readonly Put[]): number => r.area / puts.reduce((n, p) => n + Math.max(1, p.w * p.d), 0);
/** The widest bare spot of a floor, apart from the doorway: how far it is to the nearest thing, wall or window. */
const bare = (r: Room, puts: readonly Put[], gates: readonly Point[]): { most: number; at: Point } => {
  const ring = r.floor.flatMap((p) => p.outer),
    xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1]),
    walls = [...r.solid, ...r.glass],
    out = { most: 0, at: [0, 0] as Point };
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.9)
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.9) {
      if (
        !on(r.floor, x, y) ||
        (r.door && far(r.door, x, y) < DOORWAY) ||
        gates.some((g) => Math.hypot(g[0] - x, g[1] - y) < DOORWAY + 1)
      )
        continue;
      const room = Math.min(
        ...puts.map((p) => Math.hypot(p.x - x, p.y - y) - Math.max(p.w, p.d) / 2),
        ...walls.map((w) => far(w, x, y)),
      );
      if (room > out.most) {
        out.most = room;
        out.at = [x, y];
      }
    }
  return out;
};

test("floors and ceilings of the departments stay in the shop, also at a corner that points inwards", () => {
  const plain = box(0, 0, 60, 40),
    ring: Point[] = [
      [0, 0],
      [20, 0],
      [27, 14],
      [38, 0],
      [60, 0],
      [60, 40],
      [0, 40],
    ],
    r: Room = {
      ...plain,
      floor: [{ outer: ring, holes: [] }],
      glass: [
        [20, 0, 27, 14],
        [27, 14, 38, 0],
      ],
    },
    all = blocks(r);
  assert.ok(all.length > 6);
  for (const b of all) {
    for (const p of b.plates)
      for (const [k, [x, y]] of p.outer.entries()) {
        const [a, c] = p.outer[(k + 1) % 4];
        for (let u = 0; u < 1; u += 0.1)
          assert.ok(
            on(r.floor, x + (a - x) * u + (30 - x) * 1e-6, y + (c - y) * u + (20 - y) * 1e-6),
            `${b.own.name} is outside at ${x}, ${y}`,
          );
      }
    for (const {
      seg: [ax, ay, bx, by],
      out,
    } of b.edges) {
      const inside = (d: number): boolean =>
        b.plates.some((p) => on([p], (ax + bx) / 2 + out[0] * d, (ay + by) / 2 + out[1] * d));
      assert.ok(inside(-0.1) && !inside(0.1));
    }
  }
});
test("every letter in the plans means a thing, every plan fills its block, and every list names a department", () => {
  const { legend, departments, groups, kits, block } = table,
    known = new Set(Object.keys(departments));
  for (const [name, d] of Object.entries(departments))
    for (const plan of d.plans) {
      const cell = "cell" in d ? d.cell : 2.1;
      for (const row of plan) for (const c of row) assert.ok(c in legend, `${name}: ${c}`);
      assert.ok(
        plan.length * cell <= block + 0.01 && plan.every((row) => row.length === plan.length),
        `${name}: ${plan}`,
      );
    }
  for (const list of [...Object.values(groups), ...Object.values(kits)])
    for (const n of list) assert.ok(known.has(n), n);
});
test("the pieces made in code have the size that the list says, and are light", () => {
  for (const id of names) {
    const g = shapeOf(id),
      p = kit.find((one) => one.id === id);
    g.computeBoundingBox();
    assert.ok(p, `${id} is in no list`);
    const { min, max } = g.boundingBox as NonNullable<typeof g.boundingBox>,
      [w, h, d] = p.size;
    assert.ok(
      Math.abs(max.x - min.x - w) < 0.12 &&
        Math.abs(max.y - h) < 0.06 &&
        Math.abs(max.z - min.z - d) < 0.12 &&
        min.y > -0.01,
      `${id}: ${[max.x - min.x, max.y, max.z - min.z].map((q) => q.toFixed(2))}, not ${p.size}`,
    );
    assert.ok((g.index?.count ?? 0) / 3 < 2000, `${id}: ${(g.index?.count ?? 0) / 3} triangles`);
  }
});
test("a store of any size is full, and one can walk through it", { skip }, async () => {
  const pieces = [
    ...(await Promise.all(["index", "winter", "court"].map((f) => ask<Piece[]>(`/models/shop/${f}.json`)))).flat(),
    ...kit,
  ];
  for (const [w, d] of [
    [9, 8],
    [14, 22],
    [30, 30],
    [34, 60],
    [70, 40],
    [110, 90],
  ]) {
    const r = box(-20, 5, w - 20, d + 5),
      puts = fill(r, 0, pieces, 7),
      { most, at } = bare(r, puts, []);
    assert.ok(share(r, puts) < MOST, `${w} x ${d}: ${share(r, puts).toFixed(1)} m2 for each thing`);
    assert.ok(most < BARE, `${w} x ${d}: nothing within ${most.toFixed(1)} m of ${at.map(Math.round)}`);
    if (r.area < table.large) continue;
    const wide = Math.round(w / STEP),
      deep = Math.round(d / STEP),
      shut = new Uint8Array(wide * deep),
      todo = [Math.round(10 / STEP) + Math.round(1 / STEP) * wide],
      came = new Uint8Array(wide * deep);
    for (let i = 0; i < wide; i += 1)
      for (let j = 0; j < deep; j += 1)
        if (i * STEP < 0.4 || (wide - i) * STEP < 0.4 || j * STEP < 0.4 || (deep - j) * STEP < 0.4)
          shut[i + j * wide] = 1;
    for (const p of puts)
      if (p.z === 0) {
        const q = p.r + ME,
          x = p.x + 20,
          y = p.y - 5;
        for (let i = Math.max(0, Math.ceil((x - q) / STEP)); i < wide && i * STEP < x + q; i += 1)
          for (let j = Math.max(0, Math.ceil((y - q) / STEP)); j < deep && j * STEP < y + q; j += 1)
            if (Math.hypot(i * STEP - x, j * STEP - y) < q) shut[i + j * wide] = 1;
      }
    while (todo.length) {
      const k = todo.pop() as number;
      if (came[k] || shut[k]) continue;
      came[k] = 1;
      todo.push(k + 1, k - 1, k + wide, k - wide);
    }
    for (const b of blocks(r)) {
      let there = false;
      for (let i = -16; i <= 16; i += 1)
        for (let j = -16; j <= 16; j += 1)
          there ||= came[Math.round((b.at[0] + 20) / STEP) + i + (Math.round((b.at[1] - 5) / STEP) + j) * wide] === 1;
      assert.ok(there, `${w} x ${d}: nobody comes into ${b.own.name} at ${b.at.map(Math.round)}`);
    }
    assert.equal(
      new Set(
        blocks(r)
          .filter((b) => b.first)
          .map((b) => b.own.name),
      ).size,
      Math.min(table.groups.big.length, new Set(blocks(r).map((b) => b.own.name)).size),
    );
  }
});
test("no shop of the Rideau Centre is emptier than that, in any city", { skip }, async () => {
  const plan = courted(opened(await ask<Plan>("/indoor"))),
    pieces = [
      ...(await Promise.all(["index", "winter", "court"].map((f) => ask<Piece[]>(`/models/shop/${f}.json`)))).flat(),
      ...kit,
    ],
    thin: string[] = [];
  for (const [city, own] of [
    ["today", plan],
    ["solarpunk", dreamed(plan)],
  ] as const)
    for (const s of own.stories) {
      const gates = plan.doors.filter((d) => d.level === s.level).map((d) => d.at);
      s.rooms.forEach((r, k) => {
        if (r.shut || !r.door || r.area < BIG) return;
        const puts = fill(r, s.floor, pieces, k + 1 + s.level * 400, gates),
          each = share(r, puts),
          { most, at } = bare(r, puts, gates);
        if (each > MOST || most > BARE)
          thin.push(
            `${city}, level ${s.level}, ${r.name || r.kind}, ${Math.round(r.area)} m2: ${each.toFixed(1)} m2 for each thing, nothing within ${most.toFixed(1)} m of ${at.map(Math.round)}`,
          );
      });
    }
  assert.deepEqual(thin, []);
});

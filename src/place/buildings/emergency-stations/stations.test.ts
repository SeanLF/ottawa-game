import assert from "node:assert/strict";
import { test } from "node:test";
import type { Kind } from "../../../base/design/item-kind.ts";
import { footed } from "../../../checks/feet.ts";
import { table as posts } from "../../../play/police/posts.ts";
import { rides } from "../../../play/police/vehicle-theft.ts";
import { type Line, run } from "../../street/furniture/fences.ts";
import type { Row } from "../../street/furniture/shape-catalogue.ts";
import looks from "../building-models/shop-signs.json" with { type: "json" };
import { outlines } from "../houses/footprint-sides.ts";
import { roles } from "../houses/house-builder.ts";
import { BERTHS, berthsOf, poleOf, rowOf, sentFrom, stationOf, table, titleOf } from "./stations.ts";

const inFront = ({ front: [ax, ay, bx, by] }: (typeof table.list)[number], { x, y }: { x: number; y: number }) => {
  const l = Math.hypot(bx - ax, by - ay),
    dx = (bx - ax) / l,
    dy = (by - ay) / l;
  return { along: (x - ax) * dx + (y - ay) * dy, out: (x - ax) * dy - (y - ay) * dx, long: l };
};
test("a station has doors for its trucks and no shop", () => {
  for (const s of table.list) {
    const {
        faces: [{ ground }],
      } = rowOf(s),
      doors = ground.units.filter((u) => u.kind === "gate"),
      kinds = new Set(ground.units.map((u) => u.kind));
    assert.equal(doors.length, 1, s.name);
    assert.ok(!kinds.has("shop") && doors[0].tall! < ground.tall, s.name);
    if (s.sort === "fire") assert.ok(doors[0].n >= 3 && doors[0].tone === table.sorts.fire.paint, s.name);
  }
});
test("its trucks stand before the doors with the nose to the street, and the flag beside them", () => {
  for (const s of table.list) {
    const { rear, gap } = table.sorts[s.sort],
      pole = inFront(s, poleOf(s));
    for (const b of berthsOf(s)) {
      const { along, out, long } = inFront(s, b),
        nose = inFront(s, { x: b.x + Math.cos(b.face), y: b.y + Math.sin(b.face) });
      assert.ok(
        along > 1.4 && along < long - 1.4 && Math.abs(out - rear - gap) < 1e-6 && Math.abs(nose.out - out - 1) < 1e-6,
        b.key,
      );
      assert.ok(Math.abs(pole.along - along) > 1.6, `the flag of ${s.name}`);
    }
  }
  assert.equal(new Set(BERTHS.map((b) => b.key)).size, BERTHS.length);
});
test("he can take what stands there, and no truck wears the livery of the police", () => {
  for (const { car } of BERTHS) {
    assert.ok(rides.takes[car.model].deed, car.model);
    assert.ok(!Object.values(posts.cars).some((c) => c.paint === car.paint));
  }
});
test("its name has a board of its own kind", () => {
  for (const s of table.list) {
    const [, , , , , , name, kind] = titleOf(s, 60);
    assert.equal(name, s.name);
    assert.equal(looks.filter((l) => l.for.some((w) => w && kind.includes(w))).length, 1, kind);
  }
});
test("a call goes to the nearest station of its sort", () => {
  const [first, ...others] = sentFrom("fire", 1000, 480);
  assert.ok(Math.hypot(first.x - 1049, first.y - 513) < 20 && others.length === 4);
  assert.equal(sentFrom("hurt", 0, 0).length, 3);
});

const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  CELL = 128;
const ask = <T>(path: string): Promise<T | null> =>
    fetch(HOME + path).then(
      (r) => (r.ok ? (r.json() as Promise<T>) : null),
      () => null,
    ),
  floats = (code: string) => new Float32Array(new Uint8Array(Buffer.from(code, "base64")).buffer);
interface Tile {
  own: number[];
  walls: string;
  feet: string;
  trees: string;
}
const stock = await ask<{ kinds: Kind[]; rows: Record<string, Row[]> }>("/models/kit/furniture-5.json"),
  fences = await ask<{ rows: Record<string, Line[]> }>("/models/kit/fences-1.json");
test("in the built city each station is a house whose doors are on the side with the yard, and its yard is free", {
  skip: stock && fences ? false : "the data server is away",
}, async () => {
  const wrong: string[] = [];
  for (const s of table.list) {
    const [ax, ay, bx, by] = s.front,
      i = Math.floor((ax + bx) / 2 / CELL),
      j = Math.floor((ay + by) / 2 / CELL),
      home = (
        await Promise.all(
          [
            [0, 0],
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].map(async ([a, b]) => ({
            key: `${i + a},${j + b}`,
            i: i + a,
            j: j + b,
            t: await ask<Tile>(`/tile/${i + a}/${j + b}`),
          })),
        )
      ).filter((h) => h.t !== null),
      own = home.find((h) => h.t!.own.includes(s.own));
    if (!own) {
      wrong.push(`${s.name}: no such house`);
      continue;
    }
    const walls = floats(own.t!.walls),
      [ring] = outlines(walls, floats(own.t!.feet), own.t!.own.indexOf(s.own)),
      shown = roles({ row: rowOf(s), ring, shut: ring.sides.map(() => false) }).filter(
        (r) => Array.isArray(r) && r[0]?.on === 0,
      );
    if (shown.length !== 1) wrong.push(`${s.name}: ${shown.length} sides with doors`);
    for (const b of berthsOf(s)) {
      const { rear } = table.sorts[s.sort],
        c = Math.cos(b.face),
        n = Math.sin(b.face),
        spots = [-rear, -rear / 2, 0, rear / 2, rear + 0.7].flatMap((d) =>
          [-1.3, 0, 1.3].map((e) => [b.x + c * d - n * e, b.y + n * d + c * e]),
        );
      for (const h of home) {
        const all = floats(h.t!.walls),
          trees = floats(h.t!.trees),
          near = (x: number, y: number, r: number) => spots.some(([p, q]) => Math.hypot(p - x, q - y) < r);
        for (let k = 0; k < all.length; k += 8)
          for (let q = 0; q <= 8; q += 1)
            if (
              all[k + 4] <= 0 &&
              near(all[k] + ((all[k + 2] - all[k]) * q) / 8, all[k + 1] + ((all[k + 3] - all[k + 1]) * q) / 8, 0.6)
            ) {
              wrong.push(`${b.key}: a wall`);
              break;
            }
        for (let k = 0; k < trees.length; k += 6)
          if (trees[k + 5] <= 0.5 && near(trees[k], trees[k + 1], 1))
            wrong.push(`${b.key}: a tree at ${trees[k].toFixed(1)} ${trees[k + 1].toFixed(1)}`);
        for (const p of footed(
          stock!.kinds,
          (stock!.rows[h.key] ?? []).filter((r) => stock!.kinds[r[0]].city !== 2),
        ))
          if (near(p.x, p.y, 0.8)) wrong.push(`${b.key}: something stands at ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
        for (const l of fences!.rows[h.key] ?? [])
          for (const [x, y] of run(l, h.i, h.j))
            if (near(x, y, 1)) wrong.push(`${b.key}: a fence at ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    }
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2],
      flagged = home.some((h) =>
        (stock!.rows[h.key] ?? []).some(
          (r) => stock!.kinds[r[0]].name === "flag" && Math.hypot(r[1] - mx, r[2] - my) < 30,
        ),
      );
    if (flagged !== (s.flag === false)) wrong.push(`${s.name}: the map ${flagged ? "has" : "has no"} flagpole there`);
    if (stationOf(s.own) !== s) wrong.push(`${s.name}: twice in the list`);
  }
  assert.deepEqual(wrong, []);
});

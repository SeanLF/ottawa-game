import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { init } from "@matthewjacobson/str8";
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { chance } from "../core/hash-noise.ts";
import { low } from "./facade-layout.ts";
import { field, heightIn } from "./height-grid.ts";
import { tidy } from "./outline-offset.ts";
import { area, gap, outlines, type Point, within } from "./polygon-math.ts";
import { type Ask, LOOK, type Plan, plan } from "./roof-planner.ts";
import { lid, PLANNER } from "./wasm-memory-cap.ts";

const refused = lid(PLANNER);
await init();
const floats = (s: string) => new Float32Array(Uint8Array.from(Buffer.from(s, "base64")).buffer);
const told: { key: string; own: number[]; roofs: string; walls: string; links: string }[] = JSON.parse(
  readFileSync(new URL("./roof.sample.json", import.meta.url), "utf8"),
);
const styles = Array.from({ length: 14 }, (_, k) => ({ timber: k % 6, eave: 0.5 + (k % 5) * 0.2 }));
const asks = told.map(
  (t): Ask => ({
    key: t.key,
    roofs: floats(t.roofs),
    walls: floats(t.walls),
    seeds: Float64Array.from(t.own, (o) => (Math.abs(o * 0.61803) % 1) * 97),
    skip: new Uint8Array(t.own.length),
    links: floats(t.links),
    styles,
  }),
);
for (const a of asks) plan(a);
const made = asks.map((a): [Ask, Plan] => [a, plan(a)]);
const drawn = (p: Plan, looks: number[]) => {
  const g = new BufferGeometry(),
    at = p.at.slice();
  for (let k = 0; k < at.length / 3; k += 1) at[k * 3 + 1] += low(p.face[k * 4 + 2]) + p.face[k * 4 + 3];
  g.setAttribute("position", new BufferAttribute(at, 3));
  const index: number[] = [];
  for (let k = 0; k < p.index.length; k += 3)
    if (looks.includes(p.kind[p.index[k] * 4 + 1]) && p.normal[p.index[k] * 3 + 1] > 0.2)
      index.push(...p.index.subarray(k, k + 3));
  g.setIndex(index);
  return new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
};
const down = (m: Mesh, x: number, y: number) =>
  new Raycaster(new Vector3(x, 500, -y), new Vector3(0, -1, 0)).intersectObject(m).map((h) => h.point.y);
const bodies = (a: Ask) => {
  const lists = new Map<string, number[][]>();
  for (let k = 0; k < a.roofs.length; k += 9) {
    const id = `${a.roofs[k + 8]} ${a.roofs[k + 6]} ${a.roofs[k + 7]}`;
    lists.set(id, [...(lists.get(id) ?? []), [...a.roofs.subarray(k, k + 6)]]);
  }
  return [...lists].flatMap(([id, l]) =>
    outlines(l).map((ring) => ({ ring, base: Number(id.split(" ")[2]), top: Number(id.split(" ")[1]) })),
  );
};
const spots = (a: Ask, count: number): { x: number; y: number; flat: number }[] =>
  bodies(a).flatMap(({ ring, base, top }, b) => {
    const xs = ring[0].map((p) => p[0]),
      ys = ring[0].map((p) => p[1]),
      x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      w = Math.max(...xs) - x0,
      d = Math.max(...ys) - y0;
    return Array.from({ length: count }, (_, k) => ({
      x: x0 + w * chance(b, k, 1),
      y: y0 + d * chance(b, k, 2),
      flat: base + low(top),
    })).filter((p) => within(ring, p.x, p.y) && gap(ring, p.x, p.y) > 0.02);
  });

test("you stand exactly on the highest thing drawn", () => {
  let checked = 0;
  for (const [a, p] of made) {
    const all = drawn(p, [0, 1, 2, 3, 4]);
    for (const { x, y, flat } of spots(a, 40)) {
      const seen = Math.max(
          ...down(all, x, y),
          ...bodies(a)
            .filter((b) => within(b.ring, x, y))
            .map((b) => b.base + low(b.top)),
          flat,
        ),
        z = heightIn(p.dream, x, y);
      assert.ok(
        z !== null && Math.abs(z - seen) < 0.02,
        `at ${x.toFixed(2)},${y.toFixed(2)} you stand at ${z} and see ${seen}`,
      );
      checked += 1;
    }
  }
  assert.ok(checked > 400, `only ${checked} spots`);
});
test("a triangle without a width is no floor", () => {
  const flat = [0, 0, 5, 9, 0, 5, 0, 9, 5];
  assert.equal(heightIn(field([...flat, 1, 1, 9, 1, 1, 9, 3, 1, 9]), 2, 2), 5);
});
test("no wall stands above the roof next to it, a landmark keeps its walls", () => {
  for (const a of asks) {
    const [ax, ay, , , , , base] = a.walls,
      splinter = [ax + 500, ay, ax + 501, ay, 0, 24, base, 0],
      shard = [...splinter.slice(0, 7), a.seeds.length],
      walls = new Float32Array([...a.walls, ...splinter, ...shard]),
      skip = new Uint8Array([...a.skip, 1]),
      p = plan({ ...a, walls, seeds: Float64Array.from([...a.seeds, 7]), skip });
    assert.equal(p.edges[walls.length - 8 + 4 - 8], 1e4);
    assert.ok(p.edges[walls.length - 8 + 5] > 13);
    for (let k = 0; k < a.walls.length; k += 8) {
      const [wx, wy, ex, ey, from, to, foot] = p.edges.subarray(k, k + 8),
        l = Math.hypot(ex - wx, ey - wy);
      if (from > 9000 || l < 0.6) continue;
      const x = (wx + ex) / 2,
        y = (wy + ey) / 2,
        nx = (0.3 * (ey - wy)) / l,
        ny = (0.3 * (wx - ex)) / l,
        z = Math.max(heightIn(p.dream, x + nx, y + ny) ?? -1e3, heightIn(p.dream, x - nx, y - ny) ?? -1e3);
      assert.ok(
        foot + to < z + 0.31,
        `the wall at ${x.toFixed(1)},${y.toFixed(1)} ends ${(foot + to - z).toFixed(1)} m above the roof`,
      );
    }
  }
});
test("a roof never has a second roof through it", () => {
  for (const [a, p] of made) {
    const slopes = drawn(p, [LOOK.shingle]);
    for (const { x, y } of spots(a, 40)) {
      const z = [...new Set(down(slopes, x, y).map((v) => v.toFixed(1)))];
      assert.ok(z.length < 2, `at ${x.toFixed(2)},${y.toFixed(2)} roofs lie at ${z}`);
    }
  }
});
test("nothing covers a solar panel", () => {
  let count = 0;
  for (const [, p] of made) {
    const all = drawn(p, [0, 1, 2, 3, 4]),
      sun = drawn(p, [LOOK.panel]),
      i = sun.geometry.index?.array ?? [],
      at = sun.geometry.attributes.position;
    for (let k = 0; k < i.length; k += 3) {
      const [x, z] = [0, 2].map(
        (c) => (at.getComponent(i[k], c) + at.getComponent(i[k + 1], c) + at.getComponent(i[k + 2], c)) / 3,
      );
      assert.ok(
        Math.abs(Math.max(...down(all, x, -z)) - Math.max(...down(sun, x, -z))) < 0.01,
        `a panel at ${x.toFixed(1)},${(-z).toFixed(1)} is covered`,
      );
      count += 1;
    }
  }
  assert.ok(count > 10);
});
test("no roof hangs over nothing", () => {
  const rings = made.flatMap(([a]) => bodies(a).map((b) => b.ring));
  for (const [, p] of made)
    for (let k = 0; k < p.at.length; k += 3) {
      const spot: Point = [p.at[k], -p.at[k + 2]],
        over = rings.some((r) => within(r, ...spot)) ? 0 : Math.min(...rings.map((r) => gap(r, ...spot)));
      assert.ok(over < 2.6, `${over.toFixed(1)} m out at ${spot}`);
    }
});
test("a street bridge runs into two walls that are taller than its ridge", () => {
  const all = made.flatMap(([a]) => bodies(a));
  let count = 0;
  for (const [, p] of made)
    for (const l of p.links) {
      const long = Math.hypot(l.bx - l.ax, l.by - l.ay),
        dx = (l.bx - l.ax) / long,
        dy = (l.by - l.ay) / long,
        ridge = l.base + l.to + l.wide * 0.31;
      for (const [x, y] of [
        [l.ax - dx * 1.8, l.ay - dy * 1.8],
        [l.bx + dx * 1.8, l.by + dy * 1.8],
      ]) {
        const wall = Math.max(0, ...all.filter((b) => within(b.ring, x, y)).map((b) => b.base + low(b.top)));
        assert.ok(wall > ridge, `ridge at ${ridge.toFixed(1)}, wall at ${wall.toFixed(1)}`);
      }
      count += 1;
    }
  assert.ok(count > 0, "no bridge left");
});

test("a ring that is offset again and again is planned in time", () => {
  const ring = [
      [0, 0],
      [0, -6.75],
      [4, -7],
      [4.977783203125, -14.577880859375],
      [8.523681640625, -14.197265625],
      [17.627197265625, -12.769287109375],
      [16.457763671875, -1.865478515625],
      [5.75, -0.75],
      [5.75, 0.60791015625],
      [5.534912109375, 0.5849609375],
      [4.6650390625, 8.72509765625],
      [5.75, 8.840087890625],
      [5.75, 9],
      [8.75, 9.25],
      [8.75, 13],
      [5.75, 15.25],
      [4.75, 19],
      [1, 19],
      [-2, 12],
      [-2, 2.2236328125],
      [-1.887939453125, 1.179931640625],
    ] as Point[],
    from = performance.now();
  assert.ok(tidy([ring]).length > 0);
  assert.ok(performance.now() - from < 3000);
});

test("a ring that asks for a gigabyte is planned without it", () => {
  const ring = [
      [0, 0],
      [-11.75, 0],
      [-12.75, -6.75],
      [-19.75, -10],
      [-17.75, -17.75],
      [-12.813, -17.75],
      [-7.0556, -14.3191],
      [-7.2641, -12.7031],
      [-9.285, -9.335],
      [-7.8124, -8.454],
      [-8, -7],
      [-6.75, -5.75],
      [-4.4671, -6.4524],
      [-3.385, -5.8051],
      [-2.663, -7.0076],
      [2.4893, -8.5929],
      [8.1137, -5.2445],
      [8.8488, -1.9779],
      [6.775, 1.495],
      [10.0722, 3.46],
      [10.25, 4.25],
      [11.3981, 4.25],
      [12.665, 5.005],
      [13.1167, 4.25],
      [14, 4.25],
      [15.25, 1.25],
      [19, 1.25],
      [19.6438, 6.2395],
      [17.7798, 9.3483],
      [7.25, 11],
      [4.25, 9],
      [4.25, 3.25],
    ] as Point[],
    before = refused();
  assert.ok(Math.abs(area(tidy([ring])[0]) - 369) < 1);
  assert.ok(refused() > before, "str8 no longer asks for so much: the lid can go");
});

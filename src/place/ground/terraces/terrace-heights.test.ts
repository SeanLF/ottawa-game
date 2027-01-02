import assert from "node:assert/strict";
import { test } from "node:test";
import { layGrid } from "../city-blocks/paving-areas.ts";
import { terraceAt } from "./index.ts";
import { edgesOf, mixed, nearestOn, rows, terraced } from "./terrace-heights.ts";

const GAP = 0.03,
  STRIDE = 0.25,
  JUMP = 0.12;
test("heights mix by nearness, and a source that is touched wins", () => {
  assert.equal(
    mixed([
      { far: 1, z: 10 },
      { far: 1, z: 14 },
    ]),
    12,
  );
  assert.equal(
    mixed([
      { far: 0, z: 10 },
      { far: 3, z: 14 },
    ]),
    10,
  );
  assert.deepEqual(
    nearestOn(
      [
        [0, 0, 1],
        [10, 0, 3],
      ],
      5,
      2,
      2,
    ),
    { far: 2, z: 2 },
  );
});
for (const row of rows) {
  const { line, cheeks, stairs, walk } = row,
    { laid, isLow } = terraced(row),
    head = new Set(cheeks.map(([p]) => p.slice(0, 2).join())),
    runs = line
      .slice(1)
      .map((b, k) => [line[k], b])
      .filter((run) => !run.every((p) => head.has(p.slice(0, 2).join()))),
    along = runs.flatMap(([a, b]) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(long);
      return Array.from({ length: n }, (_, k) => {
        const at = a.map((v, c) => v + ((b[c] - v) * (k + 0.5)) / n);
        return { at, out: [(a[1] - b[1]) / long, (b[0] - a[0]) / long] };
      });
    });
  test(`${row.name}: the foot of the wall is under the ground before it and the coping over the ground behind it`, () => {
    for (const { at, out } of along) {
      const [x, y, top, behind, before] = at;
      assert.ok(top > behind + STRIDE, `coping ${top} over ${behind}`);
      assert.equal(isLow(x - out[0], y - out[1]), true);
      assert.ok(Math.abs(laid(x - out[0] * 0.4, y - out[1] * 0.4) - before) < GAP);
      const on = terraceAt(x + out[0] * 0.4, y + out[1] * 0.4);
      assert.ok(on !== null && Math.abs(on - behind) < 0.1, `${on} behind, ${behind} told`);
    }
  });
  test(`${row.name}: the ground goes on evenly where the paving behind the wall ends`, () => {
    const source = new Float32Array(65 * 65).fill(82),
      blocks = new Map<string, Float32Array>();
    const ground = (x: number, y: number): number => {
      const [i, j] = [x, y].map((v) => Math.floor(v / 128)),
        key = `${i},${j}`,
        G = blocks.get(key) ?? layGrid(source, 65, i * 128, j * 128, "old"),
        [u, v] = [(x - i * 128) / 2, (y - j * 128) / 2],
        [a, b] = [Math.floor(u), Math.floor(v)],
        o = b * 65 + a;
      blocks.set(key, G);
      return (
        (G[o] * (1 - u + a) + G[o + 1] * (u - a)) * (1 - v + b) +
        (G[o + 65] * (1 - u + a) + G[o + 66] * (u - a)) * (v - b)
      );
    };
    for (const { at, out } of along.slice(6, -6)) {
      const [x, y] = [at[0] + out[0] * (walk + 0.05), at[1] + out[1] * (walk + 0.05)];
      if (isLow(x, y)) continue;
      const paved = nearestOn(line, x, y, 3);
      if (paved.far < walk) continue;
      assert.ok(Math.abs(ground(x, y) - paved.z) < JUMP, `${ground(x, y)} beside ${paved.z} at ${x}, ${y}`);
    }
  });
  test(`${row.name}: the stairs go up step by step from the lawn to the terrace`, () => {
    const [foot, top] = [stairs.at[0], stairs.at.at(-1) ?? []],
      many = 400,
      heights = Array.from({ length: many + 1 }, (_, k) => {
        const [x, y] = [0, 1].map((c) => foot[c] + ((top[c] - foot[c]) * k) / many);
        return terraceAt(x, y) ?? laid(x, y);
      });
    assert.ok(Math.abs(heights[0] - foot[2]) < GAP);
    assert.ok(Math.abs((heights.at(-1) ?? 0) - top[2]) < GAP);
    heights.slice(1).forEach((z, k) => {
      assert.ok(z >= heights[k] - 1e-6 && z - heights[k] < STRIDE, `${heights[k]} then ${z}`);
    });
  });
  test(`${row.name}: what stops one is as high as the wall and stands on its foot`, () => {
    const edges = edgesOf(row.file);
    assert.ok(edges.length > 0);
    for (let k = 0; k < edges.length; k += 8) {
      const [x, y] = [(edges[k] + edges[k + 2]) / 2, (edges[k + 1] + edges[k + 3]) / 2],
        drawn = [line, ...cheeks].map((run) => nearestOn(run, x, y, 2)).sort((a, b) => a.far - b.far)[0],
        top = edges[k + 5] + edges[k + 6];
      assert.ok(top <= drawn.z + 0.02 && top > drawn.z - JUMP * 2, `${top} beside ${drawn.z}`);
    }
  });
}
test("far from every terrace nothing is answered", () => {
  assert.equal(terraceAt(0, 0), null);
});

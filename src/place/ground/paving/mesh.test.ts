import assert from "node:assert/strict";
import { test } from "node:test";
import { boundary, emptyMesh, meshOf, vertex } from "./mesh.ts";

const strip = (cells: number) => {
    const positions: number[] = [],
      index: number[] = [];
    for (let k = 0; k <= cells; k += 1) positions.push(k, 0, 0, k, 0, -1);
    for (let k = 0; k < cells; k += 1) {
      const a = k * 2;
      index.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
    return { positions, index };
  },
  packed = ({ positions, index }: ReturnType<typeof strip>) => ({
    positions: new Float32Array(positions),
    index: new Uint32Array(index),
  }),
  rim = (shape: ReturnType<typeof strip>) => {
    const mesh = meshOf(packed(shape));
    const edges = boundary(mesh);
    return Array.from({ length: edges.length / 3 }, (_, k) =>
      [edges[k * 3], edges[k * 3 + 1]]
        .map((v) => `${mesh.x[v]},${mesh.y[v]}`)
        .sort()
        .join(" "),
    ).sort();
  };

test("two points on one spot leave the rim as it is, and no edge jumps across the walk", () => {
  const clean = strip(20),
    doubled = strip(20),
    last = doubled.positions.length / 3;
  doubled.positions.splice(0, 0, 0, 0, 0);
  doubled.index = doubled.index.map((v) => v + 1);
  assert.equal(last, 42);
  assert.equal(rim(clean).length, 42);
  assert.deepEqual(rim(doubled), rim(clean));
});
test("a triangle that shrinks to a line takes no edge from the rim", () => {
  const clean = strip(4),
    thin = strip(4);
  thin.positions.push(0.0001, 0, 0);
  thin.index.push(0, thin.positions.length / 3 - 1, 2);
  assert.deepEqual(rim(thin), rim(clean));
});

test("flat rim keeps the first winding and opposite corner, excluding even a three-way shared edge", () => {
  const mesh = meshOf(
    packed({ positions: [0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 1, 2, 0, -1], index: [0, 1, 2, 1, 0, 3, 0, 1, 4] }),
  );
  assert.deepEqual(boundary(mesh), [1, 2, 0, 2, 0, 1, 0, 3, 1, 3, 1, 0, 1, 4, 0, 4, 0, 1]);
});

test("millimetre keys keep the first point and never wrap distant coordinates", () => {
  const mesh = emptyMesh();
  assert.equal(vertex(mesh, -1, 0), 0);
  assert.equal(vertex(mesh, -1.0001, 0), 0);
  assert.equal(mesh.x[0], -1);
  assert.equal(vertex(mesh, -1.001, 0), 1);
  assert.equal(vertex(mesh, -1, -(2 ** 26) / 1000), 2);
});

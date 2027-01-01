import assert from "node:assert/strict";
import { test } from "node:test";
import { meshOf } from "./mesh.ts";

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
    return [...mesh.edges.values()]
      .filter((e) => e.count === 1)
      .map((e) =>
        [e.a, e.b]
          .map((v) => `${mesh.x[v]},${mesh.y[v]}`)
          .sort()
          .join(" "),
      )
      .sort();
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

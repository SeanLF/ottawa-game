import assert from "node:assert/strict";
import { test } from "node:test";
import { costs, dockAt, docks } from "./dock.ts";
import { boatRow, type Helm } from "./helm.ts";

const corners = ({ x, y, face }: Helm, long: number, wide: number): [number, number][] =>
  [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([u, v]) => [
    x + (Math.cos(face) * u * long) / 2 - (Math.sin(face) * v * wide) / 2,
    y + (Math.sin(face) * u * long) / 2 + (Math.cos(face) * v * wide) / 2,
  ]);
/** Whether two boxes touch: they do not when an edge of one of them parts them. */
const touch = (a: [number, number][], b: [number, number][]): boolean =>
  ![a, b].some((c) =>
    c.some(([x, y], k) => {
      const [p, q] = c[(k + 1) % 4],
        nx = q - y,
        ny = x - p,
        on = (all: [number, number][]) => all.map(([u, v]) => u * nx + v * ny),
        [i, j] = [on(a), on(b)];
      return Math.max(...i) < Math.min(...j) || Math.max(...j) < Math.min(...i);
    }),
  );

test("no boat at a dock lies in another one or through the floor he walks on", () => {
  for (const d of docks) {
    const all = d.berths.map(({ kind, at }) => corners(at, boatRow[kind].long, boatRow[kind].wide));
    all.forEach((a, k) => {
      for (const b of all.slice(k + 1)) assert.ok(!touch(a, b), `${d.name} ${k}`);
      for (const [x, y] of a) assert.equal(dockAt(x, y), null, `${d.name} ${k}`);
    });
  }
});
test("from the floor of the dock he reaches every boat", () => {
  for (const d of docks)
    for (const { at, kind } of d.berths) {
      const u = (at.x - d.x) * d.dx + (at.y - d.y) * d.dy;
      assert.equal(dockAt(d.x + d.dx * u, d.y + d.dy * u), d);
      assert.ok(Math.hypot(d.x + d.dx * u - at.x, d.y + d.dy * u - at.y) < 6, kind);
    }
});
test("he rents what he can pay, and what is not for rent or too dear costs nothing because he just takes it", () => {
  assert.deepEqual([costs({ rent: 30 }, 200), costs({ rent: 30 }, 12), costs({ rent: null }, 200)], [30, 0, 0]);
});

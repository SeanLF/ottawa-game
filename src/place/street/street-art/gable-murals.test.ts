import assert from "node:assert/strict";
import { test } from "node:test";
import type { Style } from "../../../base/design/catalog.ts";
import { street } from "../../../base/design/facade-layout.ts";
import rows from "./gable-murals.json" with { type: "json" };
import { muralOn, type Picture, paintingOn } from "./gable-murals.ts";

const row = { rhythm: "repeat", picks: [{ part: "Bay", weight: 1, plants: 0 }] },
  styles = [{ bay: [3, 4], eave: 0.6, rows: { ground: row, middle: row, top: row } }] as unknown as Style[];
const pictures: Picture[] = [0.62, 0.88, 1.25].map((shape, k) => ({
    id: "heron",
    shape,
    at: [0.1 * k, 0.2, 0.1, 0.2],
  })),
  wall = { ax: 0, ay: 0, bx: 10, by: 0, from: 0, to: 12, base: 70, ground: 70, seed: 3, at: 0 };
test("a painted wall has no windows, any other wall has", () => {
  const bays = (plain: boolean) =>
    street(styles, { ...wall, plain }, () => false).filter((p) => p.part !== "Eave").length;
  assert.equal(bays(true), 0);
  assert.ok(bays(false) > 3);
});
test("a painting stays on its wall, above the ground, and is hardly stretched", () => {
  for (const [long, to] of [
    [6, 13],
    [10, 12],
    [14.5, 9],
    [8, 18],
  ]) {
    const m = muralOn({ ...wall, bx: long, to }, "heron", 70.4, pictures);
    assert.ok(m);
    const {
      at: [, , w, h],
      rect: [left, low, wide, high],
      z,
      tall,
    } = m;
    assert.ok(
      left > 0 && left + wide < long && z + low > 70.4 && low + high < tall && Math.abs(z + tall - (70 + to)) < 1e-9,
    );
    assert.ok(
      pictures.some((p) => {
        const stretch = ((w / p.at[2]) * p.shape) / (h / p.at[3]) / (wide / high);
        return stretch > 0.88 && stretch < 1.14;
      }),
      `${long} x ${to}`,
    );
  }
});
test("a wall is found again after a small shift, its neighbour is not taken for it", () => {
  const list: [number, number, string][] = [[5, 0, "heron"]];
  assert.equal(paintingOn({ ...wall, bx: 10.6 }, list), "heron");
  assert.equal(paintingOn({ ...wall, ax: 10, bx: 20 }, list), null);
});
test("the same painting does not come twice within sight", () => {
  rows.forEach(([x, y, id], k) => {
    for (const [a, b, other] of rows.slice(k + 1))
      assert.ok(
        id !== other || Math.hypot(Number(a) - Number(x), Number(b) - Number(y)) > 200,
        `${id} at ${x},${y} and ${a},${b}`,
      );
  });
});

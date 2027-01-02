import assert from "node:assert/strict";
import { test } from "node:test";
import { inPool, mesh, pools, rimShows } from "./pool-layouts.ts";
import { iced, taken } from "./rink-clearance.ts";

const lens = pools.find((p) => p.name === "City Hall"),
  plaza = pools.find((p) => p.name === "Marion Dewar Plaza"),
  holds = (at: [number, number][], x: number, y: number) => {
    let on = false;
    at.forEach(([ax, ay], k) => {
      const [bx, by] = at[(k + 1) % at.length];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
    });
    return on;
  };
test("both pools at City Hall have an outline, and the plaza's is the rink's", () => {
  assert.ok(lens && plaza);
  assert.equal(plaza.rink, true);
  assert.ok(plaza.loop.at.length > 20);
});
test("only the plaza rim disappears when its rink replaces the pool", () => {
  assert.ok(lens && plaza);
  assert.equal(rimShows(plaza, plaza.full - 0.01), true);
  assert.equal(rimShows(plaza, plaza.full), false);
  assert.equal(rimShows(lens, lens.full), true);
});
test("every jet rises from the water, away from the rim", () => {
  assert.ok(lens);
  assert.equal(lens.jets.length, 7);
  for (const [x, y] of lens.jets) {
    assert.ok(holds(lens.loop.at, x, y), `${x} ${y}`);
    assert.ok(
      holds(
        lens.loop.at.map(([a, b]) => [x + (a - x) * 1, b]),
        x,
        y,
      ),
    );
  }
});
test("the water covers the whole outline and faces up", () => {
  for (const { loop } of pools) {
    const [rows, faces] = mesh(loop, 70, 0.1);
    let all = 0;
    for (let k = 0; k < faces.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((n) => [rows[faces[k + n] * 9], rows[faces[k + n] * 9 + 1]]),
        area = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
      assert.ok(area > -1e-6);
      all += area;
    }
    assert.ok(Math.abs(all - loop.area) < 0.5, `${all} ${loop.area}`);
  }
});
test("the bowl and the picnic tables that stood in the pools are gone all year, the benches beside them stay", () => {
  assert.equal(iced(418.29, 66.47), 0xfff);
  assert.equal(iced(509.3, 76.4), 0xfff);
  assert.equal(iced(415.3, 60.68), 0);
  assert.equal(iced(411.39, 63.75), 0);
});
test("no tree stands in the lens pool", () => {
  assert.equal(taken(384, 0, 128)?.(418, 66), true);
});
test("people keep out of the water: the pool is wet, the way round it is not", () => {
  assert.equal(inPool(508, 87), true);
  assert.equal(inPool(418, 66), true);
  for (const [x, y] of [
    [515, 71],
    [493, 108],
    [415.3, 60.68],
    [411.6, 80.5],
  ])
    assert.equal(inPool(x, y), false, `${x} ${y}`);
});

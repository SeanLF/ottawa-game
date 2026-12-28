import assert from "node:assert/strict";
import test from "node:test";
import { statues } from "./statues.ts";

const size = (g: ReturnType<(typeof statues)["statue_man"]>) => {
  g.computeBoundingBox();
  const b = g.boundingBox;
  assert.ok(b);
  return {
    low: b.min.y,
    high: b.max.y,
    wide: b.max.x - b.min.x,
    deep: b.max.z - b.min.z,
    tris: (g.index?.count ?? 0) / 3,
  };
};
test("each generic figure is a person on the same plinth, near and far", () => {
  for (const [name, make] of Object.entries(statues)) {
    const near = size(make(true)),
      far = size(make(false)),
      bust = name === "bust_chest";
    assert.ok(Math.abs(near.low) < 1e-6 && Math.abs(far.low) < 1e-6, name);
    assert.ok(Math.abs(near.high - (bust ? 2.08 : 2.8)) < 0.01, `${name} ${near.high}`);
    assert.ok(Math.abs(far.high - near.high) < 0.01, name);
    assert.ok(Math.abs(near.tris - 1550) < 80, `${name} ${near.tris}`);
    assert.ok(far.tris > 250 && far.tris < 420, `${name} ${far.tris}`);
    assert.ok(near.wide > 0.5 && near.deep > 0.3, name);
  }
});

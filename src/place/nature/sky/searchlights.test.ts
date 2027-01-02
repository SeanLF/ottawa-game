import assert from "node:assert/strict";
import { test } from "node:test";
import { closest, facing } from "./searchlights.ts";

const lamp = (x: number) => ({ x, y: 2, z: 0, phase: 0 });
test("the lamps nearest to him light the street when there are more vehicles than lamps", () => {
  assert.deepEqual(
    closest([lamp(90), lamp(5), lamp(-20)], 0, 0, 2).map((l) => l.x),
    [5, -20],
  );
  assert.equal(closest([lamp(1)], 0, 0, 4).length, 1);
});
test("a beacon turns all the way round and two side by side do not turn as one", () => {
  const seen = Array.from({ length: 8 }, (_, k) => facing((k * Math.PI * 2) / 4.2 / 8, 0));
  assert.ok(seen.some(([x]) => x < -0.9) && seen.some(([, z]) => z > 0.9) && seen.some(([, z]) => z < -0.9));
  assert.notDeepEqual(facing(1, 0), facing(1, 2.4));
});

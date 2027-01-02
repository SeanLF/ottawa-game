import assert from "node:assert/strict";
import { test } from "node:test";
import events from "../events.json" with { type: "json" };
import laid from "../layout-type.json" with { type: "json" };
import { CARVER, swung } from "./carver-motion.ts";
import { carvings } from "./carving-designs.ts";
import { whole } from "./distance-shapes.ts";
import { isCarved, plinthOf } from "./snow-plinths.ts";

const named = (events as { pieces: { model?: string }[] }[])
  .flatMap((e) => e.pieces)
  .flatMap(({ model }) => (model && isCarved(model) ? [model.slice(7)] : []));
test("every carving that is asked for can be cut, and each stands in the park only once", () => {
  for (const name of named) assert.ok(Object.hasOwn(carvings, name), name);
  assert.equal(new Set(named).size, named.length);
  assert.deepEqual(
    laid["park-ice"].pieces
      .map(([model]) => String(model))
      .filter(isCarved)
      .map((m) => m.slice(7))
      .sort(),
    [...named].sort(),
  );
});
test("no carving reaches over the edge of its snow at the foot, and all but the gate have a block", () => {
  for (const [name, { parts }] of Object.entries(carvings)) {
    const block = plinthOf(`carved_${name}`);
    if (name === "gate") {
      assert.equal(block, null);
      continue;
    }
    assert.ok(block, name);
    const skin = whole(parts()),
      [wide, deep] = [block[0] / 2 + 0.2, block[1] / 2 + 0.2];
    for (let k = -20; k <= 20; k += 1)
      for (const s of [-1, 1]) {
        assert.ok(skin(s * wide, 0.08, (k / 20) * deep) > 0, `${name} at its side`);
        assert.ok(skin((k / 20) * wide, 0.08, s * deep) > 0, `${name} at its front or back`);
      }
  }
});
test("the carver strikes three times in a round and then looks at the work", () => {
  const at = Array.from({ length: CARVER.frames }, (_, k) => swung(k / CARVER.frames)),
    strikes = at.filter((v, k) => k > 0 && v < 0.5 && at[k - 1] >= 0.5);
  assert.equal(strikes.length, 3);
  assert.ok(Math.max(...at.slice(CARVER.frames * 0.75)) < 0.4);
});

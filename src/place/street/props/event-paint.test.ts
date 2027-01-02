import assert from "node:assert/strict";
import test from "node:test";
import { pieceOf, variantsOf } from "../../../base/design/festival.ts";
import { maskOf, paintOf, paints } from "./event-paint.ts";
import { shown } from "./event-prop-shapes.ts";
import { LEVELS } from "./prop-rows.ts";

for (const family of ["tulips", "stage"] as const) {
  for (const level of LEVELS) {
    test(`${family} ${level} shares red geometry and changes only the intended colours`, () => {
      const redName = `${family}_red` as const;
      const red = shown[redName](level);
      for (const variant of variantsOf(family)) {
        const name = `${family}_${variant}` as keyof typeof shown;
        assert.equal(pieceOf(name)?.shape, redName);
        assert.ok(paintOf(name) > 0);
        const other = shown[name](level);
        assert.deepEqual(other.at, red.at);
        assert.deepEqual(other.up, red.up);
        assert.deepEqual(other.index, red.index);
        let painted = 0;
        for (let k = 0; k < red.tone.length; k += 4) {
          const [r, g, b, a] = red.tone.slice(k, k + 4);
          const [part, shade] = maskOf(redName, r, g, Math.round(a * 10));
          const rgb = part ? paints[paintOf(name)][part - 1].map((v) => v * shade) : [r, g, b];
          if (part) painted += 1;
          rgb.forEach((value, channel) => assert.ok(Math.abs(value - other.tone[k + channel]) < 1e-9));
          assert.equal(a, other.tone[k + 3]);
        }
        assert.ok(painted > 0);
      }
    });
  }
}

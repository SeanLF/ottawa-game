import assert from "node:assert/strict";
import { test } from "node:test";
import { clips, cuts, GAP } from "./clips.ts";
import { echoes, starts } from "./gun-sounds.ts";

test("a recording starts where it is first loud, whatever silence the decoder put in front", () => {
  const rate = 1000,
    wave = new Float32Array(1000);
  for (const late of [0, 25]) {
    wave.fill(0);
    wave[200 + late] = 0.9;
    assert.ok(Math.abs(starts(wave, rate, 0.19, 0.3) - (0.196 + late / 1000)) < 0.002, `${late}`);
  }
  assert.equal(starts(new Float32Array(1000), rate, 0.19, 0.3), 0.19);
});
test("the pieces of a file follow each other without meeting", () => {
  for (const list of Object.values(clips)) {
    const all = Object.values(cuts(list))
      .flat()
      .sort((a, b) => a[0] - b[0]);
    assert.equal(all.length, list.length);
    all.forEach(([from], k) => {
      if (k) assert.ok(from >= all[k - 1][0] + all[k - 1][1] + GAP - 1e-9);
    });
  }
});
test("every weapon can be heard firing, loading and being empty", () => {
  for (const [name, list] of Object.entries(clips))
    for (const is of ["shot", "in", "slide", "empty"])
      assert.ok(
        list.some((c) => c.is === is),
        `${name} ${is}`,
      );
});
test("a narrow street answers from both sides, an open field does not", () => {
  const street = echoes((_, y) => Math.abs(y) > 8, 0, 0, 0);
  assert.deepEqual(
    street.map(({ far, left }) => [far, Math.sign(left)]),
    [
      [9, 1],
      [9, -1],
    ],
  );
  assert.deepEqual(
    echoes(() => false, 0, 0, 0),
    [],
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import table from "./cue-priority.json" with { type: "json" };
import { best, heardNow, type Moment, nearest, rowOf } from "./cue-priority.ts";
import { gives } from "./voice-limit.ts";

test("of what happens in one breath the arrest is heard, not the smaller news", () => {
  assert.equal(best(["leaf", "arrested", "small"]), "arrested");
  assert.equal(best(["leaf lost", "leaf"]), "leaf");
  assert.equal(best([]), null);
});
test("the volume never covers what the game tells him", () => {
  const busy = { rank: rowOf("small").rank, until: 10 };
  assert.equal(heardNow(busy, rowOf("choose").rank, 9), false);
  assert.equal(heardNow(busy, rowOf("arrested").rank, 9), true);
  assert.equal(heardNow(busy, rowOf("choose").rank, 10), true);
});
test("no note is bent so far that the wood no longer sounds like itself", () => {
  for (const [name, { notes }] of Object.entries(table.moments))
    for (const [instrument, pitch] of notes)
      assert.ok(
        Math.abs(12 * Math.log2(nearest(String(instrument), Number(pitch)).rate)) <= (instrument === "wood" ? 5 : 12),
        `${name} ${instrument} ${pitch}`,
      );
});
test("a larger achievement holds longer and counts more", () => {
  const sizes: Moment[] = ["small", "large", "rare"];
  for (let k = 1; k < 3; k += 1) {
    assert.ok(rowOf(sizes[k]).rank > rowOf(sizes[k - 1]).rank);
    assert.ok(rowOf(sizes[k]).holds > rowOf(sizes[k - 1]).holds);
  }
});
test("when all voices are taken only a clearly louder one gets in, and the quietest goes", () => {
  const end = (): void => {},
    two = [
      { loud: 0.2, until: 9, end },
      { loud: 0.05, until: 9, end },
    ];
  assert.equal(gives(two, 0.01, 3), null);
  assert.equal(gives(two, 0.06, 2), false);
  assert.equal(gives(two, 0.1, 2), two[1]);
});

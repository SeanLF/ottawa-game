import assert from "node:assert/strict";
import { test } from "node:test";
import { controlSets, resolve } from "../controls/resolve.ts";
import sets from "../controls/sets.json" with { type: "json" };
import { end, learn, none, open, partsOf, shut, stand, steps, tell, type Told, type Who } from "./guide.ts";

const everyone: Who[] = ["mouse", "touch", "pad"];
test("doing the thing moves the guide on, less than enough does not", () => {
  assert.equal(stand([], "mouse").at, "look");
  assert.equal(stand(learn([], { ...none(), turned: 0.2 }), "mouse").at, "look");
  assert.equal(stand(learn([], { ...none(), turned: 0.6 }), "mouse").at, "walk");
});
test("what was done early is not asked for later", () => {
  const known = learn(learn([], { ...none(), swaps: 1 }), { ...none(), swaps: 1, turned: 1, walked: 9, trips: 1, climbed: 99 });
  assert.equal(stand(known, "mouse").at, "world");
});
test("another device keeps the step and what was learnt, and leaves out what it cannot do", () => {
  assert.equal(stand(["look"], "mouse").at, "walk");
  assert.equal(stand(["look"], "pad").at, "walk");
  assert.equal(stand(["look", "walk"], "pad").at, "fly");
  assert.equal(stand(["look"], "touch").at, "go");
});
test("each device gets three to seven steps and an end", () => {
  for (const who of everyone) {
    const { dots } = stand([], who);
    assert.ok(dots.length >= 3 && dots.length <= 7, who);
    assert.deepEqual(stand(steps.map((s) => s.id), who), { at: null, dots: "1".repeat(dots.length) });
  }
});
test("every key a line names has a button on that device", () => {
  const all = controlSets.parse(sets), known = [...resolve(all, "base"), ...resolve(all, "base", ["sheet"]), ...resolve(all, "base", ["world"])];
  for (const says of [...steps.map((s) => s.says), open, shut, end]) for (const [who, line] of Object.entries(says)) for (const { kind, name } of partsOf(line)) if (kind === "action")
    assert.ok(who !== "touch" && known.some((c) => c.action === name && (who === "pad" ? c.gamepad : c.keyboard).length), `${name} for ${who}`);
});
test("a device is named when it changes, once a minute at most, and never while typing", () => {
  let told: Told = { last: "mouse", when: {} }, says = false;
  const use = (device: string, at: number, typing = false) => { [told, says] = tell(told, device, at, typing); return says; };
  assert.equal(use("mouse", 0), false);
  assert.equal(use("xbox", 1000), true);
  assert.equal(use("xbox", 2000), false);
  assert.equal(use("mouse", 3000), true);
  assert.equal(use("xbox", 4000), false);
  assert.equal(use("mouse", 70_000, true), false);
  assert.equal(use("xbox", 71_000), true);
});

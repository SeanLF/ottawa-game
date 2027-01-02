import assert from "node:assert/strict";
import { test } from "node:test";
import { controlSets, resolve } from "../../base/controls/bindings.ts";
import raw from "../../base/controls/sets.json" with { type: "json" };
import { boardOf, codeOf } from "./keycaps.ts";

const sets = controlSets.parse(raw),
  walking = resolve(sets, "base"),
  map = resolve(sets, "base", ["map"]).filter((c) => sets.map.controls.some((m) => m.action === c.action)),
  keys = boardOf(walking, map)
    .flat()
    .flatMap((p) => p.keys);

test("every key that does something is on the board and lit, and no key stands there twice", () => {
  for (const c of [...walking, ...map])
    for (const key of c.keyboard) assert.ok(keys.find((k) => k.code === codeOf(key))?.told, `${c.action} on ${key}`);
  assert.equal(new Set(keys.map((k) => k.code)).size, keys.length);
});
test("what stands in the list of controls has a word that fits on its key", () => {
  for (const c of walking.filter((one) => !one.hidden && one.is !== "stick" && one.keyboard.some((k) => k !== "?"))) {
    const word = keys.find((k) => k.code === codeOf(c.keyboard[0]))?.told?.word.join(", ") ?? "";
    assert.ok(word && word.length <= 20, `${c.action}: "${word}"`);
  }
});
test("a key with two meanings names both", () =>
  assert.deepEqual(keys.find((k) => k.code === "Space")?.told, {
    word: ["Hop", "hold to go up"],
    says: ["Hop", "Go up"],
  }));

import assert from "node:assert/strict";
import { test } from "node:test";
import type { Family } from "../contracts/controls.ts";
import { conflicts, controlSets, resolve } from "./bindings.ts";
import { fitted } from "./gamepad-button-mapping.ts";
import { glyphs, keyOn } from "./gamepad-types.ts";
import raw from "./sets.json" with { type: "json" };

const sets = controlSets.parse(raw),
  of = (family: Family, layers: string[], own = {}) => fitted(resolve(sets, "base", layers), family, layers, own);
const said = (family: Family, layers: string[], action: string): string | undefined => {
  const k = keyOn(family, of(family, layers).find((c) => c.action === action)?.gamepad);
  return k && glyphs[family][k]?.[1];
};
test("in a menu every maker's own button says yes and goes back", () => {
  for (const [family, yes, back] of [
    ["xbox", "A", "B"],
    ["nintendo", "A", "B"],
    ["playstation", "Cross", "Circle"],
    ["plain", "A", "B"],
  ] as const) {
    for (const layers of [["sheet"], ["map", "sheet"]])
      assert.deepEqual(
        [said(family, layers, "pick"), said(family, layers, "close")],
        [yes, back],
        `${family} ${layers}`,
      );
    assert.deepEqual(
      [said(family, ["map"], "choose"), said(family, ["map"], "close"), said(family, ["wheel"], "unwheel")],
      [yes, back, back],
      family,
    );
  }
});
test("in the street a Nintendo controller hops at the bottom, like every other", () =>
  assert.deepEqual([said("nintendo", [], "jump"), said("xbox", [], "jump")], ["B", "A"]));
test("no layer gets two actions on one button", () => {
  for (const l of Object.keys(sets)) if (l !== "base") assert.deepEqual(conflicts(of("nintendo", [l])), [], l);
});
test("a button that he chose himself stays", () =>
  assert.deepEqual(of("nintendo", ["sheet"], { pick: {} }).find((c) => c.action === "pick")?.gamepad, [
    "Gamepad_FaceButton_Bottom",
  ]));

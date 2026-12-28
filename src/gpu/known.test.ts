import assert from "node:assert/strict";
import { test } from "node:test";
import names from "../design/parts.json" with { type: "json" };
import { kindOf } from "./kinds.ts";
import { knownOf } from "./known.ts";

const APART = new Set(["glass_window", "glass_clear", "glow", "room", "sign", "paper", "goods", "leaf", "soil"]);
test("every material a landmark uses has a look, so none is drawn as flat colour", () => {
  const all = new Set((Object.values(names) as string[][]).flat().filter((name) => !APART.has(name)));
  assert.deepEqual(
    [...all].filter((name) => !knownOf(name)),
    [],
  );
  for (const key of all)
    assert.equal(kindOf({ key, type: "MeshStandardMaterial", has: (a) => a === "color" }), "piece", key);
});
test("a name finds its own look before a wider one", () => {
  const set = (key: string) => {
    const row = knownOf(key);
    return row?.as === "coat" ? row.set : row?.as;
  };
  assert.deepEqual(["cut_stone", "sandstone_rough", "granite", "painted_wood", "copper_green"].map(set), [
    "ashlar",
    "rubble",
    "asphalt",
    "boards",
    "sheet",
  ]);
});

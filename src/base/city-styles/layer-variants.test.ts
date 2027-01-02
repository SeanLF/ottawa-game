import assert from "node:assert/strict";
import { test } from "node:test";
import { STYLES } from "../contracts/city.ts";
import { blend } from "../drawing/wave.ts";
import { CITIES } from "./city.ts";
import { type At, LAYERS, type Layer, setAt } from "./layer-variants.ts";

const quiet: At = { style: "today", wave: { x: 0, y: 0, z: 0, w: 1 }, front: { x: 0, y: 0, z: 0, w: 0 } };

test("every city names every layer", () => {
  for (const id of STYLES) {
    assert.deepEqual(Object.keys(CITIES[id].sets), [...LAYERS], id);
    for (const layer of LAYERS) assert.ok(["today", "own", "none"].includes(CITIES[id].sets[layer]), `${id} ${layer}`);
  }
});

test("a point has exactly one answer in the middle of a change", () => {
  const oldFront: At = { ...quiet, style: "old", front: { x: 0, y: 0, z: 100, w: 1 }, old: [false, true] };
  const solar: At = { ...quiet, style: "solarpunk", wave: { x: 0, y: 0, z: 100, w: 1 } };
  const half = 100 - blend / 2;
  for (const layer of LAYERS) {
    const oldHere = setAt(layer, 0, 99, oldFront),
      oldOut = setAt(layer, 0, 101, oldFront),
      oldMid = setAt(layer, 0, 100, oldFront);
    assert.ok(oldMid === oldHere || oldMid === oldOut, layer);
    assert.ok([oldHere, oldOut, oldMid].includes("old") || [oldHere, oldOut, oldMid].includes("today"), layer);
    const solarHere = setAt(layer, 0, half - 0.25, solar),
      solarOut = setAt(layer, 0, half + 0.25, solar),
      solarMid = setAt(layer, 0, half, solar);
    assert.ok(solarMid === solarHere || solarMid === solarOut, layer);
    assert.ok(
      [solarHere, solarOut, solarMid].includes("solarpunk") || [solarHere, solarOut, solarMid].includes("today"),
      layer,
    );
  }
  assert.deepEqual(
    [
      setAt("lanes" as Layer, 0, 99, oldFront),
      setAt("lanes" as Layer, 0, 101, oldFront),
      setAt("lanes" as Layer, 0, 100, oldFront),
    ],
    ["none", "today", "none"],
  );
  assert.deepEqual(
    [
      setAt("lanes" as Layer, 0, half - 0.25, solar),
      setAt("lanes" as Layer, 0, half + 0.25, solar),
      setAt("lanes" as Layer, 0, half, solar),
    ],
    ["none", "today", "today"],
  );
});

test("a layer that does not exist is a type error", () => {
  assert.equal(
    // @ts-expect-error
    setAt("smoke", 0, 0, quiet),
    undefined,
  );
});

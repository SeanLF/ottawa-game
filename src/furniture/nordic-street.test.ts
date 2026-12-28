import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FRONTS } from "./signals.ts";
import { street } from "./nordic-street.ts";

const kinds = JSON.parse(readFileSync(new URL("../../builder/kinds.json", import.meta.url), "utf8")) as {
  name: string;
  looks: { parts: [string][] }[];
}[];
const named = new Set(kinds.flatMap((kind) => kind.looks.flatMap((look) => look.parts.map(([shape]) => shape))));
const replaced = ["lamp_town", "lamp_globes", "bench_back", "bench_block", "bin_slats", "shelter_town", "stop_flag"];
test("every replaced shape is one kind of the city, and each new shape has a maker", () => {
  const as = FRONTS.nordic.as;
  for (const old of replaced) {
    assert.ok(named.has(old), old);
    assert.ok(as[old], old);
    assert.ok(street[as[old] as keyof typeof street], old);
  }
});
test("every new shape stands on the ground and stays inside the triangle limits", () => {
  for (const [name, make] of Object.entries(street)) {
    for (const [fine, most] of [
      [true, 2500],
      [false, 300],
    ] as const) {
      const g = make(fine);
      g.computeBoundingBox();
      assert.ok(g.boundingBox, name);
      assert.ok(Math.abs(g.boundingBox.min.y) < 0.02, `${name} ${fine} ${g.boundingBox.min.y}`);
      const triangles = (g.index?.count ?? g.getAttribute("position").count) / 3;
      assert.ok(triangles <= most, `${name} ${fine} ${triangles}`);
      assert.ok(triangles > 0, name);
    }
  }
});
test("the lamps carry glass that glows at night", () => {
  for (const name of ["nordic_lamp_market_one", "nordic_lamp_market"] as const) {
    const g = street[name](true),
      dye = g.getAttribute("dye");
    let glowing = false;
    for (let k = 0; k < dye.count; k += 1) if (Math.floor((dye.getW(k) * 255) / 16 + 0.02) === 6) glowing = true;
    assert.ok(glowing, name);
  }
});

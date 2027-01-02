import assert from "node:assert/strict";
import { test } from "node:test";
import guns from "../zombies/guns.json" with { type: "json" };
import { marker } from "./marker-models.ts";

test("nothing of the marker stands in the sight line while he aims", () => {
  const eye = -guns.marker.sight[1],
    p = marker().getAttribute("position");
  for (let k = 0; k < p.count; k += 1)
    assert.ok(
      p.getY(k) < eye - 0.01 || Math.abs(p.getX(k)) > 0.03,
      `${p.getX(k)} ${p.getY(k)} ${p.getZ(k)} is in the way`,
    );
});

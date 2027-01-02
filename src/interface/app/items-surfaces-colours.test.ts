import assert from "node:assert/strict";
import { test } from "node:test";
import looks from "../../base/contracts/material-looks.json" with { type: "json" };
import { colourOf, takesColour } from "./items-surfaces-colours.ts";

test("plain white materials get a colour from city rows, and missing ones are grey", () => {
  for (const key of ["nordic brick", "nordic render", "nordic boards", "nordic paint", "housewall", "furniture"]) {
    const { colour, missing } = colourOf(key);
    assert.match(colour, /^#[0-9a-f]{6}$/i, key);
    assert.equal(missing, false, key);
  }
  assert.deepEqual(colourOf("nordic glass"), colourOf("nordic glass"));
  assert.equal(colourOf("inside", "paint").missing, true);
  assert.equal(colourOf("inside", "paint").colour, "#808080");
  assert.ok(Object.keys(looks).some((key) => takesColour((looks as Record<string, { kind: string }>)[key].kind)));
});

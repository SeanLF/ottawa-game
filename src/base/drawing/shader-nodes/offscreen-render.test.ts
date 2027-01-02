import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import owed from "./offscreen-render.json" with { type: "json" };

const PASSES = /\brenderer\.(render|setRenderTarget|copyFramebufferToTexture)\(/,
  OWN = /new (THREE\.)?WebG(L|PU)Renderer\(/;
test("the game draws into a picture through `into`, because the renderer it is handed skips every draw", () => {
  const found = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !/^(place\/rendering|checks)\/|\.test\.ts$|bake\.ts$/.test(file))
    .filter((file) => {
      const text = readFileSync(`src/${file}`, "utf8");
      return PASSES.test(text) && !OWN.test(text);
    })
    .sort();
  assert.deepEqual(found, owed.still);
});

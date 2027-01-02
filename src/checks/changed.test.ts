import assert from "node:assert/strict";
import { test } from "node:test";
import { hides } from "./changed.ts";

test("imports show a change of code, json or a page of text, and nothing else", () => {
  assert.ok(
    !hides([
      ["M", "src/base/core/body-collision.ts"],
      ["A", "src/place/buildings/interiors/washrooms.json"],
      ["M", "CREDITS.md"],
    ]),
  );
  for (const path of [
    "package.json",
    "pnpm-lock.yaml",
    "tsconfig.json",
    "patches/three.patch",
    "src/place/rendering/scans/a.webp",
    "builder/kinds.json",
  ])
    assert.ok(hides([["M", path]]), path);
});
test("a file that is gone hides who needed it", () => {
  assert.ok(hides([["D", "src/base/core/body-collision.ts"]]));
});

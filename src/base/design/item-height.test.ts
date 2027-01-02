import assert from "node:assert/strict";
import { test } from "node:test";
import { kindTop } from "./item-height.ts";
import type { Kind } from "./item-kind.ts";

test("the top uses the highest variant and applies the part's lift and kind's scale once", () => {
  const kind: Pick<Kind, "size" | "looks"> = {
    size: [0.6, 2],
    looks: [{ parts: [["seat"]] }, { parts: [["roof", 0, 0, 2]] }],
  };
  assert.equal(
    kindTop(kind, (name) => (name === "seat" ? 0.8 : 0.2)),
    4.4,
  );
});

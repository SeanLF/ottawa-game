import assert from "node:assert/strict";
import { test } from "node:test";
import { admires } from "./onlooker-rules.ts";

test("some who are near wave or take a picture, most walk on, and nobody far off sees it", () => {
  const all = Array.from({ length: 2048 }, (_, k) => admires(k + 0.5, 6)),
    share = (does: string | null) => all.filter((a) => a === does).length / all.length;
  assert.ok(share("greets") > 0.1 && share("films") > 0.1 && share(null) > 0.5);
  assert.equal(admires(3.5, 40), null);
});

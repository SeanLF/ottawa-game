import assert from "node:assert/strict";
import { test } from "node:test";
import { flat, thrown, tumbles } from "./tumble.ts";

test("whoever is thrown lies down, stays a moment, and is back on his feet within four seconds", () => {
  const f = thrown(9, 0), S = 1 / 60, seen: number[] = [];
  let t = 0;
  while (tumbles(f, t < 0.5, S)) { t += S; seen.push(flat(f)); assert.ok(t < 4, "he never gets up"); }
  assert.ok(Math.max(...seen) === 1 && seen[seen.length - 1] < 0.05 && t > 1.8, `${t} s`);
  assert.ok(Math.hypot(f.vx, f.vy) < 0.1);
  assert.equal(flat(null), 0);
});

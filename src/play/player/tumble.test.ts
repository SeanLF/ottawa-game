import assert from "node:assert/strict";
import { test } from "node:test";
import { flat, gets, rises, since, thrown, tumbles } from "./tumble.ts";

test("whoever is thrown lies down, stays a moment, and is back on his feet within four seconds", () => {
  const f = thrown(9, 0),
    S = 1 / 60,
    seen: number[] = [];
  let t = 0;
  while (tumbles(f, t < 0.5, S)) {
    t += S;
    seen.push(flat(f));
    assert.ok(t < 4, "he never gets up");
  }
  assert.ok(Math.max(...seen) === 1 && seen[seen.length - 1] < 0.05 && t > 1.8, `${t} s`);
  assert.ok(Math.hypot(f.vx, f.vy) < 0.1);
  assert.equal(flat(null), 0);
});
test("he takes as long to get up as his way of doing it needs, and has not begun while he lies there", () => {
  const f = thrown(3, 0, Infinity),
    S = 1 / 60;
  for (let k = 0; k < 600; k += 1) assert.ok(tumbles(f, k < 20, S));
  assert.deepEqual([since(f), gets(f), flat(f)], [null, 0, 1]);
  rises(f);
  assert.equal(since(f), 0);
  f.rises = 3;
  let k = 0,
    last = 0;
  while (tumbles(f, false, S)) {
    k += 1;
    assert.ok(gets(f) >= last);
    last = gets(f);
  }
  assert.ok(Math.abs(k * S - 3) < 0.05 && last > 0.99, `${k * S}`);
});
test("a car leaves him slower than a stumble", () => {
  assert.ok(thrown(9, 2).hard && !thrown(3, 1).hard);
});

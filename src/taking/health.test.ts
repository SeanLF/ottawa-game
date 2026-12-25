import assert from "node:assert/strict";
import { test } from "node:test";
import { harm, health, healed, hearts, odds, struck, WHOLE, where } from "./health.ts";

const { him, mountie, full, rests, heals } = health, hits = (blow: number) => { let life = WHOLE, n = 0; while (life.left > 0) { life = struck(life, blow, 0); n += 1; } return n; };
test("he stands about five shots and two to the head, a Mountie three and one to the head", () => {
  assert.deepEqual([hits(him.chest), hits(him.head), hits(mountie.chest), hits(mountie.head)], [5, 2, 3, 1]);
});
test("he gets well by himself, but only after a while out of fire, and then the bar is full again", () => {
  const hurt = struck(WHOLE, him.chest, 10);
  assert.equal(healed(hurt, 10 + rests - 0.1, 1), hurt);
  assert.equal(healed(hurt, 10 + rests, 0.5).left, full - him.chest + heals / 2);
  assert.equal(healed(hurt, 60, 60).left, full);
  assert.deepEqual([hearts(WHOLE), hearts(hurt), hearts(struck(hurt, full, 11))], [null, [Math.ceil((full - him.chest) / full * 100), 100], [0, 100]]);
});
test("near and still he is hit more often than far away or fast, and never surely", () => {
  assert.ok(odds(5, 0) > odds(24, 0) && odds(5, 0) > odds(5, 12) && odds(1, 0) < 0.75 && odds(500, 30) > 0);
  assert.deepEqual([where(0), where(0.99), where(0.6)], ["head", "leg", "chest"]);
});
test("a hop off a wall costs nothing, a roof of three floors hurts, and ten floors are too many", () => {
  const from = (metres: number) => harm("landing", Math.sqrt(2 * 9.81 * metres));
  assert.equal(from(3), 0);
  assert.ok(from(10) > 25 && from(10) < full && from(30) >= full, String([from(10), from(30)]));
  assert.ok(harm("crash", 7) === 0 && harm("crash", 16) > 20 && harm("crash", 32) * health.shield < full);
});

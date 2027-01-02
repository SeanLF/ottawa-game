import assert from "node:assert/strict";
import { test } from "node:test";
import { ate, harm, healed, health, hearts, nipped, odds, struck, WHOLE, where } from "./health.ts";

const { him, mountie, full, rests, heals } = health,
  hits = (blow: number) => {
    let life = WHOLE,
      n = 0;
    while (life.left > 0) {
      life = struck(life, blow, 0);
      n += 1;
    }
    return n;
  };
test("he stands about five shots and two to the head, a Mountie three and one to the head", () => {
  assert.deepEqual([hits(him.chest), hits(him.head), hits(mountie.chest), hits(mountie.head)], [5, 2, 3, 1]);
});
test("he gets well by himself, but only after a while out of fire, and then the bar is full again", () => {
  const hurt = struck(WHOLE, him.chest, 10);
  assert.equal(healed(hurt, 10 + rests - 0.1, 1), hurt);
  assert.equal(healed(hurt, 10 + rests, 0.5).left, full - him.chest + heals / 2);
  assert.equal(healed(hurt, 60, 60).left, full);
  assert.deepEqual(
    [hearts(WHOLE), hearts(hurt), hearts(struck(hurt, full, 11))],
    [null, [Math.ceil(((full - him.chest) / full) * 100), 100], [0, 100]],
  );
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
test("a meal helps at once with what he lacks, and the rest waits until he is hurt", () => {
  const hurt = struck(WHOLE, 30, 0),
    well = ate(hurt, 50);
  assert.deepEqual([well.left, well.fed], [full, 20]);
  const again = struck(well, 40, 1),
    soon = healed(again, 1.1, 0.1);
  assert.ok(soon.left > again.left, "it does not wait like his own healing");
  let life = again;
  for (let t = 1; t < 3; t += 0.1) life = healed(life, t, 0.1);
  assert.deepEqual([Math.round(life.left), Math.round(life.fed)], [full - 20, 0]);
  assert.equal(ate(WHOLE, 1000).fed, full);
  assert.equal(healed(struck(ate(WHOLE, 50), full, 1), 1.1, 0.1).left, 0, "nobody eats his way back from the ground");
});
test("a goose hurts a little and never brings him down", () => {
  let life = nipped(WHOLE, 4, 0);
  assert.equal(life.left, full - 4);
  for (let k = 0; k < 60; k += 1) life = nipped(life, 4, k);
  assert.equal(life.left, health.nip);
  assert.equal(nipped({ ...WHOLE, left: 8 }, 4, 0).left, 8);
});

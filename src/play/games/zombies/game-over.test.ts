import assert from "node:assert/strict";
import { test } from "node:test";
import { rate } from "../slow-motion.ts";
import { type Best, better, ending, falls, minutes, reunites, waveOver } from "./game-over.ts";

const ages = Array.from({ length: 400 }, (_, k) => k / 100);
test("his fall starts from where he stands, ends near the ground and never goes through it", () => {
  assert.deepEqual([falls(0).high, falls(0).roll, falls(0).tilt], [1, 0, 0]);
  for (const t of ages) assert.ok(falls(t).high > 0.1 && falls(t).high <= 1);
  assert.ok(falls(3).high < 0.17);
});
test("the view never jumps while he falls", () => {
  for (const t of ages)
    for (const k of ["high", "roll", "tilt"] as const)
      assert.ok(Math.abs(falls(t + 0.01)[k] - falls(t)[k]) < 0.06, `${k} at ${t}`);
});
test("he can start again in less than three seconds, and not before he lies there", () => {
  assert.equal(falls(3).card, true);
  for (const t of ages) if (falls(t).card) assert.ok(falls(t).high < 0.25);
});
test("the round that got further is the better one, then the longer one, whichever came first", () => {
  const long: Best = { wave: 2, lasts: 90, hits: 2, run: 1 },
    many: Best = { wave: 2, lasts: 60, hits: 30, run: 9 },
    later: Best = { wave: 3, lasts: 50, hits: 1, run: 1 };
  assert.deepEqual(
    [
      better(null, many),
      better(many, long),
      better(long, many),
      better(long, later),
      better(later, long),
      better(long, { ...long, hits: 5 }),
    ],
    [many, long, long, later, later, { ...long, hits: 5 }],
  );
});
test("the card says what got him and what he put down, and names his best only when he did not beat it", () => {
  const now: Best = { wave: 4, lasts: 200, hits: 12, run: 6 },
    told = {
      now,
      held: 0,
      by: "A runner",
      saved: 3,
      downs: [
        { says: "Shufflers", value: 12 },
        { says: "Runners", value: 0 },
      ],
    };
  const worse = ending({ ...told, was: { ...now, wave: 5 } }),
    first = ending({ ...told, was: null });
  assert.equal(worse.title, "You got to wave 4");
  assert.deepEqual(
    worse.facts.map(({ says }) => says),
    ["Time", "Killed by", "Shufflers", "Best streak", "People saved", "Your best"],
  );
  assert.ok(!worse.note && first.note && !first.facts.some(({ says }) => says === "Your best"));
  assert.equal(ending({ ...told, now: { ...now, wave: 9 }, was: null, held: 7 }).title, "You held out all 7 waves");
});
test("a time reads as minutes and two digits of seconds", () => {
  assert.deepEqual([0, 9.9, 60, 754].map(minutes), ["0:00", "0:09", "1:00", "12:34"]);
});
test("a child gets the same parent back at the end only while both are here and the parent is no zombie", () => {
  const child = {},
    parent = {},
    other = {};
  assert.equal(
    reunites(parent, [child, parent], () => false),
    parent,
  );
  assert.equal(
    reunites(parent, [child, other], () => false),
    undefined,
  );
  assert.equal(
    reunites(parent, [child, parent], (one) => one === parent),
    undefined,
  );
  assert.equal(
    reunites(undefined, [child, parent], () => false),
    undefined,
  );
});
test("the clock never stands still or runs backwards, and always comes back to its own pace", () => {
  const own = { stops: 1, until: 2, share: 0.3 };
  for (const t of ages) {
    assert.ok(rate(t, own) > 0 && rate(t, own) <= 1);
  }
  assert.equal(rate(3, own), 1);
  assert.equal(rate(1.5, own), 0.3);
});
test("the line at the end of a wave says what he did, and nothing he did not", () => {
  assert.equal(waveOver(1, { downs: 6, heads: 2, saved: 1 }), "Wave 1 cleared: 6 kills, 2 headshots, 1 saved.");
  assert.equal(waveOver(3, { downs: 9, heads: 0, saved: 0 }), "Wave 3 cleared: 9 kills.");
  assert.equal(waveOver(2, { downs: 0, heads: 0, saved: 0 }), "Wave 2 cleared.");
});

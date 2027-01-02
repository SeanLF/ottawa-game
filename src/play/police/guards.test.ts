import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../../base/core/angle-wrap.ts";
import wardrobe from "../../life/people/wardrobe.json" with { type: "json" };
import { beat, manned, POSTS, table } from "./posts.ts";

const NOON = { month: 7, hour: 13, dream: false },
  at = (place: string, now = NOON) => POSTS.filter((p) => p.key.startsWith(place) && manned(p, now));
test("the Hill is heavily guarded today, and by two on foot in Solarpunk", () => {
  assert.ok(at("Parliament Hill").filter((p) => p.kind !== "car").length >= 11);
  assert.equal(at("Parliament Hill").filter((p) => p.kind === "car").length, 3);
  assert.deepEqual(
    at("Parliament Hill", { ...NOON, dream: true }).map((p) => p.dress),
    ["serge", "serge"],
  );
  assert.equal(POSTS.filter((p) => p.dream && !p.key.startsWith("Parliament Hill")).length, 0);
});
test("the sentries stand at the Tomb from April to October by day, in scarlet from June to August, the officer always", () => {
  const sentries = (month: number, hour: number) =>
    at("National War Memorial", { month, hour, dream: false })
      .map((p) => p.dress)
      .sort();
  for (const month of [6, 7, 8]) assert.deepEqual(sentries(month, 13), ["patrol", "scarlet", "scarlet"]);
  for (const month of [4, 5, 9, 10]) assert.deepEqual(sentries(month, 13), ["green", "green", "patrol"]);
  for (const [month, hour] of [
    [1, 13],
    [3, 13],
    [12, 13],
    [7, 20],
    [7, 7],
  ])
    assert.deepEqual(sentries(month, hour), ["patrol"]);
});
test("every dress exists for its bodies, and the sentries have bodies of their own", () => {
  const suits = wardrobe.suits as Record<string, { bodies: string[] }>,
    used = (sentry: boolean) =>
      Object.values(table.dress)
        .filter((d) => !!d.sentry === sentry)
        .flatMap((d) => d.bodies.map((b) => `${b}-${d.suit}`));
  for (const p of POSTS) assert.ok(p.kind === "car" ? table.cars[p.dress] : table.dress[p.dress], p.dress);
  assert.equal(
    new Set(Object.values(table.cars).map((c) => c.paint)).size,
    Object.keys(table.cars).length,
    "a livery is told by its paint",
  );
  for (const { bodies, suit } of Object.values(table.dress))
    for (const b of bodies) assert.ok(suits[suit].bodies.includes(b), `${b} ${suit}`);
  assert.equal(used(true).filter((id) => used(false).includes(id)).length, 0);
});
test("a guard who was away goes back to his post, turns, and then does not move", () => {
  const post = { x: 10, y: 0, face: 1, to: null },
    p = { x: 0, y: 0, face: 0 };
  for (let t = 0; t < 30; t += 0.1) {
    const { step } = beat(p, post, false, table.numbers);
    if (!step.to) continue;
    const way = Math.atan2(step.to[1], step.to[0]);
    p.face += Math.max(-0.28, Math.min(0.28, wrap(way - p.face)));
    p.x += Math.cos(p.face) * step.pace * 0.1;
    p.y += Math.sin(p.face) * step.pace * 0.1;
  }
  assert.ok(Math.hypot(p.x - 10, p.y) < 1 && Math.abs(p.face - 1) < 0.15);
  assert.deepEqual(beat(p, post, false, table.numbers).step, { act: "stand", pace: 0 });
});
test("a patrol goes to and fro", () => {
  const post = { x: 0, y: 0, face: 0, to: { x: 20, y: 0 } };
  assert.equal(beat({ x: 0.2, y: 0, face: 0 }, post, false, table.numbers).away, true);
  assert.deepEqual(beat({ x: 5, y: 0, face: 0 }, post, true, table.numbers).step.to, [15, 0]);
  assert.equal(beat({ x: 19.8, y: 0, face: 0 }, post, true, table.numbers).away, false);
});

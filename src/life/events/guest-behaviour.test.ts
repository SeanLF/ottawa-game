import assert from "node:assert/strict";
import { test } from "node:test";
import { FACEPAINT, WORN } from "../people/clothes.ts";
import { MOVES } from "./crowd-move-list.ts";
import { doing, lookOf, turned } from "./guest-behaviour.ts";

const many = Array.from({ length: 2000 }, (_, k) => k),
  share = (is: (seed: number) => boolean): number => many.filter(is).length / many.length,
  near = (a: number, b: number): void => {
    assert.ok(Math.abs(a - b) < 0.06, `${a} instead of ${b}`);
  };
test("guests of Canada Day come in red or white, some with a flag, and always in the same clothes", () => {
  near(
    share((k) => lookOf(k).flag),
    0.45,
  );
  assert.equal(new Set(many.map((k) => lookOf(k).wear[0])).size, 2);
  assert.ok(many.every((k) => lookOf(k).wear[0] >= 0 && (lookOf(k).wear[3] & WORN.boots) !== 0));
  near(
    share((k) => lookOf(k).wear[0] !== lookOf(k).wear[1]),
    0.6,
  );
  near(
    share((k) => (lookOf(k).wear[3] & FACEPAINT) !== 0),
    0.4,
  );
  assert.deepEqual(lookOf(7), lookOf(7));
});
test("when planes come everybody who stands looks up, some film it and some wave; whoever sits stays seated", () => {
  const does = (k: number): string => doing("stand", k, 100, true, 30);
  assert.ok(many.every((k) => ["looks-up", "phone", "waves"].includes(does(k))));
  near(
    share((k) => does(k) === "looks-up"),
    0.35,
  );
  assert.equal(doing("sit", 3, 100, true, 30), "sit");
});
test("not everybody sees the planes in the same second", () => {
  const up = share((k) => doing("hear", k, 100, false, 2) !== "hear");
  assert.ok(up > 0.3 && up < 0.7);
});
test("only who has a flag waves it, and nobody without end", () => {
  assert.ok(many.every((k) => doing("talk", k, 50, false, null) === "talk"));
  near(
    share((k) => doing("stand", k, 50, true, null) === "waves"),
    0.45,
  );
  for (const seed of [1, 2, 3])
    assert.ok(new Set(Array.from({ length: 40 }, (_, k) => doing("stand", seed, k * 7, true, null))).size === 2);
});
test("somebody turns the short way and not in one jump", () => {
  assert.ok(Math.abs(turned(3, -3, 0.05) - 3.12) < 1e-9);
  assert.equal(turned(0.1, 0.11, 1), 0.11);
});
test("movements that go with music last a whole number of beats", () => {
  for (const m of Object.values(MOVES))
    if ("beats" in m) assert.ok(Number.isInteger(m.beats) && (m.beats * 60 * m.fps) / m.frames > 80);
});

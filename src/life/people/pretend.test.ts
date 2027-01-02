import assert from "node:assert/strict";
import { test } from "node:test";
import { type Player, pretends } from "./pretend.ts";

const LONG = { struck: 1, wake: 1.2, refuses: 1.5 },
  plain: Player = { own: 0, child: false, old: false, officer: false };
const acts = (p: Player): string[] => {
  const all: string[] = [];
  for (let t = 10; t < 30; t += 0.05) {
    const now = pretends(p, 10, t, LONG)?.act ?? "goes on";
    if (all.at(-1) !== now) all.push(now);
  }
  return all;
};
test("whoever drops gets up again and laughs, and everybody goes on in the end", () => {
  assert.deepEqual(acts(plain), ["struck", "holds", "wake", "paint-laugh", "goes on"]);
  for (let own = 0; own < 200; own += 1) assert.equal(acts({ ...plain, own }).at(-1), "goes on");
});
test("some put their hands up instead, and nobody old or small has to lie on the street", () => {
  const drops = Array.from({ length: 200 }, (_, own) => acts({ ...plain, own })[0]).filter(
    (a) => a === "struck",
  ).length;
  assert.ok(drops > 90 && drops < 170, `${drops}`);
  for (let own = 0; own < 50; own += 1) {
    assert.deepEqual(acts({ ...plain, own, old: true }), ["yields", "paint-laugh", "goes on"]);
    assert.deepEqual(acts({ ...plain, own, child: true }), ["yields", "paint-cheer", "goes on"]);
  }
});
test("an officer does not play", () => assert.deepEqual(acts({ ...plain, officer: true }), ["refuses", "goes on"]));

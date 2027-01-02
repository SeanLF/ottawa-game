import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "../game-table.ts";
import { helped, struck } from "./gun-state.ts";
import { CALM, next, posed } from "./infection-state.ts";
import { grazed, mayHit, seems, through } from "./shot-bystanders.ts";

const plain = { safe: false, pram: false },
  kinds = register.zombies.kinds ?? {},
  still = { t: 5, fear: false, bite: false, shot: false, cures: false, spared: false, calms: 6, turns: 3 };
test("a shot can hit a living grown-up, but never a child, a dog, somebody with a pram or a spared one", () => {
  for (const state of ["calm", "flees"] as const) {
    assert.ok(mayHit(kinds.adults, state, plain));
    for (const kind of [kinds.children, kinds.dogs]) assert.ok(!mayHit(kind, state, plain));
    for (const but of [{ safe: true }, { pram: true }]) assert.ok(!mayHit(kinds.adults, state, { ...plain, ...but }));
  }
  for (const state of ["hurt", "bitten", "turning", "down", "cured"] as const)
    assert.ok(!mayHit(kinds.adults, state, plain));
});
test("somebody hit goes down, holds the spot and stays there, until a zombie finds them", () => {
  let soul = next(CALM, { ...still, shot: true });
  assert.equal(soul.state, "hurt");
  assert.equal(posed(soul, 5.2)?.act, "struck");
  for (let t = 5; t < 400; t += 1) soul = next(soul, { ...still, t, fear: true, shot: true });
  assert.equal(soul.state, "hurt");
  assert.equal(posed(soul, 400)?.act, "holds");
  soul = next(soul, { ...still, t: 400, bite: true });
  assert.equal(soul.state, "turning");
  assert.equal(next(soul, { ...still, t: 420 }).state, "zombie");
});
test("the aiming aid pulls towards zombies only: a living one beside the line is not hit by it", () => {
  const zombie = { x: 10, y: 0.9, z: 0, face: Math.PI, size: 1 },
    living = { x: 6, y: -0.6, z: 0, face: 0, size: 1, lean: 0 },
    eye = [0, 0, 1.6] as const,
    ahead = [1, 0, 0] as const,
    to = helped(eye, ahead, [zombie], 0.12, 90);
  assert.equal(struck(eye, to, [zombie, living], 90)?.body, zombie);
  assert.equal(helped(eye, ahead, [], 0.12, 90), ahead);
});
test("whoever the shot passes ducks, not those behind him or behind the wall it hit", () => {
  const eye = [0, 0, 1.6] as const,
    ahead = [1, 0, 0] as const;
  assert.ok(grazed(eye, ahead, { x: 8, y: 1.2 }, 30));
  for (const spot of [
    { x: -3, y: 0 },
    { x: 8, y: 4 },
    { x: 34, y: 0 },
  ])
    assert.ok(!grazed(eye, ahead, spot, 30));
});
test("a zombie goes for the one who lies there before one who runs just as far away", () =>
  assert.ok(seems(12, { lies: true, dog: false }) < seems(7, { lies: false, dog: false })));
test("a shot that leads through a child is noticed, one over its head, beside it or behind a wall is not", () => {
  const child = { x: 10, y: 0, z: 0 },
    tall = 1.35;
  assert.ok(through([0, 0, 1.5], [1, 0, -0.06], child, tall, 45));
  assert.ok(!through([0, 0, 1.5], [1, 0, 0.1], child, tall, 45));
  assert.ok(!through([0, 0, 1.5], [1, 0.1, -0.06], child, tall, 45));
  assert.ok(!through([0, 0, 1.5], [1, 0, -0.06], child, tall, 6));
  assert.ok(!through([0, 0, 1.5], [-1, 0, -0.06], child, tall, 45));
});

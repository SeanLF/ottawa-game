import assert from "node:assert/strict";
import { test } from "node:test";
import { board, keyAt, push, rest, type Side, spotOf, step, type Way } from "./gamepad-keyboard-layout.ts";

const walk = (side: Side, from: string, ...ways: Way[]) =>
  keyAt(
    side,
    ways.reduce((at, way) => step(side, at, way), spotOf(side, from)),
  ).name;
const up: Way = [0, 1],
  down: Way = [0, -1],
  left: Way = [-1, 0],
  right: Way = [1, 0];
const run = (stick: [number, number], seconds: number, from = { ...rest, ready: true }) => {
  let now = from,
    steps = 0;
  for (let t = 0; t < Math.round(seconds / 0.008); t += 1) {
    const [next, way] = push(now, stick, 0.008);
    now = next;
    if (way) steps += 1;
  }
  return { steps, now };
};

test("a finger's column stays a column, down and back up", () => {
  assert.equal(walk("left", "3", down), "e");
  assert.equal(walk("left", "3", down, down), "d");
  assert.equal(walk("left", "3", down, down, down), "c");
  assert.equal(walk("left", "c", up, up, up), "3");
});
test("nothing wraps and nothing crosses the gap", () => {
  assert.equal(walk("left", "g", right), "g");
  assert.equal(walk("right", "h", left), "h");
  assert.equal(walk("left", "1", up, left), "1");
  assert.equal(walk("right", "-", down, right), "-");
});
test("every row is as wide as the others, so that no key stands between two columns", () => {
  for (const r of board)
    for (const side of ["left", "right"] as const)
      assert.deepEqual(
        r[side].map((k) => [k.x, k.wide]),
        board[0][side].map((k) => [k.x, k.wide]),
      );
});
test("a diagonal changes the row and the column at once", () => {
  assert.equal(walk("left", "z", [1, 1]), "s");
});
test("every key can be reached from the key where the hand starts", () => {
  for (const [side, home] of [
    ["left", "f"],
    ["right", "j"],
  ] as [Side, string][]) {
    const seen = new Set<string>(),
      open = [spotOf(side, home)];
    for (let at = open.pop(); at; at = open.pop()) {
      if (seen.has(JSON.stringify(at))) continue;
      seen.add(JSON.stringify(at));
      open.push(...[up, down, left, right].map((way) => step(side, at, way)));
    }
    assert.equal(
      seen.size,
      board.reduce((sum, r) => sum + r[side].length, 0),
    );
  }
});
test("a flick is one step, a held stick repeats after 0.4 s and then every 0.1 s", () => {
  assert.equal(run([1, 0], 0.3).steps, 1);
  assert.equal(run([1, 0], 0.75).steps, 5);
});
test("a stick that is already pushed when the board opens does nothing until it is let go", () => {
  const pushed = run([1, 0], 1, rest);
  assert.equal(pushed.steps, 0);
  assert.equal(run([1, 0], 0.1, run([0, 0], 0.02, pushed.now).now).steps, 1);
});
test("a stick that hovers between the two limits neither starts nor repeats itself", () => {
  assert.equal(run([0.5, 0], 1).steps, 0);
  const held = push({ ...rest, ready: true }, [0.7, 0], 0.008)[0];
  assert.equal(run([0.5, 0], 0.2, held).steps, 0);
});

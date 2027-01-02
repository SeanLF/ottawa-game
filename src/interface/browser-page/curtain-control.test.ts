import assert from "node:assert/strict";
import { test } from "node:test";
import { curtaining } from "./curtain-control.ts";

const ready = () => [{ name: "streets", done: 1, all: 1 }];
const opened = () => {
  const curtain = curtaining(0),
    turns = [];
  for (let now = 5000; curtain.phase !== "open"; now += 17) turns.push(curtain.advance(now, 17, ready));
  return { curtain, turns };
};

test("the curtain leaves work once and opens once, and says what was missing", () => {
  const { turns } = opened();
  assert.equal(turns.filter((t) => t.rehearses).length, 1);
  assert.deepEqual(
    turns.flatMap((t) => (t.opens ? [t.opens] : [])),
    [[]],
  );
});

test("an open curtain does not count its parts again, and only an open one closes", () => {
  const { curtain } = opened();
  let asked = 0;
  curtain.advance(9000, 17, () => {
    asked += 1;
    return ready();
  });
  assert.equal(asked, 0);
  assert.equal(curtain.close(9000), true);
  assert.equal(curtain.phase, "work");
  assert.equal(curtain.close(9001), false);
});

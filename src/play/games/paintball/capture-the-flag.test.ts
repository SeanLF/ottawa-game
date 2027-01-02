import assert from "node:assert/strict";
import { test } from "node:test";
import { type Contestant, flags, holdFlag } from "./capture-the-flag.ts";

const flag = { x: 0, y: 0 },
  rules = { radius: 12, capture: 20, places: 3 };
const blue: Contestant = { x: 12, y: 0, team: 0, alive: true },
  orange: Contestant = { x: 0, y: 0, team: 1, alive: true };
test("only living players within twelve metres count; a tie breaks the hold", () => {
  const first = holdFlag(flags(), flag, [blue, { ...orange, x: 12.01 }, { ...orange, alive: false }], 19, rules);
  assert.equal(first.held, 19);
  const tied = holdFlag(first, flag, [blue, orange], 1, rules);
  assert.equal(tied.held, 0);
  assert.equal(holdFlag(tied, flag, [blue], 1, rules).place, 0);
  assert.equal(holdFlag(first, flag, [orange], 1, rules).held, 1);
});
test("twenty seconds awards one place, and the most flags wins after the last place", () => {
  let round = holdFlag(flags(), flag, [blue], 20, rules);
  assert.deepEqual([round.place, round.score, round.held], [1, [1, 0], 0]);
  round = holdFlag(round, flag, [orange], 20, rules);
  assert.equal(round.winner, null);
  round = holdFlag(round, flag, [blue], 20, rules);
  assert.equal(round.winner, 0);
  assert.deepEqual(round.score, [2, 1]);
  assert.equal(holdFlag(round, flag, [orange], 30, rules), round);
});

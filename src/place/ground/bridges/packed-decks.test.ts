import assert from "node:assert/strict";
import { test } from "node:test";
import type { Deck } from "./bridge-decks.ts";
import { away } from "./deck-spans.ts";
import { pending, unpack } from "./packed-decks.ts";
import { railsAmong } from "./rails.ts";

test("a deferred bridge keeps the rail gaps cut by other roads and exact drawing coordinates", () => {
  const d: Deck = {
    name: "test",
    dry: 0,
    closed: 0,
    rings: [
      [
        [0, 0, 5, 0],
        [10, 0, 5, 0],
        [10, 4, 5, 0],
        [0, 4, 5, 0],
        [0, 0, 5, 0],
      ],
    ],
    roads: [],
    grid: { n: 2, x: 0, y: 0, z: Float64Array.of(5, 5, 5, 5) },
    v: [0.01, 0, 5, 0, 1, 1, 5, 0, 1, 0, 5, 0],
    t: [0, 1, 2],
    edge: [0, 1, 2],
    truss: [[0, 1, 2, 3, 4, 5]],
    aprons: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]],
    piers: [],
    open: [],
    when: undefined,
  };
  const crossing: Deck = {
    ...d,
    roads: [
      {
        line: [
          [5, -2, 5],
          [5, 2, 5],
        ],
        wide: 2,
        lanes: 1,
        way: "road",
      },
    ],
  };
  const list = [d, crossing],
    later = pending(list);
  assert.notDeepEqual(railsAmong(d, list), railsAmong(d, [d]));
  for (const [i, item] of later.entries()) {
    const { deck, runs } = unpack(item);
    assert.deepEqual(deck, list[i]);
    assert.deepEqual(runs, railsAmong(list[i], list));
    assert.equal(away(item, 13, 8), away(list[i], 13, 8));
  }
});

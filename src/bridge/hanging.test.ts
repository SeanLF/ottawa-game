import assert from "node:assert/strict";
import { test } from "node:test";
import { hanging } from "./hanging.ts";

const ring: [number, number, number, number][] = [
  [0, -4, 10, 4],
  [20, -4, 10, 4],
  [20, 4, 10, 4],
  [0, 4, 10, 4],
  [0, -4, 10, 4],
];
const deck = () => ({
  name: "test",
  roads: [
    {
      line: [
        [0, 0, 10],
        [20, 0, 10],
      ] as [number, number, number][],
    },
  ],
  rings: [ring],
});
test("a high end with nothing beside it is named", () => {
  assert.equal(hanging([deck()], []).length, 2);
});
test("a stair at the height of the end gives it a landing", () => {
  const stair = { at: [20, 0, 10, 4, 20, 0, 4, 4] },
    other = { at: [0, 0, 10, 4, 0, 0, 4, 4] };
  assert.equal(hanging([deck()], [stair, other]).length, 0);
});
test("a stair that stops below the deck does not count", () => {
  assert.equal(hanging([deck()], [{ at: [20, 0, 5, 4, 20, 0, 4, 4] }]).length, 2);
});
test("deck 173 meets the ground at its south end", {
  skip: process.env.CITY ? false : "needs the city server (CITY=http://127.0.0.1:8318)",
}, async () => {
  const city = process.env.CITY;
  const [{ decks }, stairs] = await Promise.all(
    ["/bridges", "/stairs"].map(async (path) => (await fetch(`${city}${path}`)).json()),
  );
  const bad = hanging(decks, stairs);
  assert.deepEqual(
    bad.filter((line) => /^deck 173 345[13]\./.test(line)),
    [],
  );
});

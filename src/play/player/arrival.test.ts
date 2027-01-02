import assert from "node:assert/strict";
import { test } from "node:test";
import { arrivals } from "./arrival.ts";

test("only the latest fade can place the player, at zero lift", () => {
  const moves: (() => void)[] = [],
    ready: (() => boolean)[] = [],
    places: number[][] = [],
    fade = {
      to: (go: () => void, there: () => boolean) => {
        moves.push(go);
        ready.push(there);
      },
    },
    arrival = arrivals(fade, {
      place: (x, y, more) => places.push([x, y, more.lift ?? 0]),
      settled: () => true,
      freed: () => false,
    });
  arrival.cut(1, 2, { lift: 3 });
  arrival.cut(4, 5, { lift: 6 });
  moves[0]();
  assert.deepEqual(places, []);
  assert.equal(ready[0](), true);
  moves[1]();
  assert.deepEqual(places, [[4, 5, 0]]);
  assert.equal(ready[1](), true);
  arrival.put(7, 8, { lift: 9 });
  moves[1]();
  assert.deepEqual(places, [
    [4, 5, 0],
    [7, 8, 9],
  ]);
});

test("an arrival waits for the ground, frees the player, and calls its continuation once", () => {
  let settled = false;
  const effects: string[] = [],
    arrival = arrivals(
      { to: () => {} },
      {
        place: () => effects.push("place"),
        settled: () => settled,
        freed: () => {
          effects.push("free");
          return true;
        },
      },
    );
  arrival.put(1, 2, { then: () => effects.push("then") });
  arrival.step(1, 2, false);
  assert.deepEqual(effects, ["place"]);
  settled = true;
  arrival.step(1, 2, false);
  arrival.step(1, 2, false);
  assert.deepEqual(effects, ["place", "free", "then"]);

  settled = false;
  arrival.put(1, 2, { then: () => effects.push("away") });
  arrival.step(3, 2, false);
  assert.deepEqual(effects, ["place", "free", "then", "place", "away"]);

  arrival.put(1, 2, { then: () => effects.push("superseded") });
  arrival.step(1, 2, true);
  settled = true;
  arrival.step(1, 2, false);
  assert.deepEqual(effects, ["place", "free", "then", "place", "away", "place"]);
});

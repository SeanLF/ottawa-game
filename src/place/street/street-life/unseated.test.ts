import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ride } from "../../../life/traffic/traffic.ts";
import { struck } from "../../../play/games/zombies/gun-state.ts";
import { beside, mayFall, onSaddle, unseat } from "./unseated.ts";

const ride = { x: 10, y: 0, z: 2, dx: 0, dy: 1, rider: { child: undefined } };
test("grown cyclists fall, but nobody who has a child along or is spared, and an empty bicycle is no target", () => {
  assert.equal(mayFall(ride, false), true);
  assert.equal(mayFall({ rider: { child: { who: 1 } } }, false), false);
  assert.equal(mayFall(ride, true), false);
  assert.equal(mayFall({ rider: null }, false), false);
});
test("a shot at his head or his chest meets him on the saddle, and one over his head does not", () => {
  const body = onSaddle(ride),
    at = (high: number) => struck([0, ride.y, 2 + high], [1, 0, 0], [body], 50)?.part ?? null;
  assert.equal(struck([0, 0.2, 2 + 1.64], [1, 0, 0], [body], 50)?.part, "head");
  assert.equal(at(1.25), "chest");
  assert.equal(at(2.1), null);
});
test("the bicycle falls to the side the blow came from", () => {
  assert.ok(beside(ride, { x: 1, y: 0 }).x < ride.x);
  assert.ok(beside(ride, { x: -1, y: 0 }).x > ride.x);
});
test("he is on foot where he sat, and his bicycle lies in the street", () => {
  const did: string[] = [],
    got = {
      own: 7,
      model: "bike-city",
      paint: "#123456",
      x: 10,
      y: 0,
      z: 2,
      face: Math.PI / 2,
      rider: "Male_Adult_01",
      people: [],
    };
  const all = unseat(
    {
      take: () => got,
      park: (one) => {
        did.push(`${one.model} ${one.lies}`);
        return null;
      },
    },
    {
      alight: (id, at) => {
        did.push(`${id} ${at.x},${at.y}`);
        return null;
      },
    },
    ride as unknown as Ride,
    { x: 1, y: 0 },
  );
  assert.deepEqual(did, ["Male_Adult_01 10,0", "bike-city true"]);
  assert.notEqual(all, null);
  assert.equal(
    unseat({ take: () => null, park: () => null }, { alight: () => null }, ride as unknown as Ride, { x: 1, y: 0 }),
    null,
  );
});

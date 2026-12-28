import assert from "node:assert/strict";
import { test } from "node:test";
import { dogTeam } from "./dog-team.ts";
import { parked } from "./move.ts";

const team = { first: 1.5, apart: 1, pairs: 2, side: 0.5, bend: 0.3, settle: 1 };

test("on a clear road the dog team stays fully extended and matches the sled's height and speed", () => {
  const me = { x: 0, y: 0, lift: 0.5 },
    motion = { ...parked(), vx: 2 },
    road = {
      eye: 8,
      boxes: [],
      posts: (x: number, y: number, radius: number) => {
        assert.deepEqual([x, y, radius], [1.625, 0, 3.625]);
        return [];
      },
      surface: (_x: number, _y: number, z: number) => {
        assert.equal(z, 9.5);
        return 8;
      },
      free: () => true,
    },
    dogs = dogTeam(me, motion, road),
    wish = { go: 1 };
  assert.equal(dogs.pulled({ team, brake: 5 }, wish, 0.1), Infinity);
  assert.equal(dogs.line, 1);
  assert.equal(wish.go, 1);
  assert.deepEqual(
    dogs.train(team).map(({ x, y, z, v }) => [x, y, z, v]),
    [
      [1.5, 0, 8.5, 2],
      [2.5, 0, 8.5, 2],
    ],
  );
});

test("a blocked team bunches up and cuts the throttle until its route clears", () => {
  let open = false;
  const dogs = dogTeam({ x: 0, y: 0, lift: 0 }, parked(), {
      eye: 0,
      boxes: [],
      posts: () => [],
      surface: () => 0,
      free: () => open,
    }),
    wish = { go: 1 };
  assert.equal(dogs.pulled({ team, brake: 5 }, wish, 0.1), 0);
  assert.equal(dogs.line, 0.5);
  assert.equal(wish.go, 0);
  assert.deepEqual(
    dogs.train(team).map(({ x }) => x),
    [1.5, 2],
  );

  open = true;
  assert.equal(dogs.pulled({ team, brake: 5 }, wish, 0.1), Infinity);
  assert.equal(dogs.line, 1);
  assert.deepEqual(dogs.train(undefined), []);
});

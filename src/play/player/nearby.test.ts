import assert from "node:assert/strict";
import { test } from "node:test";
import type { Edges } from "../../base/core/body-collision.ts";
import { nearbyScene } from "./nearby.ts";

const empty = {
  posts: () => [],
  foots: () => null,
  rides: () => [],
  people: () => [],
  mounted: () => false,
};
const walls = {
  shared: () => [[1]],
  deckCount: () => 2,
  past: () => false,
  rails: () => [2],
  street: () => [],
  details: () => [],
  outer: () => undefined,
};
const at = { x: 1, y: 2, lift: 0.5 },
  level = { room: null, roofed: false, eye: 10, hop: 0.3, bodyHeight: 1.7 },
  m = { vx: 3, vy: 4 };

test("street, deck, detail and outer walls keep their order, and deck edges refresh on entering the past", () => {
  let past = false;
  const street: Edges = { edges: Float32Array.of(7) },
    details: Edges = { edges: Float32Array.of(8) },
    outer: Edges = { edges: Float32Array.of(9) },
    { gather } = nearbyScene(
      {
        ...walls,
        past: () => past,
        rails: (old) => [old ? 3 : 2],
        street: () => [street],
        details: () => [details],
        outer: () => outer,
      },
      empty,
    );
  const first = gather(at, m, level, 0.1),
    rail = first.walls[1],
    edges = rail?.edges;
  assert.deepEqual(first.walls, [street, { edges: Float32Array.of(2, 1) }, details, outer]);
  assert.equal(gather(at, m, level, 0.1).walls[1]?.edges, edges);

  past = true;
  const roof = gather(at, m, { ...level, roofed: true }, 0.1);
  assert.deepEqual(roof.walls, [{ edges: Float32Array.of(3, 1) }, outer]);
  assert.equal(roof.walls[0], rail);
  assert.deepEqual(gather(at, m, { ...level, room: outer }, 0.1).walls, [outer]);
});

test("shared walls keep their edges object until the count changes and flatten after rails", () => {
  const { gather } = nearbyScene(
    {
      ...walls,
      shared: () => [[1], [2, 3]],
      deckCount: () => 0,
      rails: () => [4],
      street: () => [{ edges: Float32Array.of(0) }],
    },
    empty,
  );
  const first = gather(at, m, level, 0.1),
    edges = first.walls[1]?.edges;
  assert.deepEqual(edges, Float32Array.of(4, 1, 2, 3));
  assert.equal(gather(at, m, level, 0.1).walls[1]?.edges, edges);
});

test("nearby posts use the player's speed, floor and hop, and bodies on other floors are skipped", () => {
  const onFloor = { x: 2, y: 2, z: 11 },
    below = { x: 0, y: 2, z: 7 },
    trunk = { x: 1, y: 2, r: 0.3, tall: 3 },
    hopOver = { x: 1, y: 2, r: 0.3, tall: 0.7, z: 10 },
    box = { dx: 1, dy: 0, front: 1, rear: -1, wide: 1, tall: 1.5 };
  const { gather } = nearbyScene(walls, {
    posts: (x, y, radius) => {
      assert.deepEqual([x, y, radius], [1, 2, 7.5]);
      return [trunk, hopOver, { ...below, r: 0.3, tall: 3 }];
    },
    foots: () => 11,
    rides: () => [
      { ...box, ...onFloor },
      { ...box, ...below },
    ],
    people: () => [onFloor, below],
    mounted: () => true,
  });
  const found = gather(at, m, level, 0.1);
  assert.deepEqual(found.posts, [trunk]);
  assert.deepEqual(found.boxes, [{ ...box, ...onFloor }]);
  assert.deepEqual(found.people, [onFloor]);
  const flying = gather({ ...at, lift: 4 }, m, level, 0.1);
  assert.deepEqual(flying.posts, []);
  assert.deepEqual(flying.boxes, []);
});

test("a jump clears a post of 0.6 m and lands against one of 1.9 m", () => {
  const post = { x: 1, y: 2, r: 0.3 },
    low = { ...post, span: { bottom: 9, top: 10.6 } },
    high = { ...post, span: { bottom: 9, top: 11.9 } },
    { gather } = nearbyScene(walls, { ...empty, posts: () => [low, high] }),
    held = (hop: number) => gather({ ...at, lift: 0 }, m, { ...level, hop, bodyHeight: 1.7 }, 0.1).posts;
  assert.deepEqual(held(0), [low, high]);
  assert.deepEqual(held(1.22), [high]);
  assert.deepEqual(held(2.16), []);
});

test("the parked truck blocks past the old lift cutoff and a lower car clears underfoot", () => {
  const box = { x: 1, y: 2, z: 10, tall: 1.5, dx: 1, dy: 0, front: 2.2, rear: -2.2, wide: 1.8 },
    truck = { ...box, span: { bottom: 10, top: 13 } },
    car = { ...box, span: { bottom: 10, top: 11.3 } },
    { gather } = nearbyScene(walls, { ...empty, rides: () => [car, truck, box] });
  const scene = gather({ ...at, lift: 2 }, m, { ...level, hop: 0, bodyHeight: 1.7 }, 0.1);
  assert.deepEqual(scene.boxes, [truck]);
});

test("rails are worked out once for the same decks and time, however often other walls arrive", () => {
  let asked = 0,
    decks = 2,
    past = false;
  const more = [[1]],
    { gather } = nearbyScene(
      {
        ...walls,
        shared: () => more,
        deckCount: () => decks,
        past: () => past,
        rails: (old) => {
          asked += 1;
          return [old ? 30 : 20, decks];
        },
      },
      empty,
    ),
    edges = () => [...(gather(at, m, level, 0.1).walls[0]?.edges ?? [])];
  assert.deepEqual(edges(), [20, 2, 1]);
  more.push([4, 5]);
  assert.deepEqual(edges(), [20, 2, 1, 4, 5]);
  assert.equal(asked, 1);
  decks = 3;
  assert.deepEqual(edges(), [20, 3, 1, 4, 5]);
  past = true;
  assert.deepEqual(edges(), [30, 3, 1, 4, 5]);
  assert.equal(asked, 3);
});

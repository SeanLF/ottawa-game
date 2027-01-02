import assert from "node:assert/strict";
import { test } from "node:test";
import type { Post } from "../../../base/core/body-collision.ts";
import type { Car, Met } from "../paintball/cover-hits.ts";
import type { Body, Triple } from "../zombies/gun-state.ts";
import { firstMet } from "./first-hit.ts";

const from: Triple = [0, 0, 1],
  way: Triple = [1, 0, 0],
  body = (x: number): Body => ({ x, y: 0, z: 0, face: 0, size: 1, lean: 0 }),
  car = (x: number): Car => ({ x, y: 0, z: 0, dx: 0, dy: 1, front: 1, rear: -1, wide: 2, tall: 1.5 }),
  thing = (far: number): Met & { name: string } => ({ far, normal: [-1, 0, 0], name: "bin" });

test("the first thing a shot meets is the nearest of every kind of target", () => {
  const at = (x: number) => ({ x, y: 0, r: 0.2 }) as Post;
  const near = firstMet<ReturnType<typeof body>, ReturnType<typeof car>, ReturnType<typeof thing>, { far: number }>({
    from,
    way,
    reach: 30,
    bodies: [body(12)],
    cars: [car(8)],
    posts: [at(6)],
    ground: () => 0,
    thing: () => thing(4),
  });
  assert.equal(near?.of, "thing");
  assert.equal(near?.far, 4);
  const bodyNear = firstMet<ReturnType<typeof body>, ReturnType<typeof car>, ReturnType<typeof thing>, { far: number }>(
    {
      from,
      way,
      reach: 30,
      bodies: [body(3)],
      cars: [car(8)],
      posts: [at(6)],
      ground: () => 0,
      thing: () => thing(4),
    },
  );
  assert.equal(bodyNear?.of, "body");
  assert.equal(bodyNear?.of === "body" && bodyNear.body.body.x, 3);
  const wall = firstMet({ from, way, reach: 30, wall: () => ({ far: 2, name: "front" }) });
  assert.equal(wall?.of, "wall");
  assert.equal(wall?.of === "wall" && wall.wall.name, "front");
});

test("nothing in reach means no hit, and posts and cars use the same shapes everywhere", () => {
  assert.equal(firstMet({ from, way, reach: 1, bodies: [body(9)] }), null);
  const hit = firstMet({ from: [0, 0, 0.6], way, reach: 30, cars: [car(8)] });
  assert.equal(hit?.of, "car");
  assert.ok(hit?.of === "car" && Math.abs(hit.far - 7) < 1e-9);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { person } from "./person.fixture.ts";
import { chosen, PLACES, type Place, POLE, SEAT, sitter } from "./sitting.ts";

const each = (
  check: (own: ReturnType<typeof sitter>, place: Place, k: number, body: ReturnType<typeof person>) => void,
) => {
  for (const tall of [1.6, 1.75, 1.88]) {
    const body = person(tall),
      own = sitter(body);
    for (const [place, many] of Object.entries(PLACES) as [Place, number][])
      for (let k = 0; k < many; k += 1) check(own, place, k, body);
  }
};
test("no bone is stretched in any seat", () => {
  each(({ pose, of }, place, k, body) => {
    const p = pose(place, k);
    for (const name of ["calf_l", "foot_l", "calf_r", "foot_r", "lowerarm_l", "hand_l", "lowerarm_r", "hand_r"]) {
      const q = of(name),
        up = body.parents[q],
        off = p.at[q].distanceTo(p.at[up]) - body.rest[q].distanceTo(body.rest[up]);
      assert.ok(Math.abs(off) < 0.004, `${place} ${k} ${name}: ${off.toFixed(3)}`);
    }
  });
});
test("whoever sits is on the seat, with feet above the floor and in front of it", () => {
  each(({ pose, of }, place, k) => {
    if (place === "stand") return;
    const { at } = pose(place, k);
    assert.ok(at[of("thigh_l")].y > 0.02 && at[of("thigh_l")].y < 0.08);
    for (const s of ["l", "r"]) {
      assert.ok(at[of(`foot_${s}`)].y > -SEAT, `${place} foot ${at[of(`foot_${s}`)].y.toFixed(2)}`);
      assert.ok(at[of(`foot_${s}`)].z > 0.25);
    }
  });
});
test("whoever stands holds the pole", () => {
  each(({ pose, of }, place, k) => {
    if (place === "stand") assert.ok(pose(place, k).at[of("hand_r")].distanceTo(POLE) < 0.27);
  });
});
test("heads turn to their own window, and down to a phone", () => {
  each(({ pose, of }, place, k) => {
    const way = new Vector3(0, 0, 1).applyQuaternion(pose(place, k).turn[of("head")]);
    if (place === "left") assert.ok(way.x > 0.7);
    if (place === "right") assert.ok(way.x < -0.7);
    if (place === "phone") assert.ok(way.y < -0.4);
  });
});
test("no hand goes through a lap", () => {
  each(({ pose, of }, place, k) => {
    if (place !== "stand")
      for (const s of ["l", "r"]) assert.ok(pose(place, k).at[of(`hand_${s}`)].y > 0.12, `${place} ${s}`);
  });
});
test("twenty seats in a row hold twenty people, and a seat keeps its person", () => {
  assert.equal(new Set(Array.from({ length: 20 }, (_, k) => chosen("sit", 6400 + k, 20).who)).size, 20);
  assert.deepEqual(chosen("phone", 77, 20), chosen("phone", 77, 20));
  for (let k = 0; k < 200; k += 1) assert.ok(chosen("sit", k, 20).pose < PLACES.sit);
});

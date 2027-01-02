import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry } from "three";
import { islands, wheelAt, wheelsOf } from "./mesh-islands.ts";
import { holes, type Inked, type Shell, seen, smears, worst } from "./silhouette-check.ts";

const box = (wide: number, tall: number, long: number, x = 0, y = 0, z = 0): Shell => {
  const g = new BoxGeometry(wide, tall, long).translate(x, y, z);
  return { at: [...g.attributes.position.array], index: [...(g.index?.array ?? [])] };
};
const both = (a: Shell, b: Shell): Shell => {
  const base = a.at.length / 3;
  return {
    at: [...Array.from(a.at), ...Array.from(b.at)],
    index: [...Array.from(a.index), ...Array.from(b.index, (k) => k + base)],
  };
};
const flipped = ({ at, index }: Shell, face: number): Shell => {
  const out = [...Array.from(index)];
  for (const t of [face * 6, face * 6 + 3]) [out[t + 1], out[t + 2]] = [out[t + 2], out[t + 1]];
  return { at, index: out };
};
const body = box(2, 1.5, 4);

test("a closed body has no holes", () => {
  assert.equal(worst(holes(body, body, 0.04)), 0);
});
test("a panel that faces inwards is a hole on its own side only", () => {
  const h = holes(body, flipped(body, 0), 0.04);
  assert.ok(h.left > 0.9, `left ${h.left}`);
  assert.equal(h.right + h.nose + h.tail + h.top, 0);
});
test("a panel lost while simplifying is a hole", () => {
  assert.ok(holes(body, { at: body.at, index: Array.from(body.index).slice(6) }, 0.04).left > 0.9);
});
test("a gap thinner than a hand is no hole", () => {
  const rod = box(0.03, 0.03, 1, 0, 1, 0);
  assert.equal(worst(holes(both(body, rod), body, 0.04)), 0);
});
test("the side of a panel that can be seen is found, and seats inside a closed body are not seen", () => {
  const sides = seen(both(flipped(body, 0), box(0.4, 0.4, 0.4)));
  assert.deepEqual(sides[0], { front: false, back: true });
  assert.deepEqual(sides[2], { front: true, back: false });
  assert.deepEqual(sides[12], { front: false, back: false });
});
test("paint that runs over a border is caught, the same paint is not", () => {
  const ink = (dark: (k: number) => boolean): Inked => ({
    ...body,
    tone: Array.from({ length: body.at.length / 3 }, (_, k) => (dark(k) ? [0, 0, 0, 0] : [1, 1, 1, 0.5])).flat(),
  });
  assert.equal(
    worst(
      smears(
        ink(() => false),
        ink(() => false),
        0.35,
      ),
    ),
    0,
  );
  assert.ok(
    smears(
      ink(() => false),
      ink((k) => k < 2),
      0.35,
    ).left > 0.2,
  );
});
test("wheels are the round parts that touch the ground, with their hubs", () => {
  const wheel = (x: number, z: number) => both(box(0.2, 0.6, 0.6, x, 0.3, z), box(0.1, 0.3, 0.3, x, 0.3, z)),
    car = [
      [-0.8, 1.2],
      [0.8, 1.2],
      [-0.8, -1.2],
      [0.8, -1.2],
    ].reduce((all, [x, z]) => both(all, wheel(x, z)), box(1.8, 0.8, 4, 0, 0.9, 0)),
    isles = islands(car),
    found = wheelsOf(isles);
  assert.deepEqual(
    found.map((w) => [w.x, w.z].map((v) => Number(v.toFixed(2)))),
    [
      [-0.8, 1.2],
      [0.8, 1.2],
      [-0.8, -1.2],
      [0.8, -1.2],
    ],
  );
  assert.deepEqual(
    isles.map((i) => wheelAt(found, i)),
    [-1, 0, 0, 1, 1, 2, 2, 3, 3],
  );
});

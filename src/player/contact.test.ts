import assert from "node:assert/strict";
import { test } from "node:test";
import { atCar, atPost, atWall, bumped, type Contact, type Held } from "./contact.ts";

const wall = [0, -50, 0, 50],
  hit = (more: Partial<Contact> = {}): Contact => ({ cause: "wall", into: 6, along: 0, side: 0, ...more });
/** Goes through moments of 1/60 s and says at which of them it rumbled. */
const ride = (
  seconds: number,
  at: (t: number) => { x: number; y: number; touch: Contact[] },
): [time: number, cause: string][] => {
  let held: Held[] = [];
  const out: [number, string][] = [];
  for (let k = 0; k <= seconds * 60; k += 1) {
    const t = k / 60,
      { x, y, touch } = at(t),
      next = bumped(held, touch, { x, y }, t);
    held = next.held;
    if (next.felt) out.push([t, next.felt.cause]);
  }
  return out;
};

test("what he runs into names the rumble", () => {
  const me = { x: -0.6, y: 3, vx: 8, vy: 0 };
  assert.equal(atWall(wall, me)?.cause, "wall");
  assert.equal(atWall(wall, me)?.into, 8);
  assert.ok(Math.abs(atWall(wall, me)?.side ?? 9) < 1e-9);
  assert.equal(atPost([{ x: 0, y: 3, r: 0.4 }], me)?.cause, "post");
  assert.equal(atPost([{ x: 0, y: 3, r: 0.4, skirt: 0 }], me)?.cause, "tree");
  assert.equal(atCar(-0.2, 0, me)?.cause, "car");
  assert.deepEqual(
    [atCar(-0.2, 0, me, "bike")?.what, atPost([{ x: me.x + 0.3, y: me.y, r: 0.9, what: "parked car" }], me)?.cause],
    ["bike", "car"],
  );
});
test("branches are no contact, only the trunk is", () => {
  const spruce = { x: 0, y: 0, r: 0.3, skirt: 3 };
  assert.equal(atPost([spruce], { x: -1.4, y: 0, vx: 16, vy: 0 }), null);
  assert.equal(atPost([spruce], { x: -0.5, y: 0, vx: 16, vy: 0 })?.cause, "tree");
});
test("something that stops him where no wall is drawn is no contact", () => {
  assert.equal(atWall([], { x: 0, y: 0, vx: 9, vy: 0 }), null);
  assert.equal(atWall(wall, { x: -1.6, y: 0, vx: 9, vy: 0 }), null);
});
test("held against the same thing for 2 s it rumbles once", () => {
  for (const cause of ["wall", "post", "tree", "car"] as const)
    assert.deepEqual(
      ride(2, () => ({ x: 0, y: 0, touch: [hit({ cause })] })),
      [[0, cause]],
    );
});
test("bouncing off a wall and back again with the stick held is one bump", () => {
  for (const [far, every] of [
    [1.2, 1.3],
    [3.8, 2.9],
  ])
    assert.equal(
      ride(9, (t) => {
        const off = Math.abs(Math.sin((t * Math.PI) / every));
        return { x: -far * off, y: 0, touch: off < 0.05 ? [hit({ into: 3 })] : [] };
      }).length,
      1,
    );
});
test("sliding along a wall does not rumble, and neither does a soft touch", () => {
  assert.deepEqual(
    ride(4, (t) => ({ x: 0, y: t * 9, touch: [hit({ into: 3, along: 9 })] })),
    [],
  );
  assert.deepEqual(
    ride(4, () => ({ x: 0, y: 0, touch: [hit({ into: 1.5 })] })),
    [],
  );
});
test("after a hard hit he slides on along the wall, round a gentle bend too, in silence", () => {
  assert.equal(
    ride(5, (t) => ({ x: 0, y: t * 7, touch: Math.floor(t * 5) % 3 ? [] : [hit({ along: t ? 2 : 0 })] })).length,
    1,
  );
});
test("a corner is one bump, although he meets one wall and then the other", () => {
  const corner = [0, -50, 0, 0, 0, 0, 50, 0];
  assert.equal(
    ride(3, (t) => {
      const me = t < 0.2 ? { x: -0.4, y: -0.2, vx: 7, vy: 0 } : { x: 0.3, y: 0.4, vx: 0, vy: -5 },
        c = t < 0.2 || t > 2.6 ? atWall(corner, me) : null;
      return { ...me, touch: c ? [c] : [] };
    }).length,
    1,
  );
});
test("a fence is one bump, although its nearest point moves along with him", () => {
  assert.equal(
    ride(4, (t) => {
      const fence = atPost([{ x: 0, y: t * 1.5, r: 0.05 }], { x: -0.3, y: t * 1.5, vx: 4, vy: 1.5 });
      return { x: -0.3, y: t * 1.5, touch: fence ? [fence] : [] };
    }).length,
    1,
  );
});
test("another wall, another post and the same wall later are new bumps", () => {
  assert.equal(ride(2, (t) => ({ x: 0, y: t * 5, touch: t < 0.1 || t > 1.8 ? [hit()] : [] })).length, 2);
  assert.equal(
    ride(1, (t) => ({
      x: t * 9,
      y: 0,
      touch: t < 0.1 ? [hit({ cause: "post" })] : t > 0.9 ? [hit({ cause: "post" })] : [],
    })).length,
    2,
  );
  assert.equal(
    ride(1, (t) => ({ x: 0, y: t * 6, touch: t < 0.1 || t > 0.9 ? [hit({ cause: "car" })] : [] })).length,
    2,
  );
  assert.equal(ride(6, (t) => ({ x: 0, y: 0, touch: t < 1 || t > 5 ? [hit()] : [] })).length, 2);
});
test("of two things in one moment the harder one is felt", () =>
  assert.deepEqual(
    ride(0, () => ({ x: 0, y: 0, touch: [hit({ into: 3 }), hit({ cause: "car", into: 7 })] })),
    [[0, "car"]],
  ));

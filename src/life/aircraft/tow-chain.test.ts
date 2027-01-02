import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../../base/core/angle-wrap.ts";
import rules from "./baggage-cart-model.json" with { type: "json" };
import { coupled, type Pose, towed } from "./tow-chain.ts";

const parked: Pose[] = rules.places.map(([ahead]) => ({ x: ahead as number, y: 0, face: 0 })),
  tug = { x: rules.ahead, y: 0, face: 0 };
const driven = (ways: (k: number) => Pose, steps: number) => {
  let carts = parked,
    at = tug;
  for (let k = 1; k <= steps; k += 1) {
    at = ways(k);
    carts = towed(at, carts);
  }
  return { at, carts };
};
const apart = (a: Pose, b: Pose): number => Math.hypot(a.x - b.x, a.y - b.y);

test("the tractor at its gate takes its own carts and no far ones", () => {
  const far = parked.map((c) => ({ ...c, y: 40 }));
  assert.equal(coupled(tug, [far, parked]), 1);
  assert.equal(coupled({ ...tug, x: 60 }, [far, parked]), -1);
  assert.equal(coupled(tug, []), -1);
});
test("each cart's hitch follows the point in front at a fixed distance", () => {
  const { at, carts } = driven((k) => ({ x: rules.ahead + k * 0.2, y: 0, face: 0 }), 200);
  assert.ok(Math.abs(at.x - rules.hitch - rules.tow - carts[0].x) < 1e-6);
  assert.ok(Math.abs(apart(carts[0], carts[1]) - rules.tow - rules.rear) < 1e-6);
});
test("on a corner the carts cut inside and never fold past the limit", () => {
  const radius = 8,
    { at, carts } = driven((k) => {
      const a = k * 0.02;
      return { x: rules.ahead + radius * Math.sin(a), y: radius * (1 - Math.cos(a)), face: a };
    }, 300);
  const centre = { x: rules.ahead, y: radius, face: 0 };
  assert.ok(apart(carts[2], centre) < apart(at, centre));
  let lead = at.face;
  for (const c of carts) {
    assert.ok(Math.abs(wrap(c.face - lead)) <= rules.fold + 1e-9);
    lead = c.face;
  }
});

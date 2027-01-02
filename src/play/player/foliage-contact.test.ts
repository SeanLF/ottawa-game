import assert from "node:assert/strict";
import { test } from "node:test";
import { brush, girth, type Tree } from "./foliage-contact.ts";

const spruce: Tree = { x: 20, y: 0, r: 0.3, skirt: 3 },
  maple: Tree = { x: 20, y: 0, r: 0.4 };
const move = (tree: Tree, y: number, { hz = 60, wheels = true, speed = 9, seconds = 6 } = {}) => {
  let at = { x: 0, y, vx: speed, vy: 0, face: 0 },
    near = Infinity,
    slowest = speed;
  for (let k = 0; k < seconds * hz; k += 1) {
    const n = Math.max(1, Math.ceil(speed / hz / 0.3)),
      dt = 1 / hz / n;
    for (let s = 0; s < n; s += 1) {
      const c = Math.cos(at.face),
        q = Math.sin(at.face),
        v = at.vx * c + at.vy * q,
        grip = wheels ? Math.exp(-18 * dt) : 1,
        sx = (at.vx - v * c) * grip,
        sy = (at.vy - v * q) * grip,
        go = v + (speed - v) * (1 - Math.exp(-0.8 * dt));
      at = { ...at, vx: c * go + sx, vy: q * go + sy };
      const next = brush([tree], { ...at, x: at.x + at.vx * dt, y: at.y + at.vy * dt }, dt);
      at = wheels ? next : { ...next, face: 0 };
      near = Math.min(near, Math.hypot(at.x - tree.x, at.y - tree.y));
      slowest = Math.min(slowest, Math.hypot(at.vx, at.vy));
    }
  }
  return { at, near, slowest };
};

test("a rider who meets a spruce slows down, stays out of it and gets past, also dead centre", () => {
  for (const y of [0, 0.3, 0.8, -1.5]) {
    const { at, near, slowest } = move(spruce, y);
    assert.ok(near > girth(spruce) - 0.7, `${y}: ${near}`);
    assert.ok(slowest < 7.5 && slowest > 0.2, `${y}: ${slowest}`);
    assert.ok(Math.hypot(at.x - 20, at.y) > 5, `${y}: ${at.x},${at.y}`);
  }
});
test("the steering round a tree is slow enough for the eye", () => {
  let was = 0;
  for (let k = 0; k < 90; k += 1) {
    const { face } = brush([spruce], { x: 18, y: 0.1, vx: 9, vy: 0, face: was }, 1 / 60);
    assert.ok(Math.abs(face - was) <= 2.2 / 60 + 1e-9);
    was = face;
  }
  assert.ok(Math.abs(was) > 1);
});
test("on foot you slide round it, and dead centre you stop in the outer branches", () => {
  assert.ok(move(spruce, 0.8, { wheels: false, speed: 5, seconds: 12 }).at.x > 22);
  const { at, near } = move(spruce, 0, { wheels: false, speed: 5 });
  assert.ok(at.x < 20 && near > girth(spruce) - 0.7, `${at.x} ${near}`);
});
test("a trunk is hard, and a tree with high branches leaves the way beside it free", () => {
  assert.ok(move(maple, 0.2).near >= maple.r + 0.32 - 1e-6);
  const { at, slowest } = move(maple, 1);
  assert.equal(at.y, 1);
  assert.equal(slowest, 9);
});
test("the way round a spruce is the same at 30, 60 and 120 pictures a second", () => {
  const [a, b, c] = [30, 60, 120].map((hz) => move(spruce, 0.8, { hz, seconds: 3.5 }).at);
  for (const p of [a, c]) assert.ok(Math.hypot(p.x - b.x, p.y - b.y) < 1, `${p.x},${p.y} ${b.x},${b.y}`);
});
test("someone put down inside a spruce is let out softly, not thrown", () => {
  let at = { x: 21, y: 0.2, vx: 0, vy: 0, face: 0 },
    most = 0;
  for (let k = 0; k < 90; k += 1) {
    const next = brush([spruce], at, 1 / 60);
    most = Math.max(most, Math.hypot(next.x - at.x, next.y - at.y));
    at = next;
  }
  assert.ok(most < 0.4 && Math.hypot(at.x - 20, at.y) > girth(spruce) + 0.3, `${most}`);
});

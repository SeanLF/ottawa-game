import assert from "node:assert/strict";
import test from "node:test";
import rules from "./skywalk.json" with { type: "json" };
import { plain, posts, skywalk, type Span } from "./skywalk.ts";

const span = (over: Partial<Span> = {}): Span => ({
  ax: 389.1,
  ay: 591.9,
  bx: 373.2,
  by: 619,
  wide: 8.2,
  base: 63.4,
  from: 7.4,
  to: 14,
  ...over,
});
const box = (s: Span): [number, number, number, number, number, number] => {
  const l = Math.hypot(s.bx - s.ax, s.by - s.ay),
    dx = (s.bx - s.ax) / l,
    dy = (s.by - s.ay) / l,
    nx = -dy,
    ny = dx,
    half = s.wide / 2,
    xs = [s.ax + nx * half, s.ax - nx * half, s.bx + nx * half, s.bx - nx * half],
    ys = [s.ay + ny * half, s.ay - ny * half, s.by + ny * half, s.by - ny * half];
  return [Math.min(...xs), Math.min(...ys), s.base + s.from, Math.max(...xs), Math.max(...ys), s.base + s.to];
};
test("posts are evenly spaced and never outside the ends", () => {
  const s = span(),
    made = skywalk(s);
  assert.ok(made);
  const at = made.posts,
    l = Math.hypot(s.bx - s.ax, s.by - s.ay),
    step = at[1] - at[0];
  assert.ok(at.length > 2);
  for (let k = 1; k < at.length; k += 1) assert.ok(Math.abs(at[k] - at[k - 1] - step) < 1e-9);
  assert.ok(at[0] >= rules.post / 2 - 1e-9 && at.at(-1)! <= l - rules.post / 2 + 1e-9);
  assert.ok(Math.abs(step - rules.every) < 0.5);
});
test("the outer box of a skywalk stays the same", () => {
  for (const s of [span(), span({ bx: 400, by: 591.9, wide: 7, from: 5, to: 9.2 })]) {
    const made = skywalk(s);
    assert.ok(made);
    const want = box(s),
      got = made.outer;
    for (let k = 0; k < 3; k += 1) assert.ok(Math.abs(got[k] - want[k]) < 1e-6);
    for (let k = 3; k < 6; k += 1) assert.ok(Math.abs(got[k] - want[k]) < 1e-6);
  }
});
test("a 30 m walkway stays under 1500 triangles and has every role", () => {
  const s = span({ ax: 0, ay: 0, bx: 30, by: 0, wide: 5, from: 5, to: 9 }),
    made = skywalk(s);
  assert.ok(made);
  assert.ok(made.triangles < 1500, `${made.triangles} triangles`);
  assert.ok(made.roles.steel.length > 0 && made.roles.slab.length > 0);
  assert.ok(made.roles.clear.length > 0 && made.roles.light.length > 0);
});
test("a short span or a shape that is not a plain four-sided ring is left alone", () => {
  assert.equal(skywalk(span({ bx: 390.5, by: 593.5, from: 5, to: 9 })), null);
  assert.equal(
    plain([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]),
    true,
  );
  assert.equal(
    plain([
      [0, 0],
      [1, 0],
      [1, 1],
    ]),
    false,
  );
  assert.equal(
    plain([
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 2],
      [0, 2],
    ]),
    false,
  );
  assert.equal(
    skywalk(span(), [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 2],
      [0, 2],
    ]),
    null,
  );
});
test("posts stay inside the span for any length", () => {
  for (const length of [4.1, 9, 15, 30, 47]) {
    const s = span({ ax: 0, ay: 0, bx: length, by: 0 }),
      at = posts(s);
    assert.ok(at[0] >= rules.post / 2 - 1e-9 && at.at(-1)! <= length - rules.post / 2 + 1e-9);
    for (let k = 1; k < at.length; k += 1) assert.ok(Math.abs(at[k] - at[k - 1] - (at[1] - at[0])) < 1e-9);
  }
});

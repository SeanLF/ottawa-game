import assert from "node:assert/strict";
import { test } from "node:test";
import type { Point } from "./plan.ts";
import rules from "./revolve.json" with { type: "json" };
import { coasts, neckOf, pushed, slackOf, type Turning } from "./revolve.ts";

const REST: Turning = { angle: 0, pace: 0 },
  SIZES = [1.15, 1.25],
  PACES = [0.7, 1.4, 3, 6],
  TICKS = [1 / 120, 1 / 60, 1 / 20],
  QUARTER = Math.PI / 2;
const wing = (angle: number): number => Math.abs(angle - QUARTER * Math.round(angle / QUARTER));
interface Walk {
  r: number;
  pace: number;
  dt: number;
  heading: number;
}
/** Walks one way until `done`, and says how long it took. Each step has to keep him off the case and the wings. */
const walks = (
  door: Turning,
  at: Point,
  { r, pace, dt, heading }: Walk,
  done: (p: Point) => boolean,
  most = 12,
): { door: Turning; at: Point; took: number } => {
  let took = 0;
  while (!done(at)) {
    took += dt;
    assert.ok(
      took < most,
      `stuck at ${at.map((v) => v.toFixed(2))} with r ${r}, pace ${pace}, tick ${dt.toFixed(3)}, heading ${heading.toFixed(2)}`,
    );
    const was = Math.hypot(...at),
      angle = door.angle,
      one = pushed(door, r, at, [at[0] + Math.cos(heading) * pace * dt, at[1] + Math.sin(heading) * pace * dt], dt),
      far = Math.hypot(...one.at);
    ({ door, at } = one);
    assert.ok(Math.abs(door.angle - angle) <= rules.most * dt + 1e-9, "it turns too fast");
    if ((was - r) * (far - r) < 0)
      assert.ok(Math.abs(at[1]) <= neckOf(r) + 1e-6, `through its case at ${at.map((v) => v.toFixed(2))}`);
    if (far < r - rules.body)
      assert.ok(wing(Math.atan2(at[1], at[0]) - door.angle) <= slackOf(far) + 0.02, "a wing goes through him");
  }
  return { door, at, took };
};
const each = (go: (w: Omit<Walk, "heading">) => void): void => {
  for (const r of SIZES) for (const pace of PACES) for (const dt of TICKS) go({ r, pace, dt });
};

test("he walks straight in from every place before the opening, and straight out again", () => {
  each((w) => {
    for (const side of [-0.6, -0.31, -0.1, 0, 0.1, 0.31, 0.6])
      for (const lean of [-0.25, 0, 0.25]) {
        const { door, at } = walks(REST, [-w.r - 0.7, side], { ...w, heading: lean }, ([x]) => x > w.r + 0.3),
          back = walks(door, at, { ...w, heading: Math.PI + lean }, ([x]) => x < -w.r - 0.3);
        assert.ok(back.at[0] < 0);
      }
  });
});
test("at a walk it takes him two to five seconds: slow, but no wait", () => {
  for (const r of SIZES) {
    const { took } = walks(REST, [-r - 0.5, 0], { r, pace: 1.4, dt: 1 / 60, heading: 0 }, ([x]) => x > r + 0.5);
    assert.ok(took > 2 && took < 5, `${took}`);
  }
});
test("whoever stops or turns round in it comes out on the side he walks to", () => {
  each((w) => {
    for (let n = 1; n < 40; n += 3) {
      let door = REST,
        at: Point = [-w.r - 0.3, 0.05];
      for (let k = 0; k < n; k += 1) ({ door, at } = pushed(door, w.r, at, [at[0] + 1.4 * 0.08, at[1]], 0.08));
      for (let k = 0; k < 60; k += 1) ({ door, at } = pushed(door, w.r, at, at, w.dt));
      walks(door, at, { ...w, heading: 0 }, ([x]) => x > w.r + 0.3);
      walks(door, at, { ...w, heading: Math.PI }, ([x]) => x < -w.r - 0.3);
    }
  });
});
test("he goes round by the right, and the door turns the way he goes", () => {
  let door = REST,
    at: Point = [-1.6, 0],
    right = 0;
  for (let k = 0; k < 600 && at[0] < 1.5; k += 1) {
    ({ door, at } = pushed(door, 1.15, at, [at[0] + 1.4 / 60, at[1]], 1 / 60));
    right = Math.min(right, at[1]);
  }
  assert.ok(right < -0.4 && door.angle > 1, `${right} ${door.angle}`);
});
test("left alone it slows down and stops with both openings free", () => {
  for (const pace of [-1.5, -0.4, 0, 0.4, 1.5])
    for (const angle of [-3, -0.7, 0, 0.2, 5]) {
      let door: Turning = { angle, pace };
      for (let k = 0; k < 900; k += 1) {
        const next = coasts(door, 1 / 60);
        assert.ok(Math.abs(next.pace) <= Math.max(rules.rests, Math.abs(door.pace)) + 1e-9);
        door = next;
      }
      assert.ok(wing(door.angle) < 1e-6 && door.pace === 0, `${angle} ${pace} ends at ${door.angle}`);
    }
});
test("its round side holds him from outside as well", () => {
  for (const r of SIZES) {
    let door = REST,
      at: Point = [0, -r - 1];
    for (let k = 0; k < 300; k += 1) ({ door, at } = pushed(door, r, at, [at[0], at[1] + 1.4 / 60], 1 / 60));
    assert.ok(at[1] <= -r - rules.body + 0.02, `${at}`);
  }
});

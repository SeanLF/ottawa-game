import assert from "node:assert/strict";
import { test } from "node:test";
import { alarm } from "../../../life/traffic/alarm.ts";
import { calm, next } from "./driver-panic.ts";
import { dread, groups } from "./zombie-alarm.ts";

test("a crowd of them is one reason, two places are two", () =>
  assert.equal(
    groups([...Array.from({ length: 30 }, (_, k) => ({ x: 1 + k * 0.3, y: 2 })), { x: 60, y: 2 }]).length,
    2,
  ));
test("a cyclist who sees one near rides off without a shot, one who is far off or looks away does not", () => {
  dread([{ x: 0, y: 0 }], 100);
  const near = { x: 12, y: 0, own: 5 };
  assert.equal(alarm.heard(near, -99, 102)?.kind, "zombie");
  assert.equal(
    alarm.heard(near, -99, 102, () => false),
    null,
  );
  assert.equal(alarm.heard({ ...near, x: 40 }, -99, 102), null);
  let n = calm();
  const all = new Set<string>();
  for (let t = 102; t < 106; t += 0.1) {
    n = next(n, "bikes", {
      t,
      dt: 0.1,
      own: 5,
      news: alarm.heard(near, n.heard, t),
      x: 12,
      y: 0,
      dx: -1,
      dy: 0,
      v: 4,
      can: () => ({ turns: true, leaves: true, stands: true }),
      done: false,
    });
    all.add(n.does);
  }
  assert.ok(all.has("starts") && (all.has("turns") || all.has("flees")), [...all].join());
});
test("it is told every few seconds, not in every picture", () => {
  let heard = 0;
  const off = alarm.on(() => {
    heard += 1;
  });
  for (let t = 200; t < 209; t += 1 / 60) dread([{ x: 500, y: 0 }], t);
  off();
  assert.equal(heard, 3);
});
test("drivers stay in their cars among them", () => {
  for (let own = 0; own < 300; own += 1) {
    let n = next(calm(), "cars", {
      t: 300,
      dt: 0.1,
      own,
      news: { x: 10, y: 0, t: 300, kind: "zombie" },
      x: 0,
      y: 0,
      dx: 1,
      dy: 0,
      v: 5,
      can: () => ({ turns: true, leaves: true, stands: true }),
      done: false,
    });
    n = next(n, "cars", {
      t: 302,
      dt: 0.1,
      own,
      news: null,
      x: 0,
      y: 0,
      dx: 1,
      dy: 0,
      v: 5,
      can: () => ({ turns: true, leaves: true, stands: true }),
      done: false,
    });
    assert.notEqual(n.does, "leaves");
  }
});

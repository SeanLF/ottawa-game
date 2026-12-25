import assert from "node:assert/strict";
import { test } from "node:test";
import { dims, type End, ended, outlook, release, says } from "./end.ts";

const run = (from: End, steps: { t: number; held?: number | null; fell?: boolean }[]) => steps.reduce<End>((was, { t, held = null, fell = false }) => ended(was, { t, held, grips: 0.35, fell }), from);
test("a short touch does not catch him, a hand that stays does, and then he is set free by itself", () => {
  assert.equal(run(null, [{ t: 1, held: 0.8 }]), null);
  assert.equal(run(null, [{ t: 1.2, held: 0.8 }])?.kind, "caught");
  assert.equal(run(null, [{ t: 1.2, held: 0.8 }, { t: 2, held: 0.8 }])?.kind, "caught");
  assert.equal(run(null, [{ t: 1.2, held: 0.8 }, { t: 4 }])?.kind, "free");
  assert.equal(run(null, [{ t: 1.2, held: 0.8 }, { t: 4 }, { t: 9 }]), null);
});
test("the picture is dark at the moment he is moved, and only then", () => {
  const kinds: string[] = [];
  let end = run(null, [{ t: 1, held: 0 }]), dark = 0;
  for (let t = 1; t < 12; t += 0.02) { end = run(end, [{ t }]); kinds.push(`${end?.kind} ${dims(end, t)}`); if (dims(end, t)) dark += 0.02; }
  assert.deepEqual([...new Set(kinds)], ["caught false", "caught true", "free true", "free false", "undefined false"]);
  assert.ok(dark > 0.6 && dark < 0.8, String(dark));
  assert.equal(dims({ kind: "lost", since: 1 }, 1.1), false);
});
test("when the last leaf falls the chase is lost, and the line goes away again", () => {
  assert.equal(run(null, [{ t: 5, fell: true }])?.kind, "lost");
  assert.equal(run(null, [{ t: 5, fell: true }, { t: 10 }]), null);
});
test("while they are after him a line always says how to get away or that it works", () => {
  assert.match(says(null, { leaves: 1, hidden: false, fresh: true }), /out of their sight/);
  assert.match(says(null, { leaves: 2, hidden: true, fresh: false }), /do not see you/);
  assert.equal(says(null, { leaves: 0, hidden: true, fresh: false }), "");
  assert.equal(says({ kind: "caught", since: 0, ride: "bike" }, { leaves: 1, hidden: false, fresh: false }), "Sorry about this. The bike goes back.");
});
test("he is set free some streets away, at the nearest open spot", () => {
  const at = [{ x: 30, y: 0 }, { x: 170, y: 0 }, { x: 0, y: 150 }, { x: 0, y: 145 }];
  assert.equal(release(at, { x: 0, y: 0 }, 140, (p) => (p.y === 145 ? null : p)), at[2]);
  assert.equal(release(at.slice(0, 1), { x: 0, y: 0 }, 140, (p) => p), null);
});
test("set free, he never looks at a wall: the street is open before him, along the way people walk", () => {
  const street = (_: number, y: number) => Math.abs(y) < 5, wall = (x: number, y: number) => street(x, y) && x < 6, there = outlook({ x: 0, y: 3, face: 0 }, wall);
  assert.equal(outlook({ x: 0, y: 3, face: 0 }, street)?.face, 0);
  assert.equal(there?.face, Math.PI);
  assert.ok(there && Math.abs(there.y) < 4);
  assert.equal(outlook({ x: 0, y: 0, face: Math.PI / 2 }, street), null);
});

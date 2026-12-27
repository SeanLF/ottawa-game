import assert from "node:assert/strict";
import { test } from "node:test";
import { type Answer, asks, dims, type End, ended, hint, outlook, release, says } from "./end.ts";
import { lineOf } from "./lines.ts";

const run = (from: End, steps: { t: number; held?: number | null; fell?: boolean; answer?: Answer }[]) =>
  steps.reduce<End>(
    (was, { t, held = null, fell = false, answer }) => ended(was, { t, held, grips: 0.35, fell, answer }),
    from,
  );
test("a short touch does not catch him, a hand that stays does, and then it waits for his answer", () => {
  assert.equal(run(null, [{ t: 1, held: 0.8 }]), null);
  const caught = run(null, [{ t: 1.2, held: 0.8 }]);
  assert.equal(caught?.kind, "caught");
  assert.equal(run(caught, [{ t: 20 }, { t: 50 }]), caught);
  assert.deepEqual(
    asks(caught, 5).map((a) => a.action),
    ["sorry", "jail"],
  );
});
test("a button he still held from the chase answers nothing, a press after that does, and the next one goes on", () => {
  const caught = run(null, [{ t: 1.2, held: 0.8 }]);
  assert.equal(run(caught, [{ t: 1.5, answer: "jail" }]), caught);
  const chose = run(caught, [{ t: 4, answer: "jail" }]);
  assert.ok(chose?.kind === "caught" && chose.chose === "jail");
  assert.equal(run(chose, [{ t: 4.2, answer: "sorry" }]), chose);
  assert.deepEqual(run(chose, [{ t: 6, answer: "sorry" }]), { kind: "free", since: 6, chose: "jail" });
  assert.equal(run(chose, [{ t: 20 }])?.kind, "free");
});
test("nobody lies in the street for ever, and who was shot gets up whatever he presses", () => {
  const long = run(null, [{ t: 1.2, held: 0.8 }, { t: 70 }]),
    shot = run({ kind: "caught", since: 0, ride: "", hurt: true }, [{ t: 3, answer: "jail" }]);
  assert.ok(long?.kind === "caught" && long.chose === "jail");
  assert.ok(shot?.kind === "caught" && shot.chose === "up");
});
test("after the War Memorial nobody jokes, and elsewhere every roll finds a line of this city or of all", () => {
  for (const what of ["arrest", "down", "sorry", "jail", "up"] as const)
    for (const style of ["today", "old", "solarpunk", "cyberpunk"] as const)
      for (const roll of [0, 0.5, 0.999, 1]) assert.ok(lineOf(what, style, false, roll));
  assert.equal(lineOf("arrest", "old", true, 0.3), "");
  assert.equal(lineOf("jail", "today", true, 0.3), "One night.");
  for (const roll of [0, 0.5, 0.999])
    assert.doesNotMatch(
      lineOf("hurt", "today", false, roll),
      /nothing|\$|nurse/,
      "after people got hurt nobody jokes about parking",
    );
  for (const roll of [0, 0.5, 0.999])
    assert.doesNotMatch(lineOf("plane", "today", false, roll), /nothing|\$14/, "a wrecked jet does not cost nothing");
});
test("the night in jail is dark, saying sorry is not, and it is light again when he stands up", () => {
  const at = (chose: Answer, t: number) => dims({ kind: "caught", since: 0, ride: "", chose, at: 5 }, t);
  assert.deepEqual([at("jail", 5.1), at("jail", 6), at("up", 6), at("sorry", 6)], [false, true, true, false]);
  assert.deepEqual(
    [dims({ kind: "free", since: 9, chose: "jail" }, 9.1), dims({ kind: "free", since: 9, chose: "jail" }, 10)],
    [true, false],
  );
});
test("when the last leaf falls the chase is lost, and the line goes away again", () => {
  assert.equal(run(null, [{ t: 5, fell: true }])?.kind, "lost");
  assert.equal(run(null, [{ t: 5, fell: true }, { t: 10 }]), null);
});
test("beside the leaves stands how to get away, or that it works, and with no leaves nothing", () => {
  assert.equal(hint({ leaves: 1, hidden: false, fresh: true }), "Get out of their sight");
  assert.equal(hint({ leaves: 2, hidden: true, fresh: true }), "Stay hidden");
  assert.equal(hint({ leaves: 0, hidden: true, fresh: true }), "");
  assert.equal(says(null), "");
});
test("he is set free some streets away, at the nearest open spot", () => {
  const at = [
    { x: 30, y: 0 },
    { x: 170, y: 0 },
    { x: 0, y: 150 },
    { x: 0, y: 145 },
  ];
  assert.equal(
    release(at, { x: 0, y: 0 }, 140, (p) => (p.y === 145 ? null : p)),
    at[2],
  );
  assert.equal(
    release(at.slice(0, 1), { x: 0, y: 0 }, 140, (p) => p),
    null,
  );
});
test("set free, he never looks at a wall: the street is open before him, along the way people walk", () => {
  const street = (_: number, y: number) => Math.abs(y) < 5,
    wall = (x: number, y: number) => street(x, y) && x < 6,
    there = outlook({ x: 0, y: 3, face: 0 }, wall);
  assert.equal(outlook({ x: 0, y: 3, face: 0 }, street)?.face, 0);
  assert.equal(there?.face, Math.PI);
  assert.ok(there && Math.abs(there.y) < 4);
  assert.equal(outlook({ x: 0, y: 0, face: Math.PI / 2 }, street), null);
});

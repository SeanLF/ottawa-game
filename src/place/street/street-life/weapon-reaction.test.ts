import assert from "node:assert/strict";
import { test } from "node:test";
import { type Look, next, points, reachOf, type Sight, type Stare, unaware } from "./weapon-reaction.ts";

const EACH = Array.from({ length: 400 }, (_, k) => k * 11 + 3),
  DT = 1 / 30,
  share = (is: (own: number) => boolean): number => EACH.filter(is).length / EACH.length;
const after = (own: number, seconds: number, sight: (t: number) => Partial<Sight>): Look => {
  let s: Stare = unaware();
  for (let t = 0; t < seconds; t += DT)
    s = next(s, { t, own, held: true, far: 12, front: 1, open: () => true, aimed: false, guards: false, ...sight(t) });
  return s.does;
};
test("nobody minds a gun behind a wall, behind his back, out of sight or put away", () => {
  for (const s of [{ open: () => false }, { front: -0.5 }, { far: 26 }, { held: false }])
    assert.equal(
      share((own) => after(own, 3, () => s) !== "calm"),
      0,
    );
});
test("at 12 m most people react, and a few notice it only at 8 m", () => {
  const all = share((own) => after(own, 3, () => ({})) !== "calm"),
    late = share((own) => reachOf(own) === 8);
  assert.ok(all > 0.85 && all < 1, `${all}`);
  assert.ok(late > 0.03 && late < 0.15, `${late}`);
  assert.equal(
    share((own) => after(own, 3, () => ({ far: 7.5 })) !== "calm"),
    1,
  );
});
test("they stop first, then do different things", () => {
  assert.equal(
    share((own) => ["starts", "calm"].includes(after(own, 0.3, () => ({})))),
    1,
  );
  for (const does of ["back", "hurries", "films", "stares"] as const)
    assert.ok(share((own) => after(own, 3, () => ({})) === does) > 0.05, does);
});
test("whoever it points at puts the hands up or runs, at once", () => {
  assert.equal(
    share((own) => ["hands", "runs"].includes(after(own, 0.4, () => ({ aimed: true })))),
    1,
  );
  for (const does of ["hands", "runs"] as const)
    assert.ok(share((own) => after(own, 1, () => ({ aimed: true })) === does) > 0.25);
});
test("nobody walks backwards or keeps the hands up for ever: then they go", () => {
  for (const own of EACH) assert.ok(!["back", "hands"].includes(after(own, 9, () => ({ far: 5 }))));
});
test("whoever it still points at keeps the hands up", () =>
  assert.ok(share((own) => after(own, 9, () => ({ aimed: true })) === "hands") > 0.4));
test("nobody films from close by, and no child or parent ever puts the hands up", () => {
  assert.equal(
    share((own) => after(own, 3, () => ({ far: 5 })) === "films"),
    0,
  );
  for (const aimed of [true, false])
    assert.equal(
      share((own) => ["hands", "back", "films", "stares"].includes(after(own, 3, () => ({ aimed, guards: true })))),
      0,
    );
});
test("ten seconds after he put it away they are calm again", () => {
  assert.equal(
    share((own) => after(own, 10, (t) => ({ far: 5, held: t < 2 })) === "calm"),
    0,
  );
  assert.equal(
    share((own) => after(own, 12.5, (t) => ({ far: 5, held: t < 2 })) === "calm"),
    1,
  );
});
test("it points at somebody only in a narrow line ahead", () => {
  assert.deepEqual(
    [
      [10, 0.5],
      [10, 1],
      [-5, 0],
      [40, 0],
    ].map(([x, y]) => points({ x: 0, y: 0 }, [1, 0], { x, y })),
    [true, false, false, false],
  );
});
test("a bat frightens from close by only", () => {
  assert.equal(
    share((own) => after(own, 3, () => ({ far: 12, blade: true })) !== "calm"),
    0,
  );
  assert.equal(
    share((own) => after(own, 3, () => ({ far: 5, blade: true })) !== "calm"),
    1,
  );
});

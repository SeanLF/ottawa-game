import assert from "node:assert/strict";
import { test } from "node:test";
import type { Kind } from "../../../life/traffic/alarm.ts";
import { type Can, calm, type Does, type Fleet, type Nerve, type Now, next, standsGround } from "./driver-panic.ts";

const ALL: Can = { turns: true, leaves: true, stands: true },
  DT = 1 / 30;
const run = (
    fleet: Fleet,
    own: number,
    shots: { t: number; x: number; y: number; kind?: Kind }[],
    lasts: number,
    can: Can = ALL,
    v = 8,
  ): { all: Set<Does>; at: (t: number) => Does } => {
    const log: [number, Does][] = [];
    let n: Nerve = calm();
    for (let t = 0; t < lasts; t += DT) {
      const now: Now = {
        t,
        dt: DT,
        own,
        news: shots.find((s) => s.t > t - DT && s.t <= t) ?? null,
        x: 0,
        y: 0,
        dx: 1,
        dy: 0,
        v: n.does === "flees" ? v : 0,
        can: () => can,
        done: t - n.since > 3,
      };
      n = next(n, fleet, now);
      log.push([t, n.does]);
    }
    return { all: new Set(log.map(([, d]) => d)), at: (t) => log[Math.min(log.length - 1, Math.round(t / DT))][1] };
  },
  EACH = Array.from({ length: 300 }, (_, k) => k * 13 + 1),
  share = (is: (own: number) => boolean): number => EACH.filter(is).length / EACH.length;

for (const fleet of ["cars", "bikes"] as const) {
  test(`${fleet}: a shot behind makes most of them ride away, a shot ahead almost nobody`, () => {
    const after = (x: number) => share((own) => run(fleet, own, [{ t: 1, x, y: 0 }], 4).at(3) === "flees");
    assert.ok(after(-20) > 0.6, `${after(-20)}`);
    assert.ok(after(20) < 0.12, `${after(20)}`);
  });
  test(`${fleet}: everybody starts first, and the street is calm again after 30 to 60 s of quiet`, () => {
    for (const own of EACH.slice(0, 60)) {
      const { at } = run(fleet, own, [{ t: 1, x: -20, y: 0 }], 64, { turns: true, leaves: false, stands: true });
      assert.equal(at(1.1), "starts");
      assert.notEqual(at(29), "rides");
      assert.equal(at(63), "rides");
    }
  });
}
test("one at the wheel of a school bus, or with a child on the bicycle, never runs away from it", () => {
  for (const fleet of ["cars", "bikes"] as const)
    for (const own of EACH)
      assert.ok(
        !run(
          fleet,
          own,
          [
            { t: 1, x: 15, y: 0 },
            { t: 9, x: 15, y: 0 },
          ],
          12,
          { turns: true, leaves: false, stands: true },
        ).all.has("leaves"),
      );
});
test("drivers do not all do the same: some turn, some stand, some run", () => {
  const did = (d: Does) => share((own) => run("cars", own, [{ t: 1, x: 20, y: 0 }], 3).at(2.9) === d);
  for (const d of ["turns", "stands", "leaves"] as const) assert.ok(did(d) > 0.1 && did(d) < 0.7, `${d} ${did(d)}`);
});
test("whoever is stuck in the queue gives up the car or waits in it", () => {
  for (const own of EACH) {
    const { all } = run("cars", own, [{ t: 1, x: -20, y: 0 }], 9, { turns: false, leaves: true, stands: true }, 0);
    assert.ok(all.has("stands") || all.has("leaves"));
  }
});
test("in the middle of a junction everybody drives on", () => {
  for (const own of EACH)
    assert.ok(
      run("cars", own, [{ t: 1, x: 20, y: 0 }], 9, { turns: false, leaves: false, stands: false }, 0).at(8.9) ===
        "flees",
    );
});
test("a gun that is only seen makes nobody leave the car, and they are calm after 14 s", () => {
  for (const fleet of ["cars", "bikes"] as const)
    for (const own of EACH) {
      const { all, at } = run(fleet, own, [{ t: 1, x: 12, y: 0, kind: "weapon" }], 19);
      assert.ok(!all.has("leaves"));
      assert.ok(all.has("starts"));
      assert.ok(at(18.9) === "rides");
    }
});
test("a shot counts for more than the gun he saw before it", () =>
  assert.ok(
    share((own) =>
      run(
        "cars",
        own,
        [
          { t: 1, x: 12, y: 0, kind: "weapon" },
          { t: 2, x: 12, y: 0 },
        ],
        6,
      ).all.has("leaves"),
    ) > 0.05,
  ));
test("an empty car stays empty", () =>
  assert.equal(
    run(
      "cars",
      EACH.find((own) => run("cars", own, [{ t: 1, x: 20, y: 0 }], 9).at(8) === "left") ?? 0,
      [
        { t: 1, x: 20, y: 0 },
        { t: 50, x: 20, y: 0 },
      ],
      200,
    ).at(199),
    "left",
  ));
test("seeing a zombie makes every driver who was waiting set off", () => {
  for (const own of EACH)
    for (const does of ["rides", "starts", "stands"] as const) {
      const after = next({ ...calm(), does }, "cars", {
        t: 1,
        dt: DT,
        own,
        news: null,
        x: 0,
        y: 0,
        dx: 1,
        dy: 0,
        v: 0,
        can: () => ALL,
        done: false,
        escape: true,
      });
      assert.equal(after.does, "flees");
    }
});

test("officers stand their ground, and the others run", () => {
  assert.ok(standsGround("officers"));
  for (const fleet of ["cars", "carts", "bikes"] as const) assert.ok(!standsGround(fleet), fleet);
  for (const own of EACH) {
    const { all } = run(
      "officers",
      own,
      [
        { t: 1, x: -20, y: 0 },
        { t: 4, x: 15, y: 0 },
      ],
      12,
    );
    assert.ok(!all.has("flees"));
    assert.ok(all.has("stands"));
  }
});

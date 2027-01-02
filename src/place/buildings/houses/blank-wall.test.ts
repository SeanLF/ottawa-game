import assert from "node:assert/strict";
import { test } from "node:test";
import { type Bare, bare, fittings } from "./blank-wall.ts";
import { dyed, sink } from "./mesh-builder.ts";

const wall = (more: Partial<Bare> = {}): Bare => ({
    u0: 2,
    u1: 22,
    low: 0.4,
    high: 5,
    made: "concrete",
    seed: 4,
    ...more,
  }),
  seeds = Array.from({ length: 60 }, (_, k) => k * 1.37);
test("a long blank wall has a pipe, a vent, a meter and a door, whatever its seed", () => {
  for (const seed of seeds)
    assert.deepEqual(
      new Set(fittings(wall({ seed })).map((f) => f.kind)),
      new Set(["joint", "pipe", "door", "meter", "vent"]),
      `${seed}`,
    );
});
test("nothing sticks out over the ends or the top, and nothing covers anything else", () => {
  for (const seed of seeds)
    for (const long of [3.2, 6, 11, 31]) {
      const at = wall({ seed, u1: 2 + long }),
        all = fittings(at).filter((f) => f.kind !== "joint");
      for (const f of all)
        assert.ok(
          f.u - f.wide / 2 > at.u0 && f.u + f.wide / 2 < at.u1 && f.v >= at.low && f.v + f.tall <= at.high,
          `${seed} ${long} ${f.kind}`,
        );
      all.forEach((a, k) => {
        for (const b of all.slice(k + 1))
          assert.ok(
            Math.abs(a.u - b.u) > (a.wide + b.wide) / 2 || a.v > b.v + b.tall || b.v > a.v + a.tall,
            `${seed} ${a.kind} ${b.kind}`,
          );
      });
    }
});
test("only cast walls have joints, and a short wall stays empty", () => {
  assert.ok(!fittings(wall({ made: "stone" })).some((f) => f.kind === "joint"));
  assert.equal(fittings(wall({ u1: 4.5 })).length, 0);
});
test("nothing fixed to a brick wall is made of brick, so no bricks show in a vent, a meter or a pipe", () => {
  const s = sink(),
    brick = dyed("#8a4a38", "brick"),
    looks = new Set<number>();
  for (const seed of seeds)
    bare(s, { ax: 0, ay: 0, dx: 1, dy: 0, base: 0, long: 24, top: 6 }, wall({ made: "brick", seed }), brick);
  for (let k = 3; k < s.solid.tone.length; k += 4) looks.add(s.solid.tone[k]);
  assert.ok(looks.size > 0 && !looks.has(brick[3]), [...looks].join());
});

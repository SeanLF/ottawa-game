import assert from "node:assert/strict";
import { test } from "node:test";
import animals from "../wild/wild.json" with { type: "json" };
import { nextJob, type Situation, type System, wanted } from "./wanted.ts";

const far = (): number => Infinity,
  near =
    (at: readonly number[]) =>
    (x: number, y: number): number =>
      x === at[0] && y === at[1] ? 0 : Infinity,
  quiet: Situation = {
    asked: () => false,
    here: { x: 0, y: 0 },
    ahead: { x: 0, y: 0 },
    look: far,
    wet: () => false,
    ground: () => true,
    style: "today",
    needs: [],
    ride: "walk",
    wheel: [],
    month: 1,
    snow: () => 0,
    lift: 0,
    tilt: 0,
    past: false,
    jet: false,
    indoors: false,
    open: true,
    small: false,
    published: false,
    field: [1, 2],
    pads: [{ at: [3, 4], cities: ["today"] }],
    coast: null,
    trails: null,
  };
const of = (name: System, more: Partial<Situation>) =>
  wanted({ ...quiet, ...more }).find(([one]) => one === name)?.[1] ?? null;

test("in a quiet place only the list of beaches is wanted", () => {
  assert.deepEqual(wanted(quiet), [["coast", "now"]]);
});

test("flights are wanted near aircraft, high up or for a plane on the wheel, and in the background when he looks up", () => {
  for (const more of [
    { jet: true },
    { lift: 121 },
    { wheel: [{ set: { fly: "jet" as const } }] },
    { look: near([1, 2]) },
    { look: near([3, 4]) },
  ])
    assert.equal(of("flights", more), "now");
  assert.equal(of("flights", { look: near([3, 4]), style: "neon" }), null);
  assert.equal(of("flights", { tilt: 0.6 }), "soon");
  assert.equal(of("flights", { tilt: 0.6, indoors: true }), null);
  assert.equal(of("flights", { jet: true, past: true }), null);
  assert.equal(of("flights", { jet: true, asked: (name) => name === "flights" }), null);
});

test("animals are wanted by a game, near water or near where they live", () => {
  assert.equal(of("animals", { needs: ["animals"], indoors: true }), "now");
  assert.equal(of("animals", { wet: () => true }), "now");
  const [x, y] = animals.homes[0].at;
  assert.equal(of("animals", { look: near([x, y]) }), "now");
  assert.equal(of("animals", {}), null);
  assert.equal(of("animals", { wet: () => true, open: false }), null);
});

test("trails are read first on the published page while the groomed ground is not asked", () => {
  assert.equal(of("trails", { published: true }), "now");
  assert.equal(of("trails", {}), null);
  assert.equal(of("trails", { published: true, ride: "skis" }), null);
  assert.equal(of("trails", { published: true, asked: (name) => name === "groomed" }), null);
});

test("the groomed ground is wanted for skis, by a trail, or in the background in its season", () => {
  assert.equal(of("groomed", { ride: "inline", indoors: true }), "now");
  assert.equal(of("groomed", { wheel: [{ set: { ride: "skis" as const } }] }), "now");
  assert.equal(of("groomed", { snow: () => 0.5 }), "soon");
  assert.equal(of("groomed", { month: 7 }), "soon");
  assert.equal(of("groomed", {}), null);
  assert.equal(of("groomed", { month: 7, published: true }), null);
  assert.equal(
    of("groomed", { month: 7, published: true, trails: { pistes: new Set(), rolls: new Set(["0,0"]) } }),
    "now",
  );
});

test("sands and gardens are wanted where there is a beach near and no city ground", () => {
  const coast = { beaches: [], nets: [[5, 6, 0, 0] as [number, number, number, number]] };
  assert.equal(of("sands", { coast, look: near([5, 6]) }), "now");
  assert.equal(of("sands", { coast }), null);
  assert.equal(of("gardens", { ground: () => false }), "now");
  assert.equal(of("gardens", {}), null);
  assert.equal(of("coast", { asked: (name) => name === "coast" }), null);
});

test("indoors, behind the curtain and on a small device only what a ride or a game needs is wanted", () => {
  const all = { wet: () => true, ground: () => false, tilt: 0.6, month: 7 };
  for (const more of [{ indoors: true }, { open: false }, { small: true }]) {
    assert.deepEqual(wanted({ ...quiet, ...all, ...more }), []);
    assert.deepEqual(wanted({ ...quiet, ...all, ...more, jet: true, needs: ["animals"], ride: "skis" }), [
      ["flights", "now"],
      ["animals", "now"],
      ["groomed", "now"],
    ]);
  }
});

test("the next job of detail goes trees, paving, physics and then the city", () => {
  const next = (asked: string[], trees = true, physics = true) =>
    nextJob({ asked: (job) => asked.includes(job), trees: () => trees, physics });
  assert.deepEqual(next([]), ["trees", "urgent"]);
  assert.deepEqual(next([], false), ["paving", "soon"]);
  assert.deepEqual(next(["trees", "paving"]), ["physics", "soon"]);
  assert.deepEqual(next(["trees", "paving"], true, false), ["city", "soon"]);
  assert.deepEqual(next(["trees", "paving", "physics"]), ["city", "soon"]);
});

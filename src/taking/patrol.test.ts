import assert from "node:assert/strict";
import { test } from "node:test";
import { flooding } from "../water/flood.ts";
import { boatRow, fits, type Helm, paddle, type Water } from "../water/helm.ts";
import { GRAVE } from "./grave.ts";
import { allowed, gap, type Him, NONE, type Out, type Patrol, patrol, patrols, struck } from "./patrol.ts";

const DT = 1 / 30,
  LEVEL = 64;
/** A canal 24 m wide with a sharp bend, far from the War Memorial: 300 m to the east, then 300 m to the north. */
const canal: Water = (x, y) =>
  (Math.abs(y - 3000) < 12 && x > 2700 && x < 3012) || (Math.abs(x - 3000) < 12 && y > 2988 && y < 3300) ? LEVEL : null;
const lake: Water = (x, y) => (Math.hypot(x - 3000, y - 3000) < 220 ? LEVEL : null);
interface Run {
  patrol: Patrol;
  caught: number | null;
  each: { t: number; out: Out; him: Him }[];
  began: Helm | null;
}
const runs = (
  raw: Water,
  start: Helm,
  {
    go = 1,
    side = () => 0,
    until = 90,
    him: more = () => ({}),
    from = NONE,
    t0 = 0,
    view = () => false,
  }: {
    go?: number;
    side?: (at: Helm, t: number) => number;
    until?: number;
    him?: (t: number) => Partial<Him>;
    from?: Patrol;
    t0?: number;
    view?: (p: { x: number; y: number }) => boolean;
  } = {},
): Run => {
  const water = allowed(raw),
    flood = flooding(water, patrol.flood),
    row = boatRow.canoe,
    each: Run["each"] = [];
  let at = start,
    now = from,
    caught: number | null = null,
    began: Helm | null = null;
  for (let t = t0; t < t0 + until && caught === null; t += DT) {
    at = paddle(at, "canoe", go, side(at, t), DT, raw);
    const him: Him = {
      ...at,
      long: row.long,
      wide: row.wide,
      heavy: patrol.weighs.canoe,
      pace: row.pace,
      afloat: true,
      leaves: 1,
      ...more(t),
    };
    flood.step(him, t);
    const out = patrols(now, him, { water, flood: flood.field, clear: () => true, inView: view }, t, DT, () => 0.4);
    now = out.patrol;
    if (now.launch && !began) began = now.launch.at;
    if (out.push) {
      const to = { ...at, x: at.x + out.push.x, y: at.y + out.push.y, face: at.face + out.push.spin };
      if (fits(to, "canoe", raw)) at = to;
    }
    if (out.has) caught = t;
    each.push({ t, out, him });
  }
  return { patrol: now, caught, each, began };
};
const bend = (at: Helm): number => (at.x > 2985 && at.face < 1.5 ? -1 : 0),
  START: Helm = { x: 2830, y: 3000, z: LEVEL, face: 0, v: 3 };
test("it begins 80 to 150 m away along the water, where he does not look, and stays on the water", () => {
  const { each, began } = runs(canal, START, { side: bend, view: (p) => p.x > 2830 && p.x < 2990 });
  assert.ok(began && !(began.x > 2830 && began.x < 2990));
  assert.ok(Math.hypot(began.x - 2842, began.y - 3000) > 60);
  for (const { out } of each) if (out.patrol.launch) assert.ok(fits(out.patrol.launch.at, patrol.boat, canal));
});
test("a canoe is caught, but not before it could have reached a bank", () => {
  const {
      each,
      caught,
      patrol: { launch },
    } = runs(canal, START, { side: bend }),
    comes = each.find((e) => e.out.patrol.launch)?.t ?? 0;
  assert.ok(caught !== null && launch, "never caught");
  assert.ok(caught - comes > 15 && caught - comes < 70, `${caught - comes}`);
});
test("on a lake it finds him as well, and lies beside him for as long as the rule says", () => {
  const { each, caught } = runs(lake, { x: 3000, y: 3000, z: LEVEL, face: 1, v: 0 }, { go: 0 });
  assert.ok(caught !== null);
  const near = each.filter((e) => e.out.patrol.launch && gap(e.out.patrol.launch.at, e.him) <= patrol.near);
  assert.ok(near.length * DT > patrol.holds - 0.1);
});
test("the boats never lie in each other", () => {
  const { each } = runs(lake, { x: 3000, y: 3000, z: LEVEL, face: 1, v: 0 }, { go: 0 });
  for (const { out, him } of each.slice(-40))
    if (out.patrol.launch) assert.ok(gap(out.patrol.launch.at, him) > 0.1, `${gap(out.patrol.launch.at, him)}`);
});
test("ashore he is not caught: it waits at the bank and goes home", () => {
  const first = runs(canal, START, { go: 0, until: 14 }),
    ashore = runs(canal, START, {
      go: 0,
      until: 90,
      from: first.patrol,
      t0: 14,
      him: () => ({ afloat: false, y: 3020 }),
    });
  assert.equal(ashore.caught, null);
  assert.ok(ashore.each.some((e) => e.out.patrol.launch?.does === "waits"));
  assert.ok(ashore.each.some((e) => e.out.patrol.launch?.does === "home"));
});
test("a few shots stop its motor: it drifts, sees nobody and catches nobody", () => {
  let { patrol: now } = runs(canal, START, { go: 0, until: 14 });
  for (let k = 1; k < patrol.hits; k += 1) {
    now = struck(now, 14);
    assert.notEqual(now.launch?.does, "drifts");
  }
  now = struck(now, 14);
  const { caught, each } = runs(canal, START, { go: 0, until: 40, from: now, t0: 14 });
  assert.equal(caught, null);
  assert.ok(each.every((e) => e.out.patrol.launch?.does === "drifts" && !e.out.sees && !e.out.push));
  assert.ok(Math.abs(each.at(-1)?.out.patrol.launch?.at.v ?? 9) < 0.1);
});
test("nobody wanted, nobody comes; near the War Memorial it never does", () => {
  assert.equal(runs(canal, START, { him: () => ({ leaves: 0 }), until: 30 }).patrol.launch, null);
  const sea: Water = () => LEVEL,
    { each } = runs(sea, { x: GRAVE.x + 90, y: GRAVE.y, z: LEVEL, face: Math.PI, v: 0 }, { until: 60 });
  assert.ok(each.some((e) => e.out.patrol.launch));
  for (const { out } of each)
    if (out.patrol.launch)
      assert.ok(Math.hypot(out.patrol.launch.at.x - GRAVE.x, out.patrol.launch.at.y - GRAVE.y) >= 70);
});
/** A pier with three fingers on a bank, like the one at Dow's Lake. */
const pier: Water = (x, y) =>
  y < 3000 ||
  (Math.abs(x - 3000) < 1.5 && y < 3040) ||
  [3010, 3022, 3034].some((k) => Math.abs(y - k) < 1 && Math.abs(x - 3000) < 14)
    ? null
    : lake(x, y);
test("wherever it lies between the piers, it finds a way out and comes to him", () => {
  let seed = 7;
  const toss = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    },
    left: string[] = [];
  for (let n = 0; n < 120; n += 1) {
    const at: Helm = { x: 2982 + toss() * 36, y: 3001 + toss() * 40, z: LEVEL, face: toss() * 6.28, v: 0 };
    if (!fits(at, patrol.boat, pier)) {
      n -= 1;
      continue;
    }
    const from: Patrol = {
      ...NONE,
      since: 0,
      launch: {
        at,
        does: "comes",
        since: 0,
        hits: 0,
        saw: 0,
        last: at,
        near: null,
        stuck: 0,
        how: -1,
        way: 1,
        backs: -Infinity,
      },
    };
    if (runs(pier, { x: 3000, y: 3090, z: LEVEL, face: 0, v: 0 }, { go: 0, until: 80, from }).caught === null)
      left.push(`${at.x.toFixed(1)} ${at.y.toFixed(1)} ${at.face.toFixed(2)}`);
  }
  assert.deepEqual(left, []);
});
test("in a boat of their own he is faster, but only a little", () => {
  const { each } = runs(
      lake,
      { x: 2860, y: 3000, z: LEVEL, face: 0, v: 0 },
      { until: 40, him: () => ({ pace: 12.5 }) },
    ),
    most = Math.max(...each.map((e) => e.out.patrol.launch?.at.v ?? 0));
  assert.ok(most > patrol.boat.pace * 1.3 && most < 12.5, `${most}`);
});

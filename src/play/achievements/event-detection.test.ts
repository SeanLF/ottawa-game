import assert from "node:assert/strict";
import { test } from "node:test";
import type { Event } from "../../base/core/game-events.ts";
import { begun, type Sight, watch } from "./event-detection.ts";

const start: Sight = { t: 0, x: 0, y: 0, lift: 0, tilt: 0, ride: "walk", season: "winter", snowing: 0, out: true },
  gate = [{ name: "Gate", x: 0, y: 200, far: 30 }];
const live = (seconds: number, at: (t: number) => Partial<Sight>): Event[] => {
  let memory = begun({ ...start, ...at(0) });
  const all: Event[] = [];
  for (let t = 0.1; t <= seconds + 1e-6; t += 0.1) {
    const next = watch(memory, { ...start, t, ...at(t) }, gate);
    memory = next.memory;
    all.push(...next.events);
  }
  return all;
};
const sum = (all: Event[], what: string, kind = ""): number =>
  all.filter((e) => e.what === what && (!kind || e.kind === kind)).reduce((s, e) => s + e.much, 0);
test("the metres are counted for what he rode, not for a jump across the city", () => {
  const all = live(60, (t) => ({ x: t * 5 + (t > 30 ? 4000 : 0), ride: t < 20 ? "horse" : "bike" }));
  assert.ok(Math.abs(sum(all, "rode", "horse") - 100) < 2, String(sum(all, "rode", "horse")));
  assert.ok(Math.abs(sum(all, "rode", "bike") - 200) < 26, String(sum(all, "rode", "bike")));
  assert.deepEqual(
    all.filter((e) => e.what === "mounted").map((e) => e.kind),
    ["horse", "bike"],
  );
});
test("a minute of sky has to be one minute without looking away", () => {
  const longest = (at: (t: number) => Partial<Sight>) =>
    Math.max(
      0,
      ...live(90, at)
        .filter((e) => e.what === "sky")
        .map((e) => e.much),
    );
  assert.ok(longest(() => ({ tilt: 0.9 })) >= 60);
  assert.ok(longest((t) => ({ tilt: t % 40 < 1 ? 0 : 0.9 })) < 60);
  assert.equal(
    longest(() => ({ tilt: 0.9, out: false })),
    0,
  );
});
test("a place is reported once when he comes, and not from high above", () => {
  assert.equal(live(60, (t) => ({ y: t * 5 })).filter((e) => e.what === "place").length, 1);
  assert.equal(live(60, (t) => ({ y: t * 5, lift: 80 })).filter((e) => e.what === "place").length, 0);
});

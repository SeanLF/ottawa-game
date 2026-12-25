import assert from "node:assert/strict";
import { test } from "node:test";
import { air, breaks, ground, type Helm, next, parked, type Run, stands } from "./run.ts";

const DT = 1 / 120, still: Helm = { ahead: 0, side: 0, hurry: false, up: 0, tilt: 0, look: 0 };
/** Goes on until `until` says so; the look turns with the plane. */
const goes = (from: Run, helm: Partial<Helm>, until: (r: Run) => boolean, most = 120): { run: Run; seconds: number; far: number; touched: number | null } => {
  let run = from, look = from.face, far = 0, touched: number | null = null;
  for (let t = 0; t < most; t += DT) { const n = next(run, { ...still, look, ...helm }, DT); run = n.run; look += n.turned; far += run.v * DT; touched = n.touched ?? touched; if (until(run)) return { run, seconds: t, far, touched }; }
  throw new Error("it never came to that");
};
/** By itself it only climbs away from the runway; higher he has to look up. */
const up = (): Run => goes(parked(0), { ahead: 1, tilt: 0.3 }, (r) => r.lift > 60).run;
test("left alone it climbs away from the ground and then flies level", () => { let r = parked(0); for (let k = 0; k < 7200; k += 1) r = next(r, { ...still, ahead: 1 }, DT).run; assert.ok(!r.down && r.lift > air.climbs && r.lift < 60 && Math.abs(r.up) < 0.1, `${r.lift} m, ${r.up} m/s`); });
test("it needs a run before it lifts, and one runway is long enough", () => {
  const { far, seconds } = goes(parked(0), { ahead: 1 }, (r) => !r.down);
  assert.ok(far > 250 && far < 1500 && seconds > 8, `${far} m in ${seconds} s`);
});
test("it flies level and never slower than it can, even with the stick pulled back", () => { let r = up(); for (let k = 0; k < 6000; k += 1) r = next(r, { ...still, ahead: -1, look: r.face }, DT).run; assert.ok(!r.down && r.v >= air.least - 1e-6 && r.lift > 20); });
test("it turns wide", () => { const r = up(), { run } = goes(r, { side: 1 }, (n) => Math.abs(n.face) > 1, 60); assert.ok(run.v / air.turn > 400 && run.bank > 0.3); });
test("a gentle approach lands softly and a dive breaks it", () => {
  const soft = goes(up(), { ahead: -1, tilt: -0.25 }, (r) => r.down), hard = goes(up(), { tilt: -0.6 }, (r) => r.down);
  assert.ok(soft.touched !== null && !breaks(soft.touched), String(soft.touched));
  assert.ok(hard.touched !== null && breaks(hard.touched), String(hard.touched));
});
test("it stops after a landing, and then he can get off", () => { const { run } = goes({ ...up(), lift: 0, down: true }, { ahead: -1 }, stands); assert.ok(run.v < ground.steps); });
test("it backs out of its stand, slowly", () => assert.ok(goes(parked(0), { ahead: -1 }, (r) => r.v <= -ground.back + 1e-6).run.v >= -ground.back));
test("it never flies higher than the city is drawn", () => { let r = up(); for (let k = 0; k < 12000; k += 1) r = next(r, { ...still, ahead: 1, hurry: true, tilt: 1, look: r.face }, DT).run; assert.ok(r.lift <= air.ceiling + 5, String(r.lift)); });

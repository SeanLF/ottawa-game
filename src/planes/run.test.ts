import assert from "node:assert/strict";
import { test } from "node:test";
import { CRASH } from "../fly/flight.ts";
import fighters from "./fighters.json" with { type: "json" };
import { FIGHTER, KINDS, offPlane, REACH } from "./hull.ts";
import { air, bends, breaks, ground, type Helm, next, parked, type Run, stands } from "./run.ts";
import { atBridge, atPlane, dented, exits, OUTLINES, type Solid, taxied } from "./taxi.ts";

const DT = 1 / 120,
  still: Helm = { ahead: 0, side: 0, hurry: false, up: 0, tilt: 0, look: 0 };
/** Goes on until `until` says so; the look turns with the plane. */
const goes = (
  from: Run,
  helm: Partial<Helm>,
  until: (r: Run) => boolean,
  most = 120,
): { run: Run; seconds: number; far: number; touched: number | null } => {
  let run = from,
    look = from.face,
    far = 0,
    touched: number | null = null;
  for (let t = 0; t < most; t += DT) {
    const n = next(run, { ...still, look, ...helm }, DT);
    run = n.run;
    look += n.turned;
    far += run.v * DT;
    touched = n.touched ?? touched;
    if (until(run)) return { run, seconds: t, far, touched };
  }
  throw new Error("it never came to that");
};
/** By itself it only climbs away from the runway; higher he has to look up. */
const up = (): Run => goes(parked(0), { ahead: 1, tilt: 0.3 }, (r) => r.lift > 60).run;
test("left alone it climbs away from the ground and then flies level", () => {
  let r = parked(0);
  for (let k = 0; k < 7200; k += 1) r = next(r, { ...still, ahead: 1 }, DT).run;
  assert.ok(!r.down && r.lift > air.climbs && r.lift < 60 && Math.abs(r.up) < 0.1, `${r.lift} m, ${r.up} m/s`);
});
test("it needs a run before it lifts, and one runway is long enough", () => {
  const { far, seconds } = goes(parked(0), { ahead: 1 }, (r) => !r.down);
  assert.ok(far > 250 && far < 1500 && seconds > 8, `${far} m in ${seconds} s`);
});
test("it flies level and never slower than it can, even with the stick pulled back", () => {
  let r = up();
  for (let k = 0; k < 6000; k += 1) r = next(r, { ...still, ahead: -1, look: r.face }, DT).run;
  assert.ok(!r.down && r.v >= air.least - 1e-6 && r.lift > 20);
});
test("it turns wide", () => {
  const r = up(),
    { run } = goes(r, { side: 1 }, (n) => Math.abs(n.face) > 1, 60);
  assert.ok(run.v / air.turn > 400 && run.bank > 0.3);
});
test("a gentle approach lands softly and a dive breaks it", () => {
  const soft = goes(up(), { ahead: -1, tilt: -0.25 }, (r) => r.down),
    hard = goes(up(), { tilt: -0.6 }, (r) => r.down);
  assert.ok(soft.touched !== null && !breaks(soft.touched), String(soft.touched));
  assert.ok(hard.touched !== null && breaks(hard.touched), String(hard.touched));
});
test("it stops after a landing, and then he can get off", () => {
  const { run } = goes({ ...up(), lift: 0, down: true }, { ahead: -1 }, stands);
  assert.ok(run.v < ground.steps);
});
test("it backs out of its stand, slowly", () =>
  assert.ok(goes(parked(0), { ahead: -1 }, (r) => r.v <= -ground.back + 1e-6).run.v >= -ground.back));
test("it never flies higher than the city is drawn", () => {
  let r = up();
  for (let k = 0; k < 12000; k += 1) r = next(r, { ...still, ahead: 1, hurry: true, tilt: 1, look: r.face }, DT).run;
  assert.ok(r.lift <= air.ceiling + 5, String(r.lift));
});

/** Two of the houses at YOW, as the far city has them, and one stand of the terminal with the bridge beside its nose. */
const HOUSES = [
    [2332, -11064, 228, 36, 143],
    [2185, -10920, 180, 96, 143],
  ],
  STAND = { x: 2354.8, y: -11182.3, face: 0.803 },
  KIND = 0;
const inHouse = (x: number, y: number): boolean =>
  HOUSES.some(([hx, hy, long, wide, turn]) => {
    const a = (turn * Math.PI) / 180,
      dx = x - hx,
      dy = y - hy;
    return (
      Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < long / 2 &&
      Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < wide / 2
    );
  });
const airport: Solid = (x, y, high, round) => (high < 12.8 && inHouse(x, y)) || atBridge(x, y, high, round);
/** He sits in it and holds the stick for a while, one stretch after the other; ends when it is a wreck. */
const drives = (
  from: { x: number; y: number; face: number },
  solid: Solid,
  ...stretches: [seconds: number, helm: Partial<Helm>][]
) => {
  let { x, y } = from,
    run = parked(from.face),
    harm = 0,
    look = from.face;
  const met: string[] = [];
  for (const [seconds, helm] of stretches)
    for (let t = 0; t < seconds; t += DT) {
      const n = next(run, { ...still, look, ...helm }, DT),
        step = taxied(KIND, x, y, run, n.run, DT, solid);
      if (step.met && dented(harm, n.run.v) > harm) {
        harm = dented(harm, n.run.v);
        met.push(`${step.met} at ${Math.abs(n.run.v).toFixed(0)}`);
      }
      ({ x, y, run } = step);
      look = run.face;
      for (const { ahead, aside, high, round } of OUTLINES[KIND]) {
        const c = Math.cos(run.face),
          s = Math.sin(run.face);
        assert.ok(
          !solid(x + c * ahead - s * aside, y + s * ahead + c * aside, high + run.lift, round),
          `it stands in something at ${x.toFixed(0)}, ${y.toFixed(0)}`,
        );
      }
      if (harm >= 1) return { x, y, run, harm, met };
    }
  return { x, y, run, harm, met };
};
test("on its stand nothing touches the plane", () => {
  const c = Math.cos(STAND.face),
    s = Math.sin(STAND.face);
  for (const outline of OUTLINES)
    for (const { ahead, aside, high, round, part } of outline)
      assert.ok(!airport(STAND.x + c * ahead - s * aside, STAND.y + s * ahead + c * aside, high, round), part);
});
test("back for 6 s and then full power: a wing meets the bridge beside it, long before the nose is at the house", () => {
  const { harm, met, x, y, run } = drives(STAND, airport, [6, { ahead: -1 }], [12, { ahead: 1 }]);
  assert.match(met.join(), /^left wing at 1\d$/);
  assert.ok(
    harm > 0.3 && harm < 1 && stands(run) && Math.hypot(x - STAND.x, y - STAND.y) < 16,
    `${harm} at ${x}, ${y}`,
  );
});
test("with a longer run it is a wreck there, and he gets out of it", () => {
  const { harm, met, x, y, run } = drives(STAND, airport, [12, { ahead: -1 }], [12, { ahead: 1 }]);
  assert.equal(harm, 1);
  assert.match(met.join(), /^left wing at 2\d$/);
  assert.ok(exits(KIND, x, y, run.face).some((q) => !airport(q.x, q.y, 1, 0.3)));
});
test("slowly it only gets a dent, stands, and can back away", () => {
  const { harm, met, run, x, y } = drives(STAND, airport, [8, { ahead: 0.12 }], [12, { ahead: 0.12 }]);
  assert.ok(met.length === 1 && harm > 0 && harm < 0.7, `${met.join()} ${harm}`);
  assert.ok(stands(run));
  const away = drives({ x, y, face: run.face }, airport, [5, { ahead: -1 }]);
  assert.ok(Math.hypot(away.x - x, away.y - y) > 8);
});
test("the wing tips stop at a plane on the next stand", () => {
  const other = atPlane({ kind: 0, x: 60, y: 33, way: 0 }),
    { met, x } = drives({ x: 0, y: 0, face: 0 }, other, [30, { ahead: 0.1 }]);
  assert.match(met[0], /^left wing/);
  assert.ok(x < 75, `${x}`);
  assert.deepEqual(
    drives({ x: 0, y: 0, face: 0 }, atPlane({ kind: 0, x: 60, y: 45, way: 0 }), [12, { ahead: 0.3 }]).met,
    [],
  );
});
test("dents add up to a wreck, and a touch at walking pace leaves none", () => {
  assert.equal(dented(0, 1), 0);
  let harm = 0,
    touches = 0;
  while (harm < 1 && touches < 50) {
    harm = dented(harm, 6);
    touches += 1;
  }
  assert.ok(touches >= 4 && touches <= 8, `${touches}`);
  assert.equal(dented(0, CRASH), 1);
});
test("from the approach to the door: a soft touch, a stop on the runway, and he stands beside it", () => {
  const { run, touched } = goes({ ...up(), lift: 60 }, { ahead: -1, tilt: -0.25 }, (r) => r.down);
  assert.ok(touched !== null && !breaks(touched) && !stands(run), `${touched} m/s down, ${run.v} m/s along`);
  const { run: ends, far, seconds } = goes(run, { ahead: -1 }, stands);
  assert.ok(far < 700 && seconds < 20, `${far} m in ${seconds} s`);
  const [door] = exits(KIND, 0, 0, ends.face),
    c = Math.cos(ends.face),
    s = Math.sin(ends.face),
    off = offPlane(KIND, door.x * c + door.y * s, door.y * c - door.x * s);
  assert.ok(off > 2.5 && off < REACH, `${off} m from it, so he can also take it again`);
});
test("the fighter needs a third of the run, climbs steeply, turns hard, and stays under the same ceiling", () => {
  const fighter = parked(0, "fighter"),
    { far, run } = goes(fighter, { ahead: 1 }, (r) => !r.down),
    heavy = goes(parked(0), { ahead: 1 }, (r) => !r.down);
  assert.ok(far < heavy.far / 1.6 && far > 100, `${far} of ${heavy.far}`);
  let r = run,
    high = 0;
  for (let k = 0; k < 60 / DT; k += 1) {
    r = next(r, { ...still, ahead: 1, hurry: true, tilt: 1.2, look: r.face }, DT).run;
    high = Math.max(high, r.lift);
  }
  assert.ok(high > 1400 && high < 1540, String(high));
  assert.ok(r.burns && r.craft === "fighter");
  const turns = goes({ ...r, lift: 800, pitch: 0 }, { ahead: 0, side: 1 }, (n) => Math.abs(n.face) > 1.5, 20);
  assert.ok(turns.seconds < 11 && (bends(turns.run) * turns.run.v) / 9.81 <= 7.01, `${turns.seconds} s`);
});
test("the fighters stand clear of each other", () => {
  for (const [k, [x, y]] of fighters.entries())
    for (const [a, b] of fighters.slice(k + 1)) assert.ok(Math.hypot(a - x, b - y) > KINDS[FIGHTER].long * 2 + 6);
});

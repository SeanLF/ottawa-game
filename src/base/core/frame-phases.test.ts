import assert from "node:assert/strict";
import test from "node:test";
import { type Frame, outdoorStep, type Phase, peopleStep, type Step, stepIn, stepping } from "./frame-phases.ts";

const frame: Frame = {
  dt: 0.016,
  calm: 0.01,
  snow: 0.5,
  snowing: 0,
  rain: 0,
  open: true,
  out: true,
  now: 16,
  raw: 16,
  paged: false,
  clock: 0,
  count: 1,
};
const plain = <T>(_: string, part: () => T, __: T): T => part();

test("steps run in list order inside a phase and only in their phase", () => {
  const ran: string[] = [];
  const make = (name: string, phase: Phase): Step => ({
    name,
    phase,
    step: () => {
      ran.push(name);
    },
  });
  const { run } = stepping(
    [make("one", "air"), make("two", "move"), make("three", "air"), make("four", "draw"), make("five", "air")],
    { safe: plain, now: () => 0 },
  );
  run("air", frame);
  assert.deepEqual(ran, ["one", "three", "five"]);
  ran.length = 0;
  run("move", frame);
  assert.deepEqual(ran, ["two"]);
  run("draw", frame);
  assert.deepEqual(ran, ["two", "four"]);
});

test("a fault in the first step is told with its name and the second still runs", () => {
  const ran: string[] = [],
    told: string[] = [];
  const safe = <T>(name: string, part: () => T, otherwise: T): T => {
    try {
      return part();
    } catch {
      told.push(name);
      return otherwise;
    }
  };
  const { run } = stepping(
    [
      {
        name: "first",
        phase: "air",
        step: () => {
          throw new Error("broken");
        },
      },
      {
        name: "second",
        phase: "air",
        step: () => {
          ran.push("second");
        },
      },
    ],
    { safe, now: () => 0 },
  );
  run("air", frame);
  assert.deepEqual(told, ["first"]);
  assert.deepEqual(ran, ["second"]);
});

test("two steps with one name throw when the runner is made", () => {
  const one: Step = {
      name: "same",
      phase: "air",
      step: () => {},
    },
    two: Step = {
      name: "same",
      phase: "move",
      step: () => {},
    };
  assert.throws(() => stepping([one, two], { safe: plain, now: () => 0 }), /same/);
});

test("times give each step's sum and longest in ms and start again from zero", () => {
  let t = 0,
    calls = 0;
  const { run, times } = stepping(
    [
      {
        name: "varying",
        phase: "air",
        step: () => {
          calls += 1;
          t += calls === 1 ? 4 : 2;
        },
      },
      {
        name: "steady",
        phase: "air",
        step: () => {
          t += 1;
        },
      },
    ],
    { safe: plain, now: () => t },
  );
  run("air", frame);
  run("air", frame);
  assert.deepEqual(times(), { varying: [6, 4], steady: [2, 1] });
  assert.deepEqual(times(), { varying: [0, 0], steady: [0, 0] });
  run("air", frame);
  assert.deepEqual(times(), { varying: [2, 2], steady: [1, 1] });
});

test("a step for the outdoors waits while the player cannot see out, and a lacking one waits too", () => {
  const ran: string[] = [];
  const { run, times } = stepping(
    [
      peopleStep("inside", () => {
        ran.push("inside");
      }),
      outdoorStep("outside", () => {
        ran.push("outside");
      }),
    ],
    { safe: plain, now: () => 0 },
  );
  run("people", frame);
  assert.deepEqual(ran, ["inside", "outside"]);
  ran.length = 0;
  run("people", { ...frame, out: false });
  assert.deepEqual(ran, ["inside"]);
  ran.length = 0;
  run("people", frame, (name) => name === "inside");
  assert.deepEqual(ran, ["outside"]);
  assert.deepEqual(Object.keys(times()), ["inside", "outside"]);
});

test("an unguarded step throws past the runner, and a step that is not due is not called at all", () => {
  const called: string[] = [];
  const safe = <T>(name: string, part: () => T, _: T): T => {
    called.push(name);
    return part();
  };
  const { run } = stepping(
    [
      { name: "resting", phase: "air", when: () => false, step: () => assert.fail("not due") },
      { name: "kept", phase: "air", step: () => {} },
      stepIn("air", "bare", () => {
        throw new Error("broken");
      }),
    ],
    { safe, now: () => 0 },
  );
  assert.throws(() => run("air", frame), /broken/);
  assert.deepEqual(called, ["kept"]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { pilot, wished } from "./vehicle-input.ts";

const sample = (up: number) => ({ walk: [0.3, -0.2] as const, look: [0, 0] as const, up, hurry: false });

test("a held flight trigger does not become a drive trigger until it is released", () => {
  const steer = pilot(),
    feet = () => ({ pad: true, steers: "feet" as const, means: "flies" as const, lift: 0 }),
    ride = () => ({ pad: true, steers: "ride" as const, means: "drives" as const, lift: 0 });
  assert.equal(steer(sample(0.9), false, 0.1, feet).up, 0.9);
  assert.equal(steer(sample(0.9), false, 0.1, ride).up, 0);
  assert.equal(steer(sample(0.05), false, 0.1, ride).up, 0.05);
  const pressed = steer(sample(0.9), false, 0.1, ride);
  assert.equal(pressed.up, 0.9);
  assert.equal(pressed.hurry, true);
});

test("a trick overrides the pedals, and a normal wish samples the hand before the steering", () => {
  const steer = pilot(),
    keyboard = () => ({ pad: false, steers: "ride" as const, means: "drives" as const, lift: 0 }),
    controls = steer(sample(0.9), false, 0.1, keyboard),
    reads: string[] = [],
    io = {
      look: () => 1,
      hand: () => {
        reads.push("hand");
        return 0.8;
      },
      side: (trick: boolean) => {
        reads.push(trick ? "trick" : "steer");
        return 0.5;
      },
    };
  assert.deepEqual(wished(controls, { helpless: true, drives: true }, io), {
    hand: false,
    ahead: 0,
    side: 0,
    go: 0,
    brake: 0,
    hurry: false,
    look: 1,
  });
  assert.deepEqual(reads, []);
  assert.deepEqual(wished(controls, { helpless: false, drives: true, wheel: { brakes: 0.4 } }, io), {
    hand: false,
    ahead: 0,
    side: 0.5,
    go: 0.3,
    brake: 0.4,
    hurry: false,
    look: 1,
  });
  assert.deepEqual(wished(controls, { helpless: false, drives: true }, io), {
    hand: true,
    ahead: -0.2,
    side: 0.5,
    go: 0,
    brake: 0.2,
    hurry: false,
    look: 1,
  });
  assert.deepEqual(reads, ["trick", "hand", "steer"]);
});

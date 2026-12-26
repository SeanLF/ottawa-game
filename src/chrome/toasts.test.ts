import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { busy, onRing, post } from "./toasts.ts";

test("achievements come one at a time, wait while the police are after him", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 0;
  mock.method(performance, "now", () => clock);
  const came: string[] = [], pass = (ms: number): void => { for (let t = 0; t < ms; t += 100) { clock += 100; mock.timers.tick(100); } };
  onRing((id, on) => { if (on) came.push(id); });
  busy(true);
  post({ title: "One", line: "a", reward: "b", feat: "one", least: 7000 });
  post({ title: "Two", line: "a", reward: "b", feat: "two", least: 7000 });
  pass(5000);
  assert.deepEqual(came, []);
  busy(false);
  pass(1000);
  assert.deepEqual(came, []);
  pass(600);
  assert.deepEqual(came, ["one"]);
  pass(5000);
  assert.deepEqual(came, ["one"]);
  pass(5000);
  assert.deepEqual(came, ["one", "two"]);
  mock.timers.reset();
});

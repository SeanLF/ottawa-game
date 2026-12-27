import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { busy, onRing, post, toasts } from "./toasts.ts";

/** One clock for the whole file, as the page has: the line remembers when the last card goes. */
let clock = 0;
mock.timers.enable({ apis: ["setTimeout"] });
mock.method(performance, "now", () => clock);
const pass = (ms: number): void => {
  for (let t = 0; t < ms; t += 100) {
    clock += 100;
    mock.timers.tick(100);
  }
};
test("achievements come one at a time, wait while the police are after him", () => {
  const came: string[] = [];
  onRing((id, on) => {
    if (on) came.push(id);
  });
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
});
test("a level waits as an achievement does, has no voice, and the newest of a skill counts", () => {
  pass(20000);
  const heard: string[] = [],
    shown: string[] = [];
  mock.method(toasts, "add", (t: { data?: { title: string; level?: number } }) => {
    shown.push(`${t.data?.title} ${t.data?.level}`);
    return "";
  });
  onRing((id, on) => {
    if (on) heard.push(id);
  });
  busy(true);
  for (const level of [2, 3]) post({ title: "Cycling", level, reward: "9% more top speed.", least: 6000 });
  pass(5000);
  assert.deepEqual(shown, []);
  busy(false);
  pass(2000);
  assert.deepEqual([shown, heard], [["Cycling 3"], []]);
});
test("plain news stands one at a time, and nothing is lost while it waits", () => {
  pass(20000);
  const shown: string[] = [],
    ends: (() => void)[] = [];
  mock.method(toasts, "add", (t: { title: string; onClose?: () => void }) => {
    shown.push(t.title);
    if (t.onClose) ends.push(t.onClose);
    return "";
  });
  busy(false);
  for (const title of ["A", "B", "C"]) post({ title });
  const first = shown.length;
  ends.at(-1)?.();
  pass(1000);
  ends.at(-1)?.();
  pass(1000);
  ends.at(-1)?.();
  pass(1000);
  assert.ok(first <= 1);
  assert.deepEqual(shown, ["A", "B", "C"]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { type Alarm, alarms, delayOf } from "./alarm.ts";

const shot = (t: number, x = 0): Alarm => ({ kind: "shot", x, y: 0, by: "player", t });
test("a shot is heard within 60 m by everybody and beyond 90 m by nobody", () => {
  const { raise, heard } = alarms();
  raise(shot(10));
  for (let own = 0; own < 200; own += 1) {
    assert.ok(heard({ x: 60, y: 0, own }, 0, 11.1));
    assert.equal(heard({ x: 91, y: 0, own }, 0, 11.1), null);
  }
});
test("they do not all jump in the same frame: the delays spread from 0.2 to 1 s", () => {
  const all = Array.from({ length: 60 }, (_, own) => delayOf(own)).sort((a, b) => a - b);
  assert.ok(all[0] < 0.25 && all[59] > 0.95);
  assert.ok(all.every((d, k) => k === 0 || d - all[k - 1] < 0.05));
  const { raise, heard } = alarms();
  raise(shot(10));
  assert.equal(heard({ x: 5, y: 0, own: 7 }, 0, 10.1), null);
});
test("a shot he reacted to already is no news, the next one is", () => {
  const { raise, heard } = alarms();
  raise(shot(10));
  raise(shot(14, 3));
  assert.equal(heard({ x: 5, y: 0, own: 1 }, 0, 20)?.t, 14);
  assert.equal(heard({ x: 5, y: 0, own: 1 }, 14, 20), null);
});
test("a gun he cannot see does not hide the shot he heard", () => {
  const { raise, heard } = alarms();
  raise(shot(10));
  raise({ ...shot(10.5), kind: "weapon" });
  assert.equal(heard({ x: 5, y: 0, own: 1 }, 0, 12, () => false)?.kind, "shot");
  assert.equal(heard({ x: 5, y: 0, own: 1 }, 0, 12, () => true)?.kind, "weapon");
});
test("every shot is told at once to whoever listens, a scream at the same place once a second", () => {
  const { raise, on } = alarms(),
    told: string[] = [],
    off = on((a) => told.push(a.kind));
  raise(shot(1));
  raise(shot(1.2));
  raise({ ...shot(1.3), kind: "scream" });
  raise({ ...shot(1.5), kind: "scream" });
  raise({ ...shot(2.6), kind: "scream" });
  off();
  raise(shot(3));
  assert.deepEqual(told, ["shot", "shot", "scream", "scream"]);
});

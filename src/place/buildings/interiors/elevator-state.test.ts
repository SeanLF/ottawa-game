import assert from "node:assert/strict";
import { test } from "node:test";
import { barred, height, type Ride, rests, step, TIMES } from "./elevator-state.ts";

const DT = 1 / 60,
  him = { near: true, within: true, asked: false };
const until = (
  r: Ride,
  done: (r: Ride) => boolean,
  asked = false,
): { ride: Ride; seconds: number; moved: number[] } => {
  const moved: number[] = [];
  let seconds = 0;
  for (; !done(r) && seconds < 20; seconds += DT) {
    const next = step(r, DT, { ...him, asked });
    if (next.moves) moved.push(r.open);
    r = next.ride;
  }
  return { ride: r, seconds, moved };
};

test("he is put on the other floor once, and only behind doors that are quite shut", () => {
  const open = until(rests(0), (r) => r.open === 1).ride,
    shuts = step(open, DT, { ...him, asked: true }).ride,
    up = until(shuts, (r) => r.act === "waits" && r.open === 1);
  assert.equal(up.moved.length, 1);
  assert.ok(up.moved[0] <= DT / TIMES.door);
  assert.equal(up.ride.stop, 1);
  const down = until(step(up.ride, DT, { ...him, asked: true }).ride, (r) => r.act === "waits" && r.open === 1);
  assert.equal(down.ride.stop, 0);
});
test("the doors stay shut for 4 to 6 seconds", () => {
  const away = step({ ...rests(0), act: "shuts" }, DT, him);
  assert.ok(away.moves);
  const { seconds } = until(away.ride, (r) => r.open > 0);
  assert.ok(seconds >= 4 && seconds <= 6, `${seconds}`);
});
test("nobody walks through a door that shuts, moves or has not opened yet", () => {
  assert.ok(barred(rests(0)));
  assert.ok(barred({ ...rests(0), open: 1, act: "shuts" }));
  assert.ok(barred({ ...rests(0), act: "goes" }));
  assert.ok(!barred({ ...rests(0), open: 1 }));
});
test("who walks out while the doors shut stays where he is, and they open for him again", () => {
  const out = step({ ...rests(1), open: 0.5, act: "shuts" }, DT, { near: true, within: false, asked: false });
  assert.equal(out.moves, false);
  assert.equal(out.ride.act, "waits");
  assert.equal(until(out.ride, (r) => r.open === 1).ride.stop, 1);
});
test("it does not leave without him, whatever he presses outside", () => {
  let r: Ride = { ...rests(0), open: 1 };
  for (let k = 0; k < 600; k += 1) r = step(r, DT, { near: true, within: false, asked: true }).ride;
  assert.deepEqual(r, { ...rests(0), open: 1 });
});
test("the display counts from one height to the other and never jumps", () => {
  let r = step({ ...rests(0), act: "shuts" }, DT, him).ride,
    was = height(r, [0, 60]);
  assert.equal(was, 0);
  while (r.act === "goes") {
    r = step(r, DT, him).ride;
    const now = height(r, [0, 60]);
    assert.ok(now >= was && now - was < 0.6, `${was} to ${now}`);
    was = now;
  }
  assert.equal(was, 60);
});

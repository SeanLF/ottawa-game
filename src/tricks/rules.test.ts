import assert from "node:assert/strict";
import { test } from "node:test";
import { rows as rides } from "../player/move.ts";
import { begins, begun, type Doing, goes, type Now, tipped, tricks, turned } from "./rules.ts";

const DT = 1 / 60, now = (more: Partial<Now>): Now => ({ ride: "board", speed: 6, air: false, hop: false, way: [0, 0], ...more }), id = (n: Now, since = 0): string | undefined => begins(n, since)?.id;
const until = (first: Doing, at: (t: number) => Now): { t: number; end: string; most: number } => { let d = first, most = 0; for (let t = DT; t < 20; t += DT) { const { doing, end } = goes(d, at(t), DT); d = doing; most = Math.max(most, d.pitch); if (end) return { t, end, most }; } return { t: 20, end: "never", most }; };

test("a hop alone stays a hop, and only the ride that a trick is for can do it", () => {
  assert.equal(id(now({ air: true })), undefined);
  assert.equal(id(now({ air: true, way: [-1, 0] }), 0.1), "kickflip");
  assert.equal(id(now({ ride: "bike", air: true, way: [-1, 0] }), 0.1), undefined);
  assert.equal(id(now({ ride: "horse", speed: 0, hop: true })), "rear");
  assert.equal(id(now({ ride: "horse", speed: 4, hop: true })), undefined);
  for (const t of tricks) for (const r of t.rides) assert.ok(r in rides && !("engine" in rides[r as keyof typeof rides]), `${t.id} on ${r}`);
});
test("a flip that begins early is round when the board lands, and one that begins late is not", () => {
  const air = 2 * Math.sqrt((2 * rides.board.hop) / 9.81), flip = tricks.find((t) => t.id === "kickflip")!, from = (late: number) => until(begun(flip), (t) => now({ air: t + late < air }));
  assert.equal(from(0.05).end, "landed");
  assert.equal(from(0.6).end, "missed");
  assert.ok(Math.abs(turned({ ...begun(flip), t: flip.seconds }).roll - Math.PI * 2) < 1e-6);
});
test("a wheelie stays up for as long as he holds it, comes down when he lets go, and throws him when he never does", () => {
  const row = tricks.find((t) => t.id === "wheelie")!, held = (most: number) => until(begun(row), (t) => now({ ride: "bike", hop: t < most, way: [0, -1] }));
  const short = held(2);
  assert.ok(short.end === "landed" && short.t > 2 && short.t < 2.6 && short.most > 30 && short.most < 40, JSON.stringify(short));
  assert.equal(held(20).end, "missed");
  const slow = until(begun(row), (t) => now({ ride: "bike", hop: t > 0.25 && t < 2, way: [0, -1] }));
  assert.ok(slow.t > 2, `the key is only known to be held after a quarter of a second: ${slow.t}`);
  assert.equal(until(begun(row), (t) => now({ ride: "bike", hop: true, speed: t < 1 ? 5 : 1 })).end, "landed");
});
test("on one wheel the axle that he stands on does not move", () => {
  for (const pitch of [0.2, 0.6, 1]) { const { ahead, up } = tipped("bike", pitch), x = -0.52, y = 0.35; assert.ok(Math.hypot(ahead + x * Math.cos(pitch) - y * Math.sin(pitch) - x, up + x * Math.sin(pitch) + y * Math.cos(pitch) - y) < 1e-9); }
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { asks, levelAt, type Seen, spare, type Table, until, watch } from "./detail-levels.ts";
import { LEVELS, seenOn, WITHOUT } from "./landmark-marks.ts";
import type { Level } from "./landmark-model.ts";

const HOWS: Seen[] = [true, false].flatMap((fine) =>
    [true, false].flatMap((mid) => [undefined, "shelter"].map((flock) => ({ fine, mid, flock, light: 8 }))),
  ),
  TABLES: Table[] = [LEVELS, WITHOUT, seenOn(LEVELS, 786), LEVELS.slice(1), WITHOUT.slice(1)];

test("a version is asked for up to its border and never beyond it", () => {
  for (const levels of TABLES)
    for (const how of HOWS) {
      const last = new Map<Level, number>();
      for (let far = 0; far < 1400; far += 0.5) {
        const now = levelAt(levels, far, how);
        if (now >= 0) last.set(asks(levels, now, how), far);
      }
      for (const [level, far] of last) {
        const to = until(levels, level, how);
        if (to < 1400) assert.ok(to > far && to <= far + 0.5, `${level} ${far} ${to} ${JSON.stringify(how)}`);
      }
    }
});
test("only a version that stands goes, and only while a farther one stands", () => {
  const stands =
    (...all: Level[]) =>
    (level: Level) =>
      all.includes(level);
  assert.equal(spare(LEVELS, "near", stands("near", "mid")), true);
  assert.equal(spare(LEVELS, "near", stands("near", "far")), true);
  assert.equal(spare(LEVELS, "near", stands("close", "near")), false);
  assert.equal(spare(LEVELS, "near", stands("mid")), false);
  assert.equal(spare(LEVELS, "far", stands("near", "far")), false);
});

const FRAME = 1 / 10;
const walk = (beyond: (t: number) => number, secs: number): number | null => {
  const gone = watch();
  for (let t = 0; t < secs; t += FRAME) if (gone(FRAME, { x: beyond(t), y: 0, lift: 0 }, beyond(t))) return t;
  return null;
};
test("it goes seconds after he walks, runs or drives on, when he cannot be back before it has loaded", () => {
  for (const pace of [1.7, 5.5, 14]) {
    const t = walk((s) => pace * s, 60);
    assert.ok(t !== null, `${pace} m/s`);
    assert.ok(t > 4.9 && t < 15, `${pace} m/s: ${t} s`);
  }
});
test("it stays while he stands at the border, walks to and fro across it, or comes back", () => {
  assert.equal(
    walk(() => 15, 120),
    null,
  );
  assert.equal(
    walk((t) => 15 * Math.sin(t / 5), 120),
    null,
  );
  assert.equal(
    walk((t) => 200 - 1.7 * t, 100),
    null,
  );
});

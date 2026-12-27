import assert from "node:assert/strict";
import { test } from "node:test";
import { centre, type Middle, places, roundTo, settled } from "./round.ts";

interface One {
  x: number;
  y: number;
  name: number;
}
const open = (_x: number, _y: number): boolean => true,
  off = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const stands: Middle = { x: 3, y: -2, way: 0.4, lies: false, side: 1 },
  lies: Middle = { ...stands, lies: true };
const gaps = (all: readonly { x: number; y: number }[]) =>
  Math.min(...all.flatMap((p, k) => all.slice(k + 1).map((o) => off(p, o))));
/** Eight of them come down the same street, one behind the other, and walk to their places. */
const come = (him: Middle, free = open) => {
  const who: One[] = Array.from({ length: 8 }, (_, k) => ({
      x: him.x - 4 - k * 0.3,
      y: him.y + (k % 2) * 0.2,
      name: k,
    })),
    all = places(him),
    mid = centre(him);
  let had = new Map<One, number>(),
    least = Infinity;
  for (let t = 0; t < 12; t += 0.05) {
    had = settled(who, all, had, him, free);
    for (const p of who) {
      const at = all[had.get(p)!],
        to = roundTo(p, mid, at),
        far = off(to, p);
      if (far > 0.05) {
        const go = Math.min(far, 2.8 * 0.05);
        p.x += ((to.x - p.x) / far) * go;
        p.y += ((to.y - p.y) / far) * go;
      }
      if (!at.holds || !him.lies) least = Math.min(least, off(p, mid));
    }
  }
  return { who, had, all, least };
};
test("eight who come from the same side end round him, two hold him, and nobody stands in anybody", () => {
  for (const him of [stands, lies]) {
    const { who, had, all, least } = come(him),
      holds = who.filter((p) => all[had.get(p)!].holds);
    assert.equal(holds.length, 2);
    assert.ok(gaps(who) > 1.1, `${gaps(who)}`);
    for (const p of who) if (!holds.includes(p)) assert.ok(off(p, centre(him)) > 2.1);
    assert.ok(least > 0.7, `${least}`);
  }
});
test("every place keeps its distance from the next one, for more of them than ever come", () => {
  for (const him of [stands, lies, { ...lies, side: -1 as const }])
    assert.ok(gaps(places(him)) > 1.1, `${gaps(places(him))}`);
});
test("most look at him, some look out", () => {
  const mid = centre(stands),
    looks = places(stands)
      .filter((p) => !p.holds)
      .map((p) => Math.cos(p.face - Math.atan2(mid.y - p.y, mid.x - p.x)) > 0);
  assert.ok(looks.filter(Boolean).length > looks.filter((v) => !v).length && looks.includes(false));
});
test("everybody keeps his place, and when a holder is gone the nearest steps up", () => {
  const { who, had, all } = come(lies),
    again = settled(who, all, had, lies, open);
  assert.deepEqual(
    [...again].sort((a, b) => a[1] - b[1]),
    [...had].sort((a, b) => a[1] - b[1]),
  );
  const left = who.filter((p) => had.get(p) !== 0),
    now = settled(left, all, had, lies, open);
  assert.deepEqual([...now.values()].filter((k) => k < 2).sort(), [0, 1]);
  assert.equal(left.filter((p) => now.get(p) !== had.get(p)).length, 1);
});
test("nobody goes to a place inside a wall", () => {
  const { who, had, all } = come(stands, (_x, y) => y < stands.y + 1);
  for (const p of who) assert.ok(all[had.get(p)!].y < stands.y + 1);
});
test("in a corner with no room round him one of them still takes hold", () => {
  const who = [
      { x: -1, y: 0 },
      { x: -2, y: 0 },
    ],
    now = settled(who, places(stands), new Map(), stands, () => false);
  assert.deepEqual([...now.values()], [0]);
});

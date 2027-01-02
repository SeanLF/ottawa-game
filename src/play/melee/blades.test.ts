import assert from "node:assert/strict";
import { test } from "node:test";
import { type Blade, blades, dealt, frameAt, heavy, lands, STILL, swept, swung } from "./blades.ts";

const each = Object.values(blades) as Blade[];
test("one press is one blow that lands once, and the next comes from the other side", () => {
  for (const b of each) {
    const first = swung(STILL, b, 10),
      dt = 1 / 60;
    let hits = 0;
    for (let t = 10; t < 12; t += dt) hits += Number(lands(first, b, t - dt, t));
    assert.equal(hits, 1);
    assert.equal(swung(first, b, 10 + b.winds), first, "a press before the blow is over changes nothing");
    assert.notEqual(swung(first, b, 10 + b.winds + b.next + 0.01).how, first.how);
    assert.equal(swung(first, b, 20).how, b.swings[0], "after a rest he begins with the first again");
  }
});
test("three blows without a pause end in a heavy one, and a pause begins again", () => {
  for (const b of each) {
    let s = STILL,
      t = 10;
    const beat = (): void => {
      const { winds, next } = dealt(b, s);
      t = s.since < 0 ? 10 : s.since + winds + next + 0.05;
      s = swung(s, b, t);
    };
    const chain = [1, 2, 3, 4].map(() => {
      beat();
      return heavy(s);
    });
    assert.deepEqual(chain, [false, false, true, false]);
    beat();
    const late = swung(s, b, s.since + b.winds + b.next + 1);
    assert.equal(late.chain, 1, "he waited too long");
    const last = { ...s, chain: 3 };
    assert.ok(dealt(b, last).push > b.push && dealt(b, last).wide <= 180);
    assert.equal(swung(last, b, last.since + b.winds + b.next + 0.01), last, "after the heavy one he needs longer");
  }
});
test("the arm moves on without a jump and comes back to where it began", () => {
  for (const b of each) {
    const s = swung(STILL, b, 0),
      meets = 11,
      frames = 34;
    let last = 0;
    for (let t = 0; t < b.winds + b.follows; t += 1 / 120) {
      const f = frameAt(s, b, meets, frames, t) ?? -1;
      assert.ok(f >= last && f - last < 4, `${last} to ${f}`);
      last = f;
    }
    assert.ok(last > frames - 2);
    assert.equal(frameAt(s, b, meets, frames, 9), null);
    assert.ok(Math.abs((frameAt(s, b, meets, frames, b.winds) ?? 0) - meets) < 0.01, "it meets when it lands");
  }
});
test("a blow meets who stands before him, not who stands behind him or out of reach", () => {
  const him = { x: 0, y: 0, look: 0 },
    near = { x: 1.2, y: 0.2 },
    side = { x: 0.9, y: 1.1 },
    behind = { x: -1, y: 0 },
    far = { x: 4, y: 0 };
  for (const b of each) assert.deepEqual(swept(him, [far, side, behind, near], b), [near, side]);
  assert.deepEqual(
    swept({ ...him, look: Math.PI * 2 - 0.1 }, [near], blades.bat),
    [near],
    "also when he has turned round once",
  );
  assert.equal(
    swept(
      him,
      Array.from({ length: 9 }, () => near),
      blades.bat,
    ).length,
    blades.bat.most,
  );
});

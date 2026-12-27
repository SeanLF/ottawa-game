import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { clips } from "./clips.ts";
import { GUNS, guns, rolled, slid, sprung } from "./guns.ts";
import { strayed } from "./steady.ts";

/** The pictures come with the assets, which the public code does not hold. */
const PICTURES = new URL("../../wheel/pictures/", import.meta.url),
  here = existsSync(PICTURES);
test("every weapon has its recordings and its picture on the wheel", () => {
  for (const id of GUNS) {
    assert.ok(guns[id].soft || clips[guns[id].sound], `${id} is silent`);
    assert.ok(!here || existsSync(new URL(`${id}.webp`, PICTURES)), `${id} has no picture`);
  }
});
test("lever and hammer are home before the next shot, and the drum has gone one round on", () => {
  for (const id of GUNS) {
    const own = guns[id],
      { turns, every, drum } = own;
    if (!turns) continue;
    assert.ok(turns.to <= every && slid(turns, every) === 0, id);
    if (drum) assert.deepEqual([rolled(own, 0), rolled(own, every)], [0, Math.PI / 3]);
  }
});
test("the pouch of the slingshot is drawn again before the next shot, and his fingers have it when it goes back", () => {
  for (const id of GUNS) {
    const { draws, every } = guns[id];
    if (!draws) continue;
    const { far, snap, takes, until } = draws;
    assert.ok(until <= every, id);
    assert.deepEqual(
      [sprung(draws, every), sprung(draws, snap).pouch, sprung(draws, takes)],
      [{ pouch: 0, hand: 0 }, far, { pouch: far, hand: far }],
    );
  }
});
test("the pump and the bolt are home again before the next shot", () => {
  for (const id of GUNS) {
    const { slides, every } = guns[id];
    if (slides)
      assert.ok(
        slides.to <= every && slid(slides, every) === 0 && slid(slides, (slides.from + slides.to) / 2) === slides.far,
        id,
      );
  }
});
/** Bodies 0.55 m wide in a row, one every 0.7 m: how many get enough pellets of one shot to go down, on average. */
const downed = (
  id: "shotgun" | "sawn",
  far: number,
  { pellets, wide }: { pellets: number; wide: number } = guns[id],
): number => {
  const { blow } = guns[id],
    times = 2000,
    row = [-2, -1, 0, 1, 2];
  let seed = 7,
    all = 0;
  const lot = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let k = 0; k < times; k += 1) {
    const got = row.map(() => 0);
    for (let n = 0; n < pellets; n += 1) {
      const [x, y, z] = n ? strayed([1, 0, 0], (wide * Math.PI) / 180, lot) : [1, 0, 0],
        at = (y / x) * far,
        high = (z / x) * far;
      row.forEach((r, i) => {
        if (Math.abs(at - r * 0.7) < 0.275 && high > -1.2 && high < 0.5) got[i] += blow;
      });
    }
    all += got.filter((g) => g >= 3).length;
  }
  return all / times;
};
test("against a horde a shotgun is wider and goes through, and still fells whoever is close", () => {
  for (const id of ["shotgun", "sawn"] as const) {
    const { pellets, wide, wild } = guns[id],
      more = { pellets: wild?.pellets ?? pellets, wide: wild?.wide ?? wide };
    assert.ok(more.wide > wide && (wild?.through ?? 1) > 1, id);
    for (const far of [5, 10]) assert.ok(downed(id, far, more) >= Math.max(0.95, downed(id, far)), `${id} at ${far} m`);
    assert.ok(downed(id, 30, more) < 0.5, `${id} at 30 m`);
  }
  assert.equal(guns.shotgun.through, 1);
});

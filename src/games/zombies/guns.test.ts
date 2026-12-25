import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { clips } from "./clips.ts";
import { GUNS, guns, rolled, slid, sprung } from "./guns.ts";

/** The pictures come with the assets, which the public code does not hold. */
const PICTURES = new URL("../../wheel/pictures/", import.meta.url), here = existsSync(PICTURES);
test("every weapon has its recordings and its picture on the wheel", () => {
  for (const id of GUNS) { assert.ok(guns[id].soft || clips[guns[id].sound], `${id} is silent`); assert.ok(!here || existsSync(new URL(`${id}.webp`, PICTURES)), `${id} has no picture`); }
});
test("lever and hammer are home before the next shot, and the drum has gone one round on", () => {
  for (const id of GUNS) { const own = guns[id], { turns, every, drum } = own; if (!turns) continue; assert.ok(turns.to <= every && slid(turns, every) === 0, id); if (drum) assert.deepEqual([rolled(own, 0), rolled(own, every)], [0, Math.PI / 3]); }
});
test("the pouch of the slingshot is drawn again before the next shot, and his fingers have it when it goes back", () => {
  for (const id of GUNS) { const { draws, every } = guns[id]; if (!draws) continue; const { far, snap, takes, until } = draws; assert.ok(until <= every, id); assert.deepEqual([sprung(draws, every), sprung(draws, snap).pouch, sprung(draws, takes)], [{ pouch: 0, hand: 0 }, far, { pouch: far, hand: far }]); }
});
test("the pump and the bolt are home again before the next shot", () => {
  for (const id of GUNS) { const { slides, every } = guns[id]; if (slides) assert.ok(slides.to <= every && slid(slides, every) === 0 && slid(slides, (slides.from + slides.to) / 2) === slides.far, id); }
});

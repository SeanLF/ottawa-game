import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { clips } from "./clips.ts";
import { GUNS, guns, slid } from "./guns.ts";

test("every weapon has its recordings and its picture on the wheel", () => {
  for (const id of GUNS) { assert.ok(clips[guns[id].sound], `${id} is silent`); assert.ok(existsSync(new URL(`../../wheel/pictures/${id}.webp`, import.meta.url)), `${id} has no picture`); }
});
test("the pump and the bolt are home again before the next shot", () => {
  for (const id of GUNS) { const { slides, every } = guns[id]; if (slides) assert.ok(slides.to <= every && slid(slides, every) === 0 && slid(slides, (slides.from + slides.to) / 2) === slides.far, id); }
});

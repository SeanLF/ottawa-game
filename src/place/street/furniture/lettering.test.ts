import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, type Tint } from "../../buildings/building-models/signboard.ts";
import { LETTERS, layout, printed, shelf, withSlot } from "./lettering.ts";

const grey = (v: number): Tint => [v, v, v],
  on = (plate: number) => contrast(grey(plate), [...(plate > LETTERS.from ? LETTERS.dark : LETTERS.pale)]);
test("the letters can be read on a plate of any brightness", () => {
  for (let k = 0; k <= 100; k += 1) assert.ok(on(k / 100) >= 3, `plate ${k / 100}: ${on(k / 100).toFixed(1)} to 1`);
});
test("street names and plaques, dark on white, read far better than the limit", () => {
  assert.ok(on(1) >= 10);
});
test("on a corner plate the name is larger than the words for street and avenue, and the numbers stand on a line of their own", () => {
  const [top, tab] = layout(["av.", "King Edward", "Ave.", "236\u2013300"].join("\t")),
    [before, name, after] = top.runs;
  assert.deepEqual(
    [before.text, name.text, after.text, tab.runs[0].text],
    ["av.", "King Edward", "Ave.", "236\u2013300"],
  );
  assert.ok(name.size > 1.4 * before.size && before.size === after.size && tab.middle > top.middle);
});
test("a French street without an English word keeps two parts, and a corner without known numbers has one line", () => {
  const lines = layout(["rue", "Laurier", ""].join("\t"));
  assert.equal(lines.length, 1);
  assert.deepEqual(
    lines[0].runs.map((r) => r.text),
    ["rue", "Laurier"],
  );
});
test("letters on an arm plate keep their shape whatever the width of the plate", () => {
  const width = (wide: number) => layout(`${wide}\tLaurier`)[0].stretch * wide;
  assert.ok(Math.abs(width(1) - width(2.5)) < 1e-9);
});
test("a plate with one word is drawn as before", () => {
  assert.deepEqual(
    layout("Elgin Street")[0].runs.map((r) => r.text),
    ["Elgin Street"],
  );
});

test("a held word keeps its slot when other words replace each other", () => {
  const drawn: [string, number][] = [],
    slots = shelf(2, (word, slot) => drawn.push([word, slot])),
    stop = slots.slot("STOP", true),
    other = slots.slot("Other");
  slots.next();
  const next = slots.slot("Next");
  assert.equal(next, other);
  assert.equal(slots.slot("STOP", true), stop);
  assert.deepEqual(drawn, [
    ["STOP", 0],
    ["Other", 1],
    ["Next", 1],
  ]);
});

test("a word slot goes in the first tone component, where the sign shader reads it", () => {
  const out = withSlot(Float32Array.of(0, 1, 2, 3), 5);
  assert.deepEqual([...out], [5, 1, 2, 3]);
});
test("a printed word fills its own place on the sheet and touches no other", () => {
  const sheet = new Uint8Array(1024 * 4096),
    word = new Uint8ClampedArray(512 * 100 * 4);
  word[0] = 7;
  word[(99 * 512 + 511) * 4] = 9;
  printed(sheet, word, 3);
  assert.equal(sheet[100 * 1024 + 512], 7);
  assert.equal(sheet[199 * 1024 + 1023], 9);
  assert.equal(sheet.filter(Boolean).length, 2);
});

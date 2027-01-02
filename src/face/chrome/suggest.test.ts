import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { learned, partial, suggest, taken } from "./suggest.ts";

const known = ["the", "there", "bridge", "bridges", "bright", "bring", "don't"],
  none = { names: [], own: [], known };
test("the commonest words that go on from what he typed", () => {
  assert.deepEqual(suggest("this bri", none), ["bridge", "bridges", "bright"]);
});
test("nothing is offered between words or after a full stop", () => {
  assert.deepEqual(suggest("the bridge ", none), []);
  assert.deepEqual(suggest("the bridge.", none), []);
});
test("a finished word is not offered again", () => {
  assert.deepEqual(suggest("bridge", none), ["bridges"]);
});
test("the street he looks at comes whole, with its capitals", () => {
  const [first] = suggest("hole on ri", { ...none, names: ["Rideau Street"] });
  assert.equal(first, "Rideau Street");
  assert.equal(taken("hole on ri", first), "hole on Rideau Street ");
});
test("a capital he typed stays, and all capitals go on in capitals", () => {
  assert.deepEqual(suggest("Bridg", none), ["Bridge", "Bridges"]);
  assert.deepEqual(suggest("BRIDG", none), ["BRIDGE", "BRIDGES"]);
});
test("an apostrophe belongs to the word", () => {
  assert.equal(partial("I don'"), "don'");
  assert.deepEqual(suggest("I don'", none), ["don't"]);
});
test("his own words come first, a slip he made once does not", () => {
  const own = learned(["the brigantine is stuck", "brigantine again, and a brigde"]);
  assert.deepEqual(own, ["brigantine"]);
  assert.equal(suggest("brig", { ...none, own })[0], "brigantine");
});
test("the list on the page has the everyday words of a note, in Canadian spelling", () => {
  const words = new Set(readFileSync(new URL("./words.txt", import.meta.url), "utf8").split("\n"));
  for (const w of ["the", "wall", "street", "colour", "neighbour", "centre", "sidewalk", "invisible", "doesn't"])
    assert.ok(words.has(w), w);
  assert.ok(!words.has("color"));
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { creditsOf, open } from "./credits.ts";
import { leaks } from "./private.ts";
import { callsOf, namesIn, piecesOf, shapesIn } from "./wanted.ts";

const asks = (code: string, file: string): boolean => { const known = new Set(namesIn(code)); return callsOf(file).some((n) => known.has(n)) || shapesIn(code).some((s) => s.test(`/${file}`)); };
test("a file is wanted when the page speaks its name, whole or without its level and its body", () => {
  for (const [code, file, yes] of [
    ["x=`me-4`", "models/folk/me-4.bones", true], ["x=`me-4`", "models/folk/me-3.bones", false],
    ['{"id":"Male_Adult_01"}', "models/folk/Male_Adult_01-near.glb", true], ["x=`coat-3`", "models/folk/Male_Adult_01-coat-3-far.glb", true], ["x=`coat-3`", "models/folk/Male_Adult_01-coat-2-far.glb", false],
    ["x=`undead-5`", "models/folk/undead-5-Female_Child.pose", true], ['{"title":"Harbor","id":"harbor"}', "models/music/harbor.m4a", true], ['{"clips":{"roof":-18}}', "sounds/said-roof.m4a", true],
  ] as const) assert.equal(asks(code, file), yes, file);
});
test("an address that is put together from parts asks for every file of its shape", () => {
  const code = "fetch(`/models/folk/${e}-gear.json`);load(`/models/folk/dog-2-${e}-${t}.glb`);load(`/models/folk/${e}-${t}.glb`);load(`/models/folk/${e}-near.glb`)";
  assert.equal(asks(code, "models/folk/paintball-1-gear.json"), true);
  assert.equal(asks(code, "models/folk/dog-2-husky-far.glb"), true);
  assert.equal(asks(code, "models/folk/dog-husky-far.glb"), false);
  assert.equal(shapesIn(code).length, 2);
});
test("the land asks for the edition its list names", () => { assert.deepEqual([...piecesOf({ wide: [[-6, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]], near: [[2, -4]] })], ["wide_-6_1-3.bin", "near_2_-4.bin"]); });
test("the public credits drop what the page drops and name every photo", () => {
  const street = { credit: "Mapillary abc, CC BY-SA", file: "1.webp" }, commons = { credit: "Someone, CC BY-SA 4.0, Wikimedia Commons A.jpg", file: "2.webp" };
  assert.deepEqual(open([street, commons]), [commons]);
  const text = creditsOf("The city\nMap: OpenStreetMap\nStreet photos: Mapillary contributors\nPlanes: adsb.lol (ODbL)\n", [commons], [commons]);
  assert.ok(text.includes("Map: OpenStreetMap") && text.includes(commons.credit) && text.includes("Tabler Icons"));
  assert.ok(!text.includes("Mapillary") && !text.includes("adsb"));
});
test("names, addresses and keys are found, and words that only contain a name are not", () => {
  const who = { words: ["ada"], loose: ["ada@example.com"] };
  for (const text of ["for Ada", "/Users/x/y", "door.tail1234.ts.net", "100.101.2.3", "ADA@example.com"]) assert.notDeepEqual(leaks(text, who), [], text);
  for (const text of ["Canada", "adapt", "/home/web_user", "100.5.2.3"]) assert.deepEqual(leaks(text, who), [], text);
  assert.deepEqual(leaks("mail me@example.org", who, true), ["me@example.org"]);
});

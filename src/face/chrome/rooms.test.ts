import assert from "node:assert/strict";
import { test } from "node:test";
import book from "../shell/fr.json" with { type: "json" };
import { finder, type Row } from "./finder.ts";
import { rowsOf } from "./rooms.ts";

const RIDEAU = { x: 383, y: 577 },
  city = finder([
    ["Peace Tower", "Parliament Hill; Tour de la Paix", "landmark", -224, 459, 3],
    ["Library of Parliament", "", "landmark", -273, 540, 3],
    ["Peace Tower Church", "", "place", -664, -1105, 1],
    ["Senate Tavern", "", "food", 181, 878, 0],
    ["Supreme Court of Canada", "", "place", -775, -137, 1],
    ...(rowsOf(book) satisfies Row[]),
  ]);
const found = (text: string, style = "today") => city.search(text, { ...RIDEAU, style }).flat(),
  names = (text: string, style?: string) => found(text, style).map((f) => (f.room ? `${f.name}, ${f.area}` : f.name));
test("the deck is found under its own name, as the second one under that of the tower, and in French", () => {
  assert.equal(names("observation deck")[0], "Observation Deck, Centre Block");
  assert.deepEqual(names("peace tower").slice(0, 2), ["Peace Tower", "Observation Deck, Centre Block"]);
  assert.deepEqual(names("tour de la paix").slice(0, 2), ["Peace Tower", "Observation Deck, Centre Block"]);
  assert.equal(names("belvedere")[0], "Observation Deck, Centre Block");
});
test("every other room is found the same way, beside a landmark of the same name", () => {
  for (const [text, first] of [
    ["house of commons", "House of Commons, West Block"],
    ["chambre des communes", "House of Commons, West Block"],
    ["senate", "Senate Chamber, Senate of Canada Building"],
    ["ballroom", "Ballroom, Château Laurier"],
    ["salle de bal", "Ballroom, Château Laurier"],
    ["ballroom rideau", "Ballroom, Rideau Hall"],
    ["reading lounge", "Reading Lounge, Château Laurier"],
    ["main courtroom", "Main courtroom, Supreme Court of Canada"],
  ])
    assert.equal(names(text)[0], first, text);
  assert.deepEqual(names("library of parliament").slice(0, 2), [
    "Library of Parliament",
    "Library of Parliament, Centre Block",
  ]);
  assert.ok(names("supreme court").includes("Main courtroom, Supreme Court of Canada"));
});
test("only what stands in his city is found, and nothing crowds the list of places near him", () => {
  assert.deepEqual(names("courtroom", "old"), ["Courtroom, Carleton County Court House"]);
  assert.deepEqual(names("observation deck", "old"), []);
  assert.deepEqual(names("ballroom", "solarpunk"), ["Ballroom, Château Laurier"]);
  assert.ok(found("").every((f) => !f.room));
});

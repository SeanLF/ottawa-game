import assert from "node:assert/strict";
import { test } from "node:test";
import { type Entry, pages, seek } from "./menu-search.ts";

const rows: Entry[] = [
  { tab: "ease", id: "/music", says: "Music", symbol: "a", also: ["Songs that fit the city you are in"] },
  { tab: "ease", id: "/loud", says: "Volume", symbol: "a", also: ["Every sound of the city, down to silence."] },
  { tab: "ease", id: "/tongue", says: "Language", symbol: "a", also: ["English", "Français"] },
  { tab: "ease", id: "/vibration", says: "Controller vibration", symbol: "a" },
];
const found = (text: string): string[] => seek([...pages, ...rows], text).map((e) => e.id ?? e.tab);
test("a setting is found by its name, by a later word of it, by its choices and by what it does", () => {
  assert.deepEqual(found("vol"), ["/loud"]);
  assert.deepEqual(found("vibr"), ["/vibration"]);
  assert.deepEqual(found("francais"), ["/tongue"]);
  assert.deepEqual(found("silence"), ["/loud"]);
});
test("a name comes before a description, and one letter finds nothing", () => {
  assert.deepEqual(found("mus"), ["music", "/music"]);
  assert.deepEqual(found("m"), []);
});

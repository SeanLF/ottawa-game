import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { GRAVE } from "./grave.ts";
import { atPeace, peaceAt } from "./peace.ts";
import { quiet } from "./quiet.ts";

test("nobody draws a weapon on the whole square of the War Memorial, nor from its edge", () => {
  for (const far of [0, 20, GRAVE.far, 60]) for (const way of [0, 1, 2, 3, 4, 5]) assert.ok(atPeace({ x: GRAVE.x + Math.cos(way) * far, y: GRAVE.y + Math.sin(way) * far }), `${far} m`);
  assert.equal(peaceAt(GRAVE), "memorial");
  assert.ok(!atPeace({ x: GRAVE.x + 100, y: GRAVE.y }));
});
test("nobody draws a weapon on Parliament Hill: the lawn, the flame, round every Block and behind the Library, but on Sparks Street and Elgin Street he may", () => {
  for (const [x, y] of [[-160, 330], [-150, 300], [-242, 491], [-49, 443], [-306, 292], [-350, 270], [-274, 580]]) assert.equal(peaceAt({ x, y }), "hill", `${x},${y}`);
  for (const [x, y] of [[-200, 160], [150, 200], [420, 560], [-560, 300]]) assert.equal(peaceAt({ x, y }), null, `${x},${y}`);
});
test("a weapon stays in the belt in every house of Parliament, the courts and Rideau Hall, and in a hall that nobody has judged yet", () => {
  for (const hall of ["centre", "west", "senate", "supreme", "court", "county", "rideau", "a new one"]) assert.ok(quiet({ hall }), hall);
  const table = JSON.parse(readFileSync(new URL("./quiet.json", import.meta.url), "utf8")) as { halls: Record<string, boolean> };
  assert.deepEqual(Object.keys(table.halls).filter((hall) => !table.halls[hall]).sort(), ["aberdeen", "airport", "byward", "chateau", "elgin", "mall", "nature", "station"]);
});

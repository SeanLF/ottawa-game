import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { today } from "../events/mass/areas.ts";
import { GRAVE } from "./grave.ts";
import { atPeace, nothingStolen, peaceAt, sworn } from "./peace.ts";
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
test("on Canada Day nobody draws a weapon in the crowd nor 80 m round it, and the day after he may again", () => {
  const places = [[-160, 330, "hill"], [-420, 120, "crowd"], [-1663, -523, "crowd"], [-1500, -440, "crowd"], [-640, 60, "crowd"]] as const;
  Object.assign(today, { month: 7, day: 1 });
  for (const [x, y, place] of places) assert.equal(peaceAt({ x, y }), place, `${x},${y}`);
  assert.equal(peaceAt({ x: 420, y: 560 }), null);
  Object.assign(today, { month: 7, day: 2 });
  for (const [x, y, place] of places) assert.equal(peaceAt({ x, y }), place === "hill" ? "hill" : null, `${x},${y}`);
});
test("a weapon stays in the belt in every house of Parliament, the courts and Rideau Hall, and in a hall that nobody has judged yet", () => {
  for (const hall of ["centre", "west", "senate", "supreme", "court", "county", "rideau", "a new one"]) assert.ok(quiet({ hall }), hall);
  const table = JSON.parse(readFileSync(new URL("./quiet.json", import.meta.url), "utf8")) as { halls: Record<string, boolean> };
  assert.deepEqual(Object.keys(table.halls).filter((hall) => !table.halls[hall]).sort(), ["aberdeen", "airport", "byward", "chateau", "elgin", "mall", "nature", "station"]);
});
test("on 1 July nothing is stolen in the crowd on the Hill, and the day after it can be again", () => {
  Object.assign(today, { month: 7, day: 1 });
  assert.ok(nothingStolen({ x: -160, y: 348 }) && nothingStolen({ x: -285, y: 200 }) && !nothingStolen({ x: 900, y: 900 }));
  Object.assign(today, { month: 7, day: 2 });
  assert.ok(!nothingStolen({ x: -160, y: 348 }));
});
test("nobody commits a crime dressed as somebody who protects people, in other clothes he is free again", () => {
  for (const one of ["captain", "shirt", "mountie", "parliament", "firefighter", "guard"]) assert.ok(sworn(one, false), one);
  assert.ok(sworn("none", true));
  assert.ok(!sworn("none", false) && !sworn("hockey", false));
});

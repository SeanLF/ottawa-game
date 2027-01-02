import assert from "node:assert/strict";
import { test } from "node:test";
import book from "../../interface/app/fr.json" with { type: "json" };
import { frenchFrom, reader, say, words } from "./translation.ts";

const read = reader({
  Load: "Charger",
  "Level {0}": "Niveau {0}",
  "Take the {0}": "Prendre : {0}",
  car: "auto",
  "{0} of {1}": "{0} sur {1}",
});
test("a known text comes back in French, with the space around it", () => {
  assert.equal(read("Load"), "Charger");
  assert.equal(read(" Load "), " Charger ");
});
test("a sentence with a gap keeps what stands in it, in French where it is known", () => {
  assert.equal(read("Level 4"), "Niveau 4");
  assert.equal(read("Take the car"), "Prendre : auto");
  assert.equal(read("3 of 8"), "3 sur 8");
});
test("what nobody translated stays readable in English", () => {
  assert.equal(read("Colonel By Drive"), "Colonel By Drive");
});
test("every gap and every key of an English line stands in the French one too", () => {
  const gaps = (s: string) => (s.match(/\{[^}]+\}/g) ?? []).sort().join();
  assert.deepEqual(
    Object.entries(book)
      .filter(([en, fr]) => gaps(en) !== gaps(fr))
      .map(([en]) => en),
    [],
  );
});

test("the supplied French book loads on demand and the latest language choice wins", async () => {
  const loaded = Promise.withResolvers<{ Load: string }>();
  let loads = 0;
  frenchFrom(() => {
    loads++;
    return loaded.promise;
  });
  assert.equal(loads, 0);
  const first = words.speak("fr");
  await words.speak("en");
  loaded.resolve({ Load: "Charger" });
  await first;
  assert.deepEqual([words.get(), say("Load"), loads], ["en", "Load", 1]);
  await words.speak("fr");
  assert.deepEqual([words.get(), say("Load"), loads], ["fr", "Charger", 2]);
  await words.speak("en");
});

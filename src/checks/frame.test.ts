import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const TODAY = [
  "mall",
  "seats outdoors",
  "flags outdoors",
  "drawn outdoors",
  "painted outdoors",
  "groomed outdoors",
  "canal outdoors",
  "crossed outdoors",
  "events outdoors",
  "lights outdoors",
  "band outdoors",
  "rinks outdoors",
  "courts outdoors",
  "pitches outdoors",
  "play",
  "takes",
  "calls",
  "sitting",
  "powers outdoors",
  "shops",
  "bars",
  "emotes",
  "witness outdoors",
  "falls outdoors",
  "wild outdoors",
  "crowd outdoors",
  "music",
  "talk outdoors",
  "wheels outdoors",
  "alarms outdoors",
  "buses outdoors",
  "own",
  "din outdoors",
  "air outdoors",
  "flights outdoors",
];
const source = (file: string): string => readFileSync(join(import.meta.dirname, "..", file), "utf8");
const between = (text: string, from: string, to: string): string => {
  const at = text.indexOf(from);
  assert.ok(at >= 0, from);
  return text.slice(at, text.indexOf(to, at));
};
const GROUPS: Record<string, () => string> = {
  falls: () => between(source("physics/city.ts"), "export const falls", "\n];"),
  "sounds.talking": () => between(source("sound/hears.ts"), "talking: [", "his: ["),
  "sounds.his": () => between(source("sound/hears.ts"), "    his: [", "\n  };"),
};
const listed = (text = between(source("main.ts"), "const lively", "\n];")): string[] =>
  [...text.matchAll(/(peopleStep|outdoorStep)\(\s*"([^"]+)"|\.\.\.([\w.]+)/g)].flatMap(([, kind, name, group]) => {
    if (group) {
      assert.ok(GROUPS[group], group);
      return listed(GROUPS[group]());
    }
    return [kind === "outdoorStep" ? `${name} outdoors` : name];
  });
test("the steps of the people phase keep their order and which of them need the outdoors", () => {
  assert.deepEqual(listed(), TODAY);
});

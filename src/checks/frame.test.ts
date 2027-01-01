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

const PHASES = ["load", "sky", "air", "move", "world", "survey", "city", "people", "gate", "draw", "after"];
const FRAME = [
  "load: probe probed calmly drain",
  "sky: heaven day",
  "air: flakes drops lightning frost",
  "move: pointer wheel-pages knocks walker drift eyes honours touched person",
  "world: point wave neon old shadows fit",
  "survey: due advance",
  "city: forest look beyond gardens beaches",
  "gate: gate",
  "draw: paint dusk cutting tell keep meet",
  "after: sweep reveal measure find",
];
const PARTS: Record<string, () => string> = {
  airSteps: () => source("sky/weather.ts"),
  "drifting(": () => between(source("rides/drift.ts"), "export const drifting", "\n  });"),
  "sight.step": () => source("sky/cast.ts"),
  scenery: () => source("city/scenery.ts"),
  lively: () => "",
};
const STEP =
  /stepIn\(\s*"(\w+)",\s*"([^"]+)"|name: "([^"]+)",\s*phase: "(\w+)"|\.\.\.(airSteps|scenery|lively)\b|\b(drifting\(|sight\.step)/g;
const framed = (text: string): [phase: string, name: string][] =>
  [...text.matchAll(STEP)].flatMap(([, phase, name, own, at, spread, part]) => {
    const inside = PARTS[spread ?? part];
    if (inside) return framed(inside());
    return [[phase ?? at, name ?? own] as [string, string]];
  });
test("the frame keeps its order, and no two of its steps share a name", () => {
  const steps = framed(between(source("main.ts"), "  { run, times } = stepping(", "{ safe, now"));
  assert.deepEqual(
    PHASES.flatMap((phase) => {
      const names = steps.filter(([at]) => at === phase).map(([, name]) => name.replaceAll(" ", "-"));
      return names.length ? [`${phase}: ${names.join(" ")}`] : [];
    }),
    FRAME,
  );
  const all = [...steps.map(([, name]) => name), ...listed().map((one) => one.replace(" outdoors", ""))];
  assert.deepEqual(
    all.filter((name, k) => all.indexOf(name) !== k),
    [],
  );
});

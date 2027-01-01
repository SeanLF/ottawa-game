import assert from "node:assert/strict";
import { test } from "node:test";
import { framed, listed } from "./steps-named.ts";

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
test("the frame keeps its order, and no two of its steps share a name", () => {
  const steps = framed();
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

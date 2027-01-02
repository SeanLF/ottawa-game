import assert from "node:assert/strict";
import { test } from "node:test";
import { all, armOf, known } from "../../interface/command-wheel/slots.ts";
import { courtFor } from "../../place/buildings/interiors/justice.ts";
import { table as drinks } from "../../play/drinking/rules.ts";
import { word } from "../../play/emotes/reply-rules.ts";
import lines from "../../play/police/dialogue.json" with { type: "json" };
import { lineOf, type Moment } from "../../play/police/dialogue.ts";
import { callOf } from "../../play/police/escort-rules.ts";
import { titled } from "../../play/police/sentencing.ts";
import { STYLES } from "../contracts/city.ts";
import { type Call, callsOf } from "../sound/announcer-lines.ts";
import songs from "../sound/radio.json" with { type: "json" };
import { wanted } from "../sound/song-picker.ts";
import {
  among,
  atPoint,
  CITIES,
  city,
  clockFor,
  type Id,
  LISTED,
  modern,
  openingStyle,
  pick,
  SOLAR,
  TODAY,
  versionOf,
  yearOf,
} from "./city.ts";

const NOW = new Date(2026, 0, 1);

test("the listed cities, trait by trait", () => {
  const own = LISTED.filter((s) => !CITIES[s].like);
  const has = (trait: keyof typeof CITIES.today) => own.map((s) => CITIES[s][trait]);
  assert.deepEqual(
    [STYLES, LISTED],
    [
      ["today", "solarpunk", "cyberpunk", "old", "nordic"],
      ["today", "solarpunk", "cyberpunk", "old", "nordic"],
    ],
  );
  assert.deepEqual(
    [CITIES.nordic.like, CITIES.nordic.houses, has("houses")],
    ["today", "nordic", [null, null, null, null]],
  );
  for (const trait of ["works", "escort", "goose", "cabs", "open", "plazas"] as const)
    assert.deepEqual(has(trait), [true, false, false, false], trait);
  assert.deepEqual(
    [has("streets"), has("scene"), has("engines"), has("events")],
    [
      ["today", "solarpunk", "today", "today"],
      [null, null, "neon", "old"],
      [true, true, true, false],
      [true, true, false, false],
    ],
  );
  assert.deepEqual(has("police"), [
    { car: true, boat: true },
    { car: false, boat: true },
    { car: true, boat: true },
    { car: true, boat: false },
  ]);
  assert.deepEqual(
    own.map((s) => modern(s)),
    [true, false, true, false],
  );
  assert.deepEqual(
    own.map((s) => yearOf(s, NOW)),
    [2026, 2026, 2026, 1893],
  );
  assert.deepEqual(
    own.map((s) => atPoint(s, false)),
    ["today", "solarpunk", "cyberpunk", "today"],
  );
  for (const s of STYLES) for (const list of [CITIES[s].music, CITIES[s].chase]) assert.ok(list in songs, list);
});
test("a new city is one row: the pure rules take it as they are", () => {
  const id = "fjord" as Id;
  CITIES[id] = city.parse({
    ...CITIES.today,
    like: "today",
    works: false,
    escort: false,
    music: "fjord",
    chase: "chase",
    versus: "The Fjord v. You",
  });
  try {
    assert.deepEqual([wanted(id, false), wanted(id, true)], ["fjord", "chase"]);
    assert.deepEqual([courtFor({ leaves: 1, style: id }), courtFor({ leaves: 5, style: id })], ["court", "supreme"]);
    for (const slot of all.values()) assert.equal(known(slot, id), known(slot, "today"), slot.id);
    assert.equal(armOf("pistol", id), armOf("pistol", "today"));
    assert.deepEqual(
      [
        yearOf(id, NOW),
        modern(id),
        versionOf(id),
        clockFor({ style: id, hour: 9, now: false }, { style: "today" }),
        atPoint(id, false),
      ],
      [2026, true, null, null, id],
    );
    for (const what of ["large", "rare", "level"] as Call[])
      assert.deepEqual(callsOf(id, what), callsOf("today", what));
    assert.equal(word(id, 0, 0), word("today", 0, 0));
    for (const what of Object.keys(lines).filter((k) => k !== "solemn") as Moment[])
      assert.ok(lineOf(what, id, false, 0), what);
    assert.equal(callOf("motor" as never, id, 0), callOf("motor" as never, "today", 0));
    assert.equal(titled({ kind: "caught", court: "hears" } as never, id), "The Fjord v. You");
    assert.deepEqual(pick(drinks.pours, id), drinks.pours.today);
    assert.deepEqual([among(["today"], id), among(["old"], id), pick({ fjord: 1, today: 2 }, id)], [true, false, 1]);
  } finally {
    delete (CITIES as Partial<typeof CITIES>)[id];
  }
});

test("a start in a dream is solar, and a start awake never keeps a style with dreamed streets", () => {
  assert.equal(openingStyle(1, TODAY), SOLAR);
  assert.equal(openingStyle(0, SOLAR), TODAY);
  assert.equal(openingStyle(0, TODAY), TODAY);
});

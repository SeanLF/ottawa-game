import assert from "node:assert/strict";
import { test } from "node:test";
import { all, armOf, known } from "../../interface/command-wheel/slots.ts";
import { courtFor } from "../../place/buildings/interiors/justice.ts";
import homes from "../../play/police/escort-rules.json" with { type: "json" };
import { callOf } from "../../play/police/escort-rules.ts";
import { titled } from "../../play/police/sentencing.ts";
import { wanted } from "../sound/song-picker.ts";
import { CITIES, LISTED } from "./city.ts";

const OWN = LISTED.filter((id) => !CITIES[id].like);
const each = <T>(of: (style: (typeof LISTED)[number]) => T): T[] => OWN.map(of);

test("what each city does, city by city: today, solarpunk, cyberpunk, old", () => {
  assert.deepEqual(OWN, ["today", "solarpunk", "cyberpunk", "old"]);
  assert.deepEqual(
    each((s) => wanted(s, false)),
    ["today", "solarpunk", "cyberpunk", "old"],
  );
  assert.deepEqual(
    each((s) => wanted(s, true)),
    ["chase", "chase", "chase", "oldchase"],
  );
  assert.deepEqual(
    each((s) => courtFor({ leaves: 1, style: s })),
    ["court", "court", "court", "county"],
  );
  assert.deepEqual(
    each((s) => courtFor({ leaves: 5, style: s })),
    ["supreme", "court", "court", "county"],
  );
  assert.deepEqual(
    each((s) => callOf("motor" as never, s, 0) === homes.words.old[0]),
    [false, false, false, true],
  );
  assert.deepEqual(
    each((s) => titled({ kind: "caught", court: "hears" } as never, s)),
    ["The King v. You", "The Neighbours v. You", "Terms of Service v. You", "The Queen v. You"],
  );
});
test("which city has what is on the wheel, city by city", () => {
  const has = (id: string, game: "none" | "zombies" = "none") => each((s) => known(all.get(id)!, s, game));
  assert.deepEqual(
    [has("ebike"), has("pistol"), has("pistol", "zombies")],
    [
      [true, true, true, false],
      [true, false, false, false],
      [true, true, false, false],
    ],
  );
  assert.deepEqual(
    each((s) => armOf("pistol", s)),
    ["pistol", "sling", "edge", "revolver"],
  );
});

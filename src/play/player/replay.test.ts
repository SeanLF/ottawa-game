import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { digest } from "../../base/replay/digest.ts";
import { DATA, here, page } from "./replay-page.ts";

const KEPT = new URL("replay.json", import.meta.url),
  RENEW = "RENEW=1 node --test src/play/player/replay.test.ts";

interface Kept {
  data: string;
  scenes: Record<string, string[]>;
}

const differs = (fields: readonly string[], was: string[] | undefined, now: string[], name: string): string | null => {
  const second = now.findIndex((s, k) => s !== was?.[k]);
  if (second < 0) return was?.length === now.length ? null : `${name}: the number of seconds changed`;
  const wrong = fields.filter((_, f) => was?.[second]?.[f] !== now[second][f]).join(", ");
  return `${name}, second ${second + 1}: differs in ${wrong}`;
};

test("the player goes where he went before", { skip: !here }, async () => {
  page(20260616);
  const { SCENES, replay } = await import("./replay-scenes.ts"),
    { FIELDS } = await import("./replay-rows.ts");
  const renew = process.env.RENEW === "1",
    kept: Kept = renew ? { data: "", scenes: {} } : JSON.parse(readFileSync(KEPT, "utf8")),
    made: Kept = { data: digest(DATA.map((file) => readFileSync(file, "utf8")).join(""), 16), scenes: {} },
    faults: string[] = [];
  if (!renew) assert.equal(made.data, kept.data, `the city data in the workshop changed; renew: ${RENEW}`);
  for (const scene of SCENES) {
    const seconds: string[] = [];
    await replay(scene, (rows) =>
      seconds.push(FIELDS.map((_, f) => digest(rows.map((r) => r[f]).join(), 2)[0]).join("")),
    );
    made.scenes[scene.name] = seconds;
    const fault = differs(FIELDS, kept.scenes[scene.name], seconds, scene.name);
    if (!renew && fault) faults.push(fault);
  }
  if (renew) writeFileSync(KEPT, `${JSON.stringify(made, null, 2)}\n`);
  else
    assert.deepEqual(faults.slice(0, 8), [], `the player moved differently; if the change is meant, renew: ${RENEW}`);
});

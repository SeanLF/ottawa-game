import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { digest } from "../../base/replay/digest.ts";
import { asked, CITY, here, PAGE, page } from "./replay-page.ts";

const KEPT = new URL("replay.json", import.meta.url),
  RENEW = "RENEW=1 node --test src/life/traffic/replay.test.ts",
  BLOCK = 10;

test("two and a half minutes of traffic put every vehicle where they did before", { skip: !here }, async () => {
  page(20260616);
  const { replay, SCENES } = await import("./replay-scenes.ts"),
    { FIELDS } = await import("./replay-rows.ts");
  const renew = process.env.RENEW === "1",
    kept: Kept = renew ? { data: "", scenes: {} } : JSON.parse(readFileSync(KEPT, "utf8")),
    made: Kept = { data: "", scenes: {} },
    faults: string[] = [];
  for (const scene of SCENES) {
    const out = { blocks: [] as string[], seconds: [] as string[] },
      was = kept.scenes[scene.name];
    let block = "";
    await replay(scene, (second, rows) => {
      const now = rows.map(([, fields]) => fields.map((f) => digest(f, 1)).join("")).join("");
      out.seconds.push(now);
      block += JSON.stringify(rows.map(([, fields]) => fields));
      const ends = (second + 1) % BLOCK === 0 || second + 1 === scene.seconds;
      if (ends) {
        out.blocks.push(digest(block, 16));
        block = "";
      }
      const before = was?.seconds[second];
      if (renew || faults.length || before === undefined || before === now) return;
      const k = [...now].findIndex((c, i) => c !== before[i]),
        row = Math.floor((k < 0 ? now.length : k) / FIELDS.length),
        wrong = FIELDS.filter((_, f) => now[row * FIELDS.length + f] !== before[row * FIELDS.length + f]).join(", ");
      faults.push(
        `${scene.name}, second ${second + 1}: ${rows[row]?.[0] ?? "a vehicle that is gone"} differs in ${wrong}` +
          ` (${rows.length - 2} vehicles, ${before.length / FIELDS.length - 2} before)`,
      );
    });
    made.scenes[scene.name] = out;
    if (!renew && !faults.length)
      out.blocks.forEach((hash, k) => {
        if (hash !== was?.blocks[k]) faults.push(`${scene.name}: the hash of seconds ${k * BLOCK + 1} on differs`);
      });
  }
  made.data = digest(
    [...asked]
      .filter(([file]) => file === CITY || /rides[\\/][^\\/]+\.json$/.test(file))
      .map(([file, bytes]) => `${path.relative(PAGE, file)} ${digest(bytes.toString("base64"), 16)}`)
      .sort()
      .join("\n"),
    16,
  );
  if (renew) writeFileSync(KEPT, `${JSON.stringify(made, null, 2)}\n`);
  else {
    assert.equal(made.data, kept.data, `the city data or vehicle models in the workshop changed; renew: ${RENEW}`);
    assert.deepEqual(faults.slice(0, 1), [], `traffic moved differently; if the change is meant, renew: ${RENEW}`);
  }
});
interface Kept {
  data: string;
  scenes: Record<string, { blocks: string[]; seconds: string[] }>;
}

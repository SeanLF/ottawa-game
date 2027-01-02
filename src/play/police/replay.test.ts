import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { digest } from "../../base/replay/digest.ts";
import { here } from "../../life/traffic/replay-page.ts";

const KEPT = new URL("replay.json", import.meta.url),
  RUN = fileURLToPath(new URL("replay-run.ts", import.meta.url)),
  RENEW = "RENEW=1 node --test src/play/police/replay.test.ts",
  AT_ONCE = Math.max(1, Math.min(6, availableParallelism() - 2));

interface Kept {
  data: string;
  scenes: Record<string, string[]>;
}
interface Played {
  name: string;
  scenes: number;
  data: string[];
  fields: string[];
  seconds: string[];
}

const differs = (fields: readonly string[], was: string[] | undefined, now: string[], name: string): string | null => {
  const second = now.findIndex((s, k) => s !== was?.[k]);
  if (second < 0) return was?.length === now.length ? null : `${name}: the number of seconds changed`;
  const wrong = fields.filter((_, f) => was?.[second]?.[f] !== now[second][f]).join(", ");
  return `${name}, second ${second + 1}: differs in ${wrong}`;
};
const plays = async (scene: number): Promise<Played> => {
  const { stdout } = await promisify(execFile)(process.execPath, [RUN, String(scene)], { maxBuffer: 1 << 26 });
  return JSON.parse(stdout.trimEnd().split("\n").at(-1) ?? "");
};
const playsAll = async (): Promise<Played[]> => {
  const first = await plays(0),
    played = [first],
    waiting = Array.from({ length: first.scenes - 1 }, (_, k) => k + 1),
    worker = async (): Promise<void> => {
      for (let scene = waiting.shift(); scene !== undefined; scene = waiting.shift()) played.push(await plays(scene));
    };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return played;
};

test("theft and pursuit happen as they did before", { skip: !here }, async () => {
  const renew = process.env.RENEW === "1",
    kept: Kept = renew ? { data: "", scenes: {} } : JSON.parse(readFileSync(KEPT, "utf8")),
    played = await playsAll(),
    scenes = played.map(({ name, seconds }) => [name, seconds] as const).sort(([a], [b]) => a.localeCompare(b)),
    made: Kept = {
      data: digest([...new Set(played.flatMap((one) => one.data))].sort().join("\n"), 16),
      scenes: Object.fromEntries(scenes),
    };
  if (renew) {
    writeFileSync(KEPT, `${JSON.stringify(made, null, 2)}\n`);
    return;
  }
  assert.equal(made.data, kept.data, `the city data or vehicle models in the workshop changed; renew: ${RENEW}`);
  assert.deepEqual(Object.keys(made.scenes), Object.keys(kept.scenes), `other scenes; renew: ${RENEW}`);
  const faults = scenes.map(([name, now]) => differs(played[0].fields, kept.scenes[name], now, name)).filter(Boolean);
  assert.deepEqual(
    faults.slice(0, 8),
    [],
    `theft or pursuit went differently; if the change is meant, renew: ${RENEW}`,
  );
});

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { digest } from "./digest.ts";

const AT_ONCE = Math.max(1, Number(process.env.REPLAY_AT_ONCE) || Math.min(6, availableParallelism() - 2));

interface Kept {
  data: string;
  scenes: Record<string, string[]>;
}
export interface Played {
  name: string;
  scenes: number;
  data: string[];
  fields: string[];
  seconds: string[];
}
export interface Replayed {
  kept: URL;
  run: URL;
  renew: string;
  data: string;
  went: string;
}

export const tells = (played: Played): void => {
  process.stdout.write(`\n${JSON.stringify(played)}\n`, () => process.exit(0));
};
const differs = (fields: readonly string[], was: string[] | undefined, now: string[], name: string): string | null => {
  const second = now.findIndex((s, k) => s !== was?.[k]);
  if (second < 0) return was?.length === now.length ? null : `${name}: the number of seconds changed`;
  const wide = now[second].length / fields.length,
    part = (of: string | undefined, f: number) => of?.slice(f * wide, (f + 1) * wide),
    wrong = fields.filter((_, f) => part(was?.[second], f) !== part(now[second], f));
  return `${name}, second ${second + 1}: differs in ${wrong.join(", ")}`;
};
const plays = async (run: string, scene: number): Promise<Played> => {
  const { stdout } = await promisify(execFile)(process.execPath, [run, String(scene)], { maxBuffer: 1 << 26 });
  return JSON.parse(stdout.trimEnd().split("\n").at(-1) ?? "");
};
const playsAll = async (run: string): Promise<Played[]> => {
  const first = await plays(run, 0),
    played = [first],
    waiting = Array.from({ length: first.scenes - 1 }, (_, k) => k + 1),
    worker = async (): Promise<void> => {
      for (let scene = waiting.shift(); scene !== undefined; scene = waiting.shift())
        played.push(await plays(run, scene));
    };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return played;
};
export const replaysAsKept = async ({ kept: file, run, renew: command, data, went }: Replayed): Promise<void> => {
  const renew = process.env.RENEW === "1",
    kept: Kept = renew ? { data: "", scenes: {} } : JSON.parse(readFileSync(file, "utf8")),
    played = await playsAll(fileURLToPath(run)),
    scenes = played.map(({ name, seconds }) => [name, seconds] as const).sort(([a], [b]) => a.localeCompare(b)),
    made: Kept = {
      data: digest([...new Set(played.flatMap((one) => one.data))].sort().join("\n"), 16),
      scenes: Object.fromEntries(scenes),
    };
  if (renew) {
    writeFileSync(file, `${JSON.stringify(made, null, 2)}\n`);
    return;
  }
  assert.equal(made.data, kept.data, `${data}; renew: ${command}`);
  assert.deepEqual(Object.keys(made.scenes), Object.keys(kept.scenes), `other scenes; renew: ${command}`);
  const faults = scenes.map(([name, now]) => differs(played[0].fields, kept.scenes[name], now, name)).filter(Boolean);
  assert.deepEqual(faults.slice(0, 8), [], `${went}; if the change is meant, renew: ${command}`);
};

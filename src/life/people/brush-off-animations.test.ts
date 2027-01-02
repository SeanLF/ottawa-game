import assert from "node:assert/strict";
import { test } from "node:test";
import { again, rests } from "./brush-off-animations.ts";

const acts = (own: number, hits: number[]): string[] => {
  let since: number | undefined;
  const seen: string[] = [];
  for (let t = 0; t < 40; t += 0.05) {
    if (hits.some((h) => h >= t && h < t + 0.05)) since = again(since, own, t);
    const act = since === undefined ? null : rests(since, own, t)?.act;
    if (act && act !== seen.at(-1)) seen.push(act);
  }
  return seen;
};
test("they sit down, brush the seeds off and get up again, and a second load only keeps them down", () => {
  assert.deepEqual(acts(0.3, [1]), ["sits", "brushes", "stands"]);
  assert.deepEqual(acts(0.3, [1, 4, 5]), ["sits", "brushes", "stands"]);
  assert.deepEqual(acts(0.3, [1, 25]), ["sits", "brushes", "stands", "sits", "brushes", "stands"]);
});

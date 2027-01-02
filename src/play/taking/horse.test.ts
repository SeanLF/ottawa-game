import assert from "node:assert/strict";
import { test } from "node:test";
import { GAITS } from "../rides/gaits.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  up = await fetch(`${CITY}/frame`).then(
    (r) => r.ok,
    () => false,
  ),
  skip = up ? false : "the data server is away";
const ask = async (file: string) => (await fetch(`${CITY}/models/folk/${file}`)).json();
test("the horse and the officer on it both know every way it goes, and move together", { skip }, async () => {
  const horse = (await ask("horse.json")) as { acts: Record<string, number[]> },
    rider = (await ask("rider-1.json")) as { Male_Adult: Record<string, number[]> };
  for (const g of GAITS) {
    assert.ok(horse.acts[g], g);
    assert.deepEqual(rider.Male_Adult[`horse-${g}`], horse.acts[g], g);
  }
});

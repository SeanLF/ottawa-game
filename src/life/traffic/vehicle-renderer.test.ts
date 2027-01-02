import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { shellOf } from "../people/gltf-source.ts";
import type { Vehicle } from "./vehicle-renderer.ts";
import { isWheelPiece, partsOf, resting, wheelGears, wheelParts } from "./wheel-parts.ts";

const BASE = new URL("../../../builder/page/models/rides/", import.meta.url);
const LISTS = [
  "index",
  "school-1",
  "police-1",
  "rescue-1",
  "decorated-1",
  "works-4",
  "apron-2",
  "machines-4",
  "small-4",
  "drawn-1",
  "bikes-2",
  "motorcycle-1",
];
const BIKE_FILES: Record<string, string> = {
  city: "bike-city",
  carrier: "bike-carrier",
  electric: "bike-electric-2",
  cargo: "bike-cargo",
  hybrid: "bike-hybrid",
  road: "bike-road",
  safety: "bike-safety",
  loop: "bike-loop",
};

const rows = (): { row: Vehicle; file: string }[] => {
  const seen = new Set<string>(),
    out: { row: Vehicle; file: string }[] = [];
  for (const name of LISTS)
    for (const row of JSON.parse(readFileSync(new URL(`${name}.json`, BASE), "utf8")) as Vehicle[]) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const file =
        name === "bikes-2"
          ? BIKE_FILES[row.id.replace("bike-", "")]
          : row.id === "motorcycle"
            ? "motorcycle"
            : (row.file ?? row.id);
      out.push({ row, file });
    }
  return out;
};

test("the resting state has straight wheels, clean paint and no damage", () => {
  const rest = resting();
  assert.ok(rest.x > 0);
  assert.equal(rest.y, 0);
  assert.equal(rest.z - Math.floor((rest.z + 2) / 4) * 4, 0);
  assert.equal(rest.w, 0);
});

test("no triangle of any vehicle is torn between a wheel and the body", {
  skip: existsSync(BASE) ? false : "needs the city data",
}, async () => {
  const failed: string[] = [];
  for (const { row, file } of rows()) {
    const parts = partsOf(row),
      sh = await shellOf(new URL(`${file}-near.glb`, BASE).pathname),
      points = {
        count: sh.at.length / 3,
        getX: (k: number) => sh.at[k * 3],
        getY: (k: number) => sh.at[k * 3 + 1],
        getZ: (k: number) => sh.at[k * 3 + 2],
      },
      own = { getX: (k: number) => sh.part[k] },
      { gear } = wheelGears(points, own, parts, wheelParts({ parts, wheels: row.wheels }), sh.index),
      same = (a: number, b: number) => [0, 1, 2, 3].every((q) => gear[a * 4 + q] === gear[b * 4 + q]);
    let torn = 0;
    for (let t = 0; t < sh.index.length; t += 3) {
      const [a, b, c] = [sh.index[t], sh.index[t + 1], sh.index[t + 2]];
      if ([a, b, c].every((k) => sh.part[k] === 0) && !(same(a, b) && same(a, c))) torn += 1;
    }
    if (torn) failed.push(`${row.id}: ${torn}`);
  }
  assert.deepEqual(failed, []);
});

test("the school bus turns its tyres with their hubs", {
  skip: existsSync(BASE) ? false : "needs the city data",
}, async () => {
  const row = (JSON.parse(readFileSync(new URL("school-1.json", BASE), "utf8")) as Vehicle[])[0],
    parts = partsOf(row),
    sh = await shellOf(new URL(`${row.file}-near.glb`, BASE).pathname),
    points = {
      count: sh.at.length / 3,
      getX: (k: number) => sh.at[k * 3],
      getY: (k: number) => sh.at[k * 3 + 1],
      getZ: (k: number) => sh.at[k * 3 + 2],
    },
    { gear } = wheelGears(points, { getX: (k: number) => sh.part[k] }, parts, wheelParts({ parts }), sh.index),
    still = sh.part.filter((_, k) => points.getY(k) < 0.1 && gear[k * 4] === 0);
  assert.equal(still.length, 0);
});

test("a hub on the axle is a wheel piece; a fender, a fork and a body beside it are not", () => {
  const axle: [number, number, number, number] = [1, 0, 0.5, 0];
  assert.ok(isWheelPiece({ low: [-0.1, 0.3, -0.2], high: [0.1, 0.7, 0.2] }, axle, 0.5));
  assert.ok(!isWheelPiece({ low: [-0.1, 0.6, -0.5], high: [0.1, 1, 0.5] }, axle, 0.5));
  assert.ok(!isWheelPiece({ low: [-0.1, 0.5, -0.05], high: [0.1, 1.2, 0.05] }, axle, 0.5));
  assert.ok(!isWheelPiece({ low: [-1, 0, -2], high: [1, 1, 2] }, axle, 0.5));
});

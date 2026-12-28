import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { shellOf } from "../people/source.ts";
import { partsOf, resting, WHEEL_WIDTH, wheelGears, wheelParts } from "./wheel-parts.ts";
import type { Vehicle } from "./wheels.ts";

const BASE = new URL("../../builder/page/models/rides/", import.meta.url);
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

test("every vertex of a wheel shares its gear across all vehicles", {
  skip: existsSync(BASE) ? false : "needs the city data",
}, async () => {
  const failed: string[] = [];
  for (const { row, file } of rows()) {
    const parts = partsOf(row),
      wheels = wheelParts({ parts, wheels: row.wheels }),
      sh = await shellOf(new URL(`${file}-near.glb`, BASE).pathname),
      n = sh.at.length / 3,
      points = {
        count: n,
        getX: (k: number) => sh.at[k * 3],
        getY: (k: number) => sh.at[k * 3 + 1],
        getZ: (k: number) => sh.at[k * 3 + 2],
      },
      { gear } = wheelGears(points, { getX: (k: number) => sh.part[k] }, parts, wheels),
      bad: string[] = [];
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i],
        wheel = wheels[i];
      if (!part || !wheel) continue;
      const [, x0, y0, z0] = part;
      let wrong = 0;
      for (let k = 0; k < n; k += 1) {
        if (sh.part[k] !== 0 && sh.part[k] !== i + 1) continue;
        const x = points.getX(k),
          y = points.getY(k),
          z = points.getZ(k);
        if (Math.abs(x - x0) > WHEEL_WIDTH || Math.hypot(y - y0, z - z0) > wheel.radius) continue;
        if (Math.round(gear[k * 4]) !== part[0]) wrong += 1;
      }
      if (wrong) bad.push(`wheel ${i + 1} (${part[0]}) has ${wrong} vertices off gear`);
    }
    if (bad.length) failed.push(`${row.id}: ${bad.join("; ")}`);
  }
  assert.deepEqual(failed, []);
});

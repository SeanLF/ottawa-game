import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import raw from "./riding.json" with { type: "json" };
import { seatsFor } from "./riding.ts";

const traffic = readFileSync(new URL("../traffic/traffic.ts", import.meta.url), "utf8");
test("every smooth vehicle that shows people uses the shared passengers", () => {
  assert.match(traffic, /passengers/);
  assert.match(traffic, /seatsFor/);
  for (const model of Object.keys(raw.smooth)) {
    const seats = seatsFor(model, 7);
    assert.ok(
      seats.some((s) => s.pose === "drive"),
      model,
    );
    assert.ok(seats.length >= 1 && seats.length <= 3, model);
  }
});
test("a taxi sometimes carries a fare behind the driver, like the painted stand-in did", () => {
  const all = Array.from({ length: 4096 }, (_, own) => seatsFor("taxi", own).length);
  assert.ok(all.some((n) => n === 2));
  assert.ok(all.filter((n) => n === 2).length > 4096 * 0.5);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import rides from "../player/rides.json" with { type: "json" };
import { fits, footingOn, iced, needs, pavedAt, waiting, waits } from "./surface-needs.ts";

const rows = z
    .record(z.string(), z.object({ label: z.string(), needs: needs.optional(), later: z.literal(true).optional() }))
    .parse(rides),
  IN = 140,
  OUT = 10;
const SNOW = { dogsled: "Snow", skis: "Snow", snowmobile: "Snow" };
test("sled, skis and snowmobile wait for snow, ice skates for ice, inline skates for dry ground, everything else is always there", () => {
  assert.deepEqual(waiting(rows, 0), { skates: "Ice", ...SNOW });
  assert.deepEqual(waiting(rows, 0.2), { skates: "Ice", inline: "Dry", ...SNOW });
  assert.deepEqual(waiting(rows, 0.5), { skates: "Ice", inline: "Dry" });
  assert.deepEqual(waiting(rows, 1), { inline: "Dry" });
});
test("blades run on ice only and wheels on dry paving only", () => {
  const on = (ground: "ice" | "paved", more: Partial<Parameters<typeof footingOn>[1]>) =>
    footingOn(ground, { ice: false, dry: true, deck: false, paved: () => "rough", ...more });
  assert.deepEqual([on("ice", { ice: true }), on("ice", {}), on("ice", { deck: true })], ["ice", null, null]);
  assert.deepEqual(
    [
      on("paved", {}),
      on("paved", { deck: true }),
      on("paved", { ice: true }),
      on("paved", { dry: false }),
      on("paved", { paved: () => null }),
    ],
    ["rough", "smooth", null, null, null],
  );
});
test("skates saved before there were two kinds open as the kind that fits the month, and no other ride changes", () =>
  assert.deepEqual(
    [fits("skates", 0), fits("skates", 1), fits("skates", 0.3), fits("bike", 0)],
    ["inline", "skates", "skates", "bike"],
  ));
test("the first rinks open with the snow of December and March, not in April", () =>
  assert.deepEqual(
    [0.85, 0.62, 0.08].map((snow) => waits(["ice"], snow)),
    [null, null, "Ice"],
  ));
test("a rink is ice although it is a floor, a bridge over the canal is not, and under the bridge is ice again", () => {
  assert.equal(iced(70, 70.02, 70), true);
  assert.equal(iced(60, null, 60), true);
  assert.equal(iced(60, 66, 66), false);
  assert.equal(iced(60, 66, 60.1), true);
  assert.equal(iced(null, 70, 70), false);
});
test("a ride without a wish never waits", () => assert.equal(waits(undefined, 0.5), null));
test("every ride that needs a ground has a word that is not empty", () => {
  for (const row of Object.values(rows)) if (row.needs) assert.ok([0, 0.2, 0.5].some((snow) => waits(row.needs, snow)));
});
test("wheels roll on roads and slabs, not on grass, bare earth or water", () => {
  assert.equal(pavedAt([OUT, OUT, OUT], [IN, OUT, OUT], false), "smooth");
  assert.equal(pavedAt([OUT, IN, OUT], [OUT, OUT, OUT], false), "smooth");
  assert.equal(pavedAt([OUT, OUT, OUT], [OUT, IN, OUT], false), null);
  assert.equal(pavedAt([OUT, OUT, OUT], [OUT, OUT, OUT], false), null);
  assert.equal(pavedAt([IN, IN, IN], [IN, OUT, OUT], false), null);
});
test("in Solarpunk the setts of the ways are rough and the slabs beside them smooth", () => {
  assert.equal(pavedAt([IN, OUT, OUT], [OUT, OUT, OUT], true), "rough");
  assert.equal(pavedAt([OUT, IN, OUT], [IN, OUT, OUT], true), "smooth");
  assert.equal(pavedAt([OUT, OUT, OUT], [IN, OUT, OUT], true), null);
});

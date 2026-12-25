import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import rides from "../player/rides.json" with { type: "json" };
import { iced, LATER, needs, pavedAt, waiting, waits } from "./needs.ts";

const rows = z.record(z.string(), z.object({ label: z.string(), needs: needs.optional(), later: z.literal(true).optional() })).parse(rides), IN = 140, OUT = 10;
const SNOW = { dogsled: "Snow", skis: "Snow", snowmobile: "Snow" };
test("sled, skis and snowmobile wait for snow, skates for ice or dry ground, everything else is always there", () => {
  assert.deepEqual(waiting(rows, 0), SNOW);
  assert.deepEqual(waiting(rows, 0.2), { skates: "Ice", ...SNOW });
  assert.deepEqual(waiting(rows, 0.5), { skates: "Ice" });
  assert.deepEqual(waiting(rows, 1), {});
});
test("in the 1890s he has his feet, a bicycle, a horse, skates, a sled, skis and a carriage from the street; the rest is not built yet", () => {
  const word = waiting(rows, 1, true);
  assert.deepEqual(Object.keys(rows).filter((id) => !word[id]), ["walk", "bike", "horse", "skates", "dogsled", "skis", "carriage"]);
  assert.ok(Object.values(word).every((w) => w === LATER));
  assert.equal(waiting(rows, 0, true).skis, "Snow");
});
test("the first rinks open with the snow of December and March, not in April", () => assert.deepEqual([0.85, 0.62, 0.08].map((snow) => waits(["ice"], snow)), [null, null, "Ice"]));
test("a rink is ice although it is a floor, a bridge over the canal is not, and under the bridge is ice again", () => {
  assert.equal(iced(70, 70.02, 70), true);
  assert.equal(iced(60, null, 60), true);
  assert.equal(iced(60, 66, 66), false);
  assert.equal(iced(60, 66, 60.1), true);
  assert.equal(iced(null, 70, 70), false);
});
test("a ride without a wish never waits", () => assert.equal(waits(undefined, 0.5), null));
test("every ride that needs a ground has a word that is not empty", () => { for (const row of Object.values(rows)) if (row.needs) assert.ok([0, 0.2, 0.5].some((snow) => waits(row.needs, snow))); });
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

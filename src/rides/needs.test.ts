import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import rides from "../player/rides.json" with { type: "json" };
import { needs, pavedAt, waiting, waits } from "./needs.ts";

const rows = z.record(z.string(), z.object({ label: z.string(), needs: needs.optional() })).parse(rides), IN = 140, OUT = 10;
const SNOW = { dogsled: "Snow", skis: "Snow", snowmobile: "Snow" };
test("sled, skis and snowmobile wait for snow, skates for ice or dry ground, everything else is always there", () => {
  assert.deepEqual(waiting(rows, 0), SNOW);
  assert.deepEqual(waiting(rows, 0.2), { skates: "Ice", ...SNOW });
  assert.deepEqual(waiting(rows, 0.5), { skates: "Ice" });
  assert.deepEqual(waiting(rows, 1), {});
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

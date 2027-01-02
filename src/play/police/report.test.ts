import assert from "node:assert/strict";
import { test } from "node:test";
import { answers, phoned, rung } from "./report.ts";

test("not everybody who sees a small thing phones, but a killing is always reported", () => {
  assert.equal(
    phoned({ what: "sign", leaves: 1 }, 0, () => 0.9),
    null,
  );
  assert.ok(phoned({ what: "ride", leaves: 1, sure: true }, 0, () => 0.9));
  assert.ok(phoned({ what: "killed", leaves: 4 }, 0, () => 0.99));
});
test("a report takes time to reach the police", () => {
  const call = phoned({ what: "sign", leaves: 1 }, 100, () => 0)!;
  assert.ok(call.due >= 110);
  assert.equal(rung([call], 105).now.length, 0);
  assert.deepEqual(rung([call], call.due), { now: [call], left: [] });
});
test("officers need time to come, and a worse deed never makes them later", () => {
  const first = answers(0, 0, 1, 100);
  assert.ok(first >= 120);
  assert.equal(answers(first, 1, 1, 110), first);
  assert.ok(answers(first, 1, 4, 105) < first);
  assert.equal(answers(103, 1, 2, 102), 103);
});

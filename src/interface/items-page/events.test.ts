import assert from "node:assert/strict";
import { test } from "node:test";
import laid from "../../life/events/layout-type.json" with { type: "json" };
import { eventSource } from "./events.ts";

const named = [...new Set(Object.values(laid).flatMap((plan) => plan.pieces.map(([model]) => String(model))))].sort();

test("every piece name in laid.json has an exhibit", async () => {
  const listed = await eventSource.list(),
    ids = new Set(listed.map(({ id }) => id));
  assert.equal(ids.size, listed.length);
  for (const name of named) assert.ok(ids.has(`event:${name}`), name);
  for (const { id, kind } of listed) assert.ok(id.startsWith("event:") && kind.length > 0, id);
});

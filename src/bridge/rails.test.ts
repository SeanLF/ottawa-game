import assert from "node:assert/strict";
import { test } from "node:test";
import { railOfFile, SEAT_TOP, seated } from "./rails.ts";

test("a baked landmark finds its row by its name, whatever its version", () => {
  assert.equal(railOfFile("kit/parts41-kiweki"), "kiweki");
  assert.equal(railOfFile("kit/parts7-sappers-bridge"), "sappers-bridge");
  assert.equal(railOfFile("kit/parts41-cliff"), undefined);
});
test("the stone seats baked at 0.25 m stand as high as they are drawn, and nothing else changes", () => {
  const edges = [0, 0, 1, 0, 0.01, 0.25, 70, -1, 0, 0, 1, 0, 0.01, 3, 70, -1];
  assert.deepEqual(seated("kit/parts41-kiweki", edges), [...edges.slice(0, 5), SEAT_TOP, ...edges.slice(6)]);
  assert.deepEqual(seated("kit/parts41-cliff", edges), edges);
});

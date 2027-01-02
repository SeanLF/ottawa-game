import assert from "node:assert/strict";
import { test } from "node:test";
import { kept, listed, type Mine, sent } from "./sent-notes.ts";

const DAY = 86400e3,
  NOW = 400 * DAY,
  id = (n: number): string => `0b8f4f0e-6a52-4f0e-9a44-${String(n).padStart(12, "0")}`,
  note = (n: number, at: number): Mine => ({ id: id(n), at, text: "A bench", place: "Sparks Street", way: "/?x=1" });
test("the newest note stands first, each once, and one that the server deleted is gone", () => {
  assert.deepEqual(
    kept([note(1, NOW - DAY), note(2, NOW), note(1, NOW - DAY), note(3, NOW - 366 * DAY)], NOW).map((n) => n.id),
    [id(2), id(1)],
  );
});
test("a list that does not read gives none, and a wrong row costs only itself", () => {
  assert.deepEqual([listed(null, NOW), listed("{", NOW)], [[], []]);
  assert.equal(
    listed(JSON.stringify([note(1, NOW), { id: "x" }, { ...note(2, NOW), way: "https://elsewhere.example/" }]), NOW)
      .length,
    1,
  );
});

test("a note whose removal the server does not answer stays and says so", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("refused");
  });
  assert.equal(await sent.drop(id(1)), false);
  assert.equal(warn.mock.callCount(), 1);
  assert.deepEqual(warn.mock.calls[0].arguments, ["the answer from the server did not arrive", "Error: refused"]);
});

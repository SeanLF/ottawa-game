import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE, entered, type Way } from "./cheat-code.ts";

const after = (ways: readonly Way[]): number => ways.reduce((at, way) => entered(at, way), 0);
test("the code works from any start, also after one push up too many", () => {
  assert.equal(after(CODE), CODE.length);
  assert.equal(after([[1, 0], [0, 1], ...CODE]), CODE.length);
  assert.ok(after([...CODE.slice(0, 5), [0, -1], ...CODE.slice(5)]) < CODE.length);
});

test("a saved cheat that cannot be read counts as off and says so", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const had = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("blocked");
    },
  });
  try {
    const fresh = (await import(`./cheat-code.ts?blocked=${Date.now()}`)) as typeof import("./cheat-code.ts");
    assert.equal(fresh.cheat.on, false);
    assert.deepEqual(
      warn.mock.calls.map((call) => call.arguments),
      [["the saved cheat could not be read", "Error: blocked"]],
    );
  } finally {
    if (had) Object.defineProperty(globalThis, "localStorage", had);
  }
});

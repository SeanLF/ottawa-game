import assert from "node:assert/strict";
import test from "node:test";
import { creditAt } from "./works.ts";

const WORKS = [{ name: "Maman", by: "Louise Bourgeois", x: 0, y: 0, r: 5 }, { name: "Thunderhead", by: "Public City", x: 200, y: 0, r: 7 }];
test("the credit line names the nearest work and its makers, and nothing far from all of them", () => {
  assert.equal(creditAt(WORKS, 90, 0), ". Maman: Louise Bourgeois");
  assert.equal(creditAt(WORKS, 110, 0), ". Thunderhead: Public City");
  assert.equal(creditAt(WORKS, 0, 400), "");
});

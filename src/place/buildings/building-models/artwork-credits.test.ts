import assert from "node:assert/strict";
import test from "node:test";
import { creditAt } from "./artwork-credits.ts";

const WORKS = [
  { name: "Maman", by: "Louise Bourgeois", x: 0, y: 0, r: 5 },
  { name: "Thunderhead", by: "Public City", x: 200, y: 0, r: 7 },
];
test("the credit line names the nearest work and its makers, and nothing far from all of them", () => {
  assert.equal(creditAt(WORKS, 45, 0), "Maman, Louise Bourgeois");
  assert.equal(creditAt(WORKS, 150, 0), "Thunderhead, Public City");
  assert.equal(creditAt(WORKS, 0, 400), "");
});
test("the shelter of a station down the street does not give its name to a pub, a tower is named from far", () => {
  const some = [
    { name: "Rideau station", x: 0, y: 0, r: 4.2 },
    { name: "Tower", x: 0, y: 500, r: 40 },
  ];
  assert.equal(creditAt(some, 57, 0), "");
  assert.equal(creditAt(some, 20, 0), "Rideau station");
  assert.equal(creditAt(some, 0, 370), "Tower");
});
test("a building is named with its year, only in the city it stands in, and rather the one he looks at", () => {
  let old = true;
  const both = [
    { name: "Post Office of 1876", x: 50, y: 0, r: 10, stands: () => old },
    { name: "Shelter", x: 5, y: 0, r: 2 },
    { name: "Rideau Hall", x: -45, y: 0, r: 10 },
  ];
  assert.equal(creditAt(both, 0, 0, 0), "Post Office, 1876");
  assert.equal(creditAt(both, 0, 0, Math.PI), "Rideau Hall, 1838");
  assert.equal(creditAt(both, 0, 0, 0, "Post Office"), "Rideau Hall, 1838");
  assert.equal(creditAt(both, -45, 0, 0, "Ballroom, Rideau Hall"), "");
  old = false;
  assert.equal(creditAt(both, 0, 0, 0), "Rideau Hall, 1838");
});

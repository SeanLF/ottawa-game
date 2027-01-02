import assert from "node:assert/strict";
import { test } from "node:test";
import { bent } from "../../base/core/geo-projection.ts";
import { WORLD } from "../../place/nature/distance/quadtree.ts";
import { codeOf, degreesOf, pointOf } from "./coordinates.ts";

const grid = bent({
  lng: -75.69670088033003,
  lat: 45.42066617590261,
  toLngLat: [1.2780848801696721e-5, -1.107282457439851e-7, 7.724437263334494e-8, 9.000589042152284e-6],
  toLocal: [78236.2477408636, 962.4883910782461, -671.4349300504049, 111095.57924543959],
});
const near = (text: string, x: number, y: number, by: number) => {
  const p = pointOf(text, grid);
  assert.ok(p && !p.outside && Math.hypot(p.x - x, p.y - y) <= by, `${text} came out as ${p?.x}, ${p?.y}`);
};

test("degrees, whole and short Plus Codes and our own metres all lead to the same corner", () => {
  for (const text of [
    "45.421928, -75.690428",
    " 45.421928,-75.690428 ",
    "45.421928 -75.690428",
    "45.421928°, -75.690428°",
  ])
    near(text, 492, 136, 1);
  for (const text of [
    "87Q6C8C5+QR",
    "87q6c8c5+qr",
    "C8C5+QR",
    "C8C5+QR Ottawa",
    "C8C5+QR, Ottawa, ON",
    "C8C5+QR Gatineau, Québec",
  ])
    near(text, 492, 136, 10);
  for (const text of ["492, 136", "492,136", "492, 136 at 125 m"]) near(text, 492, 136, 0);
  near("-150, 250", -150, 250, 0);
});
test("two numbers are degrees only when both have a decimal point and fit the globe", () => {
  assert.equal(pointOf("45, -75", grid)?.y, -75);
  assert.equal(pointOf("492.5, 136.2", grid)?.y, 136);
});
test("everything else is left to the names and the house numbers", () => {
  for (const text of [
    "",
    "492",
    "492 136",
    "287 maclaren st",
    "25 rue laurier",
    "417",
    "a+ dental",
    "C8C5+QR Toronto",
    "C8+QR+",
    "45.4219",
    "1, 2, 3",
    "chapel hill south",
  ])
    assert.equal(pointOf(text, grid), null, text);
});
test("a place beyond the drawn ground is known, and said to be outside", () => {
  const outside = (text: string) => pointOf(text, grid)?.outside;
  assert.deepEqual([`${WORLD}, 0`, `${WORLD + 1}, 0`, `0, ${-WORLD}`, `0, ${-WORLD - 1}`].map(outside), [
    false,
    true,
    false,
    true,
  ]);
  assert.deepEqual(["43.6532, -79.3832", "87M2MJ38+7P", "48.8584, 2.2945"].map(outside), [true, true, true]);
});
test("what the numbers panel copies finds the same place again", () => {
  for (const [x, y] of [
    [492, 136],
    [13109, 2340],
    [-20000, -31000],
  ]) {
    near(degreesOf(x, y, grid), x, y, 1);
    near(codeOf(x, y, grid), x, y, 11);
  }
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { shapesIn } from "../../../../open/wanted.ts";
import { bent } from "../../../base/core/geo-projection.ts";
import {
  addressOf,
  canvasFor,
  inView,
  lngLatOf,
  onView,
  pixels,
  place,
  spotOf,
  squaresIn,
  stale,
  THEN,
  type View,
} from "./map-coordinates.ts";
import { split } from "./map-data-schema.ts";

const { toLngLat } = bent({
  lng: -75.69670088033003,
  lat: 45.42066617590261,
  toLngLat: [1.2780848801696721e-5, -1.107282457439851e-7, 7.724437263334494e-8, 9.000589042152284e-6],
  toLocal: [78236.2477408636, 962.4883910782461, -671.4349300504049, 111095.57924543959],
});
const view = (x: number, y: number, zoom: number, wide = 240, high = 220): View => ({
  ...spotOf(...toLngLat(x, y)),
  zoom,
  wide,
  high,
});
test("a place goes to the map and back, and a metre is as long as on any web map", () => {
  const v = view(-152, 333, 15.5),
    [lng, lat] = toLngLat(-100, 300),
    at = onView(v, spotOf(lng, lat)),
    back = lngLatOf(inView(v, at));
  assert.ok(Math.abs(back[0] - lng) < 1e-9 && Math.abs(back[1] - lat) < 1e-9);
  const metre = pixels(15.5) / ((40075016.686 * Math.cos((45.42 * Math.PI) / 180)) / 2 ** 14);
  assert.ok(Math.abs(Math.hypot(at.x - 120, at.y - 110) - Math.hypot(52, 33) * metre) < 0.5);
});
test("there is a square under every place a player can get to, at every zoom of the corner map", () => {
  const { x0, y0, x1, y1 } = place.land;
  for (const x of [x0, -3000, 0, 4700, x1])
    for (const y of [y0, -11000, 0, 3100, y1])
      for (const zoom of [13, 15.5, 18]) {
        const { x: a, y: b } = spotOf(...toLngLat(x, y)),
          key = `${Math.floor(a)}_${Math.floor(b)}`,
          all = squaresIn(view(x, y, zoom));
        assert.ok(
          all.some((one) => one === key || one.startsWith(`${key}_`)),
          `${x} ${y} ${zoom}`,
        );
      }
});
test("a crowded square comes in quarters, and only the quarters in sight are asked for", () => {
  const [key] = split,
    [x, y] = key.split("_").map(Number),
    at = (dx: number, dy: number) => squaresIn({ x: x + dx, y: y + dy, zoom: 15.5, wide: 240, high: 220 });
  assert.deepEqual(at(0.25, 0.25), [`${key}_0`]);
  assert.deepEqual(at(0.75, 0.25), [`${key}_1`]);
  assert.deepEqual(at(0.5, 0.75), [`${key}_2`, `${key}_3`]);
});
test("the picture is painted again only near its edge or at another zoom", () => {
  const painted = view(0, 0, 15.5),
    looks = (x: number, zoom = 15.5, still = true) =>
      stale(painted, { ...view(x, 0, zoom), wide: 124, high: 104 }, still);
  assert.equal(looks(0), false);
  assert.equal(looks(50), false);
  assert.equal(looks(90), true);
  assert.equal(looks(0, 15.2, false), false);
  assert.equal(looks(0, 15.2, true), true);
  assert.equal(looks(0, 14.9, false), true);
});
test("at a run the picture lasts for more than a second", () => {
  let painted = view(0, 0, 15.5),
    times = 0;
  for (let t = 0; t < 60; t += 0.05) {
    const now = { ...view(t * 7, 0, 15.5), wide: 124, high: 104 };
    if (!stale(painted, now, true)) continue;
    painted = { ...now, wide: 240, high: 220 };
    times += 1;
  }
  assert.ok(times > 0 && times < 15, `${times} in a minute`);
});
test("the canvas stays within its pixels and is never smaller than what is seen", () => {
  for (const [wide, high] of [
    [124, 104],
    [144, 96],
    [200, 160],
    [393, 852],
  ]) {
    const a = canvasFor(wide, high, 3, 475_000);
    assert.ok(a.wide >= wide && a.high >= high);
    assert.ok(a.wide * a.high * a.ratio ** 2 <= 475_001, `${wide} ${high}`);
  }
});
test("the page's packer finds the squares by the address in the code, and every square lies under that name", () => {
  const code = readFileSync(new URL("./map-coordinates.ts", import.meta.url), "utf8"),
    shapes = shapesIn(code);
  for (const key of [THEN, "4746_5866", `${split[0]}_3`])
    assert.ok(
      shapes.some((s) => s.test(addressOf(key))),
      key,
    );
});

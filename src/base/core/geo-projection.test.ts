import assert from "node:assert/strict";
import { test } from "node:test";
import { bent } from "./geo-projection.ts";

const { toLocal, toLngLat } = bent({
  lng: -75.69670088033003,
  lat: 45.42066617590261,
  toLngLat: [1.2780848801696721e-5, -1.107282457439851e-7, 7.724437263334494e-8, 9.000589042152284e-6],
  toLocal: [78236.2477408636, 962.4883910782461, -671.4349300504049, 111095.57924543959],
});

test("a place on the map is the same place in the city, from the Hill to Kanata", () => {
  for (const [x, y, lng, lat] of [
    [15949, 3261, -75.49310911718213, 45.45107961761975],
    [-16828, -12239, -75.9100005110698, 45.30899821149595],
    [100, 200, -75.69544489864128, 45.42247408413982],
  ]) {
    const [a, b] = toLocal(lng, lat),
      [o, n] = toLngLat(x, y),
      [c, d] = toLocal(o, n);
    assert.ok(Math.hypot(a - x, b - y) < 0.2, `${x},${y} came out as ${a},${b}`);
    assert.ok(Math.hypot(c - x, d - y) < 0.001, "there and back");
  }
});

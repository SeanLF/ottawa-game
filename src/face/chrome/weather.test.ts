import assert from "node:assert/strict";
import { test } from "node:test";
import { weatherLine } from "./weather.ts";

test("the weather is one short line, and leaves out what is not known", () => {
  assert.equal(weatherLine({ says: "Light Rain", degrees: 14.9 }), "Light rain, 15 °C");
  assert.equal(weatherLine({ says: "Snow", degrees: -0.3 }), "Snow, 0 °C");
  assert.equal(weatherLine({ says: null, degrees: -7 }), "-7 °C");
  assert.equal(weatherLine({ says: "Fog", degrees: null }), "Fog");
  assert.equal(weatherLine(null), "");
});

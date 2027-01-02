import assert from "node:assert/strict";
import test from "node:test";
import { voiceOf } from "./voice-picker.ts";

const table = {
  clips: { roof: -28, bike: -24 },
  lasts: { roof: 18, bike: 12 },
  fr: { clips: { roof: -19, snow: -20 }, lasts: { roof: 21, snow: 10 } },
};
test("French achievements choose their own recording and length; missing French falls back to English", () => {
  assert.deepEqual(voiceOf(table, "roof", "fr"), { clip: "said-fr-roof", lasts: 21 });
  assert.deepEqual(voiceOf(table, "roof", "en"), { clip: "said-roof", lasts: 18 });
  assert.deepEqual(voiceOf(table, "bike", "fr"), { clip: "said-bike", lasts: 12 });
  assert.deepEqual(voiceOf(table, "snow", "fr"), { clip: "said-fr-snow", lasts: 10 });
  assert.equal(voiceOf(table, "snow", "en"), null);
  assert.equal(voiceOf(table, "unknown", "fr"), null);
  assert.equal(voiceOf(table, "toString", "fr"), null);
});
test("a language change chooses again, and old catalogues still work", () => {
  for (const tongue of ["fr", "en", "fr"])
    assert.equal(voiceOf(table, "roof", tongue)?.lasts, tongue === "fr" ? 21 : 18);
  assert.deepEqual(voiceOf({ clips: { roof: -28 }, lasts: {} }, "roof", "fr"), { clip: "said-roof", lasts: 0 });
});

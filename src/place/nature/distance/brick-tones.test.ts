import assert from "node:assert/strict";
import { test } from "node:test";
import type { Row } from "../../buildings/houses/house-schema.ts";
import { tonesOf } from "./brick-tones.ts";

const house = (made: string, tone: string, sure = 0.9): Row =>
  ({
    own: 1,
    sure,
    roof: { form: "flat", ridge: "along", tone: "#333333", tall: 0 },
    pictures: [],
    faces: [
      {
        on: 0,
        span: [0, 1],
        each: 3,
        wall: { made, tone },
        trim: "#ffffff",
        frame: "#000000",
        ground: {
          tall: 3,
          units: [
            { kind: "window", wide: 1, n: 1, door: "none" },
            { kind: "door", wide: 1, n: 1, door: "none" },
          ],
        },
        floors: [{ shape: "flat", w: 0.4, h: 0.6, up: 0.1, tall: 1, n: 1 }],
        top: 0.5,
      },
    ],
  }) as unknown as Row;
test("brick keeps to itself, and a house that was hard to read teaches nothing", () => {
  assert.deepEqual(tonesOf([house("brick", "#8d695b"), house("stone", "#bbbab6"), house("brick", "#112233", 0.4)]), {
    brick: ["#8d695b"],
    pale: ["#bbbab6"],
  });
});

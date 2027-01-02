import assert from "node:assert/strict";
import { test } from "node:test";
import { within } from "../../../base/design/polygon-math.ts";
import yards from "../courts/places.json" with { type: "json" };
import rinks from "../rinks/places.json" with { type: "json" };
import { taken } from "../rinks/rink-clearance.ts";
import { fit, type Place, type Point } from "./pitch-lines.ts";
import rules from "./pitches.json" with { type: "json" };
import table from "./places.json" with { type: "json" };

const places = table.places as unknown as Place[],
  kinds: Record<Place["sport"], string> = {
    basketball: "basketball",
    soccer: "field",
    football: "field",
    baseball: "diamond",
    softball: "diamond",
    volleyball: "volleyball",
    skate: "skate",
  };
const count = (kind: string) => places.filter((p) => kinds[p.sport] === kind).length;
test("the city has its courts, fields, diamonds and skateparks", () => {
  for (const [kind, least] of [
    ["basketball", 35],
    ["field", 45],
    ["diamond", 20],
    ["volleyball", 5],
    ["skate", 4],
  ] as const)
    assert.ok(count(kind) >= least, `${count(kind)} ${kind}`);
});
test("no two places of one sport stand within 6 m", () => {
  for (const [k, a] of places.entries())
    for (const b of places.slice(k + 1))
      assert.ok(
        kinds[a.sport] !== kinds[b.sport] || Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) >= 6,
        `${a.sport} at ${a.at} and ${b.at}`,
      );
});
test("no place lies in a tennis yard", () => {
  for (const p of places) {
    const [l, w] = fit(p),
      c = Math.cos(p.turn),
      s = Math.sin(p.turn),
      own =
        kinds[p.sport] === "diamond"
          ? [
              [0, 0],
              [l / 2, l / 2],
              [l / 2, -l / 2],
            ]
          : [
              [0, 0],
              [l / 2, w / 2],
              [-l / 2, w / 2],
              [-l / 2, -w / 2],
              [l / 2, -w / 2],
            ];
    for (const [u, v] of own)
      for (const yard of yards.yards)
        assert.ok(
          !within([yard.ring as Point[]], p.at[0] + u * c - v * s, p.at[1] + u * s + v * c),
          `${p.sport} at ${p.at}`,
        );
  }
});
test("every place has a size its sport can have", () => {
  for (const p of places) {
    const [low, high] = rules.bounds[p.sport];
    assert.ok(
      p.size.every((v) => v >= low && v <= high),
      `${p.sport} at ${p.at} is ${p.size}`,
    );
  }
});
test("a place on a skating place says so", () => {
  for (const p of places)
    if (rinks.some(({ ring }) => within([ring as Point[]], p.at[0], p.at[1])))
      assert.ok(p.rink, `${p.sport} at ${p.at}`);
});
test("nothing grows on a place", () => {
  for (const p of places) {
    const l = kinds[p.sport] === "diamond" ? 6 : 0,
      x = p.at[0] + Math.cos(p.turn) * l,
      y = p.at[1] + Math.sin(p.turn) * l;
    assert.ok(taken(x - 1, y - 1, 2)?.(x, y), `${p.sport} at ${p.at}`);
  }
});

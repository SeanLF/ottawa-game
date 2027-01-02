import assert from "node:assert/strict";
import { test } from "node:test";
import { laidOf } from "./fittings.ts";
import { HALLS } from "./halls.ts";
import { looked, pictures, plateOf } from "./pictures.ts";

const hanging = HALLS.flatMap((h) => laidOf(h).filter((t) => t.kind === "painting"));
test("no picture on a wall is stretched, and every one says who painted it", () => {
  for (const t of hanging) {
    const p = pictures[t.picture ?? ""];
    assert.ok(p, `${t.picture} is not known`);
    assert.ok(Math.abs(t.wide / (t.size[1] ?? 3) / p.wide - 1) < 0.02, `${t.picture} is stretched`);
    assert.match(plateOf(t), /\. .+, \d{4}$/);
  }
});
test("he reads the plate of the picture he looks at, not of the one behind him or beside it", () => {
  const [a, b] = [
    { ...hanging[0], at: [0, 0] as [number, number], turn: 0 },
    { ...hanging[1], at: [0, 6] as [number, number], turn: 0 },
  ];
  assert.equal(looked([a, b], { x: 5, y: 0, look: Math.PI }), a);
  assert.equal(looked([a, b], { x: 5, y: 6, look: Math.PI }), b);
  assert.equal(looked([a, b], { x: 5, y: 0, look: 0 }), null);
  assert.equal(looked([a, b], { x: 20, y: 0, look: Math.PI }), null);
});

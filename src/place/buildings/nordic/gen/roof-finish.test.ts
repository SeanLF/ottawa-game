import assert from "node:assert/strict";
import { test } from "node:test";
import { type RoofFinish, roofFinish } from "./roof-finish.ts";

const finish: RoofFinish = {
  copper: "copper_green",
  stone: "cut_stone",
  caps: [
    {
      line: [
        [0, 6, 0],
        [5, 6, 0],
      ],
      falls: [
        [0, 0.8, -0.6],
        [0, 0.8, 0.6],
      ],
      wide: 0.2,
    },
    {
      line: [
        [0, 4, 2],
        [0, 6, 0],
      ],
      falls: [
        [-0.6, 0.6, 0.6],
        [0.6, 0.6, 0.6],
      ],
      wide: 0.2,
    },
  ],
  cresting: [
    {
      line: [
        [0, 6, 0],
        [5, 6, 0],
      ],
      high: 0.8,
      pitch: 0.55,
    },
  ],
  eaves: [
    {
      line: [
        [0, 4, 2],
        [5, 4, 2],
      ],
      out: [0, 0, 1],
      wide: 0.45,
      high: 0.35,
    },
  ],
  finials: [{ at: [0, 6, 0], high: 1.3, wide: 0.22 }],
  chimneys: [{ at: [2, 6, -1], turn: 0, size: [1.2, 3, 0.9] }],
  dormers: [{ at: [2, 4.9, 1.3], turn: Math.PI, high: 1.55 }],
};

test("roof finish makes attached ridge and hip caps and a projecting cornice", () => {
  const mesh = roofFinish({ copper: finish.copper, stone: finish.stone, caps: finish.caps, eaves: finish.eaves }, true);
  const copper = mesh.parts.get("copper_green");
  const stone = mesh.parts.get("cut_stone");
  assert.ok(copper && stone);
  assert.equal(copper.index.length / 3, 16);
  assert.ok(stone.at.some((v, k) => k % 3 === 2 && v > 2.3));
});

test("the silhouette survives the far bake while the near bake adds ironwork and projecting dormers", () => {
  const near = roofFinish(finish, true);
  const far = roofFinish(finish, false);
  const high = (mesh: ReturnType<typeof roofFinish>) =>
    Math.max(...[...mesh.parts.values()].flatMap((p) => p.at.filter((_, k) => k % 3 === 1)));
  assert.equal(high(near), high(far));
  assert.ok(near.triangles > far.triangles);
  assert.ok(near.parts.has("painted_wood"));
  assert.ok(!far.parts.has("painted_wood"));
  for (const p of near.parts.values()) {
    assert.ok(p.at.every(Number.isFinite));
    assert.ok(p.index.every((k) => k >= 0 && k < p.at.length / 3));
  }
});

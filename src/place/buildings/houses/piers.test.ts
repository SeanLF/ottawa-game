import assert from "node:assert/strict";
import { test } from "node:test";
import { holes, standing, storeys } from "./facade.ts";
import { rows } from "./house-schema.ts";
import { told } from "./taught-houses.ts";

test("no pier stands across a window, whatever the width of the wall", () => {
  let seen = 0;
  for (const house of rows.parse(told))
    for (const face of house.faces.filter(({ piers }) => piers))
      for (let wide = 5; wide < 60; wide += 1.7) {
        const plan = storeys(face, 4, 4 + 3.5 * Math.max(1, face.floors.length)),
          piers = standing(face, 0, wide, plan);
        for (const { rule, v0, v1 } of plan) {
          const n = Math.max(1, Math.round(wide / (rule.each ?? face.each)));
          for (let k = 0; k < n; k += 1)
            for (const h of holes(rule, (wide * k) / n, (wide * (k + 1)) / n, v0, v1))
              for (const [u, w] of piers) {
                seen += 1;
                assert.ok(
                  u + w <= h.u0 || u >= h.u1,
                  `${house.name} ${wide}: pier ${u}..${u + w}, window ${h.u0}..${h.u1}`,
                );
              }
        }
      }
  assert.ok(seen > 1000);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { heightOf, monthsOf, placed, staged } from "./blueprint.ts";
import { countersOf, servedAt } from "./counters.ts";
import { laidOf, seatsIn } from "./fittings.ts";
import type { Guest } from "./guests.ts";
import { HALLS } from "./halls.ts";
import { before } from "./stalls.ts";

const markets = HALLS.filter((h) => h.stalls.length).flatMap((h) =>
  h.cities.flatMap((style) => monthsOf(h).map((month) => staged(h, style, month))),
);
test("whoever stands before a stall and looks at it is served there, and not from behind it", () => {
  assert.ok(markets.length > 0);
  for (const h of markets) {
    const { page, turn } = placed(h),
      counters = countersOf(h),
      people = h.people.map((p): Guest => {
        const [x, y] = page(p.at);
        return { x, y, z: h.street + heightOf(h, p.level) + p.up, face: turn(p.turn), act: p.act, r: 0.27 };
      });
    for (const s of h.stalls) {
      const z = h.street + heightOf(h, s.level),
        at = (far: number, look: number): string | undefined => {
          const [x, y] = page(before(s, far));
          return servedAt(counters, people, { x, y, z, look: turn(look) })?.name;
        };
      assert.equal(at(2, s.turn + 180), s.en, `${h.style}: ${s.en}`);
      assert.equal(at(2, s.turn), undefined, `${s.en} serves his back`);
    }
  }
});
test("nobody who buys stands on a stool, and no two stalls of a hall have one name", () => {
  for (const h of markets) {
    const stools = seatsIn(laidOf(h));
    for (const p of h.people)
      if (p.act !== "sit")
        assert.ok(
          stools.every((s) => s.level !== p.level || Math.hypot(s.at[0] - p.at[0], s.at[1] - p.at[1]) > 0.35),
          `${p.at} is on a seat`,
        );
    assert.equal(new Set(h.stalls.map((s) => s.en)).size, h.stalls.length);
  }
});

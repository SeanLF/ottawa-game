import assert from "node:assert/strict";
import { test } from "node:test";
import { TERMINAL_PLAN } from "../../place/buildings/landmarks/terminal.ts";
import real from "./apron-layout.stands.json" with { type: "json" };
import { apron, bridged, covered, onPlane, overlaps } from "./apron-layout.ts";
import bridges from "./bridges.json" with { type: "json" };
import { KINDS, offPlane } from "./helicopter-kinds.ts";

const berths = [...real.parked, ...real.seats].map(([x, y, turn]) => ({
    x,
    y,
    turn,
    long: 2 * KINDS[0].long,
    span: 2 * KINDS[0].wing[1][1],
  })),
  all = apron(berths, { bridges, walls: TERMINAL_PLAN, lines: real.lines }),
  near = (b: (typeof berths)[number], kind: string) =>
    all.some((i) => i.kind === kind && Math.hypot(i.x - b.x, i.y - b.y) < 30);

test("every stand gets luggage carts or a belt loader", () => {
  for (const b of berths) assert.ok(near(b, "train") || near(b, "belt"), `nothing at ${b.x},${b.y}`);
});
test("most stands get each kind", () => {
  for (const kind of ["train", "belt", "truck", "power", "chock", "cone"])
    assert.ok(berths.filter((b) => near(b, kind)).length > berths.length * 0.6, kind);
});
test("stairs stand only where no bridge does", () => {
  const open = berths.filter((b) => !bridged(b, bridges));
  assert.ok(open.length > 0 && open.length < berths.length);
  assert.equal(all.filter((i) => i.kind === "stairs").length, open.length);
});
test("nothing but a chock is on a real plane", () => {
  for (const item of all.filter((i) => i.kind !== "chock"))
    for (const [x, y] of covered(item))
      for (const b of berths) {
        const c = Math.cos(b.turn),
          s = Math.sin(b.turn);
        assert.ok(offPlane(0, (x - b.x) * c + (y - b.y) * s, (y - b.y) * c - (x - b.x) * s) > 0.5, item.kind);
        assert.ok(!onPlane(b, x, y), item.kind);
      }
});
test("nothing overlaps anything else placed", () => {
  all.forEach((a, k) => {
    for (const b of all.slice(k + 1)) assert.ok(!overlaps(a, b), `${a.kind} on ${b.kind}`);
  });
});
test("no stands, no equipment", () => {
  assert.deepEqual(apron([], { bridges, walls: [], lines: [] }), []);
});

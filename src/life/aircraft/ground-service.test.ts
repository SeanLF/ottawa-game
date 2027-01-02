import assert from "node:assert/strict";
import { test } from "node:test";
import { driverNameOf } from "../../base/contracts/vehicles.ts";
import { placeOf } from "../../interface/command-wheel/slot-destinations.ts";
import { TERMINAL_PLAN } from "../../place/buildings/landmarks/terminal.ts";
import takes from "../../play/police/rides.json" with { type: "json" };
import real from "./apron-layout.stands.json" with { type: "json" };
import { apron } from "./apron-layout.ts";
import bridges from "./bridges.json" with { type: "json" };
import gates from "./gates.json" with { type: "json" };
import { berthsOf, DRIVEN, vehiclesOf } from "./ground-service.ts";

const stands = [...real.parked, ...real.seats],
  berths = berthsOf(stands as [number, number, number][]),
  items = apron(berths, { bridges, walls: TERMINAL_PLAN, lines: real.lines }),
  spots = vehiclesOf(items);

test("chocks and cones fit the plane that stands at the gate", () => {
  assert.equal(new Set(berths.map((b) => b.long)).size, 2);
  const small = berths.find((b) => b.long < 30)!,
    cones = items.filter((i) => i.kind === "cone" && Math.hypot(i.x - small.x, i.y - small.y) < small.span);
  assert.ok(cones.length > 0);
});
test("every apron vehicle can be taken, and taking it has an owner", () => {
  for (const model of DRIVEN) {
    assert.ok(model in takes.takes, model);
    assert.ok(driverNameOf(model), model);
    assert.ok(
      spots.some((s) => s.model === model),
      model,
    );
  }
});
test("the list of gates is what the rule places", () => {
  assert.deepEqual(gates, spots);
});
test("the inventory leads to the nearest gate where one stands", () => {
  for (const model of DRIVEN) {
    const at = placeOf({ found: [model] }, { x: 0, y: 0 }, "today")!,
      own = spots.filter((s) => s.model === model),
      least = Math.min(...own.map((s) => Math.hypot(s.x, s.y)));
    assert.equal(Math.hypot(...at), least, model);
  }
});

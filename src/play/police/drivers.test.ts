import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import vehicles from "../../base/contracts/vehicles.json" with { type: "json" };
import { driverNameOf } from "../../base/contracts/vehicles.ts";
import { rowOf } from "../../life/people/clothes.ts";
import wardrobe from "../../life/people/wardrobe.json" with { type: "json" };
import { alongOf, driverOf, lineOf, people, table, temperOf, whoOf } from "./drivers.ts";
import { rides } from "./vehicle-theft.ts";

const all = Array.from({ length: 4096 }, (_, own) => own),
  share = (of: (own: number) => boolean): number => all.filter(of).length / all.length,
  FOLK = new URL("../../../builder/page/models/folk/", import.meta.url);
test("every ride he can take has somebody who drives it, and every name in the table is known", () => {
  assert.deepEqual(
    Object.keys(rides.takes).filter((m) => {
      if (m === "horse") return false;
      const driver = driverNameOf(m);
      return !driver || !(driver in table.who);
    }),
    [],
  );
  assert.deepEqual(
    Object.keys(vehicles.models).filter((m) => m !== "bus" && !(m in rides.takes)),
    [],
  );
  for (const [model, row] of Object.entries(vehicles.models))
    assert.ok(row.driver in table.who, `${model}: ${row.driver}`);
  for (const [name, w] of Object.entries(table.who)) {
    assert.ok(!w.clothes || w.clothes in table.clothes, name);
    for (const t of Object.keys(w.takes)) assert.ok(t in table.tempers, `${name} ${t}`);
  }
  for (const c of Object.values(table.clothes)) assert.ok(!c.winter || c.winter in table.clothes);
});
test("who sat in it gets out: an officer, a city worker, a driver in the clothes of the trade, or anybody", () => {
  const wears = (model: string, cold = false) => driverOf(model, 7, cold).clothes;
  assert.deepEqual(
    [
      "police-suv",
      "guard-suv",
      "plough",
      "tractor",
      "schoolbus",
      "van",
      "truck",
      "sedan",
      "taxi",
      "bike-city",
      "dray",
    ].map((m) => wears(m)),
    ["officer", "guard", "city", "city", "busdriver", "works", "works", null, null, null, null],
  );
  assert.equal(wears("van", true), "worksCold");
  assert.equal(new Set(all.map((own) => driverOf("sedan", own, false).body)).size, people.length);
  // biome-ignore lint/suspicious/noSelfCompare: the same plough and owner must give the same body
  assert.ok(all.every((own) => driverOf("plough", own, true).body === driverOf("plough", own, true).body));
});
test("nobody in religious dress and no child is ever put out of a ride", () => {
  assert.ok(people.length > 15 && people.every((id) => id.includes("Adult") && !rowOf(id).spared));
  assert.ok(
    Object.entries(wardrobe.people).some(([id]) => rowOf(id).spared),
    "somebody is spared at all",
  );
  for (const { bodies } of Object.values(table.clothes)) assert.ok(bodies.every((id) => people.includes(id)));
  for (const own of all) {
    const along = alongOf("sedan", own);
    assert.ok(along === null || (people.includes(along) && along !== driverOf("sedan", own, false).body));
  }
});
test("somebody sits beside the driver of a private car now and then, never in a school bus, a police car or a plough", () => {
  assert.ok(Math.abs(share((own) => alongOf("sedan", own) !== null) - table.who.anyone.along) < 0.04);
  for (const model of ["schoolbus", "police-suv", "plough", "bike-city"])
    assert.equal(
      share((own) => alongOf(model, own) !== null),
      0,
      model,
    );
});
test("they take it differently, as often as the table says, and the same one always the same way", () => {
  const { takes } = table.who.anyone,
    sum = Object.values(takes).reduce((a, b) => a + b, 0);
  for (const [name, weight] of Object.entries(takes))
    assert.ok(Math.abs(share((own) => temperOf(table.who.anyone, own) === name) - weight / sum) < 0.04, name);
  assert.equal(temperOf(whoOf("police-suv"), 12), "reports");
  assert.ok(!Object.keys(whoOf("police-suv").takes).includes("runs"));
});
test("what they shout names the ride and fits on one line", () => {
  for (const [model, { says }] of Object.entries(rides.takes))
    for (const own of [1, 2, 3, 4, 5, 6]) {
      const line = lineOf(whoOf(model), own, says);
      assert.ok(!/[{}]/.test(line) && line.length < 60, line);
    }
});
test("the models of their clothes are there", { skip: !existsSync(FOLK) }, () => {
  for (const { bodies, suit } of Object.values(table.clothes))
    for (const b of bodies)
      for (const level of ["near", "far"])
        assert.ok(existsSync(new URL(`${b}-${suit}-${level}.glb`, FOLK)), `${b}-${suit}`);
});

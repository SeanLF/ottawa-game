import assert from "node:assert/strict";
import { test } from "node:test";
import { Object3D } from "three";
import kinds from "../../../builder/kinds.json" with { type: "json" };
import tags from "../../base/contracts/tags.json" with { type: "json" };
import { tagged } from "../../base/contracts/tags.ts";
import fittings from "../../place/buildings/interiors/fittings.json" with { type: "json" };
import { catalog } from "./catalog.ts";
import { type InsidePlan, insidePlan, insideSource } from "./inside.ts";
import data from "./items.json" with { type: "json" };
import { type Exhibit, UNSORTED } from "./layout.ts";
import { gather } from "./source.ts";
import { sources } from "./sources.ts";
import { vehiclePlan } from "./vehicles.ts";

const one = (id: string): Exhibit => ({
  id,
  name: id,
  kind: "bench",
  group: "Street furniture",
  source: "furniture",
  radius: 1,
  height: 1,
});

test("a failing source leaves the others standing and names itself", async () => {
  const got = await gather([
    { name: "good", list: async () => [one("good:1")], make: async () => new Object3D() },
    {
      name: "bad",
      list: async () => {
        throw new Error("boom");
      },
      make: async () => new Object3D(),
    },
    {
      name: "thrown",
      list: () => {
        throw new Error("now");
      },
      make: async () => new Object3D(),
    },
  ]);
  assert.deepEqual(
    got.exhibits.map(({ id }) => id),
    ["good:1"],
  );
  assert.deepEqual(got.failed, ["bad: boom", "thrown: now"]);
});

test("every item has a tag or a group of its own, and that group stands on the page", async () => {
  const listed = (await Promise.all(sources.map((source) => source.list()))).flat(),
    street = catalog(kinds as never, new Map()).map(({ kind }) => ({
      ...one(`street:${kind.name}`),
      group: undefined,
      kind: kind.name,
    }));
  for (const item of [...listed, ...street]) {
    const { group } = tagged(item, tags);
    assert.ok(group && data.groups.includes(group) && group !== UNSORTED, `${item.id}: ${group}`);
  }
});

test("ids are unique over all sources", async () => {
  const all = (await Promise.all(sources.map((source) => source.list()))).flat();
  assert.ok(all.length > 0);
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
});

test("every listed exhibit has a maker", async () => {
  for (const source of sources) {
    assert.equal(typeof source.make, "function", source.name);
    for (const item of await source.list()) {
      assert.equal(typeof source.make, "function", `${source.name} ${item.id}`);
      assert.ok(item.id.startsWith(`${source.name}:`), `${source.name} ${item.id}`);
    }
  }
});

test("every Rideau Centre exhibit resolves to a maker or a known model file", async () => {
  const [{ pieces }, garden, court, made] = await Promise.all([
      import("../../place/nature/plants/goods-models/goods-pieces.ts"),
      import("../../place/nature/plants/goods-models/garden-wares.ts"),
      import("../../place/nature/plants/goods-models/cafe-wares.ts"),
      import("../../place/buildings/interiors/procedural-pieces.ts"),
    ]),
    shop = new Set([...Object.keys(pieces), ...Object.keys(garden.pieces), ...Object.keys(court.pieces), "armchair"]),
    names = new Set(made.names),
    check = (plan: InsidePlan): void => {
      if (plan.kind === "fitting") assert.ok(Object.hasOwn(fittings, plan.id), plan.id);
      else if (plan.kind === "made") assert.ok(names.has(plan.id), plan.id);
      else if (plan.kind === "model") assert.ok(plan.file.startsWith("/models/"), plan.file);
      else if (plan.kind === "shop") assert.ok(shop.has(plan.id), plan.id);
      else {
        check(plan.base);
        for (const part of plan.parts) check(part.plan);
      }
    };
  for (const item of await insideSource.list()) {
    const plan = insidePlan(item.id);
    assert.ok(plan, item.id);
    check(plan);
  }
});

test("every vehicle exhibit resolves to a maker or known model file", async () => {
  assert.deepEqual(vehiclePlan("vehicle:pickup"), { kind: "manifest", id: "pickup" });
  for (const item of await (await import("./vehicles.ts")).vehicleSource.list()) {
    const plan = vehiclePlan(item.id);
    assert.ok(plan, item.id);
    assert.ok(plan.kind === "boat" || plan.kind === "transit" || plan.kind === "manifest", item.id);
  }
});

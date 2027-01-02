import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { LISTED } from "../../../base/city-styles/city.ts";
import { all, known } from "../../../interface/command-wheel/slots.ts";
import { heft, weightOf } from "../../../life/traffic/vehicle-weight.ts";
import { slotOf } from "../../../play/police/garage.ts";
import {
  collection,
  collectionHour,
  collectionPace,
  timberWay,
  WORKS_LIST,
  workLights,
  works,
  workWay,
} from "./works.ts";
import route from "./works-route.json" with { type: "json" };

test("collection runs from seven until sixteen on weekdays", () => {
  assert.equal(collectionHour(1, 6.99), false);
  assert.equal(collectionHour(1, 7), true);
  assert.equal(collectionHour(5, 15.99), true);
  assert.equal(collectionHour(5, 16), false);
  assert.equal(collectionHour(6, 10), false);
  assert.equal(collectionHour(0, 10), false);
});

test("collection slows for a stop after 40 metres and dwells for six to ten seconds", () => {
  assert.equal(collectionPace({ left: 40 }, true), 4.2);
  assert.equal(collectionPace({ left: 3 }, true), 3);
  assert.equal(collectionPace({ left: 0 }, false), 4.2);
  assert.equal(collectionPace({ left: 0 }, true), 0);
  const at = { clear: true, clock: 50, speed: 0, luck: 0 };
  assert.deepEqual(collection({ left: 0 }, { ...at, speed: 1 }), { left: 0 });
  assert.deepEqual(collection({ left: 0 }, { ...at, clear: false }), { left: 0 });
  assert.deepEqual(collection({ left: 0 }, at), { until: 56 });
  assert.deepEqual(collection({ left: 0 }, { ...at, luck: 1 }), { until: 60 });
  assert.equal(collectionPace({ until: 56 }, true), 0);
  assert.deepEqual(collection({ until: 56 }, { ...at, clock: 55.9 }), { until: 56 });
  assert.deepEqual(collection({ until: 56 }, { ...at, clock: 56 }), { left: 40 });
});

test("garbage stays on small streets and timber uses only mapped truck roads in either direction", () => {
  const local = { rank: 1, lanes: [1, 1], wide: 3.1, at: [1, 2, 3, 4] };
  assert.equal(workWay("garbage-truck", local), true);
  assert.equal(workWay("garbage-truck", { ...local, rank: 2 }), false);
  assert.equal(workWay("garbage-truck", { ...local, lanes: [2, 1] }), false);
  assert.equal(workWay("garbage-truck", { ...local, wide: 2.2 }), false);
  assert.equal(workWay("timber-truck", local), false);
  for (const parts of Object.values(route)) {
    assert.ok(parts.length);
    for (const [ax, ay, bx, by] of parts) {
      assert.ok(timberWay([ax, ay, bx, by]));
      assert.ok(timberWay([bx, by, ax, ay]));
    }
  }
});

test("the tow bar flashes, and the garbage beacons flash during collection", () => {
  assert.ok(workLights("tow-truck", 0.1, false));
  assert.equal(workLights("tow-truck", 0.5, false), undefined);
  assert.equal(workLights("garbage-truck", 0.1, false), undefined);
  assert.ok(workLights("garbage-truck", 0.1, true));
  assert.equal(workLights("dump-truck", 0.1, false), undefined);
});

test("each work vehicle is heavy, has a deep horn, and has a Garage slot only in the cities with today's streets", () => {
  for (const [model, spec] of Object.entries(works.models)) {
    const slot = all.get(slotOf(model)!);
    assert.ok(slot, model);
    assert.deepEqual(
      LISTED.filter((style) => known(slot, style)),
      ["today", "nordic"],
    );
    assert.ok(weightOf(model) > weightOf("car"), model);
    assert.equal(heft({ fleet: "cars", model }), weightOf(model));
    assert.ok(spec.horn < 0.9, model);
  }
});

test("the published near and far meshes fit the budgets, carry wheel parts, and have a row for whatever else moves", {
  skip:
    process.env.CITY || existsSync(new URL("../../../../builder/page/", import.meta.url))
      ? false
      : "needs the city data",
}, async () => {
  await MeshoptDecoder.ready;
  const reader = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const base = new URL("../../../../builder/page/models/rides/", import.meta.url);
  const list: { id: string; file: string; wheels: unknown[]; parts?: (unknown | null)[] }[] = JSON.parse(
    readFileSync(new URL(WORKS_LIST + ".json", base), "utf8"),
  );
  assert.deepEqual(list.map((r) => r.id).sort(), Object.keys(works.models).sort());
  for (const { id, file, wheels, parts: rows = [] } of list)
    for (const [level, limit] of [
      ["near", id === "farm-tractor" ? 25000 : 14000],
      ["far", id === "farm-tractor" ? 1500 : 900],
    ] as const) {
      const bin = readFileSync(new URL(`${file}-${level}.glb`, base));
      const mesh = (await reader.readBinary(bin)).getRoot().listMeshes()[0].listPrimitives()[0];
      assert.ok(mesh.getIndices()!.getCount() / 3 <= limit, file + " " + level);
      const parts = new Set(mesh.getAttribute("_PART")!.getArray());
      for (let k = 0; k <= wheels.length; k += 1) assert.ok(parts.has(k), `${file} ${level}: ${k}`);
      for (const k of parts)
        assert.ok(k <= wheels.length || rows[k - 1], `${file} ${level}: nothing says how ${k} moves`);
    }
});

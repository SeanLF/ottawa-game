import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { Box3, Sphere, Vector3 } from "three";
import { itemKinds } from "../design/item-kind.ts";
import rules from "../design/item-rules.json" with { type: "json" };
import { missingSolid } from "../design/item-rules.ts";
import { builders } from "./builders.ts";
import raw from "./models.json" with { type: "json" };
import { placedModels } from "./models.ts";
import { placedKind } from "./rows.ts";
import { goods } from "./winter.ts";

const models = placedModels.parse(raw),
  made = new Map(Object.entries(builders)),
  wares = new Map(Object.entries(goods));
const kit = ["public/models/kit", "builder/out/models/kit"]
  .map((path) => new URL(`../../${path}/`, import.meta.url))
  .find((path) => existsSync(new URL("placed-flame-close.glb", path)));

test("placed kinds name a geometry source and procedural kinds have collision", () => {
  const missing: string[] = [];
  for (const [name, model] of Object.entries(models)) {
    const build = made.get(name),
      ware = model.goods ? wares.get(model.goods) : undefined;
    assert.ok(build || ware || model.parts?.length, `${name}: no geometry source`);
    if (model.goods) assert.ok(ware, `${name}: ${model.goods}`);
    if (model.made) assert.ok(build, name);
    for (const other of model.cold?.as ?? []) assert.ok(other === null || models[other], `${name}: ${other}`);
    const form = build?.("close") ?? (!model.parts?.length ? ware?.("close") : undefined),
      box = form && new Box3().setFromArray(form.at),
      radius = box ? box.getBoundingSphere(new Sphere()).radius : 0;
    const [kind] = itemKinds.parse([placedKind(name, model, radius)]);
    if (box && missingSolid(kind, box.max.y, rules.collisionAbove)) missing.push(name);
  }
  assert.deepEqual(missing.sort(), Object.keys(rules.collision.placed).sort());
});

test("each placed kind has baked geometry and collision when tall", {
  skip: !kit && "no local placed pack",
}, async () => {
  assert.ok(kit);
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  for (const [name, model] of Object.entries(models)) {
    const doc = await io.read(fileURLToPath(new URL(`placed-${name}-close.glb`, kit))),
      { min, max } = getBounds(doc.getRoot().listScenes()[0]),
      radius = new Vector3(...max).distanceTo(new Vector3(...min)) / 2,
      [kind] = itemKinds.parse([placedKind(name, model, radius)]);
    if (missingSolid(kind, max[1], rules.collisionAbove)) {
      assert.ok(Object.hasOwn(rules.collision.placed, name), `${name}: missing collision`);
    }
  }
});

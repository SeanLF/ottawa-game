import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Sphere } from "three";
import { itemKinds } from "../../../base/design/item-kind.ts";
import { builders } from "./prop-builders.ts";
import { placedKind } from "./prop-rows.ts";
import raw from "./prop-schema.json" with { type: "json" };
import { placedModels } from "./prop-schema.ts";
import { goods } from "./winter-goods.ts";

const models = placedModels.parse(raw),
  made = new Map(Object.entries(builders)),
  wares = new Map(Object.entries(goods));
test("placed kinds name a geometry source and is a sound kind", () => {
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
    itemKinds.parse([placedKind(name, radius)]);
  }
});

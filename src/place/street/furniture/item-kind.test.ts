import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import type { BufferGeometry } from "three";
import { z } from "zod";
import builderRaw from "../../../../builder/kinds.json" with { type: "json" };
import { itemKind, itemKinds, type Kind, kindReaches } from "../../../base/design/item-kind.ts";
import { siteShapes, withSites } from "../../buildings/petrol-stations/index.ts";
import { fountainShapes } from "../fountains/fountain-shapes.ts";
import { forms, madeOf, withWorks, works } from "./construction-works.ts";
import { kindLight } from "./lamps.ts";
import { codeOf, PRINT } from "./printed-faces.ts";
import { type Row, type Shape, type Stock, stockLists, updateLights } from "./shape-catalogue.ts";
import { FLOOD, GLOW } from "./shape-primitives.ts";

const named = (kind: Kind) => kind.looks.flatMap(({ parts }) => parts.map(([name]) => name));
const topOf = (shape: BufferGeometry): number => {
  shape.computeBoundingBox();
  assert.ok(shape.boundingBox);
  return shape.boundingBox.max.y;
};
const material = (shape: BufferGeometry, code: number): boolean => {
  const dye = shape.getAttribute("dye");
  for (let k = 0; k < dye.count; k += 1) if (codeOf(dye.getW(k)) === code) return true;
  return false;
};
const assertLooks = (kind: Kind, shapes: Map<string, Shape>, label: string, words: boolean) => {
  for (const { parts } of kind.looks) {
    const own = parts.map(([name]) => {
      const shape = shapes.get(name);
      assert.ok(shape, `${label}: ${name}`);
      return shape.near;
    });
    if (words)
      assert.ok(
        own.some((shape) => material(shape, PRINT)),
        `${label}: words without a plate`,
      );
    if (kindLight(kind))
      assert.ok(
        own.some((shape) => material(shape, GLOW) || material(shape, FLOOD)),
        `${label}: light without a lamp`,
      );
  }
};

test("works and sites make item kinds with shapes, plates, and lamps", () => {
  const shapes = new Map([...forms(), ...siteShapes()]),
    art = withWorks<Stock>({ pack: "", signals: { poles: [], beams: [], heads: [] } }),
    sites = withSites(art),
    firstSite = art.kinds?.length ?? 0,
    kinds = itemKinds.parse(sites.kinds),
    words = new Set(
      Object.values(sites.rows ?? {})
        .flat()
        .filter((row) => row.length > 7)
        .map(([k]) => k),
    );
  for (const work of works) {
    for (const { kind, words } of madeOf(work)) {
      assertLooks(kind, shapes, work.name, words.length > 0);
    }
  }
  for (const [offset, kind] of kinds.slice(firstSite).entries()) {
    const label = named(kind)[0]?.split("@")[0] ?? kind.name;
    assertLooks(kind, shapes, label, words.has(firstSite + offset));
  }
});

const source = (file: string) => readFileSync(new URL(`../../../../builder/${file}`, import.meta.url), "utf8");
const packMakers = (): Set<string> => {
  const modules = source("kit.py").match(/^MAKERS = \((.*)\)$/m)?.[1];
  assert.ok(modules);
  return new Set(
    Array.from(modules.matchAll(/"(\w+)"/g), ([, module]) => {
      const registry = source(`${module}.py`).split("\ndef pieces():\n")[1];
      assert.ok(registry, module);
      return Array.from(registry.matchAll(/^\s+(?:"(\w+)":|(\w+),\s*$)/gm), ([, key, fn]) => key ?? fn);
    }).flat(),
  );
};
const looseKinds = z.array(itemKind.loose());

test("the builder's kinds use the item contract and name registered shapes", () => {
  const kinds = looseKinds.parse(builderRaw),
    packed = packMakers(),
    made = new Map([...forms(), ...fountainShapes()]);
  for (const kind of kinds) {
    assert.ok(kindReaches(kind), kind.name);
    for (const name of named(kind)) assert.ok(made.has(name) || packed.has(name), `${kind.name}: ${name}`);
  }
});

const stockFile = (name: string) =>
  ["public/models/kit", "builder/out/models/kit"]
    .map((path) => new URL(`../../../../${path}/${name}`, import.meta.url))
    .find(existsSync);
test("each local stock pack's actual kinds and shapes agree", {
  skip: !stockLists.some(stockFile) && "no local stock lists",
}, async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
      .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
      .registerDependencies({ "meshopt.decoder": MeshoptDecoder }),
    made = new Map([...forms(), ...fountainShapes()]);
  for (const name of stockLists) {
    const file = stockFile(name);
    if (!file) continue;
    const raw: { pack: string; kinds: unknown; rows?: Record<string, Row[]> } = JSON.parse(readFileSync(file, "utf8")),
      kinds = itemKinds.parse(raw.kinds),
      doc = await io.read(fileURLToPath(new URL(raw.pack, file))),
      tops = new Map(
        doc
          .getRoot()
          .listNodes()
          .filter((node) => node.getName().endsWith("-near"))
          .map((node) => [node.getName().slice(0, -5), getBounds(node).max[1]]),
      );
    for (const [shape, { near }] of made) tops.set(shape, topOf(near));
    for (const kind of kinds)
      for (const shape of named(kind)) assert.ok(tops.has(shape), `${name}/${kind.name}: ${shape}`);
  }
});

test("every kind in Lighting gives light", () => {
  const kinds = itemKind.loose().array().parse(builderRaw) as Kind[];
  for (const kind of kinds) if (kind.sort === "Lighting") assert.ok(kindLight(kind), kind.name);
});
test("invalid kind values fail validation", () => {
  const kind = { name: "item", city: 0, looks: [{ parts: [["shape"]] }], solid: [], see: 40, near: 20 };
  assert.ok(itemKinds.safeParse([kind]).success);
  for (const fault of [
    { near: 41 },
    { months: [0, 12] },
    { months: [1, 13] },
    { tints: ["#abcdeg"] },
    { glow: [0, 6, 1, "grey"] },
    { light: { colour: "grey", strength: 1, reach: 6, at: [0, 0, 2] } },
    { looks: [{ parts: [["shape", 0, 0, 0, 0, 0, 1]] }] },
    { solid: [[0, 0, 0]] },
  ])
    assert.equal(itemKinds.safeParse([{ ...kind, ...fault }]).success, false, JSON.stringify(fault));
});

test("existing packs get the authored lights without changing kit indices", () => {
  const cobra = builderRaw.find(({ name }) => name === "lamp_cobra") as unknown as Kind,
    low = builderRaw.find(({ name }) => name === "lamp_low") as unknown as Kind,
    oldCobra = {
      ...cobra,
      light: { colour: "#ffe1b8", strength: 1, reach: 11, at: [2.2, 0, 8.5] as [number, number, number] },
    },
    newLight = { lumens: 700, kelvin: 2200, at: [0.7, 0, 2.8] as [number, number, number] },
    data = { pack: "", signals: { poles: [], beams: [], heads: [] }, kinds: [oldCobra, { ...low, light: newLight }] };
  const [first, second] = updateLights(data).kinds!;
  assert.equal(first, oldCobra);
  assert.deepEqual(first.light, cobra.light);
  assert.equal(second.light, newLight);
});

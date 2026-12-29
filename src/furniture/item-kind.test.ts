import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import type { BufferGeometry } from "three";
import { z } from "zod";
import builderRaw from "../../builder/kinds.json" with { type: "json" };
import { itemKind, itemKinds, type Kind, kindReaches } from "../design/item-kind.ts";
import rules from "../design/item-rules.json" with { type: "json" };
import { kindTop, missingSolid } from "../design/item-rules.ts";
import { fountainShapes } from "../fountains/shape.ts";
import { siteShapes, withSites } from "../sites/index.ts";
import { kindLight } from "./lamps.ts";
import { FLOOD, GLOW } from "./forms.ts";
import { codeOf, PRINT } from "./print.ts";
import { type Row, type Shape, type Stock, stockLists, updateLights } from "./stock.ts";
import { forms, madeOf, withWorks, works } from "./works.ts";

const named = (kind: Kind) => kind.looks.flatMap(({ parts }) => parts.map(([name]) => name));
const misses = (kind: Kind, top: (name: string) => number) =>
  missingSolid(kind, kindTop(kind, top), rules.collisionAbove);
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

test("works and sites make item kinds with shapes, plates, lamps and collision", () => {
  const shapes = new Map([...forms(), ...siteShapes()]),
    tops = new Map([...shapes].map(([name, { near }]) => [name, topOf(near)])),
    top = (name: string) => tops.get(name) ?? -Infinity,
    art = withWorks<Stock>({ pack: "", signals: { poles: [], beams: [], heads: [] } }),
    sites = withSites(art),
    firstSite = art.kinds?.length ?? 0,
    kinds = itemKinds.parse(sites.kinds),
    words = new Set(
      Object.values(sites.rows ?? {})
        .flat()
        .filter((row) => row.length > 7)
        .map(([k]) => k),
    ),
    missing = new Set<string>();
  for (const work of works) {
    for (const { kind, words } of madeOf(work)) {
      assertLooks(kind, shapes, work.name, words.length > 0);
      if (misses(kind, top)) missing.add(words.length ? `works/${named(kind).join("+")}` : work.name);
    }
  }
  for (const [offset, kind] of kinds.slice(firstSite).entries()) {
    const label = named(kind)[0]?.split("@")[0] ?? kind.name;
    assertLooks(kind, shapes, label, words.has(firstSite + offset));
    if (misses(kind, top)) missing.add(`site/${label}`);
  }
  assert.deepEqual([...missing].sort(), Object.keys(rules.collision.made).sort());
});

const source = (file: string) => readFileSync(new URL(`../../builder/${file}`, import.meta.url), "utf8");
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
const looseKinds = z.array(
  itemKind.loose().extend({ fill: z.object({ with: z.array(z.string()).optional() }).optional() }),
);
const carryingKinds = new Map<string, Set<string>>();
for (const { name, solid, fill } of looseKinds.parse(builderRaw))
  if (solid.length)
    for (const extra of fill?.with ?? []) {
      const supports = carryingKinds.get(extra) ?? new Set<string>();
      supports.add(name);
      carryingKinds.set(extra, supports);
    }

const onCarriers = (kind: string, kinds: Kind[], rows: Record<string, Row[]>): boolean => {
  const supports = carryingKinds.get(kind);
  if (!supports) return false;
  for (const block of Object.values(rows)) {
    const at = new Set<string>();
    for (const [which, x, y, face, seed, high, size = 1] of block)
      if (kinds[which]?.solid.length && supports.has(kinds[which].name))
        at.add(`${x},${y},${face},${seed},${high},${size}`);
    for (const [which, x, y, face, seed, high, size = 1] of block)
      if (kinds[which]?.name === kind && !at.has(`${x},${y},${face},${seed},${high},${size}`)) return false;
  }
  return true;
};

test("the builder's kinds use the item contract and name registered shapes", () => {
  const kinds = looseKinds.parse(builderRaw),
    packed = packMakers(),
    made = new Map([...forms(), ...fountainShapes()]),
    tops = new Map([...made].map(([name, { near }]) => [name, topOf(near)])),
    missing = kinds.filter((kind) => misses(kind, (name) => tops.get(name) ?? 0));
  for (const kind of kinds) {
    assert.ok(kindReaches(kind), kind.name);
    for (const name of named(kind)) assert.ok(made.has(name) || packed.has(name), `${kind.name}: ${name}`);
  }
  assert.deepEqual(missing.map(({ name }) => name).sort(), Object.keys(rules.collision.pack).sort());
});

const stockFile = (name: string) =>
  ["public/models/kit", "builder/out/models/kit"]
    .map((path) => new URL(`../../${path}/${name}`, import.meta.url))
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
    for (const kind of kinds) {
      for (const shape of named(kind)) assert.ok(tops.has(shape), `${name}/${kind.name}: ${shape}`);
      if (misses(kind, (shape) => tops.get(shape) ?? -Infinity))
        assert.ok(
          Object.hasOwn(rules.collision.pack, kind.name) || (raw.rows && onCarriers(kind.name, kinds, raw.rows)),
          `${name}/${kind.name}: missing collision`,
        );
    }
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

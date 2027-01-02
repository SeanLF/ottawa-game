import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, globSync, readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { test } from "node:test";
import { NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import {
  VK_FORMAT_ASTC_4x4_SRGB_BLOCK as ASTC,
  KHR_DF_PRIMARIES_BT709 as BT709,
  KHR_DF_TRANSFER_LINEAR as LINEAR,
  read,
  KHR_DF_TRANSFER_SRGB as SRGB,
  VK_FORMAT_UNDEFINED as UNDEFINED,
  KHR_DF_PRIMARIES_UNSPECIFIED as UNSPECIFIED,
} from "three/examples/jsm/libs/ktx-parse.module.js";
import seating from "../../place/buildings/interiors/chair-models.json" with { type: "json" };
import models from "../../place/buildings/interiors/fittings-packed.json" with { type: "json" };
import { able, sheetOf } from "./compressed-textures.ts";
import rules from "./plain.json" with { type: "json" };
import sheets from "./sheets.json" with { type: "json" };
import { LIST } from "./texture-list.ts";

test("large mesh pictures ship packed, including those inside models", async () => {
  const io = new NodeIO(),
    plain: string[] = [],
    sources = new Set(LIST.flatMap(({ pages }) => pages.flatMap(({ file, mask }) => [file, mask]))),
    uses = globSync("src/**/*.ts")
      .filter((file) => !file.endsWith(".test.ts") && !file.includes("bake"))
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
  const replacements = new Map(Object.entries({ ...sheets.basis, ...sheets.astc }));
  const check = async (name: string, bytes: Uint8Array) => {
    const { width, height } = await sharp(bytes).metadata();
    if (Math.max(width, height) <= rules.side) return;
    const replacement = replacements.get(`/${name}`);
    if (replacement) {
      const k = read(new Uint8Array(readFileSync(`public${replacement}`)));
      assert.equal(k.vkFormat, `/${name}` in sheets.astc ? ASTC : UNDEFINED, name);
      assert.equal(k.pixelWidth, width, name);
      assert.equal(k.pixelHeight * (k.layerCount || 1), height, name);
      assert.equal(k.dataFormatDescriptor[0].transferFunction, SRGB, name);
      assert.equal(k.levels.length, Math.floor(Math.log2(width)) + 1, name);
      return;
    }
    if (!rules.except.some(({ file, why }) => why.trim() && matchesGlob(name, file))) plain.push(name);
  };
  for (const file of globSync("**/*.{png,jpg,jpeg,webp,glb}", { cwd: "public" })) {
    if (sources.has(file) && !uses.includes(`/${file}`)) continue;

    if (!file.endsWith(".glb")) {
      await check(file, readFileSync(`public/${file}`));
      continue;
    }
    const { json, resources } = await io.readAsJSON(`public/${file}`);
    for (const [index, image] of (json.images ?? []).entries()) {
      const view = image.bufferView === undefined ? undefined : json.bufferViews![image.bufferView],
        start = view?.byteOffset ?? 0,
        data = view ? resources["@glb.bin"].subarray(start, start + view.byteLength) : resources[image.uri!];
      if (image.mimeType !== "image/ktx2") {
        await check(`${file}#${index}`, data);
        continue;
      }
      const k = read(data);
      assert.equal(k.vkFormat, UNDEFINED, file);
      assert.ok(json.extensionsRequired?.includes("KHR_texture_basisu"), file);
      const slot = json.textures?.findIndex(
        (t) => (t.extensions?.KHR_texture_basisu as { source: number })?.source === index,
      );
      assert.ok(slot !== undefined && slot >= 0, file);
      const colour = json.materials?.some((m) => m.pbrMetallicRoughness?.baseColorTexture?.index === slot);
      assert.equal(k.dataFormatDescriptor[0].transferFunction, colour ? SRGB : LINEAR, file);
      assert.equal(k.dataFormatDescriptor[0].colorPrimaries, colour ? BT709 : UNSPECIFIED, file);
      assert.equal(k.levels.length, Math.floor(Math.log2(k.pixelWidth)) + 1, file);
    }
  }
  assert.deepEqual(plain.sort(), []);
});

test("Basis sheets work without ASTC and the old renderer keeps its pictures", () => {
  try {
    for (const file of Object.keys({ ...sheets.basis, ...sheets.astc })) assert.equal(sheetOf(file), undefined);
    able.basis = true;
    for (const [file, url] of Object.entries(sheets.basis)) assert.equal(sheetOf(file), url);
    for (const file of Object.keys(sheets.astc)) assert.equal(sheetOf(file), undefined);
    able.reads = true;
    for (const [file, url] of Object.entries(sheets.astc)) assert.equal(sheetOf(file), url);
  } finally {
    able.basis = able.reads = false;
  }
});

test("every textured shop and seat has a packed model", async () => {
  const io = new NodeIO(),
    files = new Set(Object.values(seating.sets).flatMap((set) => Object.values(set))),
    packed = new Map(Object.entries(models));
  for (const path of packed.values()) assert.ok(existsSync(`public${path}`), path);
  if (!existsSync("builder/page/models/shop/index.json")) return;
  for (const list of ["index", "winter", "court"]) {
    const pieces = JSON.parse(readFileSync(`builder/page/models/shop/${list}.json`, "utf8")) as { file: string }[];
    for (const piece of pieces) files.add(`/models/shop/${piece.file}`);
  }
  for (const file of files) {
    const { json } = await io.binaryToJSON(readFileSync(`builder/page${file}`));
    if (json.images?.length) assert.ok(packed.has(file), file);
  }
});

test("no two fittings embed the same picture", async () => {
  const io = new NodeIO(),
    owners = new Map<string, string>();
  for (const file of globSync("public/fittings-1/*.glb")) {
    const { json, resources } = await io.readAsJSON(file);
    for (const image of json.images ?? []) {
      if (image.name === "oak") {
        assert.equal(image.uri, "oak-1.ktx2", file);
        assert.equal(image.bufferView, undefined, file);
      }
      if (image.bufferView === undefined) continue;
      const view = json.bufferViews![image.bufferView],
        start = view.byteOffset ?? 0,
        bytes = resources["@glb.bin"].subarray(start, start + view.byteLength),
        key = createHash("sha256").update(bytes).digest("hex"),
        owner = owners.get(key);
      assert.ok(!owner || owner === file, `${owner} and ${file} embed ${image.name}`);
      owners.set(key, file);
    }
  }
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import sharp from "sharp";
import { pictureOf, pictureWide, pictures } from "./textures.ts";

const home = new URL("../../../public/paving/", import.meta.url),
  pixels = async (name: string) => {
    const { data, info } = await sharp(readFileSync(new URL(`${name}.webp`, home)))
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { data, channels: info.channels, count: info.width * info.height };
  },
  coded = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

test("every picture row has a positive width, source and CC0 licence", () => {
  assert.ok(pictures.length >= 13);
  for (const name of pictures) {
    assert.ok(pictureWide(name) > 0, name);
    assert.match(pictureOf(name).source, /Poly Haven/);
    assert.equal(pictureOf(name).licence, "CC0");
  }
});

test("normal maps keep the directions delivered, with blue up and red and green near middle", async () => {
  for (const name of pictures) {
    const { data, channels, count } = await pixels(`${name}-n`),
      mean = [0, 1, 2].map((c) => {
        let sum = 0;
        for (let k = 0; k < count; k += 1) sum += data[k * channels + c];
        return sum / count / 255;
      });
    assert.ok(mean[2] > 0.8, `${name} blue ${mean[2]}`);
    for (const c of [0, 1]) assert.ok(mean[c] >= 0.45 && mean[c] <= 0.55, `${name} channel ${c} ${mean[c]}`);
  }
});

test("colour pictures are divided by their mean so the row tint is the colour in the end", async () => {
  for (const name of pictures) {
    const { data, channels, count } = await pixels(name);
    let sum = 0;
    for (let k = 0; k < count; k += 1) {
      const p = k * channels;
      assert.ok(Math.abs(data[p] - data[p + 1]) <= 2 && Math.abs(data[p] - data[p + 2]) <= 2, `${name} grey`);
      sum += coded(data[p] / 255);
    }
    const mean = sum / count;
    assert.ok(mean >= 0.42 && mean <= 0.58, `${name} mean ${mean}`);
  }
});

test("roughness stays linear, one grey channel per pixel", async () => {
  for (const name of pictures) {
    const { data, channels, count } = await pixels(`${name}-r`);
    let sum = 0;
    for (let k = 0; k < count; k += 1) {
      const p = k * channels;
      assert.ok(Math.abs(data[p] - data[p + 1]) <= 2 && Math.abs(data[p] - data[p + 2]) <= 2, `${name} grey`);
      sum += data[p];
    }
    const mean = sum / count / 255;
    assert.ok(mean > 0.05 && mean < 0.99, `${name} rough ${mean}`);
  }
});

import * as THREE from "three/webgpu";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { able } from "../../../base/asset-loading/compressed-textures.ts";
import type { Laid } from "./fittings.ts";
import { onGpu } from "./gpu-test-setup.ts";
import { hung } from "./pictures.ts";
import { plates, type Sign } from "./signs.ts";

const SIZE = 32,
  VISITS = 3,
  SIDE = 2048,
  NEAR = 24,
  WAITS = { timeout: 20_000, interval: 5 };
const sign: Sign = { en: "Way out", fr: "Sortie", at: [0, 0, 0], turn: -90, tip: 0, wide: 2 },
  painting: Laid = {
    kind: "painting",
    level: 1,
    at: [0, 0],
    turn: -Math.PI / 2,
    wide: 2,
    deep: 0,
    up: 0,
    size: [0, 2],
    picture: "sea",
  };
const real = window.fetch.bind(window);
beforeAll(async () => {
  const paper = new OffscreenCanvas(SIDE, SIDE),
    pen = paper.getContext("2d");
  if (!pen) throw new Error("no pen");
  pen.fillStyle = "#c03020";
  pen.fillRect(0, 0, SIDE, SIDE);
  pen.fillStyle = "#2040c0";
  pen.fillRect(0, 0, SIDE, SIDE / 2);
  const blob = await paper.convertToBlob();
  window.fetch = async (from, how) =>
    String(from instanceof Request ? from.url : from).includes("/models/art/") ? new Response(blob) : real(from, how);
});
beforeEach(() => {
  able.packs = true;
});
afterAll(() => {
  window.fetch = real;
  able.packs = false;
});
const mapIn = (all: THREE.Object3D): THREE.Texture => {
  const maps: THREE.Texture[] = [];
  all.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material.map) maps.push(o.material.map);
  });
  return maps[0];
};
const packed = (t: THREE.Texture): boolean => "isCompressedTexture" in t && t.isCompressedTexture === true;
const leaves = (all: THREE.Object3D): void => {
  all.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    o.material.dispose();
  });
};
const signed = async (): Promise<THREE.Object3D> => plates([sign]) as THREE.Mesh;
const painted = async (): Promise<THREE.Object3D> => {
  const all = hung([painting], () => -1);
  await expect.poll(() => mapIn(all) instanceof THREE.DataTexture, WAITS).toBe(false);
  return all;
};

test.each([
  ["sign", signed],
  ["painting", painted],
])(
  "a %s let go while it is packed is not filled again, and nothing of it stays on the chip",
  async (_, make) => {
    const gpu = await onGpu(SIZE),
      bare = new THREE.Scene();
    await gpu.drawn(bare);
    const { textures, texturesSize } = gpu.renderer.info.memory,
      left = await make(),
      map = mapIn(left);
    gpu.renderer.initTexture(map);
    expect(packed(map)).toBe(false);
    leaves(left);
    const next = await make();
    await expect.poll(() => packed(mapIn(next)), WAITS).toBe(true);
    await new Promise((done) => setTimeout(done, 300));
    expect.soft(packed(map)).toBe(false);
    leaves(next);
    await gpu.drawn(bare);
    expect(gpu.renderer.info.memory).toMatchObject({ textures, texturesSize });
    expect(gpu.faults).toEqual([]);
    await gpu.end();
  },
  60_000,
);

test.each([
  ["sign", signed],
  ["painting", painted],
])(
  "a %s is there on every visit, and its plain and its packed copy both leave the chip",
  async (_, make) => {
    const gpu = await onGpu(SIZE),
      bare = new THREE.Scene(),
      nothing = await gpu.drawn(bare),
      seen: number[][] = [],
      left: object[] = [];
    gpu.camera.position.set(0, 0, 2);
    for (let visit = 0; visit < VISITS; visit += 1) {
      const all = await make(),
        scene = new THREE.Scene().add(new THREE.AmbientLight(0xffffff, 3), all),
        map = mapIn(all),
        plain = await gpu.drawn(scene);
      expect(plain).not.toEqual(nothing);
      await expect.poll(() => packed(map), WAITS).toBe(true);
      const now = await gpu.drawn(scene);
      expect(map.mipmaps).toEqual([]);
      expect(Math.max(...now.map((v, k) => Math.abs(v - plain[k])))).toBeLessThan(NEAR);
      seen.push(now);
      const { texturesSize: full } = gpu.renderer.info.memory;
      leaves(all);
      await gpu.drawn(bare);
      const { textures, texturesSize } = gpu.renderer.info.memory;
      expect(texturesSize).toBeLessThan(full);
      left.push({ textures, texturesSize });
    }
    expect(left).toEqual(left.map(() => left[0]));
    expect(seen[2]).toEqual(seen[1]);
    expect(gpu.faults).toEqual([]);
    await gpu.end();
  },
  60_000,
);

test("a painting that is packed before it was drawn leaves no open picture behind", async () => {
  const all = await painted(),
    { image } = mapIn(all) as THREE.Texture<ImageBitmap>;
  expect(image.width).toBeGreaterThan(0);
  await expect.poll(() => packed(mapIn(all)), WAITS).toBe(true);
  expect(image.width).toBe(0);
  leaves(all);
});

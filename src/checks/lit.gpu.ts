import { texture, uniform, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import { afterAll, beforeAll, expect, test } from "vitest";
import { now } from "../base/drawing/shader-nodes/frame-uniforms.ts";
import type { World } from "../base/drawing/shader-nodes/weather-shader.ts";
import { SERGE } from "../life/people/clothes.ts";
import { personSurface } from "../life/people/person-surface.ts";
import { houseSkins, painted, pavingSkin } from "../place/rendering/city-materials.ts";
import { groundSkin } from "../place/rendering/ground.ts";
import { thingSkin } from "../place/rendering/prop-material.ts";
import { surfaced } from "../place/rendering/surfaces.ts";
import { loaded } from "../place/rendering/texture-sets.ts";

const SIZE = 64;
const noiseData = new Uint8Array(64 * 64 * 4);
for (let k = 0; k < noiseData.length; k += 1) noiseData[k] = (k * 73 + 41) % 256;
const noise = Object.assign(new THREE.DataTexture(noiseData, 64, 64, THREE.RGBAFormat), {
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping,
  minFilter: THREE.LinearMipmapLinearFilter,
  magFilter: THREE.LinearFilter,
  generateMipmaps: true,
  needsUpdate: true,
});
const flat = (r: number, g: number, b: number, a = 255) => {
  const data = new Uint8Array(64 * 64 * 4);
  for (let k = 0; k < data.length; k += 4) data.set([r, g, b, a], k);
  return Object.assign(new THREE.DataTexture(data, 64, 64, THREE.RGBAFormat), {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    needsUpdate: true,
  });
};
const world: World = { noise, land: null, night: now.night };
const plane = new THREE.PlaneGeometry(1, 1);
const count = plane.getAttribute("position").count;
const fill = (value: number | readonly number[], size: number) =>
  new THREE.Float32BufferAttribute(
    Array.from({ length: count }, () => value).flatMap((v) => (typeof v === "number" ? [v] : v)),
    size,
  );
plane.setAttribute("color", fill([0.55, 0.47, 0.37], 3));
plane.setAttribute("dye", fill([1, 1, 1, 0], 4));
plane.setAttribute("tone", fill([1, 1, 1, 1], 4));
plane.setAttribute("garb", fill(0, 1));
plane.setAttribute("puff", fill(1, 1));

const person = () =>
  personSurface("cloth", {
    map: texture(flat(170, 70, 45)),
    wear: uniform(new THREE.Vector4(...SERGE)),
    skull: uniform(new THREE.Vector3(0, 1.6, 0)),
    cut: uniform(0.2),
    pose: (p, n) => ({ at: p, up: n }),
  });

interface Row {
  readonly name: string;
  readonly make?: () => THREE.Material;
  readonly reason?: string;
}

const MAKERS: readonly Row[] = [
  { name: "thing", make: () => thingSkin(world) },
  { name: "painted", make: () => painted(world, vec3(0.55, 0.47, 0.37), 0.6, "thing") },
  {
    name: "trees",
    reason:
      "leaf and bark are private closures in makers() in src/place/rendering/material-assignment.ts and need tree, kind and real tree geometry",
  },
  {
    name: "grass",
    make: () =>
      groundSkin(world, {
        air: flat(128, 128, 128),
        drive: flat(128, 255, 0),
        pave: flat(0, 0, 0),
        mask: flat(0, 0, 0),
        kerb: 1,
      }),
  },
  { name: "paving", make: () => pavingSkin(world, "flags") },
  {
    name: "cars",
    reason: "vehicle meshes use private plain() in src/place/rendering/material-assignment.ts and need the GLB mesh",
  },
  { name: "houses", make: () => houseSkins(world).brick },
  { name: "people cloth", make: () => surfaced(world, person()).made },
  {
    name: "items field",
    reason:
      "inline MeshStandardMaterial in ground() in src/interface/items-page/items.ts beside the terrain, not exported",
  },
];

const width = 64;
const height = 64;
const camera = new THREE.OrthographicCamera(-0.45, 0.45, 0.45, -0.45, 0.1, 10);
camera.position.set(0, 0, 3);
camera.lookAt(0, 0, 0);
let renderer: THREE.WebGPURenderer;
let target: THREE.RenderTarget;

const render = async (material: THREE.Material, lamp: number): Promise<Float32Array> => {
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(plane, material));
  if (lamp > 0) {
    const light = new THREE.PointLight(0xffffff, lamp, 0, 2);
    light.position.set(0, 0, 2);
    scene.add(light);
  }
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  renderer.render(scene, camera);
  await (renderer.backend as unknown as { device: GPUDevice }).device.queue.onSubmittedWorkDone();
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height);
  renderer.setRenderTarget(null);
  return pixels as Float32Array;
};
const luminance = (pixels: Float32Array) => {
  const values: number[] = [];
  for (let k = 0; k < pixels.length; k += 4)
    values.push(pixels[k] * 0.2126 + pixels[k + 1] * 0.7152 + pixels[k + 2] * 0.0722);
  return values;
};

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false });
  await renderer.init();
  target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: true });
});

afterAll(async () => {
  target?.dispose();
  await renderer?.dispose();
});

for (const row of MAKERS) {
  if (row.reason !== undefined) {
    test(`${row.name} cannot be made alone: ${row.reason}`, () => {
      expect(row.reason?.length).toBeGreaterThan(0);
    });
    continue;
  }
  test(`${row.name} is lit by a lamp, dark without light, never black or NaN`, async () => {
    const material = row.make?.();
    expect(material).toBeDefined();
    await loaded();
    const lit = luminance(await render(material as THREE.Material, 100));
    const dark = luminance(await render(material as THREE.Material, 0));
    expect(lit.every(Number.isFinite)).toBe(true);
    expect(dark.every(Number.isFinite)).toBe(true);
    const litMean = lit.reduce((a, b) => a + b, 0) / lit.length;
    const darkMean = dark.reduce((a, b) => a + b, 0) / dark.length;
    expect(darkMean).toBeLessThan(0.02);
    expect(litMean).toBeGreaterThan(darkMean);
    expect(lit.reduce((a, b) => Math.min(a, b), Infinity)).toBeGreaterThan(0);
  });
}

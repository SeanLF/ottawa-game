import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import * as THREE from "three/webgpu";
import { afterAll, beforeAll, expect, test } from "vitest";
import { me } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { fileOf } from "../../ground/stone-paving/coursed-stone.ts";
import { deviceOf } from "../../rendering/device.ts";
import { rows } from "./landmark-parts.ts";
import { landmarks } from "./landmarks.ts";

const MODELS = "/models/",
  FILE = "tower",
  OFF = { in: 30, out: 900 },
  ROOM = 0.02,
  UNSEEN = 30,
  LONG = 6000,
  FACES = { far: 1, mid: 6, near: 12, close: 20 } as const,
  PARTED = rows[0].of,
  listed = { file: FILE },
  MARK = { name: "", file: FILE, x: 0, y: 0, z: 0, turn: 0, own: [], r: 5, mx: 0, my: 0, mid: true };
type Level = keyof typeof FACES;
const renderer = new THREE.WebGPURenderer({ antialias: false }),
  real = window.fetch.bind(window),
  served: string[] = [];
const model = async (level: Level): Promise<ArrayBuffer> => {
  const whole = new THREE.Group();
  for (const [k, name] of ["stone", "iron", "glass_window"].entries()) {
    const many = FACES[level],
      shape = new THREE.BoxGeometry(4, 8, 4, many, many, many).translate(k * 5, 4, 0);
    whole.add(new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ name })));
  }
  return (await new GLTFExporter().parseAsync(whole, { binary: true })) as ArrayBuffer;
};
beforeAll(async () => {
  const files = new Map<string, ArrayBuffer>();
  for (const level of Object.keys(FACES) as Level[])
    files.set(`${MODELS}${FILE}${level === "mid" ? "-2" : ""}-${level}.glb`, await model(level));
  for (const file of [PARTED, ...rows.filter(({ of }) => of === PARTED).map((row) => row.file)])
    for (const level of Object.keys(FACES) as Level[])
      files.set(`${MODELS}${fileOf(file, level)}.glb`, await model(level));
  window.fetch = async (from, how) => {
    const { pathname } = new URL(from instanceof Request ? from.url : from, location.href),
      file = files.get(pathname);
    if (file) {
      served.push(pathname);
      return new Response(file.slice(0));
    }
    if (pathname === `${MODELS}index.json`) return Response.json([{ ...MARK, ...listed }]);
    return pathname.startsWith(MODELS) ? Response.json([]) : real(from, how);
  };
  await renderer.init();
  renderer.setRenderTarget(new THREE.RenderTarget(64, 64));
});
afterAll(async () => {
  window.fetch = real;
  await renderer.dispose();
});

const stage = async () => {
  const scene = new THREE.Scene().add(new THREE.AmbientLight()),
    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 3000),
    sights = await landmarks(scene),
    [mark] = sights.list,
    look = (x: number, y: number) => Math.hypot(x - me.x, y - me.y),
    step = () => {
      sights.show(() => false, undefined, { fine: true, spread: true, look });
      renderer.render(scene, camera);
      const made = Object.keys(mark.made).sort().join();
      return `${made}, ${(Object.keys(mark.made) as Level[]).filter((level) => mark.made[level]?.visible).join()} shown`;
    },
    stands = (x: number): void => {
      Object.assign(me, { x, y: 0, look: Math.PI });
      camera.position.set(x, 4, 0);
      camera.lookAt(0, 4, 0);
    },
    comes = async (x: number, state: string) => {
      stands(x);
      await expect.poll(step, { timeout: 15000, interval: 20 }).toBe(state);
      renderer.render(scene, camera);
      const { textures, geometries, attributes, total } = renderer.info.memory;
      return { textures, geometries, attributes, total };
    };
  return { mark, step, stands, comes };
};
const IN = "close,mid, close shown",
  OUT = "mid, mid shown";

test("a near version he left takes its shapes along, and comes back whole", async () => {
  const faults: string[] = [],
    device = deviceOf(renderer),
    { comes } = await stage();
  device.addEventListener("uncapturederror", ({ error }) => faults.push(error.message));
  await comes(OFF.out, OUT);
  const near = await comes(OFF.in, IN),
    left = await comes(OFF.out, OUT),
    again = await comes(OFF.in, IN),
    last = await comes(OFF.out, OUT);
  expect(left.geometries).toBeLessThan(near.geometries);
  for (const [one, was] of [
    [again, near],
    [last, left],
  ])
    for (const key of ["textures", "geometries", "attributes", "total"] as const)
      expect(Math.abs(one[key] - was[key]), key).toBeLessThanOrEqual(was[key] * ROOM);
  expect(served.filter((path) => path.endsWith("-close.glb")).length).toBe(2);
  expect(faults).toEqual([]);
}, 60000);
test("a version whose shaders are still being built is not let go", async () => {
  const { mark, step, stands, comes } = await stage();
  await comes(OFF.out, OUT);
  await comes(OFF.in, IN);
  const built = (layer: number) => mark.made.close?.children.forEach((o) => o.layers.set(layer));
  built(UNSEEN);
  stands(OFF.out);
  for (const end = performance.now() + LONG; performance.now() < end; ) {
    step();
    await new Promise(requestAnimationFrame);
  }
  expect(step()).toBe("close,mid, mid shown");
  built(0);
  await comes(OFF.out, OUT);
}, 60000);
test("a part of a landmark is drawn in its own years only, and comes back with them", async () => {
  listed.file = PARTED;
  const scene = new THREE.Scene(),
    sights = await landmarks(scene),
    look = (x: number, y: number) => Math.hypot(x - me.x, y - me.y),
    drawn = (): string => {
      sights.show(() => false, undefined, { fine: true, spread: true, look });
      return sights.list.flatMap(({ file, part }) => (part && sights.shown(file) ? [part.part] : [])).join();
    },
    inCity = async (style: "today" | "old", parts: string) => {
      world.set({ style });
      await expect.poll(drawn, { timeout: 15000, interval: 20 }).toBe(parts);
      await expect.poll(() => sights.shown(PARTED) !== null).toBe(true);
    };
  Object.assign(me, { x: OFF.in, y: 0, look: Math.PI });
  await inCity("today", "glass roof");
  await inCity("old", "courtyard");
  await inCity("today", "glass roof");
}, 60000);

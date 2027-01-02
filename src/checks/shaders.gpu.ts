import { color } from "three/tsl";
import * as THREE from "three/webgpu";
import { expect, test, vi } from "vitest";
import { holder } from "../base/core/placeholder-texture.ts";
import { now } from "../base/drawing/shader-nodes/frame-uniforms.ts";
import { LampLighting } from "../place/rendering/lamplight.ts";
import { mist } from "../place/rendering/mist.ts";

const size = 64;

async function picture(deferred: boolean, castShadow: boolean, sky = true) {
  const renderer = Object.assign(new THREE.WebGPURenderer(), { deferShaderBuilds: deferred }),
    target = new THREE.RenderTarget(size, size),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 20),
    light = new THREE.DirectionalLight(0xffffff, 3),
    ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial()),
    material = new THREE.MeshStandardNodeMaterial(),
    box = new THREE.Mesh(new THREE.BoxGeometry(), material),
    twin = new THREE.Mesh(box.geometry, material),
    noise = holder(127, 127, 127, 255),
    fog = new THREE.Fog(0xffffff, 260, 1050),
    built = vi.fn();
  camera.position.set(0, 2, 7);
  camera.lookAt(0, 0.5, 0);
  light.position.set(-3, 5, -3);
  light.castShadow = true;
  light.shadow.autoUpdate = false;
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  box.position.set(-0.7, 0.5, 0);
  twin.position.set(0.7, 0.5, 0);
  box.castShadow = twin.castShadow = castShadow;
  material.colorNode = color(0xff5511);
  renderer.lighting = new LampLighting();
  scene.fog = fog;
  mist(scene, fog, noise, now.night);
  scene.add(light, new THREE.HemisphereLight(0xffffff, 0xbb9966, sky ? 2 : 0), ground);
  try {
    await renderer.init();
    expect(renderer.backend).toHaveProperty("isWebGPUBackend", true);
    renderer.shadowMap.enabled = true;
    renderer.setRenderTarget(target);
    renderer.deferShaderBuilds = false;
    renderer.render(scene, camera);
    renderer.deferShaderBuilds = deferred;
    renderer.debug.onNodeBuilderCreated = (_, renderObject) => {
      if ((renderObject as { object: THREE.Object3D }).object === box) built();
    };
    scene.add(box, twin);
    light.shadow.needsUpdate = true;
    renderer.render(scene, camera);
    expect(built.mock.calls.length > 0).toBe(!deferred);
    for (let frame = 0; frame < 30; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      renderer.render(scene, camera);
    }
    expect(built).toHaveBeenCalled();
    return Array.from(await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size));
  } finally {
    noise.dispose();
    box.geometry.dispose();
    ground.geometry.dispose();
    material.dispose();
    ground.material.dispose();
    light.shadow.dispose();
    target.dispose();
    await renderer.dispose();
  }
}

test("deferred shaders leave the first draw, then match the synchronous picture and shadow", async () => {
  const synchronous = await picture(false, true);
  expect(synchronous).not.toEqual(await picture(false, false));
  const dark = await picture(false, true, false);
  for (const x of [24, 40]) {
    const red = (32 * size + x) * 4;
    expect(synchronous[red]).toBeGreaterThan(dark[red] + 20);
  }
  const deferred = await picture(true, true);
  expect(deferred.every((channel, index) => channel === synchronous[index])).toBe(true);
});

test("stale and failed shader jobs do not block later builds", async () => {
  const renderer = Object.assign(new THREE.WebGPURenderer(), { deferShaderBuilds: true }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 20),
    geometry = new THREE.BoxGeometry(),
    meshes = ["disposed", "failed", "changed"].map((name) => {
      const material = new THREE.MeshBasicNodeMaterial();
      material.customProgramCacheKey = () => name;
      return new THREE.Mesh(name === "disposed" ? geometry.clone() : geometry, material);
    }),
    [disposed, failed, changed] = meshes,
    built = vi.fn(),
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
  camera.position.z = 5;
  scene.add(...meshes);
  try {
    await renderer.init();
    expect(renderer.backend).toHaveProperty("isWebGPUBackend", true);
    renderer.debug.onNodeBuilderCreated = (_, renderObject) => {
      const { object } = renderObject as { object: (typeof meshes)[number] };
      if (!meshes.includes(object)) return;
      built(object === disposed ? "disposed" : object === failed ? "failed" : "changed", object.material.version);
      if (object === failed) throw new Error("shader test failure");
    };
    renderer.render(scene, camera);
    expect(built).not.toHaveBeenCalled();
    disposed.removeFromParent();
    disposed.geometry.dispose();
    disposed.material.dispose();
    changed.material.needsUpdate = true;
    for (let frame = 0; frame < 30; frame++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      renderer.render(scene, camera);
    }
    expect(built.mock.calls).toEqual([
      ["failed", failed.material.version],
      ["changed", changed.material.version],
    ]);
  } finally {
    for (const mesh of meshes) mesh.material.dispose();
    geometry.dispose();
    errors.mockRestore();
    await renderer.dispose();
  }
});

import * as THREE from "three/webgpu";
import { afterEach, expect, test, vi } from "vitest";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import type { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { deviceOf } from "../../rendering/device.ts";
import { surfaced } from "../../rendering/surfaces.ts";
import { glow } from "./glow.ts";

const MOMENTS = 14,
  SIZE = 8,
  FULL = 768,
  LIT = 255;
afterEach(() => {
  vi.restoreAllMocks();
});
const plan: Parameters<typeof glow>[0] = {
  outline: [
    [
      [-9, -9],
      [9, -9],
      [9, 9],
      [-9, 9],
    ],
  ],
  stories: [0, 5, 10].map((floor, level) => ({ floor, level })),
};
const noise = Object.assign(new THREE.DataTexture(new Uint8Array(4).fill(128), 1, 1), { needsUpdate: true }),
  world = { noise, land: null, night: now.night };
const painted = (): THREE.DataArrayTexture => {
  const { length } = plan.stories,
    t = new THREE.DataArrayTexture(new Uint8Array(FULL * FULL * 4 * length).fill(LIT), FULL, FULL, length);
  return Object.assign(t, {
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    needsUpdate: true,
  });
};
test.each([
  ["floor", -Math.PI / 2],
  ["ceiling", Math.PI / 2],
])(
  "a %s holds and gets brighter while its light map comes",
  async (_, tilt) => {
    const faults: string[] = [],
      wrong: number[] = [];
    vi.spyOn(console, "error").mockImplementation((...said) => {
      faults.push(said.join(" "));
    });
    const renderer = new THREE.WebGPURenderer({ antialias: false }),
      target = new THREE.RenderTarget(SIZE, SIZE),
      camera = new THREE.PerspectiveCamera(60, 1, 0.1, 20);
    await renderer.init();
    deviceOf(renderer).addEventListener("uncapturederror", ({ error }) => faults.push(error.message));
    camera.position.y = tilt < 0 ? 2 : -2;
    camera.rotation.x = tilt;
    const red = async (scene: THREE.Scene): Promise<number> => {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      return (await renderer.readRenderTargetPixelsAsync(target, 4, 4, 1, 1))[0] as number;
    };
    for (let moment = 0; moment < MOMENTS; moment += 1) {
      const shine = glow(plan),
        scene = new THREE.Scene().add(new THREE.AmbientLight(0xffffff, 1)),
        ground = new THREE.Mesh<THREE.PlaneGeometry, THREE.Material>(
          new THREE.PlaneGeometry(40, 40),
          new THREE.MeshStandardMaterial({ color: 0x404040 }),
        );
      ground.rotation.x = tilt;
      ground.material = surfaced(world, shine.dress(ground.material, ground) as Surface).made;
      scene.add(ground);
      renderer.setRenderTarget(target);
      const work = renderer.compileAsync(scene, camera);
      for (let k = 0; k < moment; k += 1)
        await new Promise((done) => {
          requestAnimationFrame(() => setTimeout(done, 1));
        });
      if (moment % 2) await work;
      const before = moment % 2 ? await red(scene) : 0;
      shine.show(painted());
      await work;
      const after = await red(scene);
      shine.show(null);
      const again = await red(scene);
      if (after <= before || again >= after || !again) wrong.push(moment);
    }
    expect({ faults, wrong }).toEqual({ faults: [], wrong: [] });
  },
  120_000,
);

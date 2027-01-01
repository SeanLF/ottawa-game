import { afterEach, expect, test, vi } from "vitest";
import * as THREE from "three/webgpu";
import { now } from "../draw/blocks/now.ts";
import type { Surface } from "../draw/blocks/surface.ts";
import { surfaced } from "../gpu/surfaces.ts";
import { glow } from "./glow.ts";
import type { Plan } from "./plan.ts";

const MOMENTS = 14,
  SIZE = 8,
  FULL = 768,
  LIT = 255;
afterEach(() => {
  vi.restoreAllMocks();
});
const plan = {
  outline: [
    [
      [-9, -9],
      [9, -9],
      [9, 9],
      [-9, 9],
    ],
  ],
  stories: [{ floor: 0 }, { floor: 5 }, { floor: 10 }],
} as unknown as Plan;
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
    const { device } = renderer.backend as unknown as { device: GPUDevice };
    device.addEventListener("uncapturederror", ({ error }) => faults.push(error.message));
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
        ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x404040 }));
      ground.rotation.x = tilt;
      ground.material = surfaced(world, shine.dress(ground.material, ground) as Surface)
        .made as unknown as THREE.MeshStandardMaterial;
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

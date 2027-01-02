import { mrt, output, roughness, vec3, velocity } from "three/tsl";
import * as THREE from "three/webgpu";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { holder } from "../base/core/placeholder-texture.ts";
import { now } from "../base/drawing/shader-nodes/frame-uniforms.ts";
import { type World, wallSkin } from "../place/rendering/city-materials.ts";
import { grassed } from "../place/rendering/grassed.ts";
import { LampLighting } from "../place/rendering/lamplight.ts";
import lights from "../place/rendering/lights.json" with { type: "json" };
import { mist } from "../place/rendering/mist.ts";
import { cityWall, partWall } from "../place/rendering/openings.ts";
import { withRough } from "../place/rendering/screen-reflections.ts";
import { twoShadows } from "../place/rendering/shadows.ts";
import { loaded } from "../place/rendering/texture-sets.ts";
import { lifted, place } from "../place/rendering/vertex-animation.ts";

const size = 64;
let renderer: THREE.WebGPURenderer;
let target: THREE.RenderTarget;
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 20);
camera.position.set(0, 1.5, 5);
camera.lookAt(0, 1.5, 0);

const sceneFor = (noise: THREE.Texture) => {
  const scene = new THREE.Scene(),
    sun = new THREE.DirectionalLight(0xffffff, 3.4),
    fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1),
    point = new THREE.PointLight(0xffffff, 1),
    spot = new THREE.SpotLight(0xffffff, 1),
    fog = new THREE.Fog(0xffffff, 260, 1050);
  sun.position.set(2, 5, 3);
  sun.castShadow = true;
  twoShadows(sun);
  scene.fog = fog;
  mist(scene, fog, noise, now.night);
  scene.add(sun, sun.target, fill, point, spot, spot.target);
  return scene;
};

const geometryFor = (city: boolean) => {
  const g = new THREE.PlaneGeometry(3, 3);
  g.translate(0, 1.5, 0);
  if (city) g.scale(1, 0, 1);
  const rows = {
    color: [0.55, 0.47, 0.37, 0.125],
    _wall: [0, 3, 3, 3.4, 3, 3, 3, 3.4, 0, 0, 3, 3.4, 3, 0, 3, 3.4],
    who: [7, 0.1, 0, 0],
    how: [0, 3, 3.4, 3, 3, 3, 3.4, 3, 0, 3, 3.4, 0, 3, 3, 3.4, 0],
    foot: [0, 0],
    mid: [0, 0],
  };
  for (const [name, values] of Object.entries(rows)) {
    const data = name === "_wall" || name === "how" ? values : [...values, ...values, ...values, ...values];
    g.setAttribute(name, new THREE.Float32BufferAttribute(data, data.length / 4));
  }
  return g;
};

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false });
  renderer.lighting = new LampLighting(lights.most);
  await renderer.init();
  expect(renderer.backend).toHaveProperty("isWebGPUBackend", true);
  Object.assign(renderer.shadowMap, { enabled: true, type: THREE.PCFShadowMap });
  target = new THREE.RenderTarget(size, size, { count: 2, type: THREE.HalfFloatType });
  target.textures[0].name = "output";
  target.textures[1].name = "velocity";
  renderer.setRenderTarget(target);
  renderer.setMRT(mrt({ output, velocity: withRough(velocity, roughness) }));
});

afterAll(async () => {
  target?.dispose();
  await renderer?.dispose();
});

const variants = [
  { name: "two-sided part", side: THREE.DoubleSide, city: false, instanced: false },
  { name: "front-facing part", side: THREE.FrontSide, city: false, instanced: false },
  { name: "city wall", side: THREE.DoubleSide, city: true, instanced: false },
  { name: "instanced city wall", side: THREE.DoubleSide, city: true, instanced: true },
] as const;

test.each(variants)(
  "$name compiles with city lighting, shadows and velocity",
  async ({ name, side, city, instanced }) => {
    const geometry = geometryFor(city),
      noise = holder(127, 127, 127, 255),
      world: World = { noise, land: null, night: now.night },
      scene = sceneFor(noise),
      material = wallSkin(world, city ? cityWall(() => vec3(0)) : partWall(), side);
    noise.needsUpdate = true;
    if (city) place(material, lifted());
    else grassed(world, material);
    const mesh = instanced ? new THREE.InstancedMesh(geometry, material, 1) : new THREE.Mesh(geometry, material);
    if (mesh instanceof THREE.InstancedMesh) mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.receiveShadow = true;
    scene.add(mesh);
    const errors = vi.spyOn(console, "error");
    try {
      await loaded();
      const { fragmentShader } = await renderer.debug.getShaderAsync(scene, camera, mesh),
        inputs = fragmentShader?.match(/@fragment\s+fn main\(([\s\S]*?)\)\s*->/)?.[1] ?? "",
        locations = [...inputs.matchAll(/@location\(/g)].length,
        facing = Number(/@builtin\(\s*front_facing\s*\)/.test(inputs));
      console.info(`${name}: ${locations} user inputs + ${facing} front_facing`);
      expect(locations).toBeGreaterThan(0);
      expect(errors.mock.calls.flat().join("\n")).toBe("");
      expect(locations + facing).toBeLessThanOrEqual(14);
    } finally {
      errors.mockRestore();
      mesh.removeFromParent();
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      geometry.dispose();
      material.dispose();
      noise.dispose();
    }
  },
);

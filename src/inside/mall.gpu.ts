import { afterAll, beforeAll, expect, test } from "vitest";
import type { WebGLRenderer } from "three";
import * as THREE from "three/webgpu";
import { drain, lifts, me } from "../core/core.ts";
import { world } from "../core/world.ts";
import { inside } from "./index.ts";

const FRAME = 1 / 60,
  DRAWN = 30,
  NEAR = 0.05,
  AWAY = 300,
  OUT = 3000,
  VISITS = 4,
  VISIT = 120_000;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false });
  await renderer.init();
  renderer.setSize(64, 64, false);
  lifts(renderer as unknown as WebGLRenderer);
  const { layers } = world.get();
  world.set({ month: 12, layers: { ...layers, today: { ...layers.today, people: false } } });
});
afterAll(() => renderer.dispose());
const held = () => {
  const { textures, geometries, attributes, total } = renderer.info.memory;
  return { textures, geometries, attributes, total };
};

test("visits to the mall find as much each time, and from the second on nothing more stays behind", async () => {
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400),
    mall = await inside(new THREE.Scene(), renderer as unknown as WebGLRenderer, camera),
    [door] = mall.plan.doors;
  const { floor } = mall.walk.story(door.level),
    bare = mall.scene.children.length;
  camera.position.set(door.at[0], floor + 1.6, -door.at[1]);
  const step = (): void => {
    mall.step(FRAME, floor, 0, []);
    drain(1, Infinity);
  };
  const visit = async () => {
    Object.assign(me, { x: door.at[0], y: door.at[1], indoors: door.level });
    mall.wants();
    await expect
      .poll(
        () => {
          step();
          return mall.ready();
        },
        { timeout: VISIT, interval: 1 },
      )
      .toBe(true);
    for (let k = 0; k < DRAWN; k += 1) {
      step();
      camera.rotation.y = (k / DRAWN) * Math.PI * 2;
      renderer.render(mall.scene, camera);
    }
    let pieces = 0;
    for (const home of mall.scene.children)
      if (home instanceof THREE.Group)
        home.traverse((o) => {
          if (o instanceof THREE.Mesh) pieces += 1;
        });
    const seen = { pieces, posts: mall.seen().length, held: held() };
    Object.assign(me, { x: door.at[0] + AWAY, indoors: null });
    for (let k = 0; k < OUT; k += 1) step();
    expect(mall.ready()).toBe(false);
    expect(mall.scene.children.length).toBe(bare);
    return seen;
  };
  const visits = [];
  for (let k = 0; k < VISITS; k += 1) visits.push({ ...(await visit()), left: held() });
  const [first, ...more] = visits;
  for (const one of more) {
    expect(one.pieces).toBe(first.pieces);
    expect(one.posts).toBeGreaterThan(0);
  }
  for (const what of ["textures", "geometries", "total"] as const) {
    expect(first.held[what]).toBeGreaterThan(first.left[what]);
    expect(visits[VISITS - 1].left[what]).toBeLessThanOrEqual(visits[1].left[what] * (1 + NEAR));
  }
}, 300_000);

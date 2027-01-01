import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import type { WebGLRenderer } from "three";
import * as THREE from "three/webgpu";
import { drain, lifts, me, uni } from "../core/core.ts";
import { world } from "../core/world.ts";
import { begin } from "../gpu/index.ts";
import { faces } from "../people/fine.ts";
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
  ({ renderer } = (await begin(document.createElement("canvas"))) as unknown as { renderer: THREE.WebGPURenderer });
  renderer.setSize(64, 64, false);
  lifts(renderer as unknown as WebGLRenderer);
});
afterAll(() => renderer.dispose());
afterEach(() => {
  vi.restoreAllMocks();
});
const held = () => {
  const { textures, geometries, attributes, total } = renderer.info.memory;
  return { textures, geometries, attributes, total, faces: faces.size() };
};
const peopled = (on: boolean): void => {
  const { layers } = world.get();
  world.set({ month: 12, layers: { ...layers, today: { ...layers.today, people: on } } });
};
const arranged = async () => {
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400),
    mall = await inside(new THREE.Scene(), renderer as unknown as WebGLRenderer, camera),
    [door] = mall.plan.doors,
    { floor } = mall.walk.story(door.level),
    step = (): void => {
      uni.uT.value += FRAME;
      mall.step(FRAME, floor, 0, []);
      drain(1, Infinity);
    },
    until = (ready: boolean) =>
      expect
        .poll(
          () => {
            step();
            return mall.ready();
          },
          { timeout: VISIT, interval: 1 },
        )
        .toBe(ready);
  camera.position.set(door.at[0], floor + 1.6, -door.at[1]);
  return { camera, mall, door, step, until };
};
type Arranged = Awaited<ReturnType<typeof arranged>>;
const standing = ({ mall }: Arranged): number => {
  let now = 0;
  for (const o of mall.scene.children) if (o instanceof THREE.InstancedMesh && o.userData.person) now += o.count;
  return now;
};
const looked = async (at: Arranged, drawn: number): Promise<number> => {
  let people = 0;
  for (let k = 0; k < drawn; k += 1) {
    me.look = (k / DRAWN) * Math.PI * 2;
    at.camera.rotation.y = me.look - Math.PI / 2;
    at.step();
    renderer.render(at.mall.scene, at.camera);
    people = Math.max(people, standing(at));
    if (k % DRAWN === 0) await new Promise((done) => setTimeout(done, 1));
  }
  return people;
};
const visiting = async (visits: number, drawn: number) => {
  const at = await arranged(),
    { mall, door, step, until } = at,
    bare = mall.scene.children.length,
    out = [];
  for (let visit = 0; visit < visits; visit += 1) {
    Object.assign(me, { x: door.at[0], y: door.at[1], indoors: door.level });
    mall.wants();
    await until(true);
    const people = await looked(at, drawn);
    let pieces = 0;
    for (const home of mall.scene.children)
      if (home instanceof THREE.Group)
        home.traverse((o) => {
          if (o instanceof THREE.Mesh) pieces += 1;
        });
    const seen = { pieces, people, posts: mall.seen().length, held: held() };
    Object.assign(me, { x: door.at[0] + AWAY, indoors: null });
    await until(false);
    for (let k = 0; k < OUT; k += 1) step();
    expect(mall.scene.children.length).toBe(bare);
    out.push({ ...seen, left: held() });
  }
  return out;
};

test("visits to the mall find as much each time, and from the second on nothing more stays behind", async () => {
  peopled(false);
  const [first, ...more] = await visiting(VISITS, DRAWN),
    last = more[more.length - 1];
  for (const one of more) {
    expect(one.pieces).toBe(first.pieces);
    expect(one.posts).toBeGreaterThan(0);
  }
  for (const what of ["textures", "geometries", "total"] as const) {
    expect(first.held[what]).toBeGreaterThan(first.left[what]);
    expect(last.left[what]).toBeLessThanOrEqual(more[0].left[what] * (1 + NEAR));
  }
}, 300_000);

test("the people of the mall are there on every visit, and their crowd leaves with it", async () => {
  let seed = 1;
  vi.spyOn(Math, "random").mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  peopled(true);
  const visits = await visiting(5, DRAWN * 8);
  for (const one of visits) expect(one.people).toBeGreaterThan(visits[0].people / 2);
  const [, second, , , fifth] = visits;
  expect(fifth.left.geometries).toBe(second.left.geometries);
  expect(fifth.left.faces).toBe(second.left.faces);
  expect(fifth.left.attributes).toBeLessThanOrEqual(second.left.attributes * (1 + NEAR));
}, 300_000);

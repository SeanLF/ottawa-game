import * as THREE from "three/webgpu";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { RoomView } from "../../base/contracts/picture.ts";
import { DEPTH } from "../../place/rendering/depth.ts";
import { doorways, once, RoomPass, TONE } from "../../place/rendering/render-pipeline.ts";
import { cursor, type Hit } from "./ground-cursor.ts";

type Room = RoomView<THREE.Scene, THREE.PerspectiveCamera>;
type At = readonly [number, number];
const SIZE = 256,
  SHARE = 0.67,
  SETTLED = 24,
  STEP = 1 / 60,
  WARM = 40,
  OLD: At = [-1.6, 0],
  NEW: At = [1.6, 0],
  LEVEL = 2,
  SHIMMER = 60;
let renderer: THREE.WebGPURenderer, target: THREE.RenderTarget;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false, ...DEPTH });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  await renderer.init();
  target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType });
});
afterAll(async () => {
  target.dispose();
  await renderer.dispose();
});
const hit = ([x, y]: At): Hit => ({ x, y, z: 0, kind: "ground", normal: [0, 1, 0], far: 8 });
const lens = (): THREE.PerspectiveCamera => {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.12, 5000);
  camera.position.set(0, 5, 7);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
};
const stage = (indoors = false, marks = false) => {
  const street = new THREE.Scene(),
    scene = indoors ? new THREE.Scene() : street,
    camera = lens(),
    floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x406040 })),
    wall = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4), new THREE.MeshBasicMaterial({ color: 0x604040 }));
  floor.rotation.x = -Math.PI / 2;
  wall.position.set(NEW[0], 1.5, 2);
  wall.visible = false;
  scene.add(floor, wall);
  const ring = cursor(scene, camera, () => 0, marks),
    city = once(renderer, street, camera, TONE),
    passes = new Map<THREE.Scene, RoomPass>(),
    portals = doorways((room) => {
      const pass = passes.get(room.scene) ?? new RoomPass(room);
      passes.set(room.scene, pass);
      return pass;
    }),
    room: Room = { kind: "room", scene, camera };
  city.drawAt(SHARE);
  let draws = 0;
  const frame = async (at: At | null, dt = STEP): Promise<void> => {
    await new Promise(requestAnimationFrame);
    ring.show(dt, at && hit(at));
    city.eye.copy(camera, false);
    city.eye.coordinateSystem = renderer.coordinateSystem;
    Object.assign(city.eye, { _reversedDepth: true });
    city.eye.updateProjectionMatrix();
    renderer.setRenderTarget(target);
    renderer.info.reset();
    if (indoors)
      portals.cover(street, room, { eye: city.eye, share: SHARE, exposure: 1 }, () => {
        city.line.render();
      });
    else city.line.render();
    draws = renderer.info.render.drawCalls;
    renderer.setRenderTarget(null);
  };
  return {
    wall,
    ring,
    frame,
    draws: () => draws,
    frames: async (at: At | null, many = WARM) => {
      for (let k = 0; k < many; k += 1) await frame(at);
    },
    read: async () => (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Float32Array,
    around: ([x, y]: At, reach = 26) => {
      const p = new THREE.Vector3(x, 0, -y).project(camera);
      return { x: ((p.x + 1) / 2) * SIZE, y: ((1 - p.y) / 2) * SIZE, reach };
    },
    drop: () => {
      portals.drop(scene);
      passes.get(scene)?.dispose();
      city.dispose();
    },
  };
};
type Stage = ReturnType<typeof stage>;
const apart = (a: Float32Array, b: Float32Array, { x, y, reach }: ReturnType<Stage["around"]>) => {
  let worst = 0,
    sum = 0,
    many = 0;
  for (let j = Math.round(y - reach); j < y + reach; j += 1)
    for (let i = Math.round(x - reach); i < x + reach; i += 1)
      for (let c = 0; c < 3; c += 1) {
        const off = Math.abs(a[(j * SIZE + i) * 4 + c] - b[(j * SIZE + i) * 4 + c]) * 255;
        worst = Math.max(worst, off);
        sum += off;
        many += 1;
      }
  return { worst, mean: sum / many };
};
const seen = async (indoors: boolean, path: (s: Stage) => Promise<void>) => {
  const s = stage(indoors);
  await path(s);
  const picture = await s.read(),
    out = { picture, draws: s.draws(), at: s.around };
  s.drop();
  return out;
};
test.each([
  ["the street", false],
  ["a room", true],
] as const)("the ring leaves nothing at its old place in %s", async (name, indoors) => {
  const moved = await seen(indoors, async (s) => {
      await s.frames(OLD);
      await s.frame(NEW, 1);
    }),
    still = await seen(indoors, (s) => s.frames(NEW, WARM + 1)),
    none = await seen(indoors, (s) => s.frames(null, WARM + 1)),
    floor = apart(still.picture, none.picture, still.at(OLD)),
    trail = apart(moved.picture, still.picture, moved.at(OLD)),
    ring = apart(still.picture, none.picture, still.at(NEW));
  console.info(
    `${name}: old place ${JSON.stringify(trail)}, noise ${JSON.stringify(floor)}, ring ${JSON.stringify(ring)}`,
  );
  console.info(`${name}: draws ${still.draws} with, ${none.draws} without`);
  expect(ring.worst).toBeGreaterThan(40);
  expect(trail.worst).toBeLessThan(LEVEL);
  expect(still.draws - none.draws).toBeLessThanOrEqual(1);
});
test("behind a wall the ring is faint, before it whole", async () => {
  const drawn = async (z: number, at: At | null) =>
      seen(false, async (s) => {
        s.wall.visible = true;
        s.wall.position.z = z;
        await s.frames(at, SETTLED);
      }),
    strength = async (z: number) => {
      const on = await drawn(z, NEW),
        off = await drawn(z, null);
      return apart(on.picture, off.picture, on.at(NEW, 14)).mean;
    },
    whole = await strength(-3),
    faint = await strength(2);
  console.info(`mean difference: before ${whole}, behind ${faint}, share ${faint / whole}`);
  expect(faint / whole).toBeGreaterThan(0.1);
  expect(faint / whole).toBeLessThan(0.5);
});
test("a still ring half behind a wall does not shimmer", async () => {
  const s = stage();
  s.wall.visible = true;
  s.wall.position.x += 0.75;
  await s.frames(NEW);
  let last = await s.read(),
    worst = 0;
  for (let k = 0; k < 8; k += 1) {
    await s.frame(NEW);
    const next = await s.read();
    worst = Math.max(worst, apart(last, next, s.around(NEW)).worst);
    last = next;
  }
  s.drop();
  console.info(`shimmer ${worst}`);
  expect(worst).toBeLessThan(SHIMMER);
});
test("the ring of a picked place is orange", async () => {
  const s = stage(false, true),
    close: At = [0, -2.5];
  await s.frames(close);
  const picture = await s.read(),
    { x, y, reach } = s.around(close);
  let best = [0, 0, 0];
  for (let j = Math.round(y - reach); j < Math.min(SIZE, y + reach); j += 1)
    for (let i = Math.round(x - reach); i < x + reach; i += 1) {
      const at = (j * SIZE + i) * 4,
        [r, g, b] = picture.slice(at, at + 3);
      if (r - b > best[0] - best[2]) best = [r, g, b];
    }
  s.drop();
  console.info(`most orange ${best.map((v) => Math.round(v * 255)).join()}`);
  expect(best[0]).toBeGreaterThan(best[1] + 0.2);
  expect(best[1]).toBeGreaterThan(best[2] + 0.2);
});

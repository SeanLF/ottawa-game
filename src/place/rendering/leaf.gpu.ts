import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { leafLooks, leafNames } from "../../base/contracts/leaf-looks.ts";
import { uSeason } from "../../base/core/shared-uniforms.ts";
import { drawnAlone } from "../../checks/shader-text.ts";
import { ROW } from "../nature/plants/plant-beds.ts";
import { LampLighting } from "./lamplight.ts";
import { thinLeaf } from "./leaf.ts";
import { ownOf } from "./object-colour.ts";

const SIZE = 64,
  HIGH = 4,
  grey = new THREE.DataTexture(new Uint8Array([90, 130, 50, 255]), 1, 1, THREE.RGBAFormat);
Object.assign(grey, { colorSpace: THREE.SRGBColorSpace, needsUpdate: true });
const EVERGREEN = 1.2;
const wall = (ever: number): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    many = g.attributes.position.count,
    each = (one: number[]) => new Float32Array(Array.from({ length: many }, () => one).flat()),
    row = new Float32Array(ROW);
  row.set([0, 0, 0, HIGH, HIGH, 0, 0, 0]);
  g.setAttribute("tree", new THREE.BufferAttribute(each([...row.slice(0, 4)]), 4));
  g.setAttribute("kind", new THREE.BufferAttribute(each([...row.slice(4)]), 4));
  const ink = Float32Array.from(
    { length: many * 3 },
    (_, k) => [0.8, g.attributes.uv.getY((k / 3) | 0), 0.5 + ever][k % 3],
  );
  return g.setAttribute("color", new THREE.BufferAttribute(ink, 3));
};
const lit = async (look: keyof typeof leafLooks, { autumn = 0, snow = 0, lamp = false }) => {
  const renderer = new THREE.WebGPURenderer(),
    target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50),
    mesh = new THREE.Mesh(wall(leafLooks[look].autumn ? 0 : EVERGREEN), thinLeaf(leafLooks[look]).skin),
    map = new THREE.MeshLambertMaterial({ map: grey });
  mesh.userData.gpu = ownOf(map);
  mesh.frustumCulled = false;
  renderer.lighting = new LampLighting();
  camera.position.set(0, HIGH / 2, 5);
  scene.add(mesh, new THREE.HemisphereLight(0xffffff, 0x888888, lamp ? 0 : 2));
  const bulb = new THREE.PointLight(0xffffff, 60, 20);
  bulb.position.set(0, 2, 3);
  if (lamp) scene.add(bulb);
  uSeason.value.x = snow;
  uSeason.value.y = autumn;
  try {
    await renderer.init();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const data = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Float32Array,
      at = (y: number): number[] => [...data.slice((y * SIZE + SIZE / 2) * 4, (y * SIZE + SIZE / 2) * 4 + 3)];
    return { top: at(6), foot: at(SIZE - 7) };
  } finally {
    uSeason.value.x = uSeason.value.y = 0;
    mesh.geometry.dispose();
    mesh.material.dispose();
    map.dispose();
    target.dispose();
    await renderer.dispose();
  }
};
test("elm and locust share one shader, each with its own leaves", async () => {
  const geometry = wall(0),
    map = new THREE.MeshLambertMaterial({ map: grey }),
    meshes = (["elm", "locust"] as const).map((look) => {
      const mesh = new THREE.Mesh(geometry, thinLeaf(leafLooks[look]).skin);
      mesh.userData.gpu = ownOf(map);
      mesh.position.y = -HIGH / 8;
      mesh.scale.setScalar(2 / HIGH);
      mesh.frustumCulled = false;
      return mesh;
    }),
    {
      texts,
      seen: [elm, locust],
    } = await drawnAlone(meshes);
  expect(texts[0]).toBe(texts[1]);
  expect(elm).not.toEqual(locust);
  geometry.dispose();
  map.dispose();
});
const redness = ([r, g]: number[]) => r / g;
const turnsRed = (look: keyof typeof leafLooks): boolean =>
  redness(leafLooks[look].autumn?.ramp.at(-1)?.[1] ?? [0, 1]) > 3;
for (const look of leafNames) {
  const turns = Boolean(leafLooks[look].autumn);
  test.runIf(!turns)(`${look} needles stay green in October and carry snow in January`, async () => {
    const july = await lit(look, {}),
      october = await lit(look, { autumn: 1 }),
      january = await lit(look, { snow: 1 });
    expect(july.top[1]).toBeGreaterThan(july.top[0]);
    expect(october.top).toEqual(july.top);
    expect(january.top[2]).toBeGreaterThan(july.top[2] * 1.5);
  });
  test.runIf(turns)(`${look} leaves are green in July and turn from the top in October`, async () => {
    const july = await lit(look, {}),
      october = await lit(look, { autumn: 1 });
    for (const [r, g] of [july.top, july.foot]) expect(g).toBeGreaterThan(r);
    expect(redness(october.top)).toBeGreaterThan(redness(october.foot) * (turnsRed(look) ? 1.2 : 1.05));
    expect(redness(october.foot)).toBeGreaterThan(redness(july.foot));
  });
  test(`${look} leaves beside a lamp at night are lit and have a colour that is a number`, async () => {
    const { top, foot } = await lit(look, { lamp: true });
    for (const v of [...top, ...foot]) expect(Number.isFinite(v)).toBe(true);
    expect(top[1]).toBeGreaterThan(0.001);
  });
}

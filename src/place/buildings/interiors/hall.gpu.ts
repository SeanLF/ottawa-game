import type { WebGLRenderer } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import * as THREE from "three/webgpu";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { able } from "../../../base/asset-loading/compressed-textures.ts";
import { drain, lifts } from "../../../base/core/runtime-globals.ts";
import { preparesRoomsWith } from "../../../base/drawing/room-shaders.ts";
import { type Blueprint, staged } from "./blueprint.ts";
import { hall } from "./hall.ts";
import { HALLS } from "./halls.ts";
import { portal } from "./portal.ts";

const SIDE = 64,
  SLICE = 50,
  MODELS = "/models/",
  SEATS = `${MODELS}seats`,
  ART = `${MODELS}art/`,
  LISTS = ["index", "winter"].map((name) => `${MODELS}shop/${name}.json`),
  VISITED = ["chateau", "centre", "byward"],
  PIECES = [...new Set(HALLS.flatMap((h) => h.plants.map((p) => p.piece)))];
const packs = vi.hoisted((): THREE.Texture[] => []);
vi.mock("../../../base/asset-loading/ktx2-loader.ts", async (whole) => ({
  ...(await whole<object>()),
  packed: () => {
    const plain = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1);
    plain.needsUpdate = true;
    packs.push(plain);
    return Promise.resolve(plain as unknown as THREE.CompressedTexture);
  },
}));
const real = window.fetch.bind(window);
let renderer: THREE.WebGPURenderer;
const inked = (): OffscreenCanvas => {
  const paper = new OffscreenCanvas(SIDE, SIDE);
  paper.getContext("2d")?.fillRect(0, 0, SIDE, SIDE);
  return paper;
};
const model = async (name: string): Promise<ArrayBuffer> => {
  const made = await new GLTFExporter().parseAsync(
    new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ name, map: new THREE.CanvasTexture(inked() as unknown as HTMLCanvasElement) }),
    ),
    { binary: true },
  );
  return made as ArrayBuffer;
};
beforeAll(async () => {
  const [plant, seat] = [await model("plant"), await model("seat")];
  const painting = await inked().convertToBlob();
  window.fetch = async (from, how) => {
    const { pathname } = new URL(from instanceof Request ? from.url : from, location.href);
    if (LISTS.includes(pathname)) return Response.json(PIECES.map((id) => ({ id, file: "planter.glb" })));
    if (pathname.startsWith(ART)) return new Response(painting);
    if (pathname.startsWith(MODELS) && pathname.endsWith(".glb"))
      return new Response((pathname.startsWith(SEATS) ? seat : plant).slice(0));
    return pathname.startsWith(MODELS) ? new Response(null, { status: 404 }) : real(from, how);
  };
  renderer = new THREE.WebGPURenderer({ antialias: false });
  await renderer.init();
  lifts(renderer as unknown as WebGLRenderer);
});
afterAll(async () => {
  window.fetch = real;
  await renderer.dispose();
});
const held = (): number => renderer.info.memory.textures;
const shown = (scene: THREE.Scene) => {
  const signs: THREE.Texture[] = [],
    plants: THREE.Texture[] = [],
    seats: THREE.Texture[] = [];
  let pots = 0,
    bare = 0;
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const { map, name } = o.material as THREE.MeshStandardMaterial;
    if (!map) return;
    if (name === "seat") seats.push(map);
    else if (o instanceof THREE.InstancedMesh) {
      if (name !== "plant") return;
      pots += o.count;
      plants.push(map);
    } else if (map instanceof THREE.DataTexture) bare += 1;
    else signs.push(map);
  });
  return { signs, plants, seats, pots, bare };
};
const visit = async (id: string) => {
  const h = HALLS.find((one) => one.id === id) as Blueprint,
    stage = staged(h, "today"),
    seen: { room: THREE.Scene | null } = { room: null };
  const one = hall(stage, {
    outdoors: new THREE.Scene(),
    renderer: renderer as unknown as WebGLRenderer,
    dropScene: () => {},
    camera: new THREE.PerspectiveCamera(),
    view: portal(renderer as unknown as WebGLRenderer),
    holds: () => false,
    stand: () => {},
    street: { height: () => null, cars: () => null, puts: () => false },
  });
  preparesRoomsWith((room) => {
    seen.room = room;
    return Promise.resolve();
  });
  const stood = () => (seen.room ? shown(seen.room) : null);
  await expect
    .poll(
      () => {
        one.begin(SLICE);
        one.step(1 / 60, h.street, 0, []);
        drain(1, Infinity);
        const { pots, bare } = stood() ?? {};
        return { pots, bare };
      },
      { timeout: 20000, interval: 1 },
    )
    .toEqual({ pots: stage.plants.length, bare: 0 });
  const { signs, plants, seats, pots } = stood() as ReturnType<typeof shown>;
  return {
    leave: one.drop,
    room: seen.room,
    pictures: [...signs, ...plants],
    seats,
    counts: { signs: signs.length, pots },
  };
};
test("three halls left behind hold no picture, and each comes back whole", async () => {
  const counts = new Map<string, unknown>();
  for (const id of VISITED) {
    const one = await visit(id);
    expect(one.counts.signs).toBeGreaterThan(0);
    counts.set(id, one.counts);
    one.leave();
  }
  const before = held();
  for (const id of VISITED) {
    const one = await visit(id);
    expect(one.counts).toEqual(counts.get(id));
    one.leave();
  }
  expect(held()).toBe(before);
}, 90000);
const packedAndLeft = async (id: string, late: boolean) => {
  const one = await visit(id),
    signs = one.pictures.slice(0, one.counts.signs),
    sends = (): void => {
      for (const map of signs) renderer.initTexture(map);
    };
  sends();
  if (late) {
    await expect
      .poll(() => signs.every((map) => "isCompressedTexture" in map), { timeout: 20000, interval: 5 })
      .toBe(true);
    sends();
  }
  one.leave();
  const { textures, texturesSize } = renderer.info.memory;
  return { textures, texturesSize };
};
test("halls whose signs and paintings are packed give back both copies, left early or late", async () => {
  able.packs = true;
  const left: object[] = [];
  for (const late of [true, false, true, false]) {
    for (const id of VISITED.slice(1)) await packedAndLeft(id, late);
    left.push(await packedAndLeft(VISITED[0], late));
  }
  able.packs = false;
  expect(left.slice(1)).toEqual([left[0], left[0], left[0]]);
}, 120000);
test("a hall left behind takes no picture from one that still stands", async () => {
  const [stays, goes] = [await visit(VISITED[0]), await visit(VISITED[1])],
    gone = new Set<THREE.Texture>();
  for (const one of [stays, goes])
    for (const map of [...one.pictures, ...one.seats]) map.addEventListener("dispose", () => gone.add(map));
  for (const map of packs) map.addEventListener("dispose", () => gone.add(map));
  goes.leave();
  expect(packs.length).toBeGreaterThan(0);
  expect(stays.seats.length).toBeGreaterThan(0);
  expect(gone).toEqual(new Set(goes.pictures));
  stays.leave();
  expect(gone).toEqual(new Set([...stays.pictures, ...goes.pictures]));
}, 60000);
test("a gun somebody drew in a hall is his, and the hall does not end it", async () => {
  const { leave, room } = await visit(VISITED[0]),
    gone = vi.fn(),
    gun = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  gun.geometry.addEventListener("dispose", gone);
  gun.material.addEventListener("dispose", gone);
  room?.add(gun);
  expect(gun.parent).not.toBe(null);
  leave();
  expect(gone).not.toHaveBeenCalled();
}, 60000);

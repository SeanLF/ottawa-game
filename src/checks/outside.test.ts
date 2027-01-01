import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import type { Deck } from "../bridge/decks.ts";
import { holds, level } from "../bridge/deckfloor.ts";
import { type Body, bodyAt, clearOf, farFromWalls, rideAt, wallsNear } from "../core/room.ts";
import { railsOf } from "../player/rails.ts";
import { alongRails, bridgeSolids, compared, type Footing } from "./outside.ts";
import { type Triangle, trianglesOf } from "./solids.ts";

Object.assign(globalThis, {
  location: { search: "" },
  sessionStorage: { getItem: () => null, setItem: () => {} },
  document: { createElement: () => ({}) },
  addEventListener: () => {},
  removeEventListener: () => {},
});
const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  TALL = 1.7,
  NAMED = /Corktown|Pont Laurier|Mackenzie King|Pont Plaza|Alexandra|Portage|Chaudière/;
const decks = await fetch(`${HOME}/bridges`)
    .then((r) => (r.ok ? (r.json() as Promise<{ decks: Deck[] }>) : { decks: [] }))
    .then((r) => r.decks.filter((d) => !d.closed))
    .catch((): Deck[] => []),
  away = decks.length ? false : "the data server is away",
  named = decks.filter((d) => NAMED.test(d.name));
const drawnIn = (thing: THREE.Object3D): Triangle[] => {
  const all: Triangle[] = [];
  thing.updateMatrixWorld(true);
  thing.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
    const at = o.geometry.getAttribute("position"),
      { index } = o.geometry;
    all.push(
      ...trianglesOf({
        at: Array.from({ length: at.count * 3 }, (_, k) => at.getComponent(Math.floor(k / 3), k % 3)),
        index: index ? Array.from(index.array) : Array.from({ length: at.count }, (_, k) => k),
      }),
    );
  });
  return all;
};
const bridgeDrawn = async (d: Deck): Promise<Triangle[]> => {
  const { deck } = await import("../bridge/decks.ts"),
    scene = new THREE.Scene();
  deck(scene, d);
  return drawnIn(scene);
};
test("every bridge rail is as high to him as it is drawn, within 2 cm", { skip: away }, async () => {
  const wrong: string[] = [];
  let rails = 0;
  for (const d of decks) {
    const solids = bridgeSolids(d).filter((s) => /^(road|path) rail$/.test(s.kind));
    rails += solids.length;
    for (const { what, fault, off } of compared(d.name, solids, await bridgeDrawn(d)))
      if (fault !== "solid below what is drawn") wrong.push(`${d.name} ${what}: ${fault} ${off.toFixed(2)}`);
  }
  assert.ok(rails > 10000, `${rails} pieces`);
  assert.deepEqual(wrong, []);
});
const BY = 1.2,
  PACE = 0.08,
  STEEP = 0.05;
type Stands = (floor: number) => Body;
const passes = (
  walls: Parameters<typeof clearOf>[0],
  { at: [x0, y0, z0], out, half }: Footing,
  floor: (x: number, y: number) => number | null,
  stands: Stands,
): boolean => {
  let [x, y] = [x0 - out[0] * BY, y0 - out[1] * BY],
    z = z0;
  for (let k = 0; k < 40; k += 1) {
    z = floor(x, y) ?? z;
    [x, y] = clearOf(walls, x + out[0] * PACE, y + out[1] * PACE, stands(z), 0.42);
    if ((x - x0) * out[0] + (y - y0) * out[1] > 0) return Math.abs((x - x0) * out[1] - (y - y0) * out[0]) < half;
  }
  return false;
};
test("on the seven great bridges no walker and no ride passes a rail, and a jump does", { skip: away }, () => {
  const walls = [{ edges: railsOf(decks) }],
    through: string[] = [],
    held: string[] = [];
  let tried = 0;
  assert.ok(named.length >= 7, `${named.length} named`);
  for (const d of named) {
    const inside = (x: number, y: number) => holds(d.rings, x, y),
      floor = (x: number, y: number) => (inside(x, y) ? level(d.grid, x, y) : null);
    for (const spot of alongRails(d, inside)) {
      const [x, y, z] = spot.at;
      if (farFromWalls(wallsNear(walls, x, y, z + 0.3), x, y) > 0.05) continue;
      const says = `${d.name} ${x.toFixed(0)} ${y.toFixed(0)}`,
        goes = (stands: Stands) => passes(walls, spot, floor, stands);
      tried += 1;
      if (goes((f) => bodyAt(f, 0, TALL))) through.push(`${says} on foot`);
      for (const up of [0, 0.3, 0.9]) if (goes((f) => rideAt(f, up, TALL))) through.push(`${says} riding ${up} m up`);
      if (spot.steep < STEEP && !goes((f) => bodyAt(f, 1.22, TALL))) held.push(says);
    }
  }
  assert.ok(tried > 1000, `${tried} places`);
  assert.deepEqual(through.slice(0, 20), []);
  assert.deepEqual(held.slice(0, 20), []);
});

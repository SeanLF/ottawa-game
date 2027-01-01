import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import type { Deck } from "../bridge/decks.ts";
import { holds, level } from "../bridge/deckfloor.ts";
import { type Body, bodyAt, clearOf, farFromWalls, rideAt, wallsNear } from "../core/room.ts";
import { railsOf } from "../player/rails.ts";
import { sheet } from "../parts/sheet.ts";
import { type Spiral, wound } from "../stairs/spiral.ts";
import {
  alongRails,
  bridgeSolids,
  compared,
  type Footing,
  type Landmark,
  LANDMARKS,
  opened,
  landmarkSolids,
  stairSolids,
} from "./outside.ts";
import rows from "./outside.json" with { type: "json" };
import { against, type Difference, grouped, type Known, type Triangle, trianglesOf } from "./solids.ts";

Object.assign(globalThis, {
  location: { search: "" },
  sessionStorage: { getItem: () => null, setItem: () => {} },
  document: { createElement: () => ({}) },
  addEventListener: () => {},
  removeEventListener: () => {},
});
const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  known = rows as unknown as Known,
  LEVEL = /^(road|path) rail$/,
  TALL = 1.7,
  NAMED = /Corktown|Pont Laurier|Mackenzie King|Pont Plaza|Alexandra|Portage|Chaudière/;
const decks = await fetch(`${HOME}/bridges`)
    .then((r) => (r.ok ? (r.json() as Promise<{ decks: Deck[] }>) : { decks: [] }))
    .then((r) => r.decks.filter((d) => !d.closed))
    .catch((): Deck[] => []),
  away = decks.length ? false : "the data server is away",
  named = decks.filter((d) => NAMED.test(d.name));
const copies = (o: THREE.Mesh): THREE.Matrix4[] =>
  o instanceof THREE.InstancedMesh
    ? Array.from({ length: o.count }, (_, k) => {
        const m = new THREE.Matrix4();
        o.getMatrixAt(k, m);
        return m.premultiply(o.matrixWorld);
      })
    : [o.matrixWorld];
const drawnIn = (thing: THREE.Object3D): Triangle[] => {
  const all: Triangle[] = [];
  thing.updateMatrixWorld(true);
  thing.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const { index, attributes } = o.geometry as THREE.BufferGeometry,
      many = attributes.position.count;
    for (const m of copies(o))
      all.push(
        ...trianglesOf({
          at: Array.from({ length: many }, (_, k) =>
            new THREE.Vector3().fromBufferAttribute(attributes.position, k).applyMatrix4(m).toArray(),
          ).flat(),
          index: index ? Array.from(index.array) : Array.from({ length: many }, (_, k) => k),
        }),
      );
  });
  return all;
};
const { deck } = await import("../bridge/decks.ts");
const bridge = (d: Deck): Difference[] => {
  const scene = new THREE.Scene();
  deck(scene, d);
  return compared(d.name || "a bridge without a name", bridgeSolids(d), drawnIn(scene));
};
const stair = (s: Spiral): Difference[] => {
  const { at } = wound(s);
  return compared(
    "spiral stair",
    stairSolids(s),
    trianglesOf({ at, index: Array.from({ length: at.length / 3 }, (_, k) => k) }),
  );
};
const landmark = ({ name, x, y, draw, ...built }: Landmark): Difference[] => {
  const s = sheet(x, y);
  draw(s, x, y, true);
  const drawn = Object.values(s.heap).flatMap((h) =>
    trianglesOf({ at: h.at.map((v, k) => v + [x, 0, -y][k % 3]), index: h.index }),
  );
  return compared(name, landmarkSolids(built), drawn);
};
const atBridges = decks.flatMap(bridge),
  found = grouped([
    ...atBridges,
    ...opened(decks),
    ...decks.flatMap((d) => d.spirals ?? []).flatMap(stair),
    ...LANDMARKS.flatMap(landmark),
  ]);
test("every level bridge rail is as high to him as it is drawn, within 2 cm", { skip: away }, () => {
  const rails = decks.flatMap(bridgeSolids).filter((s) => LEVEL.test(s.kind));
  assert.ok(rails.length > 10000, `${rails.length} pieces`);
  assert.deepEqual(
    atBridges.filter((d) => LEVEL.test(d.what) && d.fault !== "solid below what is drawn"),
    [],
  );
});
test("outdoors what is drawn and what is solid differ only where the list says, and the list gets shorter", {
  skip: away,
}, () => {
  assert.deepEqual(against(found, known), []);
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

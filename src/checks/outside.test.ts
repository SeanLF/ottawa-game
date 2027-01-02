import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { type Body, bodyAt, clearOf, farFromWalls, rideAt, wallsNear } from "../base/core/body-collision.ts";
import { house } from "../place/buildings/houses/house-builder.ts";
import rules from "../place/buildings/houses/house-kinds.json" with { type: "json" };
import { painted } from "../place/buildings/houses/house-kinds.ts";
import { type Kind, kindTable } from "../place/buildings/houses/house-schema.ts";
import type { Firm } from "../place/buildings/houses/mesh-builder.ts";
import { porchSolid } from "../place/buildings/houses/porch-collision.ts";
import { sheet } from "../place/buildings/landmarks/mesh-sheet.ts";
import type { Deck } from "../place/ground/bridges/bridge-decks.ts";
import { holds, level } from "../place/ground/bridges/deck-floor.ts";
import { type Spiral, wound } from "../place/ground/stairs/spiral-geometry.ts";
import { railsOf } from "../play/player/rails.ts";
import rows from "./outside.json" with { type: "json" };
import {
  alongRails,
  bridgeSolids,
  compared,
  type Footing,
  LANDMARKS,
  type Landmark,
  landmarkSolids,
  porchSolids,
  stairSolids,
} from "./outside.ts";
import { against, type Difference, grouped, type Known, type Spot, type Triangle, trianglesOf } from "./solids.ts";

Object.assign(globalThis, {
  location: { search: "" },
  sessionStorage: { getItem: () => null, setItem: () => {} },
  document: { createElement: () => ({}) },
  addEventListener: () => {},
  removeEventListener: () => {},
});
const houseKinds = kindTable.parse(rules);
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
const { deck } = await import("../place/ground/bridges/bridge-decks.ts");
const bridge = (d: Deck): Difference[] => {
  const scene = new THREE.Scene();
  deck(scene, d, decks);
  return compared(d.name || "a bridge without a name", bridgeSolids(d, decks), drawnIn(scene));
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
const PORCHES = houseKinds.kinds.filter((k) => k.face.porch?.posts),
  porchOf = (k: Kind): { firm: Firm[]; drawn: Triangle[] } => {
    const at = [
        [0, 0],
        [11, 2],
        [9, 12],
        [-2, 10],
      ] as const,
      { firm, solid } = house({
        row: {
          own: 1,
          sure: 1,
          faces: [k.face],
          roof: painted(k, 3, houseKinds.gables).roof,
          pictures: [{ on: 0, file: "", credit: "", line: [0, 0, 11, 2] }],
        },
        ring: { base: 70, from: 0, top: 10.5, sides: at.map((a, n) => ({ a, b: at[(n + 1) % 4], foot: 0 })) },
        shut: [],
        seed: 3,
        room: 1,
        rooms: [],
        fine: true,
      });
    return { firm, drawn: trianglesOf(solid) };
  },
  porch = (k: Kind): Difference[] => {
    const { firm, drawn } = porchOf(k),
      lid = Math.max(...firm.map(({ z, h }) => z + h));
    return compared(
      k.id,
      porchSolids(firm),
      drawn.filter((t) => t.low < lid - 1e-6),
    );
  };
const atBridges = decks.flatMap(bridge),
  found = grouped([
    ...atBridges,
    ...decks.flatMap((d) => d.spirals ?? []).flatMap(stair),
    ...LANDMARKS.flatMap(landmark),
    ...PORCHES.flatMap(porch),
  ]);
test("every level bridge rail is as high to him as it is drawn, within 2 cm", { skip: away }, () => {
  const rails = decks.flatMap((d) => bridgeSolids(d, decks)).filter((s) => LEVEL.test(s.kind));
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
test("posts and rails of every kind of porch hold him as high as they are drawn, and its floors and step carry him there", () => {
  assert.ok(PORCHES.length > 4);
  for (const k of PORCHES) {
    const { firm, drawn } = porchOf(k),
      solid = porchSolid(firm);
    assert.deepEqual(
      porch(k).filter((d) => d.fault !== "solid below what is drawn" || d.off > 0.1),
      [],
      k.id,
    );
    assert.deepEqual(new Set(firm.map((f) => f.kind)), new Set(["floor", "rail", "step", "post"]), k.id);
    for (const { kind, x, y, z, h } of firm) {
      if (kind !== "floor" && kind !== "step") continue;
      const tops = drawn.flatMap(({ at: [a, b, c], low, high }) => {
        const over = (p: Spot, q: Spot) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]),
          all = [over(a, b), over(b, c), over(c, a)];
        return high - low < 1e-6 && (all.every((v) => v >= -1e-9) || all.every((v) => v <= 1e-9)) ? [high] : [];
      });
      assert.ok(
        tops.some((t) => Math.abs(t - z - h) < 1e-6),
        `${k.id}: no ${kind} is drawn at ${z + h}`,
      );
      assert.ok(Math.abs(solid.top(x, y, z + h) - z - h) < 1e-6, `${k.id}: ${kind}`);
    }
  }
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

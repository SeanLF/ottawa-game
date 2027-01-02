import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import settings from "../base/core/nearby-outlines.json" with { type: "json" };
import { around, keepOut, type Outline } from "../base/core/nearby-outlines.ts";
import { crestOf, nearRings } from "../base/core/roof-crest.ts";
import { shellOf } from "../life/people/gltf-source.ts";
import type { Mark } from "../place/buildings/building-models/landmark-marks.ts";
import looks from "../place/buildings/landmarks/looks.json" with { type: "json" };

const MODELS = new URL("../../builder/page/models/", import.meta.url),
  LIST = new URL(`kit/parts-${looks.version}.json`, MODELS),
  away = existsSync(LIST) ? false : "needs the city data",
  CLOSE = 0.1,
  EVERY = 0.01,
  WIDE = settings.aside,
  UP = new Vector3(0, 1, 0),
  DOWN = new Vector3(0, 0, -1);
const fileOf = ({ file }: Mark): URL => new URL(`${file}-near.glb`, MODELS),
  marks = away ? [] : (JSON.parse(readFileSync(LIST, "utf8")) as Mark[]),
  walled = marks.filter((m) => m.walls?.length && !m.flock && existsSync(fileOf(m))),
  flock = new URL(`kit/parts${looks.version}-flock.glb`, MODELS),
  flocked: Mark = {
    name: "shelters",
    file: "shelters",
    x: 0,
    y: 0,
    z: 0,
    turn: 0,
    own: [],
    r: 0,
    mx: 0,
    my: 0,
    walls: marks.flatMap((m) => (m.flock ? (m.walls ?? []) : [])),
  },
  INSIDE_THE_MILL = "kit/parts41-sawmill-bridge -1769.0 342.4";
const drawnBy = async (mark: Mark): Promise<Float32Array> => {
  const { at, index } = await shellOf((mark === flocked ? flock : fileOf(mark)).pathname),
    place = new Matrix4().compose(
      new Vector3(mark.x, mark.z, -mark.y),
      new Quaternion().setFromAxisAngle(UP, mark.turn),
      new Vector3(1, 1, 1),
    ),
    p = new Vector3();
  const shape = new Float32Array(index.length * 3);
  index.forEach((from, k) => {
    const { x, y, z } = p.fromArray(at, from * 3).applyMatrix4(place);
    shape.set([x, -z, y], k * 3);
  });
  return shape;
};
interface Piece {
  mid: readonly [number, number];
  way: readonly [number, number];
  half: number;
}
const piecesOf = (ring: Outline): Piece[] =>
  ring.flatMap(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % ring.length],
      long = Math.hypot(bx - ax, by - ay),
      n = Math.max(1, Math.ceil(long / settings.piece));
    return Array.from({ length: n }, (_, q) => {
      const u = (q + 0.5) / n;
      return {
        mid: [ax + (bx - ax) * u, ay + (by - ay) * u] as const,
        way: [(bx - ax) / long, (by - ay) / long] as const,
        half: long / n / 2,
      };
    });
  });
const topsAt = ([x, y]: Piece["mid"]): number[] => around(x, y, 0.01).map(({ span }) => span?.top ?? Infinity);
const looking = (shape: Float32Array) => {
  const tree = new MeshBVH(new BufferGeometry().setAttribute("position", new BufferAttribute(shape, 3))),
    hits = (from: Vector3, way: Vector3, far: number): boolean =>
      tree.raycastFirst(new Ray(from, way), DoubleSide, 0, far) !== null;
  const level = ({ mid: [x, y], way: [dx, dy], half }: Piece, z: number): boolean => {
    for (let s = -half; s <= half + 1e-6; s += EVERY)
      if (hits(new Vector3(x + dx * s + dy * WIDE, y + dy * s - dx * WIDE, z), new Vector3(-dy, dx, 0), 2 * WIDE))
        return true;
    for (let s = -WIDE; s <= WIDE + 1e-6; s += EVERY)
      if (hits(new Vector3(x - dx * half - dy * s, y - dy * half + dx * s, z), new Vector3(dx, dy, 0), 2 * half))
        return true;
    return false;
  };
  const lid = ({ mid: [x, y], way: [dx, dy], half }: Piece, z: number): boolean => {
    for (let s = -half; s <= half + 1e-6; s += EVERY)
      for (let v = -WIDE; v <= WIDE + 1e-6; v += EVERY)
        if (hits(new Vector3(x + dx * s - dy * v, y + dy * s + dx * v, z + 0.02), DOWN, CLOSE)) return true;
    return false;
  };
  return { level, lid };
};
test("every outline post ends where its model ends, within 10 cm", { skip: away }, async () => {
  const wrong: string[] = [];
  let tried = 0,
    bare = 0;
  for (const mark of [...walled, flocked]) {
    let here = true;
    const shape = await drawnBy(mark),
      { level, lid } = looking(shape.slice());
    await keepOut(mark.walls ?? [], () => here)(shape);
    const rings = mark.walls ?? [],
      near = nearRings(shape, rings),
      drawn = rings.flatMap((ring, k) => crestOf(shape, ring, near[k]).flat());
    for (const [k, piece] of rings.flatMap(piecesOf).entries()) {
      tried += 1;
      if (!drawn[k]) {
        bare += 1;
        continue;
      }
      const fits = topsAt(piece.mid).some(
        (top) =>
          Number.isFinite(top) && !level(piece, top + CLOSE) && (level(piece, top - CLOSE / 2) || lid(piece, top)),
      );
      if (!fits) wrong.push(`${mark.file} ${piece.mid.map((v) => v.toFixed(1)).join(" ")}`);
    }
    here = false;
  }
  assert.ok(tried > 7000, `${tried} places`);
  assert.ok(bare < 70, `${bare} places with nothing drawn`);
  assert.deepEqual(wrong, [INSIDE_THE_MILL]);
});

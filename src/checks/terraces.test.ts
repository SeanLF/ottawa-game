import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import type { Tile } from "../base/contracts/answers.ts";
import { offSegment } from "../base/core/solid-volume.ts";
import type { Kind } from "../base/design/item-kind.ts";
import { shellOf } from "../life/people/gltf-source.ts";
import { laidAt, layGrid } from "../place/ground/city-blocks/paving-areas.ts";
import { terraceAt } from "../place/ground/terraces/index.ts";
import { edgesOf, nearestOn, rows } from "../place/ground/terraces/terrace-heights.ts";
import type { Row } from "../place/street/furniture/shape-catalogue.ts";
import placed from "../place/street/props/prop-rows.json" with { type: "json" };
import { here, page } from "../play/player/replay-page.ts";
import type { Stage } from "../play/player/replay-stage.ts";
import guards from "../play/police/guards.json" with { type: "json" };

const HOME = process.env.CITY ?? "http://127.0.0.1:8318",
  MODELS = new URL("../../builder/page/models/", import.meta.url),
  CELL = 128,
  N = 65,
  ROOM = 0.3,
  CAR = 2.6,
  ACROSS = Array.from({ length: 49 }, (_, k) => (k - 24) / 50),
  ask = async <T>(path: string): Promise<T | null> =>
    fetch(HOME + path, { headers: { connection: "close" } }).then(
      (r) => (r.ok ? (r.json() as Promise<T>) : null),
      () => null,
    ),
  floats = (code = "") => new Float32Array(new Uint8Array(Buffer.from(code, "base64")).buffer);
const [row] = rows,
  xs = row.polygon.map(([x]) => x),
  ys = row.polygon.map(([, y]) => y),
  spots = Array.from({ length: 5 }, (_, a) => Math.floor(Math.min(...xs) / CELL) - 1 + a).flatMap((i) =>
    Array.from({ length: 4 }, (_, b) => [i, Math.floor(Math.min(...ys) / CELL) - 1 + b]),
  ),
  found = await Promise.all(spots.map(async ([i, j]) => [`${i},${j}`, await ask<Tile>(`/tile/${i}/${j}`)] as const)),
  tiles = new Map(found.flatMap(([key, tile]) => (tile ? [[key, tile]] : []))),
  away = tiles.size === spots.length && here ? false : "needs the city data";
const stock = await ask<{ kinds: Kind[]; rows: Record<string, Row[]> }>("/models/kit/furniture-7.json"),
  ways = (await ask<number[][]>("/walks")) ?? [],
  marks = (await ask<{ file: string; x: number; y: number; z: number; turn: number }[]>("/models/index.json")) ?? [];
const groundIn = (style: string): ((x: number, y: number) => number) => {
    const grids = new Map(
      [...tiles].map(([key, { ground }]) => {
        const [i, j] = key.split(",").map(Number);
        return [key, layGrid(floats(ground), N, i * CELL, j * CELL, style)];
      }),
    );
    return (x, y) => {
      const [i, j] = [Math.floor(x / CELL), Math.floor(y / CELL)];
      return (
        grids.get(`${i},${j}`)?.[Math.round((y - j * CELL) / 2) * N + Math.round((x - i * CELL) / 2)] ?? row.floor - 4
      );
    };
  },
  [foot, head] = [row.stairs.at[0], row.stairs.at.at(-1) ?? []],
  long = Math.hypot(head[0] - foot[0], head[1] - foot[1]),
  up = [(head[0] - foot[0]) / long, (head[1] - foot[1]) / long],
  spot = (s: number, o: number) => ({
    x: foot[0] + up[0] * s + up[1] * o,
    y: foot[1] + up[1] * s - up[0] * o,
  }),
  alongOf = ({ x, y }: { x: number; y: number }): number => (x - foot[0]) * up[0] + (y - foot[1]) * up[1],
  DOOR = 55;
const walks = async (style: "today" | "old", from: { x: number; y: number }, seconds: number, turned = 0) => {
  const { staged } = await import("../play/player/replay-stage.ts"),
    { me } = await import("../base/core/runtime-globals.ts"),
    stage: Stage = await staged({
      plot: { ground: groundIn(style) },
      at: from,
      look: Math.atan2(up[1], up[0]) + turned,
      settings: { style },
    });
  const path: { x: number; y: number; z: number }[] = [];
  stage.down("KeyW");
  for (let k = 0; k < seconds * 60; k += 1) {
    stage.run();
    path.push({ x: me.x, y: me.y, z: stage.camera.position.y });
  }
  stage.up("KeyW");
  stage.close();
  return path;
};
if (!away) {
  page(20260616);
  const { raise } = await import("../place/ground/bridges/raised-surfaces.ts");
  raise([], edgesOf(row.file));
}
for (const style of ["today", "old"] as const) {
  test(`${style}: he walks from the lawn up the stairs to the door of the Centre Block`, { skip: away }, async () => {
    const path = await walks(style, spot(-8, 0), 70),
      last = path.at(-1);
    assert.ok(
      last && alongOf(last) > DOOR,
      `he came ${last && alongOf(last).toFixed(1)} m from the foot of the stairs`,
    );
    const on = path.find((p) => alongOf(p) > 20);
    assert.ok(on && on.z - path[0].z > 2.8, `he rose ${on && (on.z - path[0].z).toFixed(2)} m`);
  });
  for (const [o, name] of [
    [-45, "west"],
    [-22, "near the stairs in the west"],
    [22, "near the stairs in the east"],
    [45, "east"],
    [64, "at the curve"],
  ] as const)
    test(`${style}: the wall stops him ${name}`, { skip: away }, async () => {
      const from = spot(-6, o),
        path = await walks(style, from, 30),
        last = path.at(-1);
      assert.ok(last && terraceAt(last.x, last.y) === null, "he stands on the terrace");
      assert.ok(last && alongOf(last) < 21, `he came ${last && alongOf(last).toFixed(1)} m`);
      assert.ok(last && nearestOn(row.line, last.x, last.y, 2).far < 1.2, "something else stopped him before the wall");
    });
}
test("the wall is drawn where it stops one, as high, and with its foot in the ground", {
  skip: away || !existsSync(new URL(`${row.wall}-near.glb`, MODELS)),
}, async () => {
  const mark = marks.find(({ file }) => file === row.wall),
    { at, index } = await shellOf(new URL(`${row.wall}-near.glb`, MODELS).pathname);
  assert.ok(mark);
  const place = new Matrix4().compose(
      new Vector3(mark.x, mark.z, -mark.y),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), mark.turn),
      new Vector3(1, 1, 1),
    ),
    p = new Vector3(),
    shape = new BufferGeometry().setAttribute(
      "position",
      new BufferAttribute(
        Float32Array.from(
          index.flatMap((k) =>
            p
              .fromArray(at, k * 3)
              .applyMatrix4(place)
              .toArray(),
          ),
        ),
        3,
      ),
    ),
    tree = new MeshBVH(shape, { indirect: true }),
    DOWN = new Vector3(0, -1, 0),
    topAt = (x: number, y: number) =>
      tree.raycastFirst(new Ray(new Vector3(x, 110, -y), DOWN), DoubleSide)?.point.y ?? Number.NEGATIVE_INFINITY;
  const edges = edgesOf(row.file),
    wrong: string[] = [];
  let lowest = Infinity;
  for (let k = 0; k < edges.length; k += 16) {
    const [x, y] = [0, 1].map((c) => (edges[k + c] + edges[k + 2 + c] + edges[k + 8 + c] + edges[k + 10 + c]) / 4),
      far = Math.hypot(edges[k] - edges[k + 8], edges[k + 1] - edges[k + 9]),
      side = [(edges[k] - edges[k + 8]) / far, (edges[k + 1] - edges[k + 9]) / far],
      on = [edges[k + 2] - edges[k], edges[k + 3] - edges[k + 1]],
      drawn = Math.max(
        ...[-0.4, 0, 0.4].flatMap((t) =>
          ACROSS.map((q) => topAt(x + side[0] * q + on[0] * t, y + side[1] * q + on[1] * t)),
        ),
      ),
      top = edges[k + 5] + edges[k + 6];
    if (top > drawn + 0.05)
      wrong.push(`${x.toFixed(1)}, ${y.toFixed(1)}: stops to ${top.toFixed(2)}, drawn to ${drawn.toFixed(2)}`);
  }
  for (const v of at.keys()) if (v % 3 === 1) lowest = Math.min(lowest, at[v] + mark.z);
  assert.deepEqual(wrong, []);
  assert.ok(lowest < Math.min(...row.line.map((q) => q[4])) - 1, `the foot is at ${lowest}`);
  for (let s = 0.3; s < long + 3; s += 0.1) {
    const { x, y } = spot(s, 0),
      z = terraceAt(x, y);
    if (z !== null) assert.ok(Math.abs(z - topAt(x, y)) < 0.17, `step at ${s.toFixed(1)}: ${z} and ${topAt(x, y)}`);
  }
});
test("nothing stands in the wall or on the stairs, and nobody's way goes through the wall", {
  skip: away,
}, async () => {
  const wall = row.line.slice(1).map((b, k) => [...row.line[k].slice(0, 2), ...b.slice(0, 2)]),
    sides = row.cheeks.flatMap((c) => c.slice(1).map((b, k) => [...c[k].slice(0, 2), ...b.slice(0, 2)])),
    solid = [...wall.filter((w) => !row.cheeks.every(([q]) => offSegment(w, q[0], q[1]) < 0.01)), ...sides],
    off = (x: number, y: number) => Math.min(...solid.map((w) => offSegment(w, x, y))),
    faults: string[] = [],
    stands = (what: string, x: number, y: number, r = 0): void => {
      if (off(x, y) < r + ROOM) faults.push(`${what} at ${x.toFixed(1)}, ${y.toFixed(1)}`);
    };
  for (const q of placed) stands(q.model, q.x, q.y);
  for (const { kind, at } of guards.places["Parliament Hill"].posts)
    for (const [x, y] of at) stands(kind, x, y, kind === "car" ? CAR : 0);
  const { footed } = await import("./feet.ts");
  for (const [key, tile] of tiles) {
    for (const f of footed(stock?.kinds ?? [], stock?.rows[key] ?? []))
      if (!laidAt(f.x, f.y, "today")) stands("furniture", f.x, f.y, f.r);
    const T = floats(tile.trees);
    for (let k = 0; k < T.length; k += 6) if (!laidAt(T[k], T[k + 1], "today")) stands("tree", T[k], T[k + 1]);
  }
  for (const way of ways)
    for (let k = 6; k < way.length; k += 2) {
      const [ax, ay, bx, by] = way.slice(k - 2, k + 2),
        n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      if (Math.abs(ax - foot[0]) > 300 || Math.abs(ay - foot[1]) > 300) continue;
      for (let q = 0; q <= n; q += 1) {
        const [x, y] = [ax + ((bx - ax) * q) / n, ay + ((by - ay) * q) / n];
        if (off(x, y) < ROOM) {
          faults.push(`way ${way.slice(0, 4).join()} at ${x.toFixed(1)}, ${y.toFixed(1)}`);
          break;
        }
      }
    }
  assert.deepEqual(faults, []);
});

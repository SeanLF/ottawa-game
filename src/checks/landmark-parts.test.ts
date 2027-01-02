import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { shellOf } from "../life/people/gltf-source.ts";
import type { Mark } from "../place/buildings/building-models/landmark-marks.ts";
import { parted, rows, standsIn } from "../place/buildings/building-models/landmark-parts.ts";
import { modelled, type Shape } from "../place/buildings/building-models/model-collision.ts";
import { fileOf } from "../place/ground/stone-paving/coursed-stone.ts";

const SERVED = new URL("../../builder/page/models/", import.meta.url),
  MODELS = process.env.MODELS ? pathToFileURL(`${process.env.MODELS}/`) : SERVED,
  LIST = new URL("index.json", SERVED),
  yards = rows.filter((row) => row.opens),
  files = yards.flatMap(({ of, file }) =>
    ["near", "mid", "far"].flatMap((level) => [fileOf(of, level), fileOf(file, level)]),
  ),
  away =
    existsSync(LIST) && files.every((file) => existsSync(new URL(`${file}.glb`, MODELS)))
      ? false
      : "needs the city data",
  marks: Mark[] = away ? [] : parted(JSON.parse(readFileSync(LIST, "utf8")) as Mark[]),
  UP = new Vector3(0, 1, 0),
  DOWN = new Vector3(0, 0, -1),
  TODAY = 2027,
  THEN = 1893,
  FLIES = 12,
  FLOOR = 2.5;
const shapeOf = async (mark: Mark, level: string): Promise<Shape> => {
  const { at, index } = await shellOf(new URL(`${fileOf(mark.file, level)}.glb`, MODELS).pathname),
    place = new Matrix4().compose(
      new Vector3(mark.x, mark.z, -mark.y),
      new Quaternion().setFromAxisAngle(UP, mark.turn),
      new Vector3(1, 1, 1),
    ),
    p = new Vector3();
  return Float32Array.from(
    index.flatMap((k) => {
      const { x, y, z } = p.fromArray(at, k * 3).applyMatrix4(place);
      return [x, -z, y];
    }),
  );
};
const shown = (of: string, year: number): Mark[] =>
    marks.filter((m) => (m.file === of || m.part?.of === of) && (!m.part || standsIn(m.part, year))),
  spotsIn = (ring: readonly (readonly number[])[]): number[][] => {
    const middle = [0, 1].map((c) => ring.reduce((sum, p) => sum + p[c], 0) / ring.length);
    return [[0, 0], ...ring.map((p) => [(p[0] - middle[0]) * 0.55, (p[1] - middle[1]) * 0.55])].map(([a, b]) => [
      middle[0] + a,
      middle[1] + b,
    ]);
  },
  firstBelow = async (of: string, year: number, level: string, spots: number[][]): Promise<(number | undefined)[]> => {
    const trees = await Promise.all(
      shown(of, year).map(async (mark) => {
        const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(await shapeOf(mark, level), 3));
        return new MeshBVH(shape, { indirect: true });
      }),
    );
    return spots.map(([x, y]) => {
      const hits = trees.flatMap(
        (tree) => tree.raycastFirst(new Ray(new Vector3(x, y, 400), DOWN), DoubleSide)?.point.z ?? [],
      );
      return hits.length ? Math.max(...hits) : undefined;
    });
  };

test("there is a landmark with an open yard to look at", () => {
  assert.ok(yards.length > 0);
});
for (const { of, opens = [] } of yards) {
  test(`${of}: from above one meets the roof today and the floor of the yard in the 1890s`, {
    skip: away,
  }, async () => {
    const foot = marks.find((m) => m.file === of)?.z ?? 0,
      spots = spotsIn(opens);
    for (const level of ["near", "mid", "far"]) {
      for (const z of await firstBelow(of, TODAY, level, spots)) assert.ok(z && z > foot + FLIES, `${level} ${z}`);
      for (const z of await firstBelow(of, THEN, level, spots))
        assert.ok(z && Math.abs(z - foot) < FLOOR, `${level} ${z} over ${foot}`);
    }
  });
  test(`${of}: in the 1890s nobody is held up over the yard, and today the roof carries`, { skip: away }, async () => {
    const foot = marks.find((m) => m.file === of)?.z ?? 0,
      heldAt = async (year: number): Promise<number[]> => {
        const solids = await Promise.all(
          shown(of, year).map(async (mark) => {
            const run = modelled(await shapeOf(mark, "far"), {
              rings: mark.walls ?? [],
              floors: [],
              ground: () => foot,
            });
            let step = run.next();
            while (!step.done) step = run.next();
            return step.value?.solid;
          }),
        );
        return spotsIn(opens).map(([x, y]) =>
          Math.max(...solids.map((solid) => solid?.top(x, y, foot + FLIES * 3, true) ?? Number.NEGATIVE_INFINITY)),
        );
      };
    for (const top of await heldAt(THEN)) assert.equal(top, Number.NEGATIVE_INFINITY);
    for (const top of await heldAt(TODAY)) assert.ok(top > foot + FLIES, `${top}`);
  });
}

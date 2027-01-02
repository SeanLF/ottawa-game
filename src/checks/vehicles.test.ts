import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry } from "three";
import { boxStops, offBoxes } from "../base/core/body-collision.ts";
import { drawnTall } from "../base/drawing/geometry-height.ts";
import { shellOf } from "../life/people/gltf-source.ts";
import type { Vehicle } from "../life/traffic/vehicle-renderer.ts";
import { away, RIDES, rideRows } from "./ride-rows.ts";

const CLOSE = 0.1,
  UNTRAINED = 1.22,
  TRAINED = 2.16,
  HIGH = 1.7;
const shapeOf = async ({ id, file, tall, fallback }: Vehicle): Promise<BufferGeometry | null> => {
  const url = new URL(`${file ?? id}-near.glb`, RIDES);
  if (!existsSync(url)) return null;
  const { at } = await shellOf(url.pathname);
  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(Float32Array.from(at), 3))
    .scale(1, fallback ? tall / fallback.tall : 1, 1);
};
const drawnTop = (shape: BufferGeometry): number =>
  Math.max(...Array.from(shape.getAttribute("position").array).filter((_, k) => k % 3 === 1));
test("every kind of vehicle is as high to him as it is drawn, within 10 cm", { skip: away }, async () => {
  const wrong: string[] = [],
    tops = new Map<string, number>();
  for (const row of rideRows()) {
    const shape = await shapeOf(row);
    if (!shape) continue;
    const [{ tall }] = drawnTall([row], [shape], 1),
      top = row.fallback ? row.tall : drawnTop(shape),
      box = { x: 0, y: 0, z: 70, dx: 1, dy: 0, front: row.front, rear: row.rear, wide: row.wide, tall };
    tops.set(row.id, top);
    if (!boxStops(box, { floor: 70, up: Math.max(0, top - CLOSE), high: HIGH })) wrong.push(`${row.id} too low`);
    if (boxStops(box, { floor: 70, up: top + CLOSE, high: HIGH })) wrong.push(`${row.id} too high`);
    if (!boxStops(box, { floor: 70, up: 0, high: HIGH })) wrong.push(`${row.id} lets him walk in`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(tops.size > 60, `${tops.size} kinds`);
  for (const id of ["citybus", "bendy-front", "schoolbus"]) assert.ok((tops.get(id) ?? 9) > TRAINED, id);
});
test("a jump does not clear a sedan, a trained one does, and neither clears a bus", () => {
  const sedan = { x: 0, y: 0, z: 70, dx: 1, dy: 0, front: 2.2, rear: -2.3, wide: 1.9, tall: 1.445 },
    bus = { ...sedan, front: 6.1, rear: -6.1, wide: 2.55, tall: 3.3 },
    stops = (box: typeof sedan, up: number) => boxStops(box, { floor: 70, up, high: HIGH });
  assert.deepEqual(
    [0, UNTRAINED, TRAINED].map((up) => [stops(sedan, up), stops(bus, up)]),
    [
      [true, true],
      [true, true],
      [false, true],
    ],
  );
  assert.notDeepEqual(offBoxes([sedan], 0, 1.1), [0, 1.1]);
});

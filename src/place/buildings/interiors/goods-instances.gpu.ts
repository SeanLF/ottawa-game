import * as THREE from "three";
import { expect, test } from "vitest";
import type { Piece } from "./furnish.ts";
import { type Goods, things } from "./goods-instances.ts";
import type { Work } from "./incremental-loading.ts";
import type { Plan, Room } from "./plan.ts";
import { atOnce } from "./run-generator.ts";
import { shelvesOf } from "./shelves.ts";

const shop = (id: string, x: number, y: number): Room => ({
    name: id,
    kind: "clothes",
    group: "clothes",
    area: 180,
    at: [x + 6, y + 7],
    floor: [
      {
        outer: [
          [x, y],
          [x + 12, y],
          [x + 12, y + 15],
          [x, y + 15],
        ],
        holes: [],
      },
    ],
    solid: [
      [x, y + 0.1, x, y + 15],
      [x, y + 15, x + 12, y + 15],
      [x + 12, y + 15, x + 12, y + 0.1],
    ],
    glass: [
      [x, y, x + 4.5, y],
      [x + 7.5, y, x + 12, y],
    ],
    front: [[x, y, x + 12, y]],
    door: [x + 4.5, y, x + 7.5, y],
    shut: false,
    goods: [id],
  }),
  rooms = [shop("behind", -60, 0), shop("far", 70, 0), shop("near", 12, 4), shop("next", 26, 4)],
  list = rooms.map(({ name }): Piece => ({ id: name, file: name, size: [1.2, 1.1, 0.5], against: "middle", for: [] })),
  plan: Plan = {
    ...({} as Plan),
    doors: [],
    ramps: [],
    stories: [
      { level: 0, floor: 0, ceiling: 4, plates: [], over: [], holes: [], walls: [], rails: [], ways: [], rooms },
    ],
  };

test("the shops he can see are filled before a model of another shop is asked for, and none stays empty", async () => {
  const told: string[] = [],
    answers = new Map<string, () => void>(),
    shapes = new (class extends Map<string, Promise<THREE.Group>> {
      override get(url: string) {
        const id = url.split("/").at(-1) ?? "";
        if (!answers.has(id)) {
          told.push(`asks ${id}`);
          const { promise, resolve } = Promise.withResolvers<THREE.Group>();
          answers.set(id, () => resolve(new THREE.Group().add(new THREE.Mesh())));
          super.set(url, promise);
        }
        return super.get(url);
      }
    })(),
    homes: THREE.Object3D[] = [],
    full = (): number =>
      homes.flatMap((home) => home.children).filter((m) => m instanceof THREE.InstancedMesh && m.count > 0).length;
  let goods: Goods | null = null;
  const work = things(
    list,
    atOnce(shelvesOf(list, plan, null)),
    function* (o): Work {
      homes.push(o);
      yield "more";
    },
    (g) => {
      goods = g;
    },
    {
      eye: () => ({ x: 0, y: 8, z: 0, look: 0 }),
      kept: { shapes, pictures: new Map() },
      seen: () => {
        told.push(`seen with ${full()} full`);
      },
    },
  );
  for (let k = 0; k < 500; k += 1) {
    const { done, value } = work.next();
    if (done) break;
    if (value !== "wait") continue;
    for (const answer of [...answers.values()].reverse()) answer();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(told).toEqual(["asks near", "asks next", "seen with 2 full", "asks far", "asks behind"]);
  const shown = goods as Goods | null;
  for (const [x, many] of [
    [66, 2],
    [-50, 1],
  ]) {
    for (let k = 0; k < 4; k += 1) shown?.step(x, 8, 0);
    expect(full()).toBeGreaterThanOrEqual(many);
  }
});

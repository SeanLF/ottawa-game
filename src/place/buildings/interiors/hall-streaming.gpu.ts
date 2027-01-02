import * as THREE from "three";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { drain, lifts, me, uni } from "../../../base/core/runtime-globals.ts";
import { preparesRoomsWith } from "../../../base/drawing/room-shaders.ts";
import { begin } from "../../rendering/index.ts";
import { banks } from "../../street/sitting/seat-registry.ts";
import { type Blueprint, placed } from "./blueprint.ts";
import type { Street } from "./forecourt.ts";
import { type Buildings, buildings } from "./hall-streaming.ts";
import { HALLS } from "./halls.ts";
import type { Inside } from "./index.ts";

const FRAME = 1 / 60,
  OFF = 60,
  SETTLES = 90,
  WAITS = { timeout: 40_000, interval: 1 };
vi.mock("./doors.json", async (whole) => {
  const own = await whole<{ default: object }>();
  return { ...own, default: { ...own.default, around: 12 } };
});
type Cars = NonNullable<ReturnType<Street["cars"]>>;
type Car = Parameters<Cars["park"]>[0];
const parked = new Set<Car>(),
  cars: Cars = Object.assign(Object.create(null), {
    ready: () => true,
    park: (car: Car) => {
      parked.add(car);
      return car;
    },
    unpark: (car: Car) => {
      parked.delete(car);
    },
  }),
  steps = { mall: 0, aged: 0 },
  mall: Inside = Object.assign(Object.create(null), {
    outline: [],
    walk: {},
    stands: () => {},
    holds: () => false,
    step: () => {
      steps.mall += 1;
    },
    ages: () => {
      steps.aged += 1;
    },
  });
const picture = begin(document.createElement("canvas")),
  built = picture.then(
    ({ renderer, drop }): Buildings =>
      buildings({
        outdoors: new THREE.Scene(),
        renderer,
        dropScene: drop,
        camera: new THREE.PerspectiveCamera(),
        mall: () => mall,
        centred: () => null,
        past: () => false,
        stand: () => {},
        blocks: () => new Map(),
        height: () => hotel.street,
        frees: () => () => {},
        cars: () => cars,
        puts: () => false,
      }),
  );
beforeAll(async () => {
  lifts((await picture).renderer);
  preparesRoomsWith(() => Promise.resolve());
});
afterAll(async () => {
  await (await picture).real.dispose();
});
beforeEach(() => {
  performance.clearMarks();
});
const of = (id: string): Blueprint => HALLS.find((h) => h.id === id) as Blueprint,
  hotel = of("chateau"),
  stepping = (all: Buildings) => (): void => {
    uni.uT.value += FRAME;
    all.step(FRAME, hotel.street, 0, []);
    drain(1, Infinity);
  },
  entering =
    (all: Buildings) =>
    (h: Blueprint, spot: readonly [number, number]): void => {
      const [x, y] = placed(h).page(spot),
        { level } = h.levels[0];
      all.admit({ hall: h.id, level, x, y, z: h.street } as Parameters<Buildings["admit"]>[0]);
    },
  seats = (): number => [...banks.values()].flatMap((b) => [...b.near(me.x, me.y)]).length,
  left = (): number => performance.getEntriesByName(`hall ${hotel.id} left`).length;

test("while a new copy of the hotel stands in for the old one there is one parked car, and the seats of the new one are there", async () => {
  const all = await built,
    [step, goesIn] = [stepping(all), entering(all)];
  goesIn(hotel, [0, 10]);
  for (let k = 0; k < SETTLES; k += 1) step();
  const before = seats();
  expect(before).toBeGreaterThan(0);
  expect(parked.size).toBe(1);
  const [x, y] = placed(hotel).page([0, -OFF]);
  Object.assign(me, { x, y, indoors: null });
  let most = 0;
  await expect
    .poll(() => {
      step();
      most = Math.max(most, parked.size);
      return left();
    }, WAITS)
    .toBe(1);
  for (let k = 0; k < SETTLES; k += 1) step();
  expect.soft(most).toBe(1);
  expect.soft(parked.size).toBe(1);
  goesIn(hotel, [0, 10]);
  step();
  expect.soft(seats()).toBe(before);
}, 90_000);

test("a hall he left is let go while he is in another one, and the mall counts on too", async () => {
  const all = await built,
    [step, goesIn] = [stepping(all), entering(all)];
  goesIn(hotel, [0, 10]);
  for (let k = 0; k < SETTLES; k += 1) step();
  goesIn(of("senate"), [0, 10]);
  Object.assign(steps, { mall: 0, aged: 0 });
  await expect
    .poll(() => {
      step();
      return left();
    }, WAITS)
    .toBe(1);
  expect(steps.mall).toBe(0);
  expect(steps.aged).toBeGreaterThan(0);
}, 90_000);

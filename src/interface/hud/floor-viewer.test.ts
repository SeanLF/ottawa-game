import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { bent } from "../../base/core/geo-projection.ts";
import type { Plan } from "../../place/buildings/interiors/plan.ts";
import { spotOf } from "./corner/map-coordinates.ts";
import { lens } from "./corner/map-view.ts";

const FRAME = {
    lng: -75.69670088033003,
    lat: 45.42066617590261,
    toLngLat: [1.2780848801696721e-5, -1.107282457439851e-7, 7.724437263334494e-8, 9.000589042152284e-6],
    toLocal: [78236.2477408636, 962.4883910782461, -671.4349300504049, 111095.57924543959],
  } satisfies Parameters<typeof bent>[0],
  STUBS: [RegExp, string][] = [
    [
      /core\/map-frame\.ts$/,
      `import { bent } from "${new URL("../../base/core/geo-projection.ts", import.meta.url)}"; export const { toLngLat, toLocal } = bent(${JSON.stringify(FRAME)});`,
    ],
    [
      /core\/ui-store\.ts$/,
      "const kept = {}; export const see = (k) => kept[k]; export const show = (k, v) => { kept[k] = v; };",
    ],
  ],
  { toLngLat } = bent(FRAME),
  hooks = registerHooks({
    resolve: (specifier, context, next) => {
      const stub = STUBS.find(([name]) => name.test(specifier));
      if (stub)
        return { url: `data:text/javascript,${encodeURIComponent(stub[1])}`, format: "module", shortCircuit: true };
      return next(specifier, context);
    },
  }),
  { storeys } = await import("./floor-viewer.ts"),
  { show } = await import("../../base/core/ui-store.ts");
hooks.deregister();
const ring: [number, number][] = [
    [-40, -40],
    [40, -40],
    [40, 40],
    [-40, 40],
  ],
  story = (level: number) => ({
    level,
    floor: level * 5,
    ceiling: level * 5 + 4,
    plates: [{ outer: ring, holes: [] }],
    over: [],
    holes: [],
    walls: [],
    rails: [],
    rooms: [],
    ways: [],
  }),
  mall: Plan = {
    name: "Mall",
    half: 1,
    doors: [],
    ramps: [],
    stories: [story(0), story(1)],
    outline: [ring],
    look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  };
const scene = () => {
  let now = 0;
  const me: { x: number; y: number; indoors?: number | null } = { x: 0, y: 0, indoors: null },
    drawn: (number | null)[] = [],
    map = lens({ ...spotOf(...toLngLat(0, 0)), zoom: 15.5, wide: 124, high: 104 }, () => now),
    world = { me, house: () => null, mall: () => ({ plan: mall }) },
    parts = {
      map,
      world,
      mark: { setOpacity: () => {} },
      goes: () => {},
      sheet: { lay: () => {}, draw: (level: number | null) => void drawn.push(level) },
    },
    run = (rooms: ReturnType<typeof storeys>, seconds: number): void => {
      for (let t = 0; t < seconds; t += 0.1) {
        now += 100;
        map.tick();
        rooms.step(0.1, true);
      }
    };
  show("map", "small");
  show("floor", null);
  return { me, map, drawn, parts, run };
};
test("inside, the map comes close to his floor, follows him upstairs, and goes back to its zoom outside", () => {
  const { me, map, drawn, parts, run } = scene(),
    rooms = storeys(parts);
  run(rooms, 1);
  assert.equal(rooms.open(), false);
  me.indoors = 0;
  run(rooms, 2);
  assert.ok(Math.abs(map.getZoom() - 18) < 1e-6);
  me.indoors = 1;
  run(rooms, 1);
  assert.equal(rooms.level(), 1);
  me.indoors = null;
  run(rooms, 4);
  assert.ok(Math.abs(map.getZoom() - 15.5) < 1e-6);
  assert.deepEqual(
    drawn.filter((level, k) => level !== drawn[k - 1]),
    [0, 1, null],
  );
});
test("a floor he chose on one map is still chosen on the other, and the zoom outside is kept", () => {
  const { me, map, parts, run } = scene(),
    rooms = storeys(parts);
  run(rooms, 1);
  me.indoors = 0;
  run(rooms, 2);
  show("floor", 1);
  run(rooms, 1);
  assert.equal(rooms.level(), 1);
  const seen = {
      center: toLngLat(0, 0),
      zoom: map.getZoom(),
      mode: "follow",
      near: rooms.near(),
      before: rooms.before(),
    } as const,
    other = storeys({ ...parts, from: { ...seen, center: [...seen.center] } });
  run(other, 1);
  assert.equal(other.level(), 1);
  rooms.resume({ ...seen, center: [...seen.center] });
  run(rooms, 1);
  assert.equal(rooms.level(), 1);
  me.indoors = null;
  run(rooms, 4);
  assert.ok(Math.abs(map.getZoom() - 15.5) < 1e-6);
});

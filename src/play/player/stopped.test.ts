import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { boxClearances } from "../../base/core/solid-volume.ts";
import { away, RIDES, rideRows } from "../../checks/ride-rows.ts";
import type { Box } from "../../life/public-transport/bus-sightlines.ts";
import type { Section } from "../../life/public-transport/coach.ts";
import { coachBox } from "../../life/public-transport/coach-collider.ts";
import kinds from "../../life/public-transport/kinds.json" with { type: "json" };
import traffic from "../../life/traffic/traffic.json" with { type: "json" };
import { everyVehicle, type Hull } from "../games/shared/vehicle-list.ts";
import { againstBoxes } from "./box-contact.ts";
import { ON_FOOT } from "./hull.ts";
import { nearbyScene } from "./nearby.ts";
import rides from "./rides.json" with { type: "json" };

const FRAMES = [0.016, 0.033, 0.13],
  HEADINGS = [0, 0.8],
  DRIVES = 8,
  WALKS = rides.walk.cruise,
  ME = 0.35,
  HIGH = 1.7;

interface Outline {
  front: number;
  rear: number;
  wide: number;
}
type Made = Outline & { x: number; y: number; z: number; dx: number; dy: number; v: number; tall: number };
type Kind = [name: string, list: (one: Made) => Hull[]];

const walls = {
  shared: () => [],
  deckCount: () => 0,
  past: () => false,
  rails: () => [],
  street: () => [],
  details: () => [],
  outer: () => undefined,
};
const meets = (list: () => Hull[], one: Made) => {
  const scene = nearbyScene(walls, {
    posts: () => [],
    foots: () => null,
    rides: () => list() as (Hull & { tall: number })[],
    people: () => [],
    mounted: () => false,
  });
  return (me: { x: number; y: number }, face: number, dt: number) => {
    const near = scene.gather(
      { ...me, lift: 0 },
      { vx: 0, vy: 0 },
      { room: null, roofed: false, eye: one.z, hop: 0, bodyHeight: HIGH },
      dt,
    );
    return againstBoxes(me, { face }, { boxes: near.boxes, hull: () => ON_FOOT, yields: () => 1 }).met;
  };
};
const passed = ([, list]: Kind, outline: Outline & { tall: number }, v: number, dt: number): string[] => {
  const wrong: string[] = [],
    half = outline.wide / 2,
    long = outline.front - outline.rear,
    alongside = v ? [outline.front - 0.1] : [outline.front - 0.2, outline.front - long / 2, outline.rear + 0.2],
    ways = [
      ...alongside.flatMap((a) => [1, -1].map((side) => ({ a, s: side * (half + ME + 0.05), da: 0, ds: -side }))),
      { a: outline.front + ME + 0.1, s: 0.1, da: -1, ds: 0 },
      ...(v ? [] : [{ a: outline.rear - ME - 0.1, s: 0.1, da: 1, ds: 0 }]),
    ];
  for (const heading of HEADINGS)
    for (const way of ways) {
      const dx = Math.cos(heading),
        dy = Math.sin(heading),
        one: Made = { ...outline, x: 100, y: 200, z: 70, dx, dy, v },
        me = { x: one.x + dx * way.a - dy * way.s, y: one.y + dy * way.a + dx * way.s },
        face = Math.atan2(dy * way.da + dx * way.ds, dx * way.da - dy * way.ds),
        touch = meets(() => list(one), one);
      let met = false,
        through = false;
      for (let t = 0; t < 2; t += dt) {
        one.x += dx * v * dt;
        one.y += dy * v * dt;
        me.x += Math.cos(face) * WALKS * dt;
        me.y += Math.sin(face) * WALKS * dt;
        met = touch(me, face, dt) !== null || met;
        const a = (me.x - one.x) * dx + (me.y - one.y) * dy,
          s = (me.y - one.y) * dx - (me.x - one.x) * dy,
          within = a > one.rear && a < one.front,
          abreast = Math.abs(s) < half;
        through ||= boxClearances(one, me.x, me.y, ME - 1e-6) !== null;
        if (way.ds) through ||= within && Math.sign(s) !== Math.sign(way.s);
        else through ||= abreast && (way.da < 0 ? a < one.front : a > one.rear);
        if (way.ds ? !within : !abreast) break;
      }
      if (!met || through)
        wrong.push(`${way.ds ? "side" : way.da < 0 ? "front" : "rear"} ${way.a.toFixed(1)} heading ${heading}`);
    }
  return wrong;
};
const check = (kind: Kind, outline: Outline & { tall: number }): string[] =>
  FRAMES.flatMap((dt) =>
    [0, DRIVES].flatMap((v) =>
      passed(kind, outline, v, dt).map((how) => `${kind[0]} at ${v} m/s, ${dt * 1000} ms: ${how}`),
    ),
  );

const coach = (name: string, fleet: "bus" | "train"): Kind => {
  const parts = new WeakMap<Made, Box>();
  return [
    name,
    (one) => {
      const part = coachBox(parts.get(one), fleet, { ...one });
      parts.set(one, part);
      return everyVehicle({ buses: [part] });
    },
  ];
};

test("a coach part that stays from one frame to the next keeps its height and its name", () => {
  const made = { x: 0, y: 0, z: 0, dx: 1, dy: 0, front: 2.6, rear: -9.65, wide: 2.55, tall: 3.3, v: 0 },
    first = coachBox(undefined, "bus", made),
    next = coachBox(first, "bus", { ...made, x: 1 });
  assert.equal(next, first);
  assert.deepEqual([next.x, next.model, next.tall], [1, "bus", 3.3]);
});
test("a walker is stopped by a bus as the timetable makes it", () => {
  const { front, long, wide } = kinds.bus;
  assert.deepEqual(check(coach("bus", "bus"), { front, rear: front - long, wide, tall: 3.3 }), []);
});
test("a walker is stopped by every section of every coach", { skip: away }, () => {
  const sections = JSON.parse(readFileSync(new URL("transit.json", RIDES), "utf8")) as Section[],
    wrong = [...kinds.bus.sections, ...kinds.bendy.sections, ...kinds.train.parts.map(([id]) => String(id))].flatMap(
      (id) => {
        const section = sections.find((s) => s.id === id);
        assert.ok(section, id);
        const rail = id.startsWith("rail");
        return check(coach(id, rail ? "train" : "bus"), {
          ...section,
          wide: rail ? kinds.train.wide : kinds.bus.wide,
          tall: 3.3,
        });
      },
    );
  assert.deepEqual(wrong, []);
});
test("a walker is stopped by every kind on the road, driving, parked or clearing snow", { skip: away }, () => {
  const rows = rideRows().filter((row) => row.wide !== undefined && row.tall !== undefined),
    known = new Set(rows.map((row) => row.id)),
    named = Object.values(traffic).flatMap((fleet) => Object.keys("kinds" in fleet ? fleet.kinds : {}));
  assert.deepEqual(
    named.filter((id) => !known.has(id)),
    [],
  );
  const wrong = rows.flatMap((row) => {
    const parked = new WeakMap<Made, Parameters<typeof everyVehicle>[0]>(),
      yard = { list: [row] };
    const paths: Kind[] = [
      [`${row.id} driving`, (one) => everyVehicle({ rides: [one] })],
      [`${row.id} winter machine`, (one) => everyVehicle({ machines: [one] })],
      [
        `${row.id} parked`,
        (one) => {
          const fleet = parked.get(one) ?? { parked: [{ ...one, face: Math.atan2(one.dy, one.dx), kind: 0, yard }] };
          parked.set(one, fleet);
          return everyVehicle(fleet);
        },
      ],
    ];
    const outline = { front: row.front, rear: row.rear, wide: row.wide, tall: row.tall };
    return paths.flatMap((path) =>
      path[0].endsWith("parked")
        ? FRAMES.flatMap((dt) => passed(path, outline, 0, dt).map((how) => `${path[0]}, ${dt * 1000} ms: ${how}`))
        : check(path, outline),
    );
  });
  assert.deepEqual(wrong, []);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { ROOMS } from "../../place/buildings/interiors/rooms.ts";
import type { World } from "../browser-page/hud-mount.tsx";
import type { Plan } from "./places.ts";

Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
const { travel } = await import("./travel.ts");
const ROOM = { x: 50, y: 20, level: 1 },
  DOOR = { x: 50, y: -6 };
const scene = () => {
  const me = { x: 500, y: -300, look: 0, tilt: 0, lift: 0, dream: 0, indoors: null as number | null },
    said: string[] = [];
  let trip: { x: number; y: number } | null = null,
    busy = false,
    built = true,
    ready = true,
    other = false;
  const world = {
    me,
    there: () => built,
    speed: () => 0,
    tour: () => trip,
    mall: () =>
      built
        ? {
            plan: null,
            ready: () => ready,
            nearest: () => ({ door: { out: [0, -1] } }),
            outside: () => [DOOR.x, DOOR.y],
          }
        : null,
    house: () => (me.indoors === null ? null : { plan: other ? {} : null }),
    go: (x: number, y: number) => {
      said.push(`go ${x},${y}`);
      if (!busy) trip = { x, y };
    },
    arrive: ({ hall, level }: { hall: string; level: number }) => {
      said.push(`arrive ${hall} ${level}`);
    },
    enter: (x: number, y: number, level: number) => {
      said.push(`enter ${x},${y},${level}`);
      if (!busy) trip = { x, y };
    },
  } as unknown as World;
  const plan: Plan = { spot: () => ({ x: 48, y: 5 }), needs: [ROOM], inside: true, room: () => (built ? ROOM : null) },
    hands = travel(world);
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) hands.step(0.1);
  };
  return {
    me,
    said,
    plan,
    hands,
    wait,
    arrive: (indoors: number | null = null) => {
      if (trip) Object.assign(me, trip, { indoors });
      trip = null;
    },
    stop: (x: number, y: number) => {
      Object.assign(me, { x, y });
      trip = null;
    },
    turn: (x: number, y: number) => {
      trip = { x, y };
    },
    set: (now: { busy?: boolean; built?: boolean; ready?: boolean; other?: boolean }) => {
      ready = now.ready ?? ready;
      other = now.other ?? other;
      busy = now.busy ?? busy;
      built = now.built ?? built;
    },
  };
};
test("from far away he goes to the open ground before the door, then through it, then to the room", () => {
  const s = scene();
  s.hands.to(s.plan);
  s.wait(0.2);
  s.arrive();
  s.wait(1);
  s.arrive(0);
  s.wait(1);
  assert.deepEqual(s.said, ["go 50,-6", "enter 50,20,1", "enter 50,20,1"]);
});
test("somebody who is inside already goes straight to the room", () => {
  const s = scene();
  s.me.indoors = 0;
  s.hands.to(s.plan);
  s.wait(0.2);
  s.arrive(1);
  s.wait(3);
  assert.deepEqual(s.said, ["enter 50,20,1"]);
});
test("from another house he goes out to the street before the shopping centre first", () => {
  const s = scene();
  s.set({ other: true });
  Object.assign(s.me, { x: 45, y: -10, indoors: 0 });
  s.hands.to(s.plan);
  s.wait(0.2);
  s.arrive();
  s.set({ other: false });
  s.wait(1);
  s.arrive(0);
  s.wait(1);
  assert.deepEqual(s.said, ["go 50,-6", "enter 50,20,1", "enter 50,20,1"]);
});
test("when he stops on the way or clicks somewhere else, nothing pulls him back", () => {
  const stopped = scene(),
    turned = scene();
  stopped.hands.to(stopped.plan);
  stopped.wait(0.2);
  stopped.stop(300, -200);
  stopped.wait(8);
  turned.hands.to(turned.plan);
  turned.wait(0.2);
  turned.turn(400, -250);
  turned.wait(0.2);
  turned.arrive();
  turned.wait(8);
  assert.deepEqual([stopped.said, turned.said], [["go 50,-6"], ["go 50,-6"]]);
});
test("a trip that the page could not begin at once is begun a little later", () => {
  const s = scene();
  s.set({ busy: true });
  s.hands.to(s.plan);
  s.wait(1);
  s.set({ busy: false });
  s.wait(1);
  assert.deepEqual([s.said[0], s.said.length > 1, s.said.at(-1)], ["go 50,-6", true, "go 50,-6"]);
  s.arrive();
  s.wait(1);
  assert.equal(s.said.at(-1), "enter 50,20,1");
});
test("he waits before the door until the halls can be shown, but not for ever", () => {
  const s = scene(),
    slow = scene();
  for (const one of [s, slow]) {
    one.set({ ready: false });
    one.hands.to(one.plan);
    one.wait(0.2);
    one.arrive();
    one.wait(3);
  }
  assert.deepEqual(s.said, ["go 50,-6"]);
  s.set({ ready: true });
  s.wait(1);
  slow.wait(5);
  assert.deepEqual([s.said.at(-1), slow.said.at(-1)], ["enter 50,20,1", "enter 50,20,1"]);
});
test("before the building is there he lands outside, and goes in when it has come, even if he was moved out of a wall", () => {
  const s = scene();
  s.set({ built: false });
  s.hands.to(s.plan);
  s.arrive();
  s.wait(1);
  s.stop(50, -8);
  s.set({ built: true });
  s.wait(0.2);
  assert.deepEqual(s.said, ["go 48,5", "enter 50,20,1"]);
});
test("into a hall he is brought from anywhere, and walks only where he could walk himself", () => {
  const s = scene(),
    named = (name: string) => {
      const stand = ROOMS.find((r) => r.name === name);
      assert.ok(stand);
      return { spot: () => stand, needs: [], stand };
    },
    deck = named("Observation Deck"),
    honour = named("Hall of Honour");
  const inside = (indoors: number | null, name: string) => {
    const said: string[] = [],
      hands = travel({
        me: { x: 0, y: 0, look: 0, tilt: 0, lift: 0, dream: 0, indoors },
        house: () => (indoors === null ? null : { plan: { name } }),
        enter: (_x: number, _y: number, level: number) => {
          said.push(`enter ${level}`);
        },
        arrive: ({ level }: { level: number }) => {
          said.push(`arrive ${level}`);
        },
      } as unknown as World);
    return { said, hands };
  };
  s.hands.to(deck);
  assert.deepEqual(s.said, ["arrive centre 2"]);
  const lobby = inside(1, "Centre Block"),
    up = inside(2, "Centre Block"),
    away = inside(1, "West Block");
  for (const { hands } of [lobby, up, away]) {
    hands.to(honour);
    hands.to(deck);
  }
  assert.deepEqual(
    [lobby.said, up.said, away.said],
    [
      ["enter 1", "arrive 2"],
      ["arrive 1", "enter 2"],
      ["arrive 1", "arrive 2"],
    ],
  );
});

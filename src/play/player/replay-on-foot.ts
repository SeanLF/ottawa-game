import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { chute } from "../../place/sport/ice-cross/track-lane.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { glass } from "../drinking/drink-state.ts";
import { SOBER } from "../drinking/rules.ts";
import { icy } from "./glide.ts";
import { powers } from "./powers.ts";
import type { Plot } from "./replay-land.ts";
import { hall } from "./replay-mall.ts";
import { cityData } from "./replay-page.ts";
import { bail, crouch, held, jump, press, release, type Scene, set } from "./replay-script.ts";
import { small } from "./shrink-state.ts";

const AT = { x: 1500, y: 1500 };
const yard: Plot = {
  level: 60,
  ground: (x: number) =>
    x < 1505 ? 60 : x < 1505.5 ? 60.15 : x < 1512 ? 60.3 : x < 1522 ? 60.3 + (x - 1512) * 0.5 : 65.3,
  solid: (x: number, y: number) => x > 1490 && x < 1492 && y > 1490 && y < 1510,
  tall: (x: number, y: number) => (x > 1490 && x < 1492 && y > 1490 && y < 1510 ? 3 : 0),
  walls: [[1492, 1490, 1492, 1510]],
  posts: [{ x: 1500, y: 1506, r: 0.4, tall: 3 }],
};
const roof = { level: 60, tall: (x: number, y: number) => (x > 1490 && x < 1503 && y > 1490 && y < 1510 ? 14 : 0) };
const pond = {
  level: 60,
  ground: (x: number) => (x < 1505 ? 60 : 57),
  water: (x: number) => (x < 1505 ? null : 59.4),
};
const seat = { x: 1502, y: 1501, z: 60.5, face: 1.5, looks: 0.2 };

const aboard = (rings: () => void) => ({
  goes: () => {},
  gone: false,
  says: "bus",
  stands: false,
  step: { x: 1503, y: 1502 },
  mid: { x: 1504, y: 1502 },
  side: 1 as const,
  floor: 60.4,
  road: 60,
  dx: 1,
  dy: 0,
  v: 0,
  open: true as boolean,
  rings,
  wish: 0,
  steer: 0,
});

export const ON_FOOT_SCENES: readonly Scene[] = [
  {
    name: "walking, running, turning, kerb, slope and wall",
    seconds: 22,
    at: AT,
    plot: yard,
    acts: [
      ...held("KeyW", 0.2, 3),
      ...held("ShiftLeft", 1, 3),
      ...held("KeyD", 3, 4),
      ...held("KeyA", 4, 5),
      ...held("ArrowUp", 4, 4.5),
      ...held("ArrowDown", 5, 5.5),
      [5, ({ walker }) => walker.turn(0)],
      ...held("KeyW", 5.5, 10),
      ...held("ShiftLeft", 7, 10),
      [8, jump],
      [10, ({ walker }) => walker.turn(Math.PI)],
      ...held("KeyW", 10.2, 16),
      ...held("ShiftLeft", 12, 16),
      ...held("ArrowLeft", 16, 17),
      ...held("KeyS", 17, 19),
      [19, set({ camera: "shoulder" })],
      ...held("ArrowRight", 19, 20),
      ...held("KeyW", 20, 22),
      [20, ({ walker }) => walker.closer(3)],
      [21, ({ walker }) => walker.closer(-6)],
    ],
  },
  {
    name: "jumping, crouching, sliding and lying down",
    seconds: 20,
    at: AT,
    plot: { level: 60 },
    acts: [
      [0.5, jump],
      ...held("KeyW", 1, 4),
      [2, jump],
      [4, crouch],
      [4.1, release("KeyC")],
      ...held("KeyW", 4.5, 6),
      [6, crouch],
      [6.1, release("KeyC")],
      ...held("KeyW", 6.5, 9),
      ...held("ShiftLeft", 6.5, 9),
      [8, crouch],
      [8.1, release("KeyC")],
      [9.5, jump],
      [10, crouch],
      [12, release("KeyC")],
      ...held("KeyW", 12.5, 14),
      [14, jump],
      [15, crouch],
      [16, release("KeyC")],
      [17, jump],
      [18, ({ walker, note }) => note("stands", walker.stands())],
    ],
  },
  {
    name: "off a roof, hurt, and back up by a tap on it",
    seconds: 14,
    at: { x: 1500, y: 1500 },
    plot: roof,
    acts: [
      [
        0,
        () => {
          me.lift = 14;
        },
      ],
      ...held("KeyW", 0.5, 2.5),
      [
        4,
        ({ walker }) => {
          walker.visit({ x: 1497, y: 1500, z: 74, kind: "roof", normal: [0, 1, 0], far: 10 });
        },
      ],
      [8, ({ walker }) => walker.visit({ x: 1510, y: 1500, z: 60, kind: "ground", normal: [0, 1, 0], far: 10 })],
      [11, ({ walker }) => walker.visit({ x: 1503, y: 1500, z: 62, kind: "wall", normal: [1, 0, 0], far: 10 })],
    ],
  },
  {
    name: "the real stairs, up and down",
    seconds: 22,
    at: { x: -409.5, y: 297.4 },
    look: Math.atan2(295.23 - 297.22, -402.21 + 408.92),
    plot: { level: 66.45, ground: (x) => (x < -390 ? 66.45 : 82.4) },
    acts: [
      ...held("KeyW", 0.2, 9),
      [9, ({ walker }) => walker.turn(Math.PI - 0.29)],
      ...held("KeyW", 9.5, 14),
      ...held("ShiftLeft", 11, 14),
      ...held("KeyA", 14, 15),
      ...held("KeyW", 15, 18),
      [16, jump],
    ],
  },
  {
    name: "a real bridge and over its side",
    seconds: 16,
    at: { x: 528.47, y: 189.4 },
    look: Math.atan2(1.45, 2.55),
    plot: { level: 55, water: () => 55.5 },
    acts: [
      [
        0,
        ({ walker }) => {
          walker.stand(72.2);
        },
      ],
      ...held("KeyW", 0.5, 3),
      [3, ({ walker }) => walker.turn(2.1)],
      ...held("KeyW", 3.5, 8),
      [5, jump],
    ],
  },
  {
    name: "a real passage under the street",
    seconds: 14,
    at: { x: 1069, y: -23.6 },
    look: 0.7,
    plot: { level: 66.1 },
    acts: [...held("KeyW", 0.2, 7), ...held("ShiftLeft", 2, 7), [4, jump], [8, jump], ...held("KeyS", 9, 12)],
  },
  {
    name: "swimming, out again, and a ride into the river",
    seconds: 34,
    at: AT,
    plot: pond,
    acts: [
      ...held("KeyW", 0.2, 8),
      [4, jump],
      ...held("ArrowLeft", 8, 9),
      [9, ({ walker }) => walker.turn(Math.PI)],
      ...held("KeyW", 9.2, 14),
      [14, ({ walker }) => walker.turn(0)],
      [14, set({ ride: "bike" })],
      ...held("KeyW", 14.2, 18),
      [
        18,
        () => {
          world.set({ ride: "walk" });
          me.x = 1512;
          me.lift = 8;
        },
      ],
      [
        22,
        ({ walker }) => {
          walker.put(1512, 1500, { then: () => {} });
          world.set({ ride: "bike" });
        },
      ],
      [28, ({ walker, note }) => note("drowned", walker.drowned(1512, 1500))],
    ],
  },
  {
    name: "into a building, about it and out",
    seconds: 30,
    at: { x: 1496, y: 1500 },
    plot: { level: 60 },
    acts: [
      [
        0,
        ({ others }) => {
          others.mall = hall(1502, 1500);
        },
      ],
      [1, ({ walker }) => walker.visit({ x: 1502, y: 1500, z: 61, kind: "wall", normal: [-1, 0, 0], far: 6 })],
      [
        6,
        () => {
          me.indoors = 0;
        },
      ],
      ...held("KeyW", 6.5, 9),
      [7, jump],
      ...held("KeyA", 9, 11),
      [11, ({ walker }) => walker.visit({ x: 1509, y: 1500, z: 60, kind: "ground", normal: [0, 1, 0], far: 6 })],
      [14, ({ walker }) => walker.visit({ x: 1514, y: 1500, z: 61, kind: "wall", normal: [-1, 0, 0], far: 6 })],
      [17, ({ walker }) => walker.enter(1505, 1500, 1)],
      [20, ({ walker }) => walker.leave(1480, 1500, true, { face: 1 })],
      [
        21,
        () => {
          me.indoors = null;
        },
      ],
      [25, ({ walker }) => walker.enter(1505, 1500, 0)],
      [29, ({ walker }) => walker.leave(1480, 1500, false)],
    ],
  },
  {
    name: "far places: a flight, a run along the real streets and a cut",
    seconds: 40,
    at: { x: -152, y: 333 },
    plot: { level: 66 },
    walks: cityData<number[][]>("walks"),
    settings: { camera: "shoulder" },
    acts: [
      [0.5, ({ walker }) => walker.go(-100, 300)],
      [5, ({ walker }) => walker.go(300, 50, true, { face: 1, then: () => {} })],
      [6, ({ walker }) => walker.go(310, 55)],
      [16, ({ walker }) => walker.go(-152, 333, false, { lift: 20 })],
      [17, press("KeyW")],
      [17.2, release("KeyW")],
      [24, ({ walker }) => walker.go(-600, 600)],
      [26, press("KeyW")],
      [26.5, release("KeyW")],
      [28, ({ walker }) => walker.put(1500, 1500, { face: 2, lift: 3 })],
      [32, ({ walker }) => walker.go(1505, 1505, true, { seen: true })],
    ],
  },
  {
    name: "shoved, thrown, bound, and getting up",
    seconds: 30,
    at: AT,
    plot: yard,
    acts: [
      [0.5, ({ walker, note }) => note("pushed on foot", walker.pushed(3, 0, 1))],
      [1, ({ walker, note }) => note("throws", walker.throws(3, 1, 4))],
      [1.5, ({ walker, note }) => note("again", walker.throws(1, 1, 1))],
      [2, ({ walker }) => walker.throws(0, 0, 0, 1.5)],
      [6, ({ walker }) => walker.rises()],
      [9, ({ walker, note }) => note("thrown out", walker.thrownOut(-4, 2, 12))],
      [15, ({ walker }) => walker.throws(0, 0, 0, Number.POSITIVE_INFINITY)],
      [17, ({ walker }) => walker.rises()],
      [
        21,
        ({ walker }) => {
          walker.binds(true);
        },
      ],
      ...held("KeyW", 21, 23),
      [23, ({ walker }) => walker.binds(false)],
      [
        25,
        ({ others }) => {
          others.people = [{ x: 1501, y: 1500, z: 60 }];
        },
      ],
      [25.5, ({ walker, note }) => note("rams", walker.rams(0.2, 2, -1))],
      ...held("KeyW", 26, 29),
    ],
  },
  {
    name: "sitting on a bench and riding a bus seat",
    seconds: 26,
    at: AT,
    plot: { level: 60 },
    acts: [
      [0.5, ({ walker, note }) => note("sits", walker.sit(seat))],
      ...held("ArrowLeft", 2, 3),
      [4, jump],
      [6, ({ walker, note }) => note("sits", walker.sit(seat))],
      ...held("KeyW", 8, 9.5),
      [
        11,
        ({ walker, note }) => {
          offered.within = true;
          note("sits", walker.sit({ ...seat, on: aboard(() => note("rang", 1)) }));
          note("aboard", walker.aboard()?.says);
        },
      ],
      ...held("KeyD", 13, 15),
      [16, jump],
      [17, ({ walker, note }) => note("gets off", walker.getsOff())],
      [18, ({ walker }) => walker.sit(null)],
      [
        22,
        ({ walker }) => {
          walker.sit(seat);
          walker.binds(false);
        },
      ],
    ],
  },
  {
    name: "photo mode",
    seconds: 16,
    at: AT,
    plot: { level: 60 },
    acts: [
      ...held("KeyW", 0.2, 1),
      [1, set({ camera: "photo" })],
      ...held("KeyW", 2, 6),
      ...held("ShiftLeft", 4, 6),
      ...held("Space", 5, 6),
      ...held("KeyC", 6, 8),
      ...held("ArrowLeft", 7, 8),
      [8, ({ walker }) => walker.closer(0.5)],
      [9, ({ walker }) => walker.zoom(0.5)],
      [10, jump],
      [11, set({ camera: "eyes" })],
      ...held("KeyW", 12, 13),
    ],
  },
  {
    name: "snow, ice, a slope of ice and a track",
    seconds: 24,
    at: AT,
    plot: { level: 60, ice: (x) => (x > 1503 ? 60 : null) },
    snow: 1,
    acts: [
      [
        0,
        () => {
          uni.uWet.value = 0.5;
          uni.uIce.value = 1;
        },
      ],
      ...held("KeyW", 0.2, 5),
      ...held("ShiftLeft", 0.2, 5),
      [
        3,
        () => {
          icy.at = (x) => (x > 1505 && x < 1540 ? { way: 0.1, steep: 0.3, rough: 0.05, mid: 1 } : null);
        },
      ],
      ...held("KeyD", 5, 6),
      [9, set({ camera: "shoulder" })],
      [
        12,
        () => {
          icy.at = () => null;
          chute.lane = (x) => (x > 1500 ? { hold: (hx: number) => [hx, 1500], floor: () => 59 } : null);
          chute.skates = (m) => {
            m.vx = 5;
            m.face += 0.01;
            return 0.2;
          };
        },
      ],
      ...held("KeyW", 13, 15),
      [16, set({ ride: "skates" })],
      ...held("KeyW", 17, 19),
      [
        20,
        ({ walker }) => {
          world.set({ ride: "walk" });
          chute.lane = () => null;
          walker.stand(null);
        },
      ],
    ],
  },
  {
    name: "drunk on foot and on a bike",
    seconds: 14,
    at: AT,
    plot: { level: 60 },
    acts: [
      [0, () => glass.set({ ...SOBER, had: 8 })],
      ...held("KeyW", 0.5, 6),
      [7, set({ ride: "bike" })],
      ...held("KeyW", 7.5, 12),
      ...held("KeyD", 9, 10),
    ],
  },
  {
    name: "a child is hurt and sits down",
    seconds: 14,
    at: AT,
    plot: roof,
    settings: { who: { ...world.get().who, age: "child" } },
    acts: [
      [
        0,
        () => {
          me.lift = 14;
        },
      ],
      ...held("KeyW", 0.5, 3),
      [6, ({ walker, note }) => note("throws", walker.throws(2, 0, 2))],
      [10, ({ walker, note }) => note("bail", walker.bail())],
    ],
  },
  {
    name: "a toddler: through a wall, sneezes, giggles and is led",
    seconds: 32,
    at: { x: 1495, y: 1500 },
    look: Math.PI,
    plot: yard,
    settings: { who: { ...world.get().who, age: "toddler" } },
    acts: [
      ...held("KeyW", 0.2, 5),
      ...held("ShiftLeft", 0.2, 5),
      [
        6,
        () => {
          powers.sneeze = 0;
        },
      ],
      [12, jump],
      ...held("Space", 13, 18),
      ...held("KeyW", 15, 20),
      [
        22,
        () => {
          small.led = { face: 1, pace: 1 };
        },
      ],
      [
        24,
        () => {
          small.led = null;
          small.sat = 0;
        },
      ],
      [27, crouch],
      [28, release("KeyC")],
      [30, bail],
    ],
  },
  {
    name: "a controller: sticks and buttons on foot",
    seconds: 16,
    at: AT,
    plot: yard,
    acts: [
      [0.2, ({ stick }) => stick(0, 1)],
      [2, ({ stick }) => stick(0.5, 1, 0.6, 0.3)],
      [3, ({ stick }) => stick(0, 1)],
      [4, ({ button }) => button(10, 1)],
      [4.2, ({ button }) => button(10, 0)],
      [6, ({ button }) => button(0, 1)],
      [6.05, jump],
      [6.2, ({ button }) => button(0, 0)],
      [8, ({ stick }) => stick(0, 0)],
      [9, ({ button }) => button(7, 1)],
      [11, ({ button }) => button(7, 0)],
      [11, ({ button }) => button(6, 1)],
      [13, ({ button }) => button(6, 0)],
    ],
  },
];

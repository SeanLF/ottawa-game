import { wrap } from "../../base/core/angle-wrap.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { taken, worn } from "./current-vehicle.ts";
import { leaving } from "./dismount-request.ts";
import { rows, type Vehicle, vehicles } from "./move.ts";
import type { Plot } from "./replay-land.ts";
import { type Act, jump, press, release, type Scene, set } from "./replay-script.ts";

const AT = { x: 1500, y: 1500 },
  WALL = 1540;
const plot: Plot = {
  level: 60,
  ground: (x: number) => 60 + (x > 1510 && x < 1520 ? (x - 1510) * 0.1 : x >= 1520 ? 1 : 0),
  solid: (x: number) => x > WALL && x < WALL + 2,
  tall: (x: number) => (x > WALL && x < WALL + 2 ? 3 : 0),
  walls: [[WALL, 1470, WALL, 1530]],
  ice: (_: number, y: number) => (y > 1506 ? 60 : null),
  posts: [{ x: 1512, y: 1494, r: 0.3, tall: 2 }],
};

const drives = (ride: Vehicle): Scene => {
  const needs = rows[ride].needs?.[0];
  return {
    name: `ride: ${ride}`,
    seconds: 9,
    at: AT,
    plot: needs === "ice" ? { ...plot, ice: () => 60 } : plot,
    snow: needs === "snow" || needs === "ice" ? 1 : 0,
    settings: { ride },
    acts: [
      [0.4, press("KeyW")],
      [1, press("KeyG")],
      [1.1, release("KeyG")],
      [1.5, press("ShiftLeft", "KeyD")],
      [2, release("KeyD")],
      [2.2, jump],
      [2.5, press("KeyA")],
      [3, release("KeyA")],
      [
        3.2,
        ({ others }) => {
          others.boxes = [{ x: me.x + 7, y: me.y, z: 60, tall: 2, dx: 1, dy: 0, front: 2, rear: -2, wide: 2 }];
        },
      ],
      [
        4.6,
        ({ others }) => {
          others.boxes = [];
          others.clash = true;
        },
      ],
      [5, press("ArrowRight")],
      [5.2, release("ArrowRight", "KeyW", "ShiftLeft")],
      [5.3, press("KeyS")],
      [7, release("KeyS")],
      [7.2, press("KeyW", "ShiftLeft")],
      [8, set({ ride: "walk" })],
    ],
  };
};
const mounted =
  (ride: Vehicle, model: string, extra: object = {}): Act =>
  () => {
    taken.now = { ride, model, paint: "#8e1f22", ...extra };
  };

const smashes: Scene = {
  name: "a car into a wall at speed, dented, with flat tyres, and out",
  seconds: 14,
  at: AT,
  plot,
  settings: { ride: "car" },
  acts: [
    [0, mounted("car", "sedan")],
    [0.2, press("KeyW", "ShiftLeft")],
    [
      0.3,
      ({ walker }) => {
        walker.turn(0);
      },
    ],
    [5, release("KeyW", "ShiftLeft")],
    [
      6,
      () => {
        worn.flat = true;
        me.x = 1500;
      },
    ],
    [6.2, press("KeyW")],
    [
      8,
      ({ walker, note }) => {
        leaving.brake = "car";
        note("speed", walker.speed());
      },
    ],
    [9, release("KeyW")],
    [
      10,
      ({ walker }) => {
        walker.pushed(4, 3, 2);
        walker.rams(0.5, 8, 1);
      },
    ],
    [11, ({ walker }) => walker.rams(0.9, 0, 0)],
    [12, ({ walker, note }) => note("thrown while driving", walker.throws(3, 0, 2))],
  ],
};

const throwsHim: Scene = {
  name: "a monowheel into a wall at speed",
  seconds: 12,
  at: AT,
  plot: { ...plot, ground: () => 60 },
  settings: { ride: "monowheel", camera: "shoulder" },
  acts: [
    [0.1, ({ walker }) => walker.turn(0)],
    [0.2, press("KeyW", "ShiftLeft")],
    [5, release("KeyW", "ShiftLeft")],
    [8, press("KeyW")],
  ],
};

const bails: Scene = {
  name: "tricks on a board, a bad landing and the board lost",
  seconds: 16,
  at: AT,
  plot: { ...plot, ground: () => 60, solid: () => false, tall: () => 0, walls: [] },
  settings: { ride: "board", camera: "shoulder" },
  acts: [
    [0.2, press("KeyW", "ShiftLeft")],
    [2, jump],
    [2.05, press("ArrowLeft")],
    [2.3, release("ArrowLeft")],
    [3.5, press("ArrowDown")],
    [3.6, jump],
    [4.5, release("ArrowDown")],
    [5, jump],
    [5.05, press("ArrowUp", "ArrowRight")],
    [5.6, release("ArrowUp", "ArrowRight")],
    [6.5, press("Space", "ArrowLeft")],
    [6.6, jump],
    [7.4, release("Space", "ArrowLeft")],
    [8, jump],
    [8.1, press("KeyS", "Space")],
    [9.5, release("KeyS", "Space")],
    [10, release("KeyW", "ShiftLeft")],
  ],
};

const bends: Scene = {
  name: "an articulated bus and a city bus",
  seconds: 12,
  at: AT,
  plot: { ...plot, ground: () => 60 },
  settings: { ride: "articulated", camera: "eyes" },
  acts: [
    [0, mounted("articulated", "bendy", { joint: 0 })],
    [0.1, ({ walker }) => walker.turn(0)],
    [0.2, press("KeyW")],
    [2, press("KeyA")],
    [4, release("KeyA")],
    [
      6,
      () => {
        world.set({ ride: "bus" });
        taken.now = { ride: "bus", model: "citybus-snow", paint: "#8e1f22" };
        me.look = wrap(me.look + Math.PI);
      },
    ],
    [9, press("KeyD")],
    [10, release("KeyD")],
    [11, set({ ride: "walk" })],
  ],
};

const padRide: Scene = {
  name: "a motorcycle on a controller",
  seconds: 12,
  at: AT,
  plot: { ...plot, ground: () => 60 },
  settings: { ride: "motorcycle", camera: "shoulder" },
  acts: [
    [0.1, ({ walker }) => walker.turn(0)],
    [0.2, ({ button }) => button(7, 1)],
    [1, ({ stick }) => stick(0.4, 0.2, 0.5, 0.2)],
    [2, ({ stick }) => stick(-0.4, 0, 0, 0)],
    [
      3,
      ({ button, stick }) => {
        stick(0, 0);
        button(7, 0);
        button(6, 1);
      },
    ],
    [5, ({ button }) => button(6, 0)],
    [5.5, ({ button }) => button(0, 1)],
    [5.6, jump],
    [5.65, ({ button }) => button(0, 0)],
    [6, ({ button }) => button(7, 1)],
    [10, ({ button }) => button(7, 0)],
  ],
};

export const RIDES: readonly Scene[] = [...vehicles.map(drives), smashes, throwsHim, bails, bends, padRide];

import { cheat } from "../../base/core/cheat-code.ts";
import { input } from "../../base/core/controls.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import { sky } from "../flying/balloon-controls.ts";
import type { Plot } from "./replay-land.ts";
import { bail, held, jump, press, release, type Scene, set } from "./replay-script.ts";

const AT = { x: 1500, y: 1500 };
const open = { level: 60 };
const town: Plot = {
  level: 60,
  solid: (x: number) => x > 1600 && x < 1610,
  tall: (x: number) => (x > 1600 && x < 1610 ? 60 : 0),
  walls: [[1600, 1400, 1600, 1600]],
  water: (_: number, y: number) => (y > 1700 ? 60.2 : null),
};

const flies = (fly: "arms" | "broom" | "drone" | "plane" | "balloon"): Scene => ({
  name: `flying: ${fly}`,
  seconds: 20,
  at: AT,
  plot: open,
  settings: { fly, camera: "shoulder" },
  acts: [
    ...held("Space", 0.2, 3),
    ...held("KeyW", 3, 9),
    ...held("ShiftLeft", 5, 8),
    ...held("KeyD", 6, 7),
    ...held("ArrowUp", 7, 7.5),
    ...held("ArrowDown", 8, 8.8),
    ...held("KeyC", 10, 19),
    ...held("KeyW", 12, 14),
  ],
});

const plane = (kind: number): Scene["acts"][number] => [
  0.5,
  () => {
    jets.given(me.look, 300, kind);
    me.lift = 300;
  },
];

const wall: Scene = {
  name: "flying into a wall",
  seconds: 12,
  at: { x: 1570, y: 1500 },
  plot: town,
  acts: [...held("Space", 0.2, 2), ...held("KeyW", 2, 8), ...held("ShiftLeft", 2, 8)],
};

const parachute: Scene = {
  name: "out of a plane and down under a parachute",
  seconds: 40,
  at: AT,
  plot: open,
  settings: { fly: "plane" },
  acts: [
    ...held("Space", 0.2, 9),
    ...held("KeyW", 1, 12),
    [7, bail],
    [13, jump],
    ...held("KeyW", 17, 20),
    ...held("KeyA", 20, 22),
    ...held("KeyS", 24, 26),
    [28, ({ walker, note }) => note("bail", walker.bail())],
  ],
};

const falls: Scene = {
  name: "out high up and never opening",
  seconds: 20,
  at: AT,
  plot: open,
  settings: { fly: "drone" },
  acts: [
    ...held("Space", 0.2, 7),
    [8, bail],
    [9, ({ walker, note }) => note("pushed", walker.pushed(1, 1, 1))],
    ...held("ArrowLeft", 9, 10),
    ...held("KeyD", 9, 11),
  ],
};

const balloonAsks: Scene = {
  name: "asked up and down, and the child's size of sky",
  seconds: 22,
  at: AT,
  plot: { level: 60, water: () => null },
  settings: { fly: "balloon" },
  acts: [
    [
      0.5,
      () => {
        sky.asks = "up";
      },
    ],
    [
      8,
      () => {
        sky.asks = "down";
      },
    ],
    [14, set({ fly: "arms" })],
    [
      15,
      () => {
        sky.asks = "up";
      },
    ],
  ],
};

const cheated: Scene = {
  name: "a jet from nowhere, flown, and jumped from",
  seconds: 30,
  at: AT,
  plot: town,
  settings: { fly: "jet" },
  acts: [
    [
      0,
      () => {
        cheat.push([0, 1]);
        for (const way of [
          [0, 1],
          [0, -1],
          [0, -1],
          [-1, 0],
          [1, 0],
          [-1, 0],
          [1, 0],
        ] as const)
          cheat.push(way);
        sky.asks = "up";
      },
    ],
    ...held("KeyW", 2, 10),
    ...held("ShiftLeft", 3, 6),
    ...held("KeyD", 5, 7),
    ...held("ArrowDown", 7, 8),
    ...held("ArrowUp", 9, 10),
    ...held("Space", 11, 13),
    ...held("KeyC", 13, 14),
    [6.5, bail],
    [11, jump],
  ],
};

const fighter: Scene = {
  name: "a fighter: loop, roll, brake and the ground",
  seconds: 30,
  at: AT,
  plot: open,
  settings: { fly: "jet", camera: "eyes" },
  acts: [
    plane(3),
    ...held("KeyW", 1, 5),
    ...held("KeyS", 5, 9),
    [
      10,
      () => {
        input.run("airbrake");
      },
    ],
    ...held("KeyA", 12, 12.1),
    ...held("KeyA", 12.2, 12.3),
    [14, ({ stick }) => stick(0.8, 0.4)],
    [14.1, jump],
    [15, ({ stick }) => stick(0, -1, 0, 1)],
    [18, ({ stick }) => stick(0, 0, 0, -1)],
    [22, ({ stick }) => stick(0, 0)],
    [
      23,
      () => {
        if (jet.now) jet.now.harm = 1;
      },
    ],
    ...held("ArrowDown", 23, 25),
  ],
};

const rotor: Scene = {
  name: "a helicopter: off, about, down and left",
  seconds: 30,
  at: AT,
  plot: open,
  settings: { fly: "jet", camera: "shoulder" },
  acts: [
    [
      0.5,
      () => {
        jets.given(me.look, 0, 4);
      },
    ],
    ...held("Space", 1, 5),
    ...held("KeyW", 5, 9),
    ...held("KeyD", 7, 8),
    ...held("KeyS", 9, 12),
    ...held("KeyC", 12, 24),
    [26, set({ fly: "arms" })],
    ...held("KeyW", 27, 29),
  ],
};

const crash: Scene = {
  name: "a jet along the ground into a tower",
  seconds: 20,
  at: { x: 1480, y: 1500 },
  plot: town,
  settings: { fly: "jet" },
  acts: [
    [
      0.5,
      () => {
        jets.given(0, 0, 0);
        me.look = 0;
        Object.assign(jet.run, { face: 0, v: 40, lift: 0, down: true });
      },
    ],
    [1, press("KeyW")],
    [18, release("KeyW")],
  ],
};
const ditch: Scene = {
  name: "a plane into the river and one onto the ground",
  seconds: 30,
  at: { x: 1500, y: 1690 },
  look: Math.PI / 2,
  plot: town,
  settings: { fly: "plane" },
  acts: [
    ...held("Space", 0.2, 4),
    ...held("KeyW", 1, 8),
    ...held("KeyC", 5, 12),
    [
      14,
      ({ walker }) => {
        walker.put(1500, 1500, { lift: 0 });
        jets.given(0, 30, 0);
        me.lift = 30;
        me.tilt = -0.8;
        world.set({ fly: "jet" });
      },
    ],
    ...held("KeyC", 15, 25),
  ],
};

export const FLIGHTS: readonly Scene[] = [
  ...(["arms", "broom", "drone", "plane", "balloon"] as const).map(flies),
  wall,
  parachute,
  falls,
  balloonAsks,
  cheated,
  fighter,
  rotor,
  crash,
  ditch,
];

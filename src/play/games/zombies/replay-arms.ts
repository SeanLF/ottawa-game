import { all, every, faces, fetchesGift, holds, moves, shoot, takes, throws } from "./replay-deeds.ts";
import { family, hounds, RING, type Scene, townsfolk } from "./replay-script.ts";

const full = { id: "pistol", up: true, aim: 0, rounds: 12, hits: 0, spare: 60 };
const magazines: Scene = {
  name: "running low, dry and refilled",
  seconds: 50,
  numbers: { hearts: 30, gives: 1 },
  setup: (stage) => {
    townsfolk(stage, RING);
    stage.arms.stock.rounds.push({ says: "Box of rounds" });
  },
  each: every(22, (k) => ({ part: k % 2 ? "head" : "chest", push: 2 })),
  acts: {
    4: holds({ ...full, rounds: 3, spare: 30, aim: 1 }),
    6: ({ arms }) => {
      arms.left = { pistol: [3, 12] };
    },
    12: holds({ ...full, rounds: 0, spare: 8 }),
    16: holds({ ...full, rounds: 0, spare: 0 }),
    22: holds({ ...full, rounds: 0, spare: 0 }),
    26: fetchesGift("rounds"),
    28: fetchesGift("rounds"),
    30: holds({ id: "bat", up: false, aim: 0, rounds: null, hits: 3 }, false),
    32: takes("bat"),
    36: holds(null),
    38: holds(full),
    40: moves(1, 1),
    42: fetchesGift("heart"),
    45: fetchesGift("rounds"),
  },
};
const grenades: Scene = {
  name: "grenades among them",
  seconds: 50,
  numbers: { hearts: 25 },
  setup: (stage) => {
    townsfolk(stage, RING);
    townsfolk(stage, [
      [14, 2],
      [-8, 1],
    ]);
    hounds(stage, [[10, 0]]);
    family(stage, 7, -2);
  },
  acts: {
    3: all(throws, throws),
    8: ({ site }) => {
      site.camera.fov = 70;
    },
    12: all(moves(0, 0, 3.5), throws),
    16: throws,
    20: all(moves(0, 0, 0), throws),
  },
  each: (stage, frame) => {
    stage.told.pitch = -0.2;
    if (frame % 70 === 35) faces(stage);
    if (frame > 440 && frame % 70 === 0) {
      stage.site.looks();
      throws(stage);
    }
  },
};
const blasts: Scene = {
  name: "a grenade at his own feet",
  seconds: 40,
  numbers: { hearts: 2 },
  setup: (stage) => townsfolk(stage, RING),
  each: (stage, frame) => {
    stage.told.pitch = -6;
    if (frame % 60 === 20) throws(stage);
  },
};
const children: Scene = {
  name: "a child has no grenade and no pistol",
  seconds: 30,
  age: "child",
  setup: (stage) => townsfolk(stage, RING),
  acts: { 2: throws, 10: shoot(), 12: throws, 14: holds({ ...full, rounds: 2, spare: 0 }) },
};
const heads: Scene = {
  name: "heads, sorts and a streak",
  seconds: 55,
  numbers: { hearts: 30, gives: 1, stays: 6, rest: 5 },
  waves: [
    { says: "", together: 8, every: 0.2, sorts: { shuffler: 3, big: 2, screamer: 2, runner: 2 } },
    { says: "Wave 2.", together: 8, every: 0.2, sorts: { screamer: 3, crawler: 2 } },
    { says: "Wave 3.", together: 4, every: 0.2, sorts: { shuffler: 2 } },
  ],
  setup: (stage) =>
    townsfolk(stage, [
      [40, 2],
      [42, -6],
      [-40, 5],
      [3, 44],
    ]),
  each: (stage, frame) => {
    if (frame > 120 && frame < 700 && frame % 12 === 0) shoot({ part: frame % 24 ? "chest" : "head", push: 3 })(stage);
    if (frame >= 700 && frame % 9 === 0) shoot({ part: "head", push: 3 })(stage);
  },
};
export const ARMS: readonly Scene[] = [magazines, grenades, blasts, children, heads];
